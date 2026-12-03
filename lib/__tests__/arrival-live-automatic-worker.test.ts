import {expect,it,vi} from "vitest";
import {buildLiveDeliveryBinding,runLiveAutomaticDelivery} from "../arrival-live-automatic-worker.mjs";
const evidence={airport:"CAN",date:"2030-08-01",flight:"SQ850",localTime:"12:10",terminal:"T2",
  flightCheckedAt:"2030-07-31T03:00:00.000Z",expiresAt:"2030-07-31T03:30:00.000Z"};
const registry={version:"private-reviewed",entries:[]};
const id="10000000-0000-4000-8000-000000000001",lease="10000000-0000-4000-8000-000000000002";
const trip={airport:"CAN",date:"2030-08-01",flight:"SQ850",hotel:"Specific branch",preferences:[]};
const verified={hotel:"Specific branch",terminal:"T2",localTime:"12:10",automaticDelivery:buildLiveDeliveryBinding(evidence,registry)};
const item={id,lease,trip,verified,version:1,paid_at:new Date("2030-07-31T03:01:00Z"),
  quote_expires:new Date("2030-07-31T03:05:00Z"),due_at:new Date("2030-07-31T03:20:00Z")};
const now=()=>new Date("2030-07-31T03:06:00Z");
it("fails closed on stale, altered or mismatching evidence before rendering",async()=>{
  const render=vi.fn(),finish=vi.fn();
  for(const job of [{...item,trip:{...trip,flight:"SQ851"}},{...item,paid_at:new Date("2030-07-31T03:07:00Z")},
    {...item,verified:{...verified,automaticDelivery:{...verified.automaticDelivery,evidence:{...evidence,localTime:"13:00"}}}}]){
    expect(await runLiveAutomaticDelivery({claim:async()=>job,finish,render,registry,now})).toBe("held");
  }
  expect(render).not.toHaveBeenCalled();expect(finish).not.toHaveBeenCalled();
});
