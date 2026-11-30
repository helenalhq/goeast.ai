import { allowAutomaticPreview } from "./arrival-auto-preview-http.mjs";

export const PREVIEW_CREEM_TEST_SKU="prod_6mUIh9LkfcmjyuSLmfByO";
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;

// Invoke only inside the transaction that verifies settlement and transitions the order.
export async function armArrivalTestSettlement(client,cfg,env=process.env){
  if(process.env.VERCEL_ENV==="production"||!allowAutomaticPreview(env)||
     env.ARRIVAL_AUTO_PREVIEW_SETTLEMENT!=="yes"||cfg.mode!=="test"||
     cfg.origin!==env.ARRIVAL_ORDERS_ORIGIN||cfg.product!==PREVIEW_CREEM_TEST_SKU||
     !uuid.test(cfg.testBuyer)) return false;
  await client.query("select pg_catalog.set_config('arrival_auto_preview.qa_buyer', $1, true)",[cfg.testBuyer]);
  return true;
}
