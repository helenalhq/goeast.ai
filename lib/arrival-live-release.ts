import { isId } from "./arrival-order-binding.mjs";

type Phase="test"|"live";
type Settings=Readonly<Record<string,string|undefined>>;
export const ARRIVAL_LIVE_SITE="https://www.goeast.ai";
export const ARRIVAL_LIVE_PRODUCT="prod_CQaW8e0RVmSiDN67vbxh6";
export const ARRIVAL_ORDER_PATH="/shanghai-arrival-check/order";
const validMailbox=/^[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

export function arrivalNoticeSettings(mode:Phase,origin:string,v:Settings=process.env){
  const test=mode==="test";
  if(test?origin!=="https://preview.goeast.ai":origin!==ARRIVAL_LIVE_SITE) return null;
  if((test?v.ARRIVAL_ORDERS_TEST_NOTICES:v.ARRIVAL_ORDERS_LIVE_NOTICES)!=="enabled") return null;
  const key=(test?(v.ARRIVAL_ORDERS_TEST_RESEND_KEY??v.RESEND_API_KEY):v.ARRIVAL_ORDERS_LIVE_RESEND_KEY)??"";
  const to=(test?v.ARRIVAL_ORDERS_TEST_NOTICE_TO:v.ARRIVAL_ORDERS_LIVE_NOTICE_TO)??"";
  if(!key.startsWith("re_")||!validMailbox.test(to)) return null;
  return {key,to,prefix:test?"[GoEast Arrival Orders Test]":"[GoEast Arrival Orders]",mode};
}

export function arrivalIntakeOpen(mode:Phase,origin:string,v:Settings=process.env){
  return mode==="test"||(v.ARRIVAL_ORDERS_LIVE_INTAKE==="yes"&&arrivalNoticeSettings(mode,origin,v)!==null);
}

export function cleanArrivalReturn(params:Record<string,string|string[]|undefined>){
  const id=typeof params.id==="string"&&isId(params.id)?params.id:"";
  const unexpected=Object.keys(params).some(k=>k!=="id")||(params.id!==undefined&&!id);
  return {id,redirectTo:unexpected?ARRIVAL_ORDER_PATH+(id?"?id="+id:""):null};
}
