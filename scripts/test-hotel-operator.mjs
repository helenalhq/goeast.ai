import test from "node:test";
import assert from "node:assert/strict";
import {operatorRequest} from "./hotel-operator.mjs";
const id="516cffbf-05ec-491c-a8a3-20ed2c95e431";
const token="t".repeat(40);
const url="https://preview.goeast.ai/api/travel-cards/hotel";
const reply=(payload,status=200)=>Response.json(payload,{status});

test("matches one paid order and never sends browser cookies or follows redirects",async()=>{
 const result=await operatorRequest({action:"status",id,token,fetcher:async(target,req)=>{
   assert.equal(String(target),url+"?view=operator&id="+id);
   assert.equal(req.headers.authorization,"Bearer "+token);
   assert.equal(req.headers.cookie,undefined);
   assert.equal(req.redirect,"error");
   assert.equal(req.method,"GET");
   return reply({id,state:"claimed",brief:{city:"Beijing"}});
 }});
 assert.equal(result.state,"claimed");
});

test("publish uses one write and checks the same order after it",async()=>{
 const calls=[];
 const result=await operatorRequest({action:"publish",id,token,report:{pick:"B"},fetcher:async(target,req)=>{
   calls.push(req.method);
   if(req.method==="POST"){
     assert.equal(String(target),url);
     assert.deepEqual(JSON.parse(req.body),{action:"publish",id,report:{pick:"B"}});
     return reply({id,state:"ready"});
   }
   return reply({id,state:"ready"});
 }});
 assert.equal(result.state,"ready");
 assert.deepEqual(calls,["POST","GET"]);
});

test("bad identity, short token or invalid report fails before sending anything",async()=>{
 const blocked=async()=>{throw Error("must not reach network");};
 await assert.rejects(operatorRequest({action:"claim",id:"not-a-uuid",token,fetcher:blocked}),/order ID/);
 await assert.rejects(operatorRequest({action:"claim",id,token:"short",fetcher:blocked}),/credential/);
 await assert.rejects(operatorRequest({action:"publish",id,token,report:[],fetcher:blocked}),/report object/);
});

test("ambiguous network errors never cause a second write or expose response contents",async()=>{
 let count=0;
 await assert.rejects(operatorRequest({action:"claim",id,token,fetcher:async()=>{count++;throw Error("untrusted text secret");}}),error=>!error.message.includes("secret")&&error.message.includes("status"));
 assert.equal(count,1);
 await assert.rejects(operatorRequest({action:"status",id,token,fetcher:async()=>reply({id:"wrong",state:"ready"})}),/did not match/);
 await assert.rejects(operatorRequest({action:"status",id,token,fetcher:async()=>reply({error:"untrusted text"},403)}),/HTTP 403/);
});

test("production uses its fixed distinct origin only when explicitly selected",async()=>{
 let calls=[];
 await operatorRequest({action:"status",id,token,target:"live",fetcher:async(target,req)=>{
   calls.push(String(target));
   assert.equal(req.redirect,"error");
   return reply({id,state:"queued"});
 }});
 assert.equal(calls.length,1);
 assert.match(calls[0],/^https:\/\/www\.goeast\.ai\/api\/travel-cards\/hotel\?view=operator/);
 await assert.rejects(operatorRequest({action:"status",id,token,target:"https://unknown.example",fetcher:async()=>{throw Error("must not be called");}}),/operator target/);
});
