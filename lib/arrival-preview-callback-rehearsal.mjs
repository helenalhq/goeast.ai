import {allowAutomaticPreview,ARRIVAL_AUTO_PREVIEW_ORIGIN} from "./arrival-auto-preview-http.mjs";
import {isSyntheticArrivalTestTrip} from "./arrival-auto-test-fixture.mjs";
import {isId,providerId} from "./arrival-order-binding.mjs";

const testSku="prod_6mUIh9LkfcmjyuSLmfByO";
const maxHoldMs=20*60_000;
const strictUtc=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
function timestamp(value){
  if(!strictUtc.test(value))return NaN;
  const time=Date.parse(value);
  return Number.isFinite(time)&&new Date(time).toISOString()===value.replace("Z",".000Z")?time:NaN;
}

/** Use only after the payment callback signature and order bindings are checked.
 * Returns false by default. A deferred callback must return retryable 503, not acknowledge payment. */
export function holdPreviewPaymentCallback({cfg,row,url,env,checkoutId,now=Date.now()}){
  if(!allowAutomaticPreview(env)||env.ARRIVAL_AUTO_PREVIEW_SETTLEMENT!=="yes"||
     cfg.mode!=="test"||cfg.origin!==ARRIVAL_AUTO_PREVIEW_ORIGIN||cfg.product!==testSku||
     url.origin!==ARRIVAL_AUTO_PREVIEW_ORIGIN||url.pathname!=="/api/webhooks/creem-arrival-test"||url.search||
     !isId(cfg.testBuyer)||row.owner_id!==cfg.testBuyer||row.product!==testSku||row.state!=="quoted"||
     row.checkout_id!==checkoutId||!providerId(checkoutId,"ch_")||
     !isSyntheticArrivalTestTrip(row.trip,row.verified?.terminal))return false;
  const arm=env.ARRIVAL_PREVIEW_CALLBACK_REHEARSAL?.split("@");
  if(arm?.length!==3||!isId(arm[0])||arm[0]!==row.id)return false;
  const start=timestamp(arm[1]),end=timestamp(arm[2]);
  return end>start&&end-start<=maxHoldMs&&now>=start&&now<end;
}
