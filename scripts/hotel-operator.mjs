#!/usr/bin/env node
import {readFile, stat} from "node:fs/promises";
import {pathToFileURL} from "node:url";

const previewEndpoint = "https://preview.goeast.ai/api/travel-cards/hotel";
const liveEndpoint = "https://www.goeast.ai/api/travel-cards/hotel";
const orderId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const states = new Set(["queued","claimed","ready"]);
const tokenShape = /^[!-~]{32,256}$/;

export async function operatorRequest({action,id,token,report,target="preview",fetcher=fetch}){
 if(target!=="preview"&&target!=="live")throw Error("Unknown operator target.");
 const endpoint=target==="live"?liveEndpoint:previewEndpoint;
 if(!["status","claim","publish"].includes(action))throw Error("Use status, claim, or publish.");
 if(typeof id!=="string"||!orderId.test(id))throw Error("An exact order ID is required.");
 if(typeof token!=="string"||!tokenShape.test(token))throw Error("A valid operator credential in the environment is required.");
 if(action==="publish"&&(!report||typeof report!=="object"||Array.isArray(report)))throw Error("A report object is required.");
 const headers={authorization:"Bearer "+token,"cache-control":"no-store"};
 function matches(v,expected){
  if(v?.id?.toLowerCase?.()!==id.toLowerCase()||!states.has(v?.state)||(expected&&v.state!==expected))
   throw Error("Response did not match the requested order or state; inspect status before retrying.");
  return v;
 }
 async function call(method,url,body){
  let response;
  try {
   response=await fetcher(url,{method,redirect:"error",cache:"no-store",credentials:"omit",
    headers:body?{...headers,"content-type":"application/json"}:headers,
    body,signal:AbortSignal.timeout(12_000)});
  } catch {
   throw Error("No confirmed response. Use status to check this same order before retrying.");
  }
  if(!response.ok)throw Error("Operator endpoint returned HTTP "+response.status+". No success was confirmed.");
  try{return await response.json();}
  catch{throw Error("Unexpected response. Use status to check this same order before retrying.");}
 }
 const url=new URL(endpoint);
 url.searchParams.set("view","operator");
 url.searchParams.set("id",id);
 if(action==="status")return matches(await call("GET",url));
 const payload=JSON.stringify(action==="publish"?{action,id,report}:{action,id});
 if(Buffer.byteLength(payload,"utf8")>16_384)throw Error("Report exceeds the allowed size.");
 const intended=action==="publish"?"ready":"claimed";
 const result=matches(await call("POST",endpoint,payload),intended);
 if(action==="claim")return result;
 return {id:result.id,state:matches(await call("GET",url),"ready").state};
}

async function main(argv){
 const live=argv[0]==="--live";
 const [action,id,file,...extra]=live?argv.slice(1):argv;
 if(extra.length||!["status","claim","publish"].includes(action)||!id||((action==="publish")!==Boolean(file)))
  throw Error("Usage: node scripts/hotel-operator.mjs [--live] status|claim ORDER_ID; or publish ORDER_ID REPORT_JSON_FILE.");
 let report;
 if(file){
  try{
   const info=await stat(file);
   if(!info.isFile()||info.size>16_000)throw Error();
   report=JSON.parse(await readFile(file,"utf8"));
  }catch{throw Error("The report file must be a readable JSON file under 16 KB.");}
 }
 const result=await operatorRequest({action,id,report,target:live?"live":"preview",token:live?process.env.HOTEL_LIVE_OPERATOR_TOKEN:process.env.ARRIVAL_ORDERS_OPERATOR_TOKEN});
 process.stdout.write(JSON.stringify(result,null,2)+"\n");
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 main(process.argv.slice(2)).catch(error=>{console.error(error.message);process.exitCode=1;});
}
