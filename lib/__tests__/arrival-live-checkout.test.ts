import {expect,it,vi} from "vitest";
import {createLiveAutomaticCheckout} from "../arrival-live-checkout.mjs";
const id="10000000-0000-4000-8000-000000000001", owner="10000000-0000-4000-8000-000000000002";
const cfg={mode:"live",origin:"https://www.goeast.ai",product:"prod_LegacyFixture"};
const row={id,product:"prod_AutomaticFixture",version:1,checkout_id:null,checkout_url:null};
const pending={id:"ch_local",mode:"prod",product:row.product,status:"pending",request_id:id,
  metadata:{offer_id:"china_arrival_auto_v1",order_id:id,trip_version:"1",arrival_environment:"live"},
  success_url:cfg.origin+"/shanghai-arrival-check/order?id="+id,checkout_url:"https://checkout.creem.io/ch_local"};
const setup=()=>({cfg,owner,orderId:id,acceptedQuote:true,reserve:vi.fn(async():Promise<any>=>row),
  merchant:vi.fn(async()=>pending),bind:vi.fn(async()=>true)});
it("requires the verified stored quote and exact product before an independent merchant checkout is saved",async()=>{
  const x=setup();
  expect(await createLiveAutomaticCheckout(x)).toEqual({state:"checkout",url:pending.checkout_url});
  expect(x.reserve).toHaveBeenCalledWith(owner,id);
  expect(x.merchant).toHaveBeenCalledWith(expect.objectContaining({product_id:row.product,request_id:id,metadata:pending.metadata}));
  expect(x.bind).toHaveBeenCalledWith(owner,id,pending.id,pending.checkout_url);
});
it("does not open legacy, unauthenticated, unconfirmed or unreserved checkout",async()=>{
  for(const patch of [{acceptedQuote:false},{owner:""},{cfg:{...cfg,mode:"test"}}]){
    const x=setup();
    expect(await createLiveAutomaticCheckout({...x,...patch})).toEqual({state:"closed"});
    expect(x.reserve).not.toHaveBeenCalled();
    expect(x.merchant).not.toHaveBeenCalled();
  }
  const x=setup();x.reserve.mockResolvedValueOnce({...row,product:cfg.product}).mockResolvedValueOnce(null);
  expect(await createLiveAutomaticCheckout(x)).toEqual({state:"closed"});
  expect(await createLiveAutomaticCheckout(x)).toEqual({state:"closed"});
  expect(x.merchant).not.toHaveBeenCalled();
});
it("returns a bound URL on repeat, but does not retry an ambiguous vendor call",async()=>{
  const x=setup();x.reserve.mockResolvedValueOnce({...row,checkout_id:pending.id,checkout_url:pending.checkout_url});
  expect(await createLiveAutomaticCheckout(x)).toEqual({state:"checkout",url:pending.checkout_url});
  expect(x.merchant).not.toHaveBeenCalled();
  x.merchant.mockRejectedValueOnce(Error("timeout"));
  expect(await createLiveAutomaticCheckout(x)).toEqual({state:"pending_confirmation"});
  x.reserve.mockResolvedValueOnce(null);
  expect(await createLiveAutomaticCheckout(x)).toEqual({state:"closed"});
  expect(x.merchant).toHaveBeenCalledTimes(1);
});
