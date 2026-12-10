// Loopback-only QA transport. It is not an application route, payment adapter, or a durable store.
import { createServer } from "node:http";
import { randomBytes,randomUUID,timingSafeEqual } from "node:crypto";
import { submit,review,accept,deliver } from "../../lib/itinerary-pilot/flow.mjs";

const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
const json=(res,status,value)=>{res.writeHead(status,{...headers,"Content-Type":"application/json"});res.end(JSON.stringify(value));};
const key=()=>randomBytes(32).toString("hex");
function match(actual,expected) {
 const a=Buffer.from(actual??"");
 const b=Buffer.from("Bearer "+expected);
 return a.length===b.length&&timingSafeEqual(a,b);
}
async function body(req){
 if(req.headers["content-type"]!=="application/json")throw Error("Invalid content type");
 let size=0;
 const chunks=[];
 for await(const chunk of req){size+=chunk.length;if(size>256_000)throw Error("Request body too large");chunks.push(chunk);}
 return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
export async function startPilot({today,now}) {
 const operator=key(), rows=new Map();
 const server=createServer(async(req,res)=>{
  try{
   if(!/^127\.0\.0\.1:\d+$/.test(req.headers.host??"")||req.headers.origin)return json(res,403,{error:"Loopback test only"});
   if(req.url==="/requests"&&req.method==="POST"){
    const id=randomUUID(),access=key();
    rows.set(id,{access,work:submit(await body(req),{id,today})});
    return json(res,201,{id,access,state:"submitted"});
   }
   const m=/^\/requests\/([a-f0-9-]{36})(?:\/(review|accept|download))?$/.exec(req.url??"");
   const row=m&&rows.get(m[1]);const op=m?.[2];
   if(!row||!match(req.headers.authorization,op==="review"?operator:row.access))return json(res,404,{error:"Request unavailable"});
   if(op==="review"&&req.method==="POST"){
    row.work=review(row.work,await body(req),{today,now:now()});
    return json(res,200,{state:row.work.state});
   }
   if(!op&&req.method==="GET"){
    const {state,reason,quote,brief}=row.work;
    return json(res,200,{state,reason,...(quote?{offer:{cents:quote.cents,deliveryBy:quote.deliveryBy,start:brief.start,end:brief.end,cities:quote.draft.stays.map(s=>s.city),payment:"simulation_only"}}:{})});
   }
   if(op==="accept"&&req.method==="POST"){
    await body(req);
    if(row.work.state!=="quote_ready")return json(res,409,{error:"No eligible quote"});
    row.work=accept(row.work,{acknowledged:true,now:now()});
    return json(res,200,{state:row.work.state,payment:"not_charged"});
   }
   if(op==="download"&&req.method==="GET"){
    if(row.work.state!=="accepted_preview")return json(res,409,{error:"No accepted preview quote"});
    const result=await deliver(row.work,{today});
    res.writeHead(200,{...headers,"Content-Type":"application/pdf","Content-Disposition":'attachment; filename="goeast-itinerary-validation.pdf"'});
    return res.end(result.pdf);
   }
   return json(res,405,{error:"Invalid action"});
  }catch{
   if(!res.headersSent)json(res,422,{error:"Invalid request or review"});
   else res.end();
  }
 });
 await new Promise((resolve,reject)=>server.once("error",reject).listen(0,"127.0.0.1",resolve));
 return {base:"http://127.0.0.1:"+server.address().port,operator,close:()=>new Promise(r=>server.close(r))};
}
