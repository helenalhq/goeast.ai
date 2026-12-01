import {expect,it,vi} from "vitest";
import {createFlightByteLookup} from "../arrival-flightbyte-adapter.mjs";
import {selectFlightEvidence} from "../arrival-provider-policy.mjs";

const q={flight:"NH967",airport:"PVG",arrivalDate:"2026-12-02"};
const now=new Date("2026-12-01T22:00:00Z");
const sample={
  flightKey:"NH967:2026-12-01@HND-PVG",carrier:{iata:"NH"},operatedBy:null,
  departure:{airport:{iata:"HND"}},
  arrival:{airport:{iata:"PVG"},terminal:"2",times:{scheduledGate:{utc:"2026-12-01T17:15:00.000Z"}}},
  status:{phase:"scheduled",cancelled:false,diverted:false},fetchedAt:"2026-12-01T21:59:00.000Z",alternates:[]
};
const response=(code:number,data?:object)=>new Response(data?JSON.stringify(data):null,{status:code});
const candidate=(rows:Array<null|object>)=>{
  const fetcher=vi.fn().mockImplementation(()=>Promise.resolve(rows[call++] ? response(200,rows[call-1]!) : response(404)));
  let call=0;
  const reserve=vi.fn().mockResolvedValue(true);
  return {fetcher,reserve,run:createFlightByteLookup({key:"test-only",clock:()=>now,fetcher,reserve})};
};
it("checks the two departure dates, matches China-local arrival, and enters the existing decision policy",async()=>{
  const a=candidate([null,sample]);
  const outcome=await selectFlightEvidence(q,{now,primary:a.run});
  expect(outcome).toMatchObject({kind:"verified",flight:{localTime:"01:15",terminal:"T2",origin:"HND",operatingFlight:"NH967"}});
  expect(a.fetcher.mock.calls.map(([url])=>String(url))).toEqual([
    "https://api.flightbyte.dev/v1/flights/NH/967/2026-12-02?destination=PVG&refresh=true",
    "https://api.flightbyte.dev/v1/flights/NH/967/2026-12-01?destination=PVG&refresh=true"]);
  expect(a.reserve).toHaveBeenCalledTimes(2);
});
it("makes no request without an allocated lookup; stops without retry on HTTP 429",async()=>{
  const fetcher=vi.fn().mockResolvedValue(response(429));
  for(const reserve of [undefined,async()=>false]){
    expect(await createFlightByteLookup({key:"test-only",fetcher,reserve})(q)).toMatchObject({kind:"hold"});
  }
  expect(fetcher).not.toHaveBeenCalled();
  expect(await createFlightByteLookup({key:"test-only",fetcher,reserve:async()=>true})(q)).toMatchObject({kind:"hold"});
  expect(fetcher).toHaveBeenCalledTimes(1);
});
it.each([
  [{status:{phase:"scheduled",cancelled:true,diverted:false}},"cancelled"],
  [{arrival:{...sample.arrival,terminal:null}},"terminal_missing"],
  [{fetchedAt:"2026-12-01T21:30:00.000Z"},"source_unverified"],
  [{operatedBy:{iata:"CA"}},"source_unverified"],
  [{alternates:[{selected:false}]},"source_unverified"],
])("blocks unsafe evidence instead of guessing (%s)",async(patch,reason)=>{
  const a=candidate([null,{...sample,...patch}]);
  expect(await a.run(q)).toEqual({kind:"hold",reason});
});
it("blocks two different physical legs arriving on the same China-local date",async()=>{
  const another={...sample,flightKey:"NH967:2026-12-02@HND-PVG",
    arrival:{...sample.arrival,times:{scheduledGate:{utc:"2026-12-02T12:00:00.000Z"}}}};
  expect(await candidate([another,sample]).run(q)).toEqual({kind:"hold",reason:"conflict"});
});

it("uses separately verified single-terminal topology for a missing PKX terminal, not for PEK or a conflicting value",async()=>{
  const pkx={flight:"SQ810",airport:"PKX",arrivalDate:"2026-12-02"};
  const row={...sample,flightKey:"SQ810:2026-12-02@SIN-PKX",carrier:{iata:"SQ"},departure:{airport:{iata:"SIN"}},
    arrival:{...sample.arrival,airport:{iata:"PKX"},terminal:null}};
  const result=await candidate([row,null]).run(pkx);
  expect(result).toMatchObject({kind:"verified",flight:{terminal:"Main terminal",terminalEvidence:{kind:"airport_topology",url:expect.stringContaining("caac.gov.cn")}}});
  for(const terminal of ["T2","unknown",1]){
    expect(await candidate([{...row,arrival:{...row.arrival,terminal}},null]).run(pkx)).toEqual({kind:"hold",reason:"terminal_missing"});
  }
  const pek={...pkx,airport:"PEK"};
  expect(await candidate([{...row,flightKey:"SQ810:2026-12-02@SIN-PEK",arrival:{...row.arrival,airport:{iata:"PEK"}}},null]).run(pek))
    .toEqual({kind:"hold",reason:"terminal_missing"});
  expect(await candidate([{...row,status:{...row.status,cancelled:true}},null]).run(pkx)).toEqual({kind:"hold",reason:"cancelled"});
});
