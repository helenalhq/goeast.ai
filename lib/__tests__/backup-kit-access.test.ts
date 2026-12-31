import {afterEach,expect,it,vi} from "vitest";
import {getKitConfig,verifyPaid,verifyPayment,creemRequest,privatePdf,liveProductValid,PDF_SIZE,signSession,readSession,checkoutUrl,validOrigin,SESSION_SECONDS} from "@/lib/backup-kit-access";
const PRODUCT="prod_GoEastFixture";
const s={checkoutId:"ch_ABC",requestId:"gk_"+"a".repeat(64),expires:Date.now()+100000};
const key=Buffer.alloc(32,17);
const env={VERCEL_ENV:"preview",VERCEL_GIT_COMMIT_REF:"feat/goeast-guide-first-pdf-kit-20261231",VERCEL_URL:"preview.vercel.app",GOEAST_KIT_CREEM_TEST_KEY:"creem_test_fixture",GOEAST_KIT_CREEM_TEST_PRODUCT:PRODUCT,GOEAST_KIT_COOKIE_SECRET:"f".repeat(64),GOEAST_KIT_PRIVATE_PDF_URL:"https://vdmpcrgpvjeuozbalbpt.supabase.co/storage/v1/object/sign/goeast-kit-preview-20261231/GoEast_China_Airport_Rail_Backup_Kit_v1.pdf?token=test-fixture"};
const c={id:s.checkoutId,request_id:s.requestId,mode:"test",status:"completed",units:1,product:{id:PRODUCT,mode:"test",price:599,currency:"USD",billing_type:"onetime"},customer:{id:"cust_F"},order:{id:"ord_F",customer:"cust_F",mode:"test",product:PRODUCT,status:"paid",type:"onetime",currency:"USD",sub_total:599,amount_due:599,amount_paid:599,transaction:"tran_F"}};
const t={id:"tran_F",order:"ord_F",customer:"cust_F",mode:"test",status:"paid",type:"payment",currency:"USD",amount_paid:599,refunded_amount:0,refund_status:"none"};
it("requires the branch, dedicated explicit test product, test key, private storage and cookie secret",()=>{expect(getKitConfig(env)?.productId).toBe(PRODUCT);for(const bad of [{VERCEL_ENV:"production"},{VERCEL_GIT_COMMIT_REF:"other"},{GOEAST_KIT_CREEM_TEST_KEY:"creem_live"},{GOEAST_KIT_CREEM_TEST_PRODUCT:undefined},{GOEAST_KIT_CREEM_TEST_PRODUCT:""},{GOEAST_KIT_CREEM_TEST_PRODUCT:"https://evil.com/"},{GOEAST_KIT_COOKIE_SECRET:""},{GOEAST_KIT_PRIVATE_PDF_URL:"https://evil.com/"}, {GOEAST_KIT_PRIVATE_PDF_URL:"https://vdmpcrgpvjeuozbalbpt.supabase.co/storage/v1/object/sign/goeast-kit-preview-20261231/GoEast_China_Airport_Rail_Backup_Kit_v1.pdf"}])expect(getKitConfig({...env,...bad})).toBeNull();});
it("rejects tampered, expired, wrong-checkout and wrong-key sessions",()=>{const token=signSession(s,key);expect(readSession(token,key,s.checkoutId)).toEqual(s);expect(readSession(token+"x",key,s.checkoutId)).toBeNull();expect(readSession(token,key,"ch_OTHER")).toBeNull();expect(readSession(token,Buffer.alloc(32,18),s.checkoutId)).toBeNull();expect(readSession(token,key,s.checkoutId,s.expires)).toBeNull();expect(readSession(signSession({...s,expires:Date.now()+(SESSION_SECONDS+100)*1000},key),key,s.checkoutId)).toBeNull();});
it("requires paid test checkout, SKU, USD, exact subtotal, correct request, order and transaction",()=>{expect(verifyPaid(c,t,s,PRODUCT)).toBe(true);for(const bad of [{status:"pending"},{mode:"prod"},{units:2},{request_id:"other"},{product:{...c.product,id:"prod_X"}},{product:{...c.product,price:499}},{order:{...c.order,sub_total:499}},{order:{...c.order,status:"refunded"}},{order:{...c.order,customer:"cust_other"}},{order:{...c.order,amount_paid:100}}])expect(verifyPaid({...c,...bad},t,s,PRODUCT)).toBe(false);for(const bad of [{refunded_amount:1},{type:"refund"},{refund_status:"pending"},{status:"refunded"},{customer:"cust_G"},{order:"ord_G"},{currency:"EUR"},{mode:"prod"},{amount_paid:598}])expect(verifyPaid(c,{...t,...bad},s,PRODUCT)).toBe(false);});
it("allows only valid test checkout URLs and same origin",()=>{expect(checkoutUrl("https://www.creem.io/test/checkout/"+PRODUCT+"/ch_abc",PRODUCT,"ch_abc")).toBeTruthy();for(const u of ["https://evil.com/test/checkout/ch_abc","https://creem.io/checkout/ch_abc","http://creem.io/test/checkout/ch_abc","https://creem.io@evil.com/test/checkout/ch_abc"])expect(checkoutUrl(u,PRODUCT,"ch_abc")).toBeNull();expect(checkoutUrl("https://www.creem.io/test/checkout/prod_Other/ch_abc",PRODUCT,"ch_abc")).toBeNull();expect(checkoutUrl("https://www.creem.io/test/checkout/"+PRODUCT+"/ch_other",PRODUCT,"ch_abc")).toBeNull();expect(validOrigin("https://preview.vercel.app","same-origin","https://preview.vercel.app",["https://preview.vercel.app"])).toBe(true);expect(validOrigin("https://evil.com","cross-site","https://preview.vercel.app",["https://preview.vercel.app"])).toBe(false);});

const LIVE_PRODUCT="prod_LiveFixture";
const production={VERCEL_ENV:"production",VERCEL_GIT_COMMIT_REF:"main",GOEAST_KIT_LIVE_ENABLED:"true",GOEAST_KIT_CREEM_LIVE_KEY:"creem_live_fixture",GOEAST_KIT_CREEM_LIVE_PRODUCT:LIVE_PRODUCT,GOEAST_KIT_LIVE_COOKIE_SECRET:"b".repeat(64),NEXT_PUBLIC_SUPABASE_URL:"https://vdmpcrgpvjeuozbalbpt.supabase.co",SUPABASE_SERVICE_ROLE_KEY:"fixture-service-role"};
it("production requires explicit independent live credentials, live flag, exact project, and main",()=>{
 const config=getKitConfig(production);expect(config?.mode).toBe("prod");expect(config?.productId).toBe(LIVE_PRODUCT);expect(config?.origins).toEqual(["https://www.goeast.ai"]);expect(config?.key).toEqual(Buffer.from("b".repeat(64),"hex"));
 for(const bad of [{GOEAST_KIT_LIVE_ENABLED:"false"},{GOEAST_KIT_CREEM_LIVE_KEY:"creem_test_fixture"},{GOEAST_KIT_CREEM_LIVE_PRODUCT:""},{GOEAST_KIT_LIVE_COOKIE_SECRET:undefined},{SUPABASE_SERVICE_ROLE_KEY:""},{NEXT_PUBLIC_SUPABASE_URL:"https://wrong.supabase.co"},{VERCEL_GIT_COMMIT_REF:"other"},{VERCEL_ENV:"preview"}])expect(getKitConfig({...production,...bad})).toBeNull();
 expect(getKitConfig({...env,...production})?.mode).toBe("prod");expect(getKitConfig({...production,VERCEL_ENV:"development"})).toBeNull();expect(getKitConfig({...env,...production,VERCEL_ENV:"preview",VERCEL_GIT_COMMIT_REF:"feat/goeast-guide-first-pdf-kit-20261231"})?.mode).toBe("test");
});
it("requires all live order entities to be prod and exact live SKU with no refunds",()=>{
 const checkout={...c,mode:"prod",product:{...c.product,id:LIVE_PRODUCT,mode:"prod"},order:{...c.order,product:LIVE_PRODUCT,mode:"prod"}},transaction={...t,mode:"prod"};
 expect(verifyPaid(checkout,transaction,s,LIVE_PRODUCT,"prod")).toBe(true);
 expect(verifyPaid(checkout,transaction,s,LIVE_PRODUCT,"test")).toBe(false);
 expect(verifyPaid(checkout,transaction,s,PRODUCT,"prod")).toBe(false);
 for(const bad of [{mode:"test"},{amount_paid:598},{refunded_amount:1},{refund_status:"pending"}])expect(verifyPaid(checkout,{...transaction,...bad},s,LIVE_PRODUCT,"prod")).toBe(false);
 expect(verifyPaid({...checkout,order:{...checkout.order,mode:"test"}},transaction,s,LIVE_PRODUCT,"prod")).toBe(false);
 expect(verifyPaid({...checkout,product:{...checkout.product,mode:"test"}},transaction,s,LIVE_PRODUCT,"prod")).toBe(false);
});
it("accepts only official live redirect and checkout ID, rejecting test and cross-origin redirects",()=>{
 expect(checkoutUrl("https://checkout.creem.io/ch_abc",LIVE_PRODUCT,"ch_abc","prod")).toBe("https://checkout.creem.io/ch_abc");
 expect(checkoutUrl("https://www.creem.io/checkout/"+LIVE_PRODUCT+"/ch_abc",LIVE_PRODUCT,"ch_abc","prod")).toBeTruthy();
 for(const u of ["https://creem.io/test/checkout/"+LIVE_PRODUCT+"/ch_abc","https://evil.example/ch_abc","https://checkout.creem.io/ch_wrong","https://www.creem.io/checkout/prod_other/ch_abc","https://checkout.creem.io/ch_abc?token=x"])expect(checkoutUrl(u,LIVE_PRODUCT,"ch_abc","prod")).toBeNull();
});

afterEach(()=>vi.unstubAllGlobals());
it("queries exact production endpoint only, verifies both provider records and never uses test key",async()=>{
 const cfg=getKitConfig(production)!;
 const checkout={...c,mode:"prod",product:{...c.product,id:LIVE_PRODUCT,mode:"prod"},order:{...c.order,product:LIVE_PRODUCT,mode:"prod"}},txn={...t,mode:"prod"};
 const fetcher=vi.fn().mockResolvedValueOnce(Response.json(checkout)).mockResolvedValueOnce(Response.json(txn));
 vi.stubGlobal("fetch",fetcher);
 expect(await verifyPayment(cfg,s)).toBe(true);
 expect(fetcher.mock.calls.map(x=>x[0])).toEqual(["https://api.creem.io/v1/checkouts?checkout_id=ch_ABC","https://api.creem.io/v1/transactions?transaction_id=tran_F"]);
 expect(fetcher.mock.calls[0][1]).toMatchObject({cache:"no-store",redirect:"error",headers:{"x-api-key":"creem_live_fixture"}});
 const testFetcher=vi.fn().mockResolvedValue(Response.json({}));vi.stubGlobal("fetch",testFetcher);
 await creemRequest(getKitConfig(env)!,"/v1/products?product_id="+PRODUCT);expect(testFetcher.mock.calls[0][0]).toContain("https://test-api.creem.io/");
});
it("checks exact live product terms before minting a payable link",()=>{
 const p={id:LIVE_PRODUCT,status:"active",mode:"prod",price:599,currency:"USD",billing_type:"onetime"};
 expect(liveProductValid(p,LIVE_PRODUCT)).toBe(true);
 for(const bad of [{id:PRODUCT},{mode:"test"},{price:600},{status:"archived"},{currency:"CNY"},{billing_type:"recurring"}])expect(liveProductValid({...p,...bad},LIVE_PRODUCT)).toBe(false);
});
it("uses fixed private authenticated production object only, denies wrong hash or size and never forwards the credential to Test storage",async()=>{
 const cfg=getKitConfig(production)!;
 const wrongHash=new Uint8Array(PDF_SIZE);wrongHash.set(Buffer.from("%PDF-"));
 const fetcher=vi.fn().mockResolvedValueOnce(new Response(wrongHash)).mockResolvedValueOnce(new Response("bad")).mockResolvedValueOnce(new Response("bad"));
 vi.stubGlobal("fetch",fetcher);
 expect(await privatePdf(cfg)).toBeNull();expect(await privatePdf(cfg)).toBeNull();expect(await privatePdf(getKitConfig(env)!)).toBeNull();
 expect(fetcher.mock.calls[0][0]).toBe("https://vdmpcrgpvjeuozbalbpt.supabase.co/storage/v1/object/authenticated/goeast-kit-preview-20261231/GoEast_China_Airport_Rail_Backup_Kit_v1.pdf");
 expect(fetcher.mock.calls[0][1]).toMatchObject({cache:"no-store",redirect:"error",headers:{Authorization:"Bearer fixture-service-role",apikey:"fixture-service-role"}});
 expect(fetcher.mock.calls[2][1].headers).toBeUndefined();
});
