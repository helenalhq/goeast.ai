// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import OrderForm from "../../app/shanghai-arrival-check/order/order-form";
import AutomaticStatus from "../../app/shanghai-arrival-check/order/automatic/status";

const id="a3797201-764b-4fae-902e-0267d22cd96c";
const trip={date:"2026-12-09",flight:"DX118",hotel:"Park Hyatt Shanghai"};
const verified={hotel:trip.hotel,terminal:"T1",localTime:"13:10"};
const result=(state:string)=>Response.json({order:{id,state,trip,verified,subtotal:1290,currency:"USD",
  quote_expires:"2026-12-01T10:00:00Z",due_at:"2026-12-01T12:00:00Z",can_checkout:state==="quoted"}});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});

it("requires explicit itinerary confirmation before starting checkout",async()=>{
  const fetcher=vi.fn(async (_url:string,opts?:RequestInit)=>opts?.method==="POST"
    ?Response.json({error:"Payment unavailable in this test"},{status:503}):result("quoted"));
  vi.stubGlobal("fetch",fetcher);
  render(<OrderForm id={id}/>);
  await screen.findByText("Park Hyatt Shanghai");
  const pay=screen.getByRole("button",{name:"Continue to checkout"}) as HTMLButtonElement;
  expect(pay.disabled).toBe(true);
  fireEvent.click(screen.getByRole("checkbox",{name:/I confirm/}));
  expect(pay.disabled).toBe(false);
  fireEvent.click(pay);
  await screen.findByRole("alert");
  expect(JSON.parse(String(fetcher.mock.calls[1][1]?.body))).toEqual({id,acceptedQuote:true});
});

it("only renders both exact-order file links after the refreshed response is ready",async()=>{
  const fetcher=vi.fn().mockResolvedValueOnce(result("paid")).mockResolvedValueOnce(result("ready"));
  vi.stubGlobal("fetch",fetcher);
  render(<OrderForm id={id}/>);
  await screen.findByText(/Payment confirmed/);
  expect(screen.queryByRole("link",{name:/download your pdf/i})).toBeNull();
  fireEvent.click(screen.getByRole("button",{name:"Refresh status"}));
  await waitFor(()=>expect(screen.getByRole("link",{name:/download your pdf/i}).getAttribute("href"))
    .toBe("/api/arrival-orders/orders?id="+id+"&file=pdf"));
  expect(screen.getByRole("link",{name:/save offline/i}).getAttribute("href")).toBe("/api/arrival-orders/orders?id="+id+"&file=png");
});

it("keeps the same opaque intake key through a failed response and page remount",async()=>{
  sessionStorage.clear();
  const keys:string[]=[];
  const fetcher=vi.fn(async (_url:string,opts?:RequestInit)=>{
    if(opts?.method!=="POST")return Response.json({orders:[]});
    keys.push(new Headers(opts.headers).get("Idempotency-Key")??"");
    return Response.json({error:"Network interrupted"}, {status:503});
  });
  vi.stubGlobal("fetch",fetcher);
  for(let run=0;run<2;run++){
    const ui=render(<OrderForm id=""/>);
    fireEvent.change(screen.getByLabelText(/arrival date in shanghai/i),{target:{value:"2026-12-09"}});
    fireEvent.change(screen.getByLabelText(/flight number/i),{target:{value:"DX118"}});
    fireEvent.change(screen.getByLabelText(/full hotel name/i),{target:{value:"Park Hyatt Shanghai"}});
    fireEvent.click(screen.getByRole("checkbox",{name:/I agree/}));
    fireEvent.click(screen.getByRole("button",{name:/submit trip/i}));
    await screen.findByRole("alert");
    ui.unmount();
  }
  expect(keys).toHaveLength(2);
  expect(keys[0]).toMatch(/^[a-f0-9-]{36}$/);
  expect(keys[0]).toBe(keys[1]);
  expect(Object.values(sessionStorage)).not.toContain("Park Hyatt Shanghai");
  sessionStorage.clear();
});

it("gives a signed-in return link and refreshes a pending quote when the visitor returns",async()=>{
  const fetcher=vi.fn().mockResolvedValueOnce(result("submitted")).mockResolvedValueOnce(result("quoted"));
  vi.stubGlobal("fetch",fetcher);
  vi.spyOn(document,"visibilityState","get").mockReturnValue("visible");
  try {
    render(<OrderForm id={id}/>);
    await screen.findByText(/Trip received/);
    expect(screen.getByRole("link",{name:"Order link"}).getAttribute("href")).toBe("/shanghai-arrival-check/order?id="+id);
    expect(screen.getByRole("link",{name:/contact support/i}).getAttribute("href")).toBe("mailto:help@goeast.ai");
    fireEvent(document,new Event("visibilitychange"));
    const checkout=await screen.findByRole("button",{name:"Continue to checkout"});
    expect((checkout as HTMLButtonElement).disabled).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(2);
  } finally {vi.restoreAllMocks();}
});

it("posts the exact selected airport rather than falling back to Pudong",async()=>{
  sessionStorage.clear();
  const fetcher=vi.fn(async (_url:string,opts?:RequestInit)=>opts?.method==="POST"
    ?Response.json({error:"Synthetic submission"},{status:503}):Response.json({orders:[]}));
  vi.stubGlobal("fetch",fetcher);
  render(<OrderForm id="" fiveCity/>);
  const airport=screen.getByRole("combobox",{name:"Arrival airport"}) as HTMLSelectElement;
  expect(airport.value).toBe("");
  expect(Array.from(airport.options).map(option=>option.value).filter(Boolean)).toEqual(["PVG","SHA","PEK","PKX","CAN","CKG","TFU","CTU"]);
  fireEvent.change(airport,{target:{value:"PKX"}});
  fireEvent.change(screen.getByLabelText(/arrival date/i),{target:{value:"2026-12-09"}});
  fireEvent.change(screen.getByLabelText(/flight number/i),{target:{value:"ZZ0001"}});
  fireEvent.change(screen.getByLabelText(/full hotel name/i),{target:{value:"Fictional Beijing Hotel"}});
  fireEvent.click(screen.getByRole("checkbox",{name:/I agree/}));
  fireEvent.click(screen.getByRole("button",{name:/submit trip/i}));
  await screen.findByRole("alert");
  const post=fetcher.mock.calls.find(([,options])=>options?.method==="POST");
  expect(JSON.parse(String(post?.[1]?.body))).toMatchObject({airport:"PKX",date:"2026-12-09"});
  sessionStorage.clear();
});

it("shows an English date format independent of the browser locale",()=>{
  vi.stubGlobal("fetch",vi.fn(async()=>Response.json({orders:[]})));
  render(<OrderForm id="" fiveCity/>);
  const date=screen.getByRole("textbox",{name:/arrival date/i}) as HTMLInputElement;
  expect(date.placeholder).toBe("YYYY-MM-DD");
  expect(screen.getByText(/use the date you land in China, not the date you depart/i)).toBeTruthy();
  date.value="12/09/2026";
  expect(date.validity.patternMismatch).toBe(true);
  date.value="2026-12-09";
  expect(date.validity.valid).toBe(true);
});

it("lets an unsupported traveler request their city or airport without sharing trip data or submitting an order",()=>{
  const fetcher=vi.fn(async()=>Response.json({orders:[]}));
  vi.stubGlobal("fetch",fetcher);
  render(<OrderForm id="" fiveCity/>);
  fireEvent.change(screen.getByLabelText(/full hotel name/i),{target:{value:"Private Hotel"}});
  const link=screen.getByRole("link",{name:/request a city or airport/i});
  const url=new URL(link.getAttribute("href")??"");
  expect(url.protocol+url.pathname).toBe("mailto:help@goeast.ai");
  expect(url.searchParams.get("subject")).toBe("GoEast coverage request");
  expect(url.searchParams.get("body")).toContain("Airport name or code");
  expect(url.searchParams.get("body")).toContain("City:");
  expect(url.href).not.toContain("Private");
  expect(fetcher.mock.calls).toHaveLength(1);
});

it("offers the automatic test download from the original order after payment and hides the manual upload",async()=>{
  const mocked=await result("paid").json();
  mocked.order.qa_report_available=true;
  mocked.order.qa_automatic_status="completed";
  vi.stubGlobal("fetch",vi.fn().mockResolvedValue(Response.json(mocked)));
  render(<OrderForm id={id}/>);
  expect((await screen.findByRole("link",{name:"Open automatic test report"})).getAttribute("href"))
    .toBe("/shanghai-arrival-check/order/automatic?id="+id);
  expect(screen.queryByRole("button",{name:"Publish fictional Preview report"})).toBeNull();
  expect(screen.queryByText(/preparing a report/)).toBeNull();
});

it("checks saved Preview itinerary inputs without opening checkout on incomplete evidence",async()=>{
  const fetcher=vi.fn(async (_url:string,opts?:RequestInit)=>opts?.method==="POST"
    ? Response.json({state:"hold",reason:"hotel_unverified",checkoutAllowed:false})
    : Response.json({order:{id,state:"quoted",trip,can_checkout:false,checkout_paused:true,qa_evidence_available:true}}));
  vi.stubGlobal("fetch",fetcher);
  render(<OrderForm id={id}/>);
  const check=await screen.findByRole("button",{name:"Check itinerary sources (Preview)"});
  expect(screen.queryByRole("button",{name:"Continue to checkout"})).toBeNull();
  fireEvent.click(check);
  await screen.findByText(/Hotel branch could not be verified/);
  const calls=fetcher.mock.calls.filter(([,opts])=>opts?.method==="POST");
  expect(calls).toHaveLength(1);
  expect(calls[0][0]).toBe("/api/arrival-orders/orders?action=previewTripEvidence");
  expect(JSON.parse(String(calls[0][1]?.body))).toEqual({id});
});

it("shows confirmation in progress instead of asking a buyer who returned to pay again",async()=>{
  const waiting=Response.json({order:{id,state:"quoted",trip,verified,subtotal:1290,currency:"USD",
    quote_expires:"2026-12-01T10:00:00Z",can_checkout:true,qa_automatic_status:"awaiting_payment_confirmation"}});
  const fetcher=vi.fn().mockResolvedValueOnce(waiting).mockResolvedValueOnce(result("paid"));
  vi.stubGlobal("fetch",fetcher);
  render(<OrderForm id={id}/>);
  await screen.findByText(/checking whether your payment went through/i);
  expect(screen.queryByRole("button",{name:"Continue to checkout"})).toBeNull();
  expect(screen.getByText("I left checkout before paying").closest("details")?.open).toBe(false);
  expect(screen.getByRole("link",{name:"Check payment and report status"}).getAttribute("href"))
    .toBe("/shanghai-arrival-check/order/automatic?id="+id);
  expect(screen.queryByRole("link",{name:/download your pdf/i})).toBeNull();
  fireEvent.click(screen.getByRole("button",{name:"Refresh status"}));
  await screen.findByText(/Payment confirmed/);
  expect(fetcher.mock.calls.every(([,opts])=>opts?.method!=="POST")).toBe(true);
});

it("the private report page shows awaiting confirmation without files, then refreshes to ready",async()=>{
  const fetcher=vi.fn().mockResolvedValueOnce(Response.json({state:"awaiting_payment_confirmation"}))
    .mockResolvedValueOnce(Response.json({state:"completed"}));
  vi.stubGlobal("fetch",fetcher);
  render(<AutomaticStatus id={id}/>);
  await screen.findByText(/please do not pay again/i);
  expect(screen.queryByText("Report not found.")).toBeNull();
  expect(screen.queryByRole("link",{name:/download/i})).toBeNull();
  fireEvent.click(screen.getByRole("button",{name:"Refresh status"}));
  await screen.findByText("Report ready");
  expect(screen.getAllByRole("link",{name:/download/i})).toHaveLength(2);
});

it("checks availability before any order or payment in the no-pay Preview form",async()=>{
  const fetcher=vi.fn(async (_url:string,opts?:RequestInit)=>opts?.method==="POST"
    ?Response.json({state:"hold",reason:"hotel_unverified",checkoutAllowed:false})
    :Response.json({orders:[]}));
  vi.stubGlobal("fetch",fetcher);
  render(<OrderForm id="" intakeOpen={false} fiveCity preflight/>);
  fireEvent.change(screen.getByLabelText(/arrival airport/i),{target:{value:"CAN"}});
  fireEvent.change(screen.getByLabelText(/arrival date/i),{target:{value:"2026-12-05"}});
  fireEvent.change(screen.getByLabelText(/flight number/i),{target:{value:"SQ850"}});
  fireEvent.change(screen.getByLabelText(/full hotel name/i),{target:{value:"Crowne Plaza"}});
  fireEvent.click(screen.getByRole("button",{name:"Check my itinerary"}));
  expect(await screen.findByText(/exact hotel branch/i)).toBeTruthy();
  expect(screen.getByRole("link",{name:"Open the free arrival guide"}).getAttribute("href")).toBe("/china-arrival-guide");
  expect(fetcher.mock.calls.filter(([,opts])=>opts?.method==="POST").map(([url,opts])=>[url,JSON.parse(String(opts?.body))]))
    .toEqual([["/api/arrival-orders/orders?action=preflight",{airport:"CAN",date:"2026-12-05",flight:"SQ850",hotel:"Crowne Plaza"}]]);
  expect(screen.queryByRole("button",{name:/checkout/i})).toBeNull();
});

it("shows the matched itinerary, does not offer to pay, and clears stale details when the inputs change",async()=>{
  const fetcher=vi.fn(async (_url:string,opts?:RequestInit)=>opts?.method==="POST"
    ?Response.json({state:"eligible",checkoutAllowed:false,snapshot:{airport:"CAN",date:"2026-12-05",flight:"SQ850",
      terminal:"T2",localTime:"12:10",cnAddress:"广州市花都区迎宾大道189号",expiresAt:new Date(Date.now()+120_000).toISOString()}})
    :Response.json({orders:[]}));
  vi.stubGlobal("fetch",fetcher);
  render(<OrderForm id="" intakeOpen={false} fiveCity preflight/>);
  for(const [label,value] of [[/arrival airport/i,"CAN"],[/arrival date/i,"2026-12-05"],[/flight number/i,"SQ850"],[/full hotel name/i,"Crowne Plaza Guangzhou Huadu"]] as const){
    fireEvent.change(screen.getByLabelText(label),{target:{value}});
  }
  fireEvent.click(screen.getByRole("button",{name:"Check my itinerary"}));
  expect(await screen.findByText(/CAN T2/)).toBeTruthy();
  expect(screen.queryByRole("button",{name:/checkout/i})).toBeNull();
  fireEvent.change(screen.getByLabelText(/full hotel name/i),{target:{value:"Crowne Plaza"}});
  expect(screen.queryByText(/CAN T2/)).toBeNull();
});

it("can confirm a time-limited draft in Preview without exposing checkout",async()=>{
  const quoteId="a3797201-764b-4fae-902e-0267d22cd96c";
  const fetcher=vi.fn(async (url:string,_opts?:RequestInit)=>{
    if(url.endsWith("=draftQuote"))return Response.json({token:"opaque-test",preview:{quoteId,expiresAt:new Date(Date.now()+60_000).toISOString(),price:{amount:1290},
      evidence:{airport:"CAN",terminal:"T2",date:"2026-12-05",flight:"SQ850",localTime:"12:10",cnAddress:"广州市花都区迎宾大道189号"}}});
    if(url.endsWith("=claimDraftQuote"))return Response.json({state:"draft_confirmed",checkoutAllowed:false});
    return Response.json({orders:[]});
  });
  vi.stubGlobal("fetch",fetcher);
  render(<OrderForm id="" intakeOpen={false} fiveCity preflight draftPreview/>);
  for(const [label,value] of [[/arrival airport/i,"CAN"],[/arrival date/i,"2026-12-05"],[/flight number/i,"SQ850"],[/full hotel name/i,"Crowne Plaza Guangzhou Huadu"]] as const){
    fireEvent.change(screen.getByLabelText(label),{target:{value}});
  }
  fireEvent.click(screen.getByRole("checkbox",{name:/I agree/i}));
  fireEvent.click(screen.getByRole("button",{name:"Check my itinerary"}));
  await screen.findByText(/\$12\.90 one time/);
  fireEvent.click(screen.getByRole("button",{name:"Confirm test quote"}));
  await screen.findByText(/test quote confirmed/i);
  expect(screen.queryByRole("button",{name:/checkout/i})).toBeNull();
  expect(fetcher.mock.calls.filter(([,opts])=>opts?.method==="POST").map(([u])=>u.split("=")[1]))
    .toEqual(["draftQuote","claimDraftQuote"]);
});

it("shows the saved Preview receipt after reopening and links the exact artifacts",async()=>{
  const quoteId="a3797201-764b-4fae-902e-0267d22cd96c";
  vi.stubGlobal("fetch",vi.fn(async (url:string)=>url.endsWith("=test-quote-receipt")
    ? Response.json({receipt:{quoteId,flight:"SQ850",date:"2026-12-05",airport:"CAN",terminal:"T2"}})
    : Response.json({orders:[]})));
  render(<OrderForm id="" intakeOpen={false} fiveCity preflight draftPreview/>);
  for(const [label,ext] of [[/download test report/i,"pdf"],[/download test address card/i,"png"]])
    expect((await screen.findByRole("link",{name:label})).getAttribute("href")).toBe("/api/arrival-orders/orders?view=test-quote-receipt&quote="+quoteId+"&file="+ext);
});
