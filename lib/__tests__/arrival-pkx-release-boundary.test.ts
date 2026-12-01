import {expect,it,vi} from "vitest";
import {createFlightByteLookup} from "../arrival-flightbyte-adapter.mjs";
import {checkPreviewOrderEvidence} from "../arrival-preview-order-evidence.mjs";
import {recognizeTaxiLocation} from "../arrival-public-source-checks.mjs";

// Synthetic provider replay using the published SQ810 winter schedule. It is
// not a vendor response or a current/landed-flight claim. UTC falls on Dec 1
// even though both ends of this exact leg are dated Dec 2 locally.
const query={flight:"SQ810",airport:"PKX",arrivalDate:"2026-12-02"};
const clock=()=>new Date("2026-12-01T15:15:00Z");
const row={
  flightKey:"SQ810:2026-12-02@SIN-PKX",carrier:{iata:"SQ"},operatedBy:null,
  departure:{airport:{iata:"SIN"}},
  arrival:{airport:{iata:"PKX"},terminal:null,times:{scheduledGate:{utc:"2026-12-01T22:35:00Z"}}},
  status:{phase:"scheduled",cancelled:false,diverted:false},alternates:[],fetchedAt:"2026-12-01T15:14:30Z",
};
const lookupReplay=(payload:object)=>createFlightByteLookup({
  key:"only-a-test",
  clock,reserve:async()=>true,
  fetcher:vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json(payload))
    .mockResolvedValueOnce(new Response(null,{status:404})),
});

it("keeps PKX flight topology, taxi location, and permission to start checkout separate",async()=>{
  const lookup=vi.fn(lookupReplay(row));
  expect(await lookup(query)).toMatchObject({kind:"verified",flight:{
    date:"2026-12-02",localTime:"06:35",origin:"SIN",terminal:"Main terminal",
    terminalEvidence:{kind:"airport_topology",name:"CAAC"},
  }});
  expect(recognizeTaxiLocation("PKX","Main terminal",
    "航站楼一层车道边乘坐出租车，西侧和东侧区域为北京方向候车区，中间为河北方向候车区。"))
    .toMatchObject({listedHours:null});
  lookup.mockClear();
  expect(await checkPreviewOrderEvidence({
    airport:"PKX",flight:"SQ810",date:"2026-12-02",hotel:"北京大兴国际机场希尔顿花园酒店",
  },{clock,lookup})).toEqual({state:"hold",reason:"airport_unverified",checkoutAllowed:false});
  expect(lookup).not.toHaveBeenCalled();
});

it("does not use terminal topology to turn a landed or past-arrival row into a prospective itinerary",async()=>{
  const payload={...row,status:{...row.status,phase:"arrived"},
    arrival:{...row.arrival,times:{...row.arrival.times,actualGate:{utc:"2026-12-01T22:34:00Z"}}}};
  expect(await lookupReplay(payload)(query)).toEqual({kind:"hold",reason:"source_unverified"});
  const wrongDay={...row,arrival:{...row.arrival,times:{scheduledGate:{utc:"2026-11-30T22:35:00Z"}}}};
  expect(await lookupReplay(wrongDay)(query)).toEqual({kind:"hold",reason:"not_found"});
});
