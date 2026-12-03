import {checkoutMetadata,isId,LIVE_AUTOMATIC_OFFER,providerId,returnUrl,verifyCheckout} from "./arrival-order-binding.mjs";

const closed={state:"closed"}, waiting={state:"pending_confirmation"};
/** Server-only checkout adapter. The buyer can supply only orderId and acceptance.
 * @param {{cfg:{mode:string,origin:string,product:string},owner:string,orderId:string,acceptedQuote:boolean,
 * reserve:(owner:string,id:string)=>Promise<any>,merchant:(payload:any)=>Promise<any>,
 * bind:(owner:string,id:string,checkoutId:string,url:string)=>Promise<boolean>}} options
 */
export async function createLiveAutomaticCheckout({cfg,owner,orderId,acceptedQuote,reserve,merchant,bind}){
  if(cfg.mode!=="live"||cfg.origin!=="https://www.goeast.ai"||!isId(owner)||!isId(orderId)||acceptedQuote!==true)return closed;
  const row=await reserve(owner,orderId);
  if(!row||row.id!==orderId||row.version!==1||!providerId(row.product,"prod_")||row.product===cfg.product)return closed;
  if(row.checkout_pending===true)return waiting;
  const scoped={...cfg,product:row.product,offer:LIVE_AUTOMATIC_OFFER};
  const metadata=checkoutMetadata(row,scoped), success_url=returnUrl(row,scoped);
  if(row.checkout_id){
    const saved=verifyCheckout(row,{id:row.checkout_id,checkout_url:row.checkout_url,mode:"prod",status:"pending",
      product:row.product,metadata,success_url},scoped);
    return saved?{state:"checkout",url:saved.url}:waiting;
  }
  try{
    const reply=await merchant({product_id:row.product,request_id:row.id,units:1,metadata,success_url});
    const result=verifyCheckout(row,reply,scoped);
    if(!result||!await bind(owner,row.id,result.id,result.url))return waiting;
    return {state:"checkout",url:result.url};
  }catch{return waiting;}
}

export function liveAutomaticCheckoutStore(transaction){
  return {
    reserve:(owner,id)=>transaction(async c=>(await c.query("select arrival_orders.reserve_live_automatic_checkout($1,$2) as quote",[owner,id])).rows[0]?.quote??null),
    bind:(owner,id,checkoutId,url)=>transaction(async c=>(await c.query("select arrival_orders.bind_live_automatic_checkout($1,$2,$3,$4) as visible",[owner,id,checkoutId,url])).rows[0]?.visible===true)
  };
}
