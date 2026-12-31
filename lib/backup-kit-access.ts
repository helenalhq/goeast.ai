import {createHmac,randomBytes,timingSafeEqual,createHash} from "node:crypto";
export const PATH="/china-airport-rail-backup-kit";
export const PRICE=599;
export type KitMode="test"|"prod";
const LIVE_ORIGIN="https://www.goeast.ai";
const STORAGE_ORIGIN="https://vdmpcrgpvjeuozbalbpt.supabase.co";
// Existing private object is the durable paid artifact; do not remove it during Preview cleanup.
const PDF_OBJECT="goeast-kit-preview-20261231/GoEast_China_Airport_Rail_Backup_Kit_v1.pdf";
const LIVE_PDF_URL=STORAGE_ORIGIN+"/storage/v1/object/authenticated/"+PDF_OBJECT;
export const SESSION_SECONDS=24*60*60;
export const PDF_SHA="9d3f017c1aa62a612b22144ca3f381362185293258db1219f747cc9fdc9502ec";
export const PDF_SIZE=1340530;
export type Session={checkoutId:string;requestId:string;expires:number};
export const checkoutIdValid=(v:unknown):v is string=>typeof v==="string"&&/^ch_[A-Za-z0-9]{1,100}$/.test(v);
export const cookieName=(id:string)=>"__Secure-goeast-kit-"+id;
export const newRequestId=()=>"gk_"+randomBytes(32).toString("hex");
const rec=(v:unknown):Record<string,unknown>=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:{};
const idOf=(v:unknown)=>typeof v==="string"?v:rec(v).id;
const mac=(s:string,key:Buffer)=>createHmac("sha256",key).update("GoEast kit v1:"+s).digest();
export function signSession(s:Session,key:Buffer){const b=Buffer.from(JSON.stringify(s)).toString("base64url");return b+"."+mac(b,key).toString("base64url");}
export function readSession(token:string|undefined,key:Buffer,id:string,now=Date.now()):Session|null{
 if(!token||token.length>600||!checkoutIdValid(id))return null;
 const parts=token.split(".");if(parts.length!==2||!parts.every(v=>/^[A-Za-z0-9_-]+$/.test(v)))return null;
 try{const [body,sig]=parts;const expected=mac(body,key),actual=Buffer.from(sig,"base64url");if(actual.length!==expected.length||!timingSafeEqual(actual,expected))return null;
 const s=rec(JSON.parse(Buffer.from(body,"base64url").toString("utf8")));
 if(s.checkoutId!==id||typeof s.requestId!=="string"||!/^gk_[a-f0-9]{64}$/.test(s.requestId)||typeof s.expires!=="number"||!Number.isSafeInteger(s.expires)||s.expires<=now||s.expires>now+SESSION_SECONDS*1000)return null;
 return {checkoutId:id,requestId:s.requestId,expires:s.expires};}catch{return null;}
}
const cents=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0;
export function verifyPaid(checkout:unknown,transaction:unknown,s:Session,productId:string,mode:KitMode="test"):boolean{
 const c=rec(checkout),o=rec(c.order),p=rec(c.product),t=rec(transaction),customer=idOf(c.customer);
 return c.id===s.checkoutId&&c.request_id===s.requestId&&c.mode===mode&&c.status==="completed"&&c.units===1
 &&p.id===productId&&p.mode===mode&&p.price===PRICE&&p.currency==="USD"&&p.billing_type==="onetime"
 &&typeof customer==="string"&&/^cust_[A-Za-z0-9]+$/.test(customer)&&o.customer===customer
 &&typeof o.id==="string"&&/^ord_[A-Za-z0-9]+$/.test(o.id)&&o.mode===mode&&o.product===productId&&o.status==="paid"&&o.type==="onetime"&&o.currency==="USD"&&o.sub_total===PRICE
 &&cents(o.amount_due)&&o.amount_due>=PRICE&&cents(o.amount_paid)&&o.amount_paid===o.amount_due
 &&typeof o.transaction==="string"&&/^tran_[A-Za-z0-9]+$/.test(o.transaction)&&t.id===o.transaction&&t.order===o.id&&t.customer===customer&&t.mode===mode&&t.status==="paid"&&t.currency==="USD"
 &&t.type==="payment"&&t.amount_paid===o.amount_paid&&(t.refunded_amount===0||t.refunded_amount===null)&&(!t.refund_status||t.refund_status==="none");
}
export function validOrigin(origin:string|null,fetchSite:string|null,dest:string,allowed:string[]){
 if(!allowed.includes(dest)||!dest.startsWith("https://"))return false;
 return origin===dest?(fetchSite===null||fetchSite==="same-origin"):(origin===null||origin==="null")&&fetchSite==="same-origin";
}
export function checkoutUrl(raw:unknown,productId:string,checkoutId:string,mode:KitMode="test"):string|null{
 if(typeof raw!=="string"||!/^prod_[A-Za-z0-9]{1,100}$/.test(productId)||!checkoutIdValid(checkoutId))return null;
 try{const u=new URL(raw);
  if(u.protocol!=="https:"||u.username||u.password||u.port||u.search||u.hash)return null;
  const creem=["creem.io","www.creem.io"].includes(u.hostname);
  if(mode==="test"&&creem&&u.pathname==="/test/checkout/"+productId+"/"+checkoutId)return u.toString();
  if(mode==="prod"&&((u.hostname==="checkout.creem.io"&&u.pathname==="/"+checkoutId)||(creem&&u.pathname==="/checkout/"+productId+"/"+checkoutId)))return u.toString();
  return null;
 }catch{return null;}
}
export function getKitConfig(env:Readonly<Record<string,string|undefined>>=process.env){
 const validSku=(id:string|undefined):id is string=>!!id&&/^prod_[A-Za-z0-9]{1,100}$/.test(id);
 const validKey=(key:string|undefined):key is string=>!!key&&/^[a-f0-9]{64}$/.test(key);
 if(env.VERCEL_ENV==="production"){
  if(env.VERCEL_GIT_COMMIT_REF!=="main"||env.GOEAST_KIT_LIVE_ENABLED!=="true")return null;
  const apiKey=env.GOEAST_KIT_CREEM_LIVE_KEY,productId=env.GOEAST_KIT_CREEM_LIVE_PRODUCT,rawKey=env.GOEAST_KIT_LIVE_COOKIE_SECRET,storageKey=env.SUPABASE_SERVICE_ROLE_KEY;
  if(!apiKey?.startsWith("creem_")||apiKey.startsWith("creem_test_")||!validSku(productId)||!validKey(rawKey)||!storageKey||env.NEXT_PUBLIC_SUPABASE_URL!==STORAGE_ORIGIN)return null;
  return {mode:"prod" as const,apiKey,productId,key:Buffer.from(rawKey,"hex"),privateUrl:LIVE_PDF_URL,storageKey,origins:[LIVE_ORIGIN]};
 }
 if(env.VERCEL_ENV!=="preview"||env.VERCEL_GIT_COMMIT_REF!=="feat/goeast-guide-first-pdf-kit-20261231")return null;
 const apiKey=env.GOEAST_KIT_CREEM_TEST_KEY,productId=env.GOEAST_KIT_CREEM_TEST_PRODUCT,rawKey=env.GOEAST_KIT_COOKIE_SECRET,privateUrl=env.GOEAST_KIT_PRIVATE_PDF_URL;
 if(!apiKey?.startsWith("creem_test_")||!validSku(productId)||!validKey(rawKey)||!privateUrl)return null;
 try{const url=new URL(privateUrl);if(url.protocol!=="https:"||url.username||url.password||url.port||url.origin!==STORAGE_ORIGIN||url.pathname!=="/storage/v1/object/sign/"+PDF_OBJECT||url.searchParams.getAll("token").length!==1||!url.searchParams.get("token"))return null;}catch{return null;}
 const origins=[env.VERCEL_URL,env.VERCEL_BRANCH_URL].filter((x):x is string=>!!x&&/^[a-z0-9.-]+[.]vercel[.]app$/.test(x)).map(x=>"https://"+x);
 if(!origins.length)return null;
 return {mode:"test" as const,apiKey,productId,key:Buffer.from(rawKey,"hex"),privateUrl,origins};
}
type Config=NonNullable<ReturnType<typeof getKitConfig>>;
export async function creemRequest(config:Config,path:string,body?:Record<string,unknown>){
 try{const r=await fetch((config.mode==="prod"?"https://api.creem.io":"https://test-api.creem.io")+path,{method:body?"POST":"GET",headers:{"x-api-key":config.apiKey,"Content-Type":"application/json"},...(body?{body:JSON.stringify(body)}:{}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)});return r.ok?rec(await r.json()):null;}catch{return null;}
}
export async function verifyPayment(config:Config,s:Session){
 const c=await creemRequest(config,"/v1/checkouts?checkout_id="+encodeURIComponent(s.checkoutId)),t=rec(c?.order).transaction;
 if(!c||c.mode!==config.mode||c.id!==s.checkoutId||c.request_id!==s.requestId||c.status!=="completed"||idOf(c.product)!==config.productId||typeof t!=="string"||!/^tran_[A-Za-z0-9]+$/.test(t))return false;
 const transaction=await creemRequest(config,"/v1/transactions?transaction_id="+encodeURIComponent(t));
 return !!transaction&&verifyPaid(c,transaction,s,config.productId,config.mode);
}
export function liveProductValid(value:unknown,productId:string){
 const p=rec(value);return p.id===productId&&p.mode==="prod"&&p.status==="active"&&p.price===PRICE&&p.currency==="USD"&&p.billing_type==="onetime";
}
export async function privatePdf(config:Config):Promise<Buffer|null>{
 // Never accept a caller-supplied storage destination. Production uses the existing server credential only for this fixed object.
 try{const r=await fetch(config.privateUrl,{...(config.mode==="prod"?{headers:{Authorization:"Bearer "+config.storageKey,apikey:config.storageKey}}:{}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!r.ok||!r.body)return null;
 const declared=r.headers.get("content-length");if(declared!==null&&Number(declared)!==PDF_SIZE)return null;
 const reader=r.body.getReader(),chunks:Uint8Array[]=[];let size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>PDF_SIZE){await reader.cancel();return null;}chunks.push(value);}}finally{reader.releaseLock();}
 const bytes=Buffer.concat(chunks,size);
 return bytes.length===PDF_SIZE&&bytes.subarray(0,5).toString()==="%PDF-"&&createHash("sha256").update(bytes).digest("hex")===PDF_SHA?bytes:null;}catch{return null;}
}
export const privateHeaders={"Cache-Control":"private, no-store, max-age=0","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"};
