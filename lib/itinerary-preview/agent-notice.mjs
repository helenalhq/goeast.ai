// One explicitly approved Preview QA order. Never allow a caller-supplied recipient.
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const token=/^qa1\.[a-f0-9]{64}$/;
export function createAgentNotice({order,key,fetcher=fetch}){
 if(typeof order!=="string"||!uuid.test(order)||typeof key!=="string"||!/^re_[A-Za-z0-9_-]{10,}$/.test(key))return null;
 return {
  canSend:id=>id===order,
  async send({id,grant}){
   if(id!==order||typeof grant!=="string"||!token.test(grant))throw Error("Preview notice scope did not match.");
   const response=await fetcher("https://api.resend.com/emails",{
    method:"POST",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(7000),
    headers:{authorization:"Bearer "+key,"content-type":"application/json","Idempotency-Key":"goeast-itinerary-preview-"+id},
    body:JSON.stringify({from:"goeast@chinamed.cc",to:["pcliu.fd@gmail.com"],
     subject:"[GoEast Itinerary Preview] Paid "+id,
     text:"这是 GoEast Preview 的测试付款，未实际扣款。仅供 Emma 接单联测。订单号："+id+"。本单临时授权："+grant+"。"}),
   });
   if(!response.ok)throw Error("Internal Preview notice was not accepted.");
   const data=await response.json();
   if(!data?.id||typeof data.id!=="string")throw Error("Internal Preview notice has no receipt.");
   return {id:data.id};
  },
 };
}

// Used only in the production-scoped runtime with an approved internal
// recipient. No buyer itinerary, address or customer recipient enters notice.
export function createLiveNotice({key,fetcher=fetch}){
 if(typeof key!=="string"||!/^re_[A-Za-z0-9_-]{10,}$/.test(key))return null;
 async function dispatch(id,phase,subject,text){
  const r=await fetcher("https://api.resend.com/emails",{method:"POST",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(7000),
   headers:{authorization:"Bearer "+key,"content-type":"application/json","Idempotency-Key":"goeast-itinerary-live-"+phase+"-"+id},
   body:JSON.stringify({from:"goeast@chinamed.cc",to:["pcliu.fd@gmail.com"],subject,text})});
  if(!r.ok)throw Error("Order notice unavailable.");
  const out=await r.json();
  if(typeof out?.id!=="string"||!out.id)throw Error("Notice receipt missing.");
  return {id:out.id};
 }
 return {
  canSend:id=>typeof id==="string"&&uuid.test(id),
  async sendIntake({id,grant}){
   if(typeof id!=="string"||!uuid.test(id)||typeof grant!=="string"||!/^iq1\.[a-f0-9]{64}$/.test(grant))
    throw Error("Incorrect Live intake scope.");
   return dispatch(id,"request","[GoEast Itinerary Review] Request "+id,
     "A new GoEast itinerary request "+id+" is waiting for scope review. No payment has been taken. Internal review grant: "+grant+".");
  },
  async send({id,grant}){
   if(typeof id!=="string"||!uuid.test(id)||typeof grant!=="string"||!/^li1\.[a-f0-9]{64}$/.test(grant))
    throw Error("Incorrect Live notice scope.");
   return dispatch(id,"paid","[GoEast Itinerary Review] Paid "+id,
     "GoEast verified a payment for itinerary order "+id+". For internal fulfillment only. Order grant: "+grant+".");
  }
 };
}
