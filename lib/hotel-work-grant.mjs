import {createHmac,timingSafeEqual} from "node:crypto";
import {isId,providerId} from "./arrival-order-binding.mjs";

const workPeriod=12*60*60*1000;
const maxClockSkew=60_000;
const tokenPattern=/^gh1\.([A-Za-z0-9_-]{40,195})\.([A-Za-z0-9_-]{43})$/;
const scopeKey=k=>typeof k==="string"&&/^[-_A-Za-z0-9]{32,256}$/.test(k);
const mac=(encoded,key)=>createHmac("sha256",key).update("goeast/live/hotel/work/grant/v1\0").update(encoded).digest();

// A private operation capability for one verified, payable request. Never a
// global operator credential; no link, cookie, buyer identity or payment data.
export function issueHotelWorkGrant({id,checkoutId,paidAt},key,now=Date.now()){
 if(!isId(id)||!providerId(checkoutId,"ch_")||!scopeKey(key)||!Number.isSafeInteger(now))return null;
 const paid=typeof paidAt==="string"?Date.parse(paidAt):paidAt instanceof Date?+paidAt:NaN;
 if(!Number.isSafeInteger(paid)||paid>now+maxClockSkew||paid+workPeriod<=now)return null;
 const encoded=Buffer.from(JSON.stringify([id,checkoutId,paid+workPeriod])).toString("base64url");
 const token="gh1."+encoded+"."+mac(encoded,key).toString("base64url");
 return tokenPattern.test(token)?token:null;
}
export function verifyHotelWorkGrant(token,id,key,now=Date.now()){
 const m=typeof token==="string"?tokenPattern.exec(token):null;
 if(!m||!isId(id)||!scopeKey(key)||!Number.isSafeInteger(now))return null;
 const value=Buffer.from(m[2],"base64url"), expected=mac(m[1],key);
 if(value.length!==expected.length||value.toString("base64url")!==m[2]||!timingSafeEqual(value,expected))return null;
 try{
  const payload=Buffer.from(m[1],"base64url");
  if(payload.toString("base64url")!==m[1])return null;
  const p=JSON.parse(payload.toString("utf8"));
  if(!Array.isArray(p)||p.length!==3||p[0]!==id||!providerId(p[1],"ch_")||
    !Number.isSafeInteger(p[2])||p[2]<=now||p[2]>now+workPeriod+maxClockSkew)return null;
  return {checkout:p[1]};
 }catch{return null;}
}
