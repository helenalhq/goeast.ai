import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { createHash, createHmac, randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { arrivalBuyer, arrivalOperator, arrivalWebhook } from "../arrival-orders-runtime";
const state=vi.hoisted(()=>({db:null as unknown as PGlite,userId:""}));
vi.mock("pg",()=>({Pool:class {on(){} async connect(){return {query:(q:string,p?:unknown[])=>state.db.query(q,p),
  release:()=>undefined};}}}));
vi.mock("../supabase/server",()=>({createClient:async()=>({auth:{getUser:async()=>({data:{user:state.userId?{id:state.userId}:null}})}})}));

vi.mock("../arrival-preview-auth",async importOriginal=>({
  ...await importOriginal<typeof import("../arrival-preview-auth")>(),
  createArrivalPreviewClient:async()=>({auth:{
    getUser:async()=>({data:{user:state.userId?{id:state.userId}:null}}),
    signInWithPassword:async({email,password}:{email:string;password:string})=>{
      expect(email).toBe("arrival-qa@example.test");
      return password==="synthetic-test-password"?{data:{user:{id:state.userId},session:{}},error:null}:{data:{user:null,session:null},error:{}};
    },
    signOut:async()=>undefined,
  }}),
}));

const owner="5bcab979-8b67-414a-a26a-9e78b52bcc0a", another="5bcab979-8b67-414a-a26a-9e78b52bcc0b";
const origin="https://preview.goeast.ai", secret="qa-signature-only-repeated-for-local-test";
const token="isolated-operator-token-for-tester-only", product="prod_ExampleArrival";
const day=(delta:number)=>new Date(Date.now()+8*3600000+delta*86400000).toISOString().slice(0,10);
function make(path:string,body?:object,headers:Record<string,string>={}){
  return new Request(origin+"/api/arrival-orders/"+path,{method:body?"POST":"GET",
    headers:{origin,...(body?{"content-type":"application/json"}:{}),...headers},body:body?JSON.stringify(body):undefined});
}
const auth={authorization:"Bearer "+token};
const iso=(delay:number)=>new Date(Date.now()+delay).toISOString();
function webhook(event:object,good=true){
  const raw=JSON.stringify(event);
  return arrivalWebhook(new Request(origin+"/api/arrival-orders/webhook",{method:"POST",body:raw,headers:{
    "creem-signature":good?createHmac("sha256",secret).update(raw).digest("hex"):"wrong"}}));
}
beforeAll(async()=>{
  state.db=new PGlite();
  await state.db.exec("CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE ROLE goeast_arrival_orders_runtime NOINHERIT;");
  await state.db.exec(readFileSync("supabase/arrival-orders/install.sql","utf8"));
  await state.db.exec(readFileSync("supabase/arrival-orders/notice-retry.sql","utf8"));
  await state.db.exec(readFileSync("supabase/arrival-orders/five-city-airports.sql","utf8"));
  await state.db.exec("CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,email_confirmed_at timestamptz,banned_until timestamptz,deleted_at timestamptz);");
  await state.db.exec(readFileSync("supabase/arrival-orders/buyer-quote-notice.sql","utf8"));
  for(const role of ["anon","authenticated","service_role"]){
    await state.db.exec("SET ROLE "+role);
    await expect(state.db.query("SELECT * FROM arrival_orders.orders")).rejects.toThrow(/permission denied/);
    await expect(state.db.query("SELECT * FROM arrival_orders.notices")).rejects.toThrow(/permission denied/);
    await state.db.exec("RESET ROLE");
  }
  await state.db.exec("SET ROLE goeast_arrival_orders_runtime");
  const project="prmwojrejszfdmoqebxb";
  for(const [k,v] of Object.entries({VERCEL_ENV:"preview",ARRIVAL_ORDERS_MODE:"test",ARRIVAL_ORDERS_ORIGIN:origin,
    ARRIVAL_ORDERS_PRODUCT:product,ARRIVAL_ORDERS_CREEM_KEY:"creem_test_local_fixture",ARRIVAL_CREEM_TEST_WEBHOOK_SECRET:secret,
    ARRIVAL_ORDERS_OPERATOR_ID:another,ARRIVAL_ORDERS_OPERATOR_TOKEN:token,ARRIVAL_ORDERS_TEST_BUYER:owner,
    ARRIVAL_ORDERS_TEST_SUPABASE_KEY:"sb_publishable_fixture",ARRIVAL_ORDERS_DB_PROJECT:project,ARRIVAL_ORDERS_DB_URL:"postgresql://goeast_arrival_orders_runtime."+project+":fake@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres"}))vi.stubEnv(k,v);
},20_000);
afterAll(async()=>{vi.unstubAllEnvs();vi.unstubAllGlobals(); await state.db?.close();});

it("links real route code, local Postgres, signed payment models, rendered packet and private download",async()=>{
  vi.stubEnv("ARRIVAL_ORDERS_MODE","off");
  expect((await arrivalBuyer(make("orders"))).status).toBe(404);
  expect((await arrivalOperator(make("operator",undefined,auth))).status).toBe(404);
  vi.stubEnv("ARRIVAL_ORDERS_MODE","test");
  state.userId=another;
  const signIn={password:"synthetic-test-password"};
  expect((await arrivalBuyer(make("orders?action=testSignIn",signIn))).status).toBe(401);
  state.userId=owner;
  expect((await arrivalBuyer(make("orders?action=testSignIn",signIn,{origin:"https://wrong.example"}))).status).toBe(403);
  expect((await arrivalBuyer(make("orders?action=testSignIn",signIn))).status).toBe(200);
  vi.stubEnv("ARRIVAL_ORDERS_TEST_NOTICES","enabled");
  vi.stubEnv("ARRIVAL_ORDERS_TEST_NOTICE_TO","internal@example.test");
  vi.stubEnv("ARRIVAL_ORDERS_TEST_RESEND_KEY","re_fake_for_integration_test");
  const mail:{subject:string;key:string}[]=[];
  let quoteFailures=2, buyerQuoteFailures=1;
  let payment:Record<string,unknown>={}, tx:Record<string,unknown>={}, creates=0;
  vi.stubGlobal("fetch",vi.fn(async (url:string,opts:RequestInit)=>{
    if(url==="https://api.resend.com/emails"){
      const req=JSON.parse(String(opts.body));
      const key=new Headers(opts.headers).get("Idempotency-Key")??"";
      expect(req.to).toEqual(["internal@example.test"]);
      expect(JSON.stringify(req)).not.toMatch(/DX118|Park Hyatt|Grand Hyatt/);
      mail.push({subject:req.subject,key});
      if(req.subject==="[TEST] Your GoEast Arrival Check quote is ready"){
        expect(req.text).toContain(origin+"/shanghai-arrival-check/order?id=");
        expect(req.text).toContain("You haven’t been charged");
        if(buyerQuoteFailures-- > 0)return Response.json({}, {status:503});
      }
      if(req.subject.includes(" Quote ")&&quoteFailures>0){quoteFailures--;return Response.json({}, {status:503});}
      return Response.json({id:randomUUID()});
    }
    expect(url.startsWith("https://test-api.creem.io/v1/")).toBe(true);
    if(opts.method==="POST"){
      creates++;
      const req=JSON.parse(String(opts.body));
      const id="ch_checkout"+creates;
      payment={id,mode:"test",product,status:"pending",request_id:req.request_id,metadata:req.metadata,
        success_url:req.success_url,checkout_url:"https://www.creem.io/test/checkout/"+product+"/"+id};
      return Response.json(payment);
    }
    if(url.includes("/transactions?"))return Response.json(tx);
    if(url.includes("/checkouts?"))return Response.json(payment);
    throw new Error("Unexpected outgoing call");
  }));
  const trip={date:day(11),flight:"DX118",hotel:"Park Hyatt Shanghai",airport:"PVG",preferences:["no_mobile_data","no_mobile_payments"],termsAccepted:true};
  const submit=async(hotel=trip.hotel,attempt=randomUUID())=>{
    const r=await arrivalBuyer(make("orders",{...trip,hotel},{"idempotency-key":attempt}));
    expect(r.status).toBe(201);
    return (await r.json()).id as string;
  };
  expect((await arrivalBuyer(make("orders",trip,{origin:"https://unrelated.example"}))).status).toBe(403);
  const initialAttempt=randomUUID();
  const id=await submit(trip.hotel,initialAttempt);
  const repeat=await arrivalBuyer(make("orders",{...trip,flight:" dx 118 "},{"idempotency-key":initialAttempt}));
  expect(repeat.status).toBe(200);
  expect((await repeat.json()).id).toBe(id);
  expect((await arrivalBuyer(make("orders",{...trip,hotel:"Grand Hyatt Shanghai"},{"idempotency-key":initialAttempt}))).status).toBe(409);
  const different=await submit("Grand Hyatt Shanghai");
  expect(different).not.toBe(id);
  await expect(state.db.query("UPDATE arrival_orders.orders SET trip='{}' WHERE id=$1",[id])).rejects.toThrow(/permission denied/);
  expect((await arrivalOperator(make("operator"))).status).toBe(404);
  expect((await arrivalOperator(make("operator?view=health"))).status).toBe(404);
  const health=await (await arrivalOperator(make("operator?view=health",undefined,auth))).json();
  expect(health).toEqual({mode:"test",intakeOpen:true,checked_at:expect.any(String),submitted:2,held:0,paid_open:0,paid_overdue:0,paid_due_within_hour:0,paid_notice_unconfirmed:0,earliest_paid_due_at:null});
  expect(JSON.stringify(health)).not.toContain(id);
  const queue=await (await arrivalOperator(make("operator",undefined,auth))).json();
  expect(queue.orders).toHaveLength(2);
  expect(queue.orders).toContainEqual(expect.objectContaining({id,notice_status:"pending"}));
  const retry=await arrivalOperator(make("operator", {action:"retryNotices"},auth));
  expect(retry.status).toBe(200);
  expect(await retry.json()).toEqual({attempted:1,accepted:1});
  expect((await (await arrivalOperator(make("operator",undefined,auth))).json()).orders).toContainEqual(expect.objectContaining({id,notice_status:"provider_accepted"}));
  const quotes=mail.filter(m=>m.subject==="[GoEast Arrival Orders Test] Quote "+id);
  expect(quotes).toHaveLength(3);
  expect(new Set(quotes.map(item=>item.key)).size).toBe(1);
  const checkout=()=>arrivalBuyer(make("orders?action=checkout",{id,acceptedQuote:true}));
  expect((await checkout()).status).toBe(409);
  const op=(payload:object,target=id)=>arrivalOperator(make("operator?id="+target,payload,auth));
  expect((await op({action:"quote",hotel:trip.hotel,terminal:"T1",localTime:"13:10",quoteExpires:iso(1800000),dueAt:iso(7200000)})).status).toBe(200);
  const buyerQuote=()=>mail.filter(m=>m.subject==="[TEST] Your GoEast Arrival Check quote is ready");
  expect(buyerQuote()).toHaveLength(1);
  expect((await op({action:"quote"})).status).toBe(409);
  expect(buyerQuote()).toHaveLength(1);
  expect(await (await arrivalOperator(make("operator", {action:"retryNotices"},auth))).json()).toEqual({attempted:1,accepted:1});
  expect(buyerQuote()).toHaveLength(2);
  expect(new Set(buyerQuote().map(item=>item.key)).size).toBe(1);
  expect(await (await arrivalOperator(make("operator", {action:"retryNotices"},auth))).json()).toEqual({attempted:0,accepted:0});
  expect((await checkout()).status).toBe(200);
  expect((await checkout()).status).toBe(200);
  expect(creates).toBe(1);
  const orderInfo={id:"ord_first",transaction:"tran_first",product,type:"onetime",currency:"USD",amount:1290,status:"paid"};
  payment={...payment,status:"completed",order:orderInfo};
  tx={id:"tran_first",order:"ord_first",mode:"test",type:"payment",status:"paid",amount:1290,amount_paid:1380,tax_amount:90,currency:"USD",created_at:iso(1000)};
  const event={id:"evt_paid",eventType:"checkout.completed",object:payment};
  expect((await webhook(event,false)).status).toBe(401);
  expect((await webhook(event)).status).toBe(200);
  expect((await webhook(event)).status).toBe(200);
  const info=await (await arrivalOperator(make("operator?id="+id,undefined,auth))).json();
  expect(info.row.state).toBe("paid");
  expect(await (await arrivalOperator(make("operator?view=health",undefined,auth))).json()).toEqual(expect.objectContaining({
    paid_open:1,paid_notice_unconfirmed:0,earliest_paid_due_at:info.row.dueAt,paid_overdue:0,
  }));
  expect(mail.filter(m=>m.subject==="[GoEast Arrival Orders Test] Paid "+id)).toHaveLength(1);
  expect((await arrivalBuyer(make("orders?id="+id+"&file=pdf"))).status).toBe(404);

  const directory=mkdtempSync(join(tmpdir(),"goeast-flow-"));
  try{
    let pdf:Buffer,png:Buffer,manifest:Record<string,unknown>;
    if(process.env.ARRIVAL_TEST_RENDER==="1"){
      const fixture=JSON.parse(readFileSync("scripts/fixtures/arrival-order-packet.qa.json","utf8"));
      writeFileSync(join(directory,"recipe.json"),JSON.stringify({...fixture,orderId:id,trip:info.row.packetTrip}));
      const generated=spawnSync("python",["scripts/render-arrival-order.py",join(directory,"recipe.json"),directory],{encoding:"utf8"});
      expect(generated.status,generated.stderr).toBe(0);
      pdf=readFileSync(join(directory,"report.pdf"));png=readFileSync(join(directory,"address.png"));
      manifest=JSON.parse(readFileSync(join(directory,"manifest.json"),"utf8"));
    } else {
      // Keep the default JS suite dependency-free from Python and OS fonts;
      // the opt-in rendering run exercises the real report against the same API.
      pdf=Buffer.from("%PDF-1.4\\nQA fixture\\n%%EOF");png=Buffer.from("89504e470d0a1a0a00","hex");
      const sha=(b:Buffer)=>createHash("sha256").update(b).digest("hex");
      manifest={orderId:id,version:1,template:"arrival-v1",purpose:"qa",trip:info.row.packetTrip,sha256:{pdf:sha(pdf),png:sha(png)}};
    }
    const approved={action:"approve",manifest,pdf:pdf.toString("base64"),png:png.toString("base64")};
    expect((await op(approved,different)).status).toBe(409);
    expect((await op({...approved,manifest:{...approved.manifest,orderId:different}})).status).toBe(400);
    expect((await op({...approved,manifest:{...approved.manifest,purpose:"reviewed"}})).status).toBe(400);
    expect((await op(approved)).status).toBe(200);
    expect((await op(approved)).status).toBe(200);

    state.userId=another;
    expect((await arrivalBuyer(make("orders?id="+id+"&file=pdf"))).status).toBe(401);
    vi.stubEnv("ARRIVAL_ORDERS_TEST_BUYER",another);
    expect((await arrivalBuyer(make("orders?id="+id+"&file=pdf"))).status).toBe(404);
    expect((await (await arrivalBuyer(make("orders"))).json()).orders).toHaveLength(0);
    vi.stubEnv("ARRIVAL_ORDERS_TEST_BUYER",owner);
    state.userId=owner;
    const response=await arrivalBuyer(make("orders?id="+id+"&file=pdf"));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(Buffer.from(await response.arrayBuffer()).equals(pdf)).toBe(true);
    const card=await arrivalBuyer(make("orders?id="+id+"&file=png"));
    expect(Buffer.from(await card.arrayBuffer()).equals(png)).toBe(true);
    expect((await webhook({id:"evt_refund",eventType:"refund.created",object:{mode:"test",transaction:{id:"tran_first"}}})).status).toBe(200);
    expect((await webhook(event)).status).toBe(200);
    expect((await arrivalBuyer(make("orders?id="+id+"&file=pdf"))).status).toBe(404);
    expect((await op(approved)).status).toBe(409);
  }finally{rmSync(directory,{recursive:true,force:true});}

  // Second order: a dispute can arrive before the paid callback and must still win.
  expect((await op({action:"quote",hotel:"Grand Hyatt Shanghai",terminal:"T2",localTime:"16:30",quoteExpires:iso(1800000),dueAt:iso(7200000)},different)).status).toBe(200);
  expect((await arrivalBuyer(make("orders?action=checkout",{id:different,acceptedQuote:true}))).status).toBe(200);
  payment={...payment,status:"completed",order:{...orderInfo,id:"ord_second",transaction:"tran_second"}};
  tx={...tx,id:"tran_second",order:"ord_second",created_at:iso(1000)};
  expect((await webhook({id:"evt_dispute",eventType:"dispute.created",object:{mode:"test",transaction:{id:"tran_second"}}})).status).toBe(200);
  expect((await webhook({id:"evt_otherpaid",eventType:"checkout.completed",object:payment})).status).toBe(200);
  expect(mail.filter(m=>m.subject==="[GoEast Arrival Orders Test] Paid "+different)).toHaveLength(0);
  const disputed=await arrivalBuyer(make("orders?id="+different));
  expect((await disputed.json()).order.state).toBe("revoked");
  expect((await arrivalBuyer(make("orders?id="+different+"&file=pdf"))).status).toBe(404);
},30_000);

it.each([
  ["SHA","Shanghai","T1"],["PEK","Beijing","T3"],["PKX","Beijing","Main terminal"],
  ["CAN","Guangzhou","T3"],["CKG","Chongqing","T3A"],["TFU","Chengdu","T1"],["CTU","Chengdu","T1"],
])("isolated order → signed Test-shaped callback → matching private download: %s",async(airport,city,terminal)=>{
  const customer=randomUUID(), hotel="Fictional "+city+" QA Hotel";
  state.userId=customer;
  vi.stubEnv("ARRIVAL_ORDERS_TEST_BUYER",customer);
  vi.stubEnv("ARRIVAL_ORDERS_TEST_NOTICES","off");
  let checkout:Record<string,unknown>={},tx:Record<string,unknown>={};
  vi.stubGlobal("fetch",vi.fn(async(url:string,opts:RequestInit)=>{
    expect(url.startsWith("https://test-api.creem.io/v1/")).toBe(true);
    if(opts.method==="POST"){
      const req=JSON.parse(String(opts.body)),id="ch_airport"+airport;
      checkout={id,mode:"test",product,status:"pending",request_id:req.request_id,metadata:req.metadata,
        success_url:req.success_url,checkout_url:"https://www.creem.io/test/checkout/"+product+"/"+id};
      return Response.json(checkout);
    }
    return Response.json(url.includes("/transactions?")?tx:checkout);
  }));
  const trip={date:day(11),flight:"ZZ0001",hotel,airport,preferences:[],termsAccepted:true};
  const submit=await arrivalBuyer(make("orders",trip,{"idempotency-key":randomUUID()}));
  expect(submit.status).toBe(201);
  const {id}=await submit.json();
  const op=(input?:object)=>arrivalOperator(make("operator?id="+id,input,auth));
  const quote={action:"quote",airport,hotel,terminal,localTime:"17:05",quoteExpires:iso(1800000),dueAt:iso(7200000)};
  expect((await op({...quote,airport:"PVG"})).status).toBe(400);
  expect((await op({...quote,airport:undefined})).status).toBe(400);
  expect((await op(quote)).status).toBe(200);
  expect((await arrivalBuyer(make("orders?action=checkout",{id,acceptedQuote:true}))).status).toBe(200);
  checkout={...checkout,status:"completed",order:{id:"ord_"+airport,transaction:"tran_"+airport,product,status:"paid",type:"onetime",currency:"USD",amount:1290}};
  tx={id:"tran_"+airport,order:"ord_"+airport,mode:"test",type:"payment",status:"paid",currency:"USD",amount:1290,amount_paid:1290,created_at:iso(1000)};
  const callback={id:"evt_"+airport,eventType:"checkout.completed",object:checkout};
  expect((await webhook(callback)).status).toBe(200);
  expect((await webhook(callback)).status).toBe(200);
  const info=(await (await op()).json()).row;
  expect(info.state).toBe("paid");
  expect(info.packetTrip).toMatchObject({airport,terminal,hotel});
  const sha=(b:Buffer)=>createHash("sha256").update(b).digest("hex");
  const directory=mkdtempSync(join(tmpdir(),"goeast-multicity-"));
  try{
    let pdf=Buffer.from("%PDF-1.4\nQA fixture\n%%EOF"),png=Buffer.from("89504e470d0a1a0a00","hex"),rendered;
    if(process.env.ARRIVAL_TEST_RENDER==="1"){
      const fixture=JSON.parse(readFileSync("scripts/fixtures/arrival-order-packet.qa.json","utf8"));
      // Do not take any of the PVG sample's Shanghai travel directions or address into other cities.
      const recipe={...fixture,orderId:id,trip:info.packetTrip,preferencePlans:{},
        decision:"QA ONLY. Confirm the hotel and use a staffed taxi queue if transport changes.",
        steps:["QA fixture. Follow your terminal signs.","QA fixture. Check the transport desk.","QA fixture. Show your offline address card."],
        checklist:["QA fixture. Save the address.","QA fixture. Confirm payment before leaving."],
        fallbacks:[{when:"Connection unavailable",action:"QA fixture. Ask the transport desk."},{when:"Phone unavailable",action:"QA fixture. Show the printed address."}],
        boundary:"Fictional example. This is not travel guidance or an actual hotel.",
        cnAddress:"虚构酒店 · 测试地址，不可用于出行",cnPrompt:"测试地址，不可用于出行。",hotelPhone:"000 000 0000",
        addressEnglish:"Fictional "+city+" hotel. Do not use as travel guidance.",
        phrases:[{en:"Where is the staffed desk?",zh:"请问服务台在哪里？"},{en:"This is only a test.",zh:"这只是测试。"}],
        sources:[{kind:"hotel",name:"Synthetic Hotel",url:"https://example.test/hotel",checked:"2026-11-30",finding:"QA only"},
          {kind:"transport",name:"Synthetic Airport",url:"https://example.test/airport",checked:"2026-11-30",finding:"QA only"}]};
      writeFileSync(join(directory,"input.json"),JSON.stringify(recipe));
      const result=spawnSync("python",["scripts/render-arrival-order.py",join(directory,"input.json"),directory],{encoding:"utf8"});
      expect(result.status,result.stderr).toBe(0);
      pdf=readFileSync(join(directory,"report.pdf"));png=readFileSync(join(directory,"address.png"));
      rendered=JSON.parse(readFileSync(join(directory,"manifest.json"),"utf8"));
      const txt=spawnSync("pdftotext",[join(directory,"report.pdf"),"-"],{encoding:"utf8"});
      expect(txt.status,txt.stderr).toBe(0);
      expect(txt.stdout).toContain("Your first hour in "+city);
      expect(txt.stdout).toContain("("+airport+")");
      expect(txt.stdout).not.toMatch(/Pudong|Park Hyatt/);
    }
    const manifest={orderId:id,version:1,trip:info.packetTrip,template:"arrival-v2",purpose:"qa",sha256:{pdf:sha(pdf),png:sha(png)}};
    if(rendered)expect(rendered).toEqual(manifest);
    const approve={action:"approve",pdf:pdf.toString("base64"),png:png.toString("base64"),manifest};
    expect((await op({...approve,manifest:{...manifest,trip:{...manifest.trip,airport:"PVG"}}})).status).toBe(400);
    expect((await op({...approve,manifest:{...manifest,template:"arrival-v1"}})).status).toBe(400);
    expect((await op(approve)).status).toBe(200);
    const download=await arrivalBuyer(make("orders?id="+id+"&file=pdf"));
    expect(download.status).toBe(200);
    expect(Buffer.from(await download.arrayBuffer()).equals(pdf)).toBe(true);
    state.userId="";
    expect((await arrivalBuyer(make("orders?id="+id+"&file=pdf"))).status).toBe(401);
  }finally{rmSync(directory,{recursive:true,force:true});}
},25_000);

it("routes a live quote only to the verified order owner, never the operator or a QA buyer",async()=>{
  vi.resetModules();
  const {arrivalBuyer:liveBuyer,arrivalOperator:liveOperator}=await import("../arrival-orders-runtime");
  const liveOrigin="https://www.goeast.ai";
  const project="vdmpcrgpvjeuozbalbpt";
  const ownerMailbox="exact-owner@example.test", unverifiedMailbox="unverified@example.test";
  const verifiedOwner=randomUUID(), unverifiedOwner=randomUUID();
  const fakeQA=randomUUID();
  const calls:{to:string[];text:string;subject:string}[]=[];
  try {
    for(const [k,v] of Object.entries({VERCEL_ENV:"production",ARRIVAL_ORDERS_MODE:"live",
      ARRIVAL_ORDERS_LIVE_APPROVED:"yes",ARRIVAL_ORDERS_LIVE_INTAKE:"yes",
      ARRIVAL_ORDERS_ORIGIN:liveOrigin,ARRIVAL_ORDERS_PRODUCT:"prod_CQaW8e0RVmSiDN67vbxh6",
      ARRIVAL_ORDERS_CREEM_KEY:"creem_synthetic_fixture",ARRIVAL_ORDERS_CREEM_SIGNING_SECRET:secret,
      ARRIVAL_ORDERS_LIVE_NOTICES:"enabled",ARRIVAL_ORDERS_LIVE_NOTICE_TO:"operations@example.test",
      ARRIVAL_ORDERS_LIVE_RESEND_KEY:"re_synthetic_fixture",ARRIVAL_ORDERS_DB_PROJECT:project,
      ARRIVAL_ORDERS_DB_URL:"postgresql://goeast_arrival_orders_runtime."+project+":fake@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres"}))vi.stubEnv(k,v);
    vi.stubGlobal("fetch",vi.fn(async(url:string,opts:RequestInit)=>{
      expect(url).toBe("https://api.resend.com/emails");
      calls.push(JSON.parse(String(opts.body)));
      return Response.json({id:randomUUID()});
    }));
    await state.db.exec("RESET ROLE");
    await state.db.query("INSERT INTO auth.users(id,email,email_confirmed_at) VALUES($1,$2,now()),($3,$4,NULL),($5,$6,now())",
      [verifiedOwner,ownerMailbox,unverifiedOwner,unverifiedMailbox,fakeQA,"qa@example.test"]);
    expect((await state.db.query<{anon:boolean;auth:boolean;service:boolean}>(`SELECT
      has_function_privilege('anon','arrival_orders.claimed_quote_recipient(uuid,integer)','EXECUTE') AS anon,
      has_function_privilege('authenticated','arrival_orders.claimed_quote_recipient(uuid,integer)','EXECUTE') AS auth,
      has_function_privilege('service_role','arrival_orders.claimed_quote_recipient(uuid,integer)','EXECUTE') AS service`)).rows[0])
      .toEqual({anon:false,auth:false,service:false});
    await state.db.exec("SET ROLE goeast_arrival_orders_runtime");
    await expect(state.db.query("SELECT email FROM auth.users")).rejects.toThrow(/permission denied/);
    const req=(path:string,payload:object,extra:Record<string,string>={})=>new Request(liveOrigin+"/api/arrival-orders/"+path,
      {method:"POST",headers:{origin:liveOrigin,"content-type":"application/json",...extra},body:JSON.stringify(payload)});
    const create=async (buyer:string,hotel:string)=>{
      state.userId=buyer;
      const res=await liveBuyer(req("orders",{date:day(11),flight:"ZZ0001",hotel,airport:"PVG",preferences:[],termsAccepted:true},
        {"idempotency-key":randomUUID()}));
      expect(res.status).toBe(201);
      const {id}=await res.json();
      expect((await state.db.query("SELECT arrival_orders.claimed_quote_recipient($1,1) AS email",[id])).rows[0]).toEqual({email:null});
      const quoted=await liveOperator(req("operator?id="+id,{action:"quote",hotel,terminal:"T1",localTime:"13:10",quoteExpires:iso(1800000),dueAt:iso(7200000)},auth));
      expect(quoted.status).toBe(200);
      return id;
    };
    const id=await create(verifiedOwner,"Fictional live-shaped hotel");
    await create(unverifiedOwner,"Second fictional hotel");
    await create(fakeQA,"GOEAST INTERNAL QA - NOT A CUSTOMER");
    const buyerMail=calls.filter(mail=>mail.subject==="Your GoEast Arrival Check quote is ready");
    expect(buyerMail).toHaveLength(1);
    expect(buyerMail[0].to).toEqual([ownerMailbox]);
    expect(buyerMail[0].text).toContain(liveOrigin+"/shanghai-arrival-check/order?id="+id);
    expect(buyerMail[0].text).not.toMatch(/ZZ0001|hotel|operations@/i);
    expect((await state.db.query("SELECT arrival_orders.claimed_quote_recipient($1,1) AS email",[id])).rows[0]).toEqual({email:null});
  } finally {
    state.userId="";
    vi.unstubAllGlobals();
  }
});

it("records an exact late charge without granting delivery and reconciles its refund only once",async()=>{
  const lastOwner=state.userId;
  const buyer=randomUUID();
  for(const [k,v] of Object.entries({VERCEL_ENV:"preview",ARRIVAL_ORDERS_MODE:"test",ARRIVAL_ORDERS_ORIGIN:origin,
    ARRIVAL_ORDERS_PRODUCT:product,ARRIVAL_ORDERS_CREEM_KEY:"creem_test_local_fixture",ARRIVAL_ORDERS_TEST_BUYER:buyer,
    ARRIVAL_ORDERS_DB_PROJECT:"prmwojrejszfdmoqebxb",ARRIVAL_ORDERS_DB_URL:"postgresql://goeast_arrival_orders_runtime.prmwojrejszfdmoqebxb:fake@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres"}))vi.stubEnv(k,v);
  state.userId=buyer;
  const now=Date.now(), quoteExpires=now-60_000;
  const checkoutStarted=now-120_000;
  const dueAt=now-30_000;
  const read=async(id:string)=>(await state.db.query<{state:string;transaction_id:string|null;provider_order:string|null;gross:number|null;paid_at:Date|null}>(
    "SELECT state,transaction_id,provider_order,gross,paid_at FROM arrival_orders.orders WHERE id=$1",[id])).rows[0];
  try{
    for(const [label,paymentTime,expected] of [
      ["before",quoteExpires-1000,"paid"],["exact",quoteExpires,"paid"],["late",quoteExpires+1000,"held"],
      ["due",dueAt,"held"],["invalid",checkoutStarted-1,"held"],["wrong",quoteExpires+1000,"held"],["blocked",quoteExpires+1000,"revoked"],
    ] as const){
      const id=randomUUID(), key="late_"+label;
      const metadata={offer_id:"shanghai_arrival_check",order_id:id,trip_version:"1",arrival_environment:"test"};
      const order={id:"ord_"+key,transaction:"tran_"+key,product,type:"onetime",currency:"USD",amount:1290,status:"paid"};
      const payment={id:"ch_"+key,mode:"test",product,status:"completed",request_id:id,metadata,order};
      const transaction={id:order.transaction,order:order.id,mode:"test",type:"payment",status:"paid",amount:1290,
        amount_paid:label==="wrong"?1291:1290,currency:"USD",created_at:new Date(paymentTime).toISOString()};
      const event={id:"evt_"+key,eventType:"checkout.completed",object:payment};
      const refund={id:"evt_refund_"+key,eventType:"refund.created",object:{mode:"test",transaction:{id:order.transaction,mode:"test"}}};
      let paidNotices=0;
      vi.stubGlobal("fetch",vi.fn(async(url:string,opts:RequestInit)=>{
        if(url.includes("/checkouts?"))return Response.json(payment);
        if(url.includes("/transactions?"))return Response.json(transaction);
        if(url==="https://api.resend.com/emails"){
          if(JSON.parse(String(opts.body)).subject.includes(" Paid "))paidNotices++;
          return Response.json({id:randomUUID()});
        }
        throw new Error("Unexpected outgoing call: "+url);
      }));
      await state.db.query("INSERT INTO arrival_orders.orders(id,owner_id,trip,product,subtotal,currency,terms_version,intake_attempt) VALUES($1,$2,$3,$4,1290,'USD','qa',$5)",
        [id,buyer,{airport:"PVG",flight:"ZZ123",date:day(11),hotel:"QA fictional hotel",preferences:[]},product,randomUUID()]);
      expect((await state.db.query("UPDATE arrival_orders.orders SET state='quoted',verified=$2,quote_expires=$3,due_at=$4,checkout_started_at=$5,checkout_id=$6,checkout_url=$7 WHERE id=$1",
        [id,{airport:"PVG",hotel:"QA fictional hotel",terminal:"T1",localTime:"10:00"},new Date(quoteExpires),new Date(dueAt),new Date(checkoutStarted),payment.id,"https://checkout.creem.io/"+payment.id])).affectedRows).toBe(1);
      if(label==="blocked")expect((await webhook(refund)).status).toBe(200);
      expect((await webhook(event)).status,label).toBe(200);
      expect((await webhook(event)).status,label).toBe(200);
      const record=await read(id);
      const linked=label!=="invalid"&&label!=="wrong";
      expect(record,label).toEqual({state:expected,transaction_id:linked?order.transaction:null,provider_order:linked?order.id:null,
        gross:linked?1290:null,paid_at:linked?new Date(paymentTime):null});
      if(expected!=="paid"){
        expect(paidNotices,label).toBe(0);
        expect((await state.db.query("SELECT stage FROM arrival_orders.notices WHERE order_id=$1 AND stage='paid'",[id])).rows).toEqual([]);
        expect((await arrivalBuyer(make("orders?id="+id+"&file=pdf"))).status).toBe(404);
        expect((await arrivalBuyer(make("orders?id="+id+"&file=png"))).status).toBe(404);
        expect((await arrivalBuyer(make("orders?action=checkout",{id,acceptedQuote:true}))).status).toBe(409);
        const visible=await (await arrivalBuyer(make("orders?id="+id))).json();
        expect(visible.order.transaction_id).toBeUndefined();
      }
      if(expected==="held"&&linked){
        const queue=await (await arrivalOperator(make("operator",undefined,auth))).json();
        expect(queue.orders).toContainEqual(expect.objectContaining({id,payment_exception:"late_charge_pending_resolution"}));
        expect((await webhook(refund)).status).toBe(200);
        expect((await webhook(refund)).status).toBe(200);
        expect((await read(id)).state).toBe("revoked");
      }
    }
  }finally{
    state.userId=lastOwner;
    vi.stubEnv("ARRIVAL_ORDERS_TEST_BUYER",owner);
    vi.unstubAllGlobals();
  }
});
