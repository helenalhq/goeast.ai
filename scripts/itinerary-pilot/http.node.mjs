import test from "node:test";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
import { startPilot } from "./server.mjs";
import { cases, today } from "./fixtures.mjs";

test("ten requests cross the intake HTTP boundary and only eight approved ones download",async()=>{
 const {base,close,operator}=await startPilot({today,now:()=>today+"T12:05:00Z"});
 const call=(path,payload,token)=>fetch(base+path,{
  method:payload===undefined?"GET":"POST",headers:{...(token?{Authorization:"Bearer "+token}:{}),...(payload===undefined?{}:{"content-type":"application/json"})},body:payload===undefined?undefined:JSON.stringify(payload)
 });
 try{
  let delivered=0;
  for(const fixture of cases){
   const ins=await call("/requests",fixture.brief);
   assert.equal(ins.status,201);
   const {id,access}=await ins.json(), path="/requests/"+id;
   assert.equal((await call(path,undefined,"wrong")).status,404);
   assert.equal((await call(path+"/review",fixture.decision,access)).status,404);
   assert.equal((await call(path+"/download",undefined,access)).status,409);
   assert.equal((await call(path+"/review",fixture.decision,operator)).status,200);
   const open=await call(path,undefined,access);
   assert.ok(!JSON.stringify(await open.json()).includes("checkedOn"),"preview quote shows scope, not internal draft");
   if(fixture.decision.kind==="quote"){
    assert.equal((await call(path+"/accept",{},access)).status,200);
    const result=await call(path+"/download",undefined,access);
    assert.equal(result.status,200);
    assert.equal(result.headers.get("content-type"),"application/pdf");
    assert.ok((await PDFDocument.load(await result.arrayBuffer())).getPageCount()>0);
    assert.equal((await call(path+"/download",undefined,"wrong")).status,404);
    delivered++;
   }else{
    assert.equal((await call(path+"/accept",{},access)).status,409);
    assert.equal((await call(path+"/download",undefined,access)).status,409);
   }
  }
  assert.equal(delivered,8);
 }finally{await close();}
});
