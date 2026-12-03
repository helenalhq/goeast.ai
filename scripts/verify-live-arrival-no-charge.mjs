import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { PDFDocument } from "pdf-lib";
import { liveArrivalFlightSource } from "../lib/arrival-live-flight-source.mjs";
import { evaluateArrivalEligibility } from "../lib/arrival-live-eligibility.mjs";
import { buildVerifiedArrivalReport } from "../lib/arrival-verified-report.mjs";
import { buildLiveDeliveryBinding } from "../lib/arrival-live-automatic-worker.mjs";
import { renderLiveArrivalReport } from "../lib/arrival-live-report-renderer.mjs";

const digest = buffer => createHash("sha256").update(buffer).digest("hex");

// An explicitly invoked, no-charge command. No HTTP route, database, sale,
// queue, or email dependency. At most two provider reads per invocation.
export async function verifyLiveArrivalNoCharge({trip, route, env=process.env, clock=()=>new Date(), fetcher=fetch}={}) {
  let providerCalls=0;
  const result=(state,extra={})=>({state,providerCalls,checkout:false,orderPersisted:false,emailSent:false,...extra});
  if(env.VERCEL_ENV!=="production"||env.ARRIVAL_ORDERS_MODE!=="live"||
    env.ARRIVAL_ORDERS_ORIGIN!=="https://www.goeast.ai"||env.ARRIVAL_LIVE_FLIGHT_SOURCE!=="flightbyte"||
    !/^[^\s]{16,256}$/.test(env.ARRIVAL_LIVE_FLIGHTBYTE_KEY??""))return result("production_source_missing");

  const registry={version:"one-itinerary-no-charge-check",entries:[route]};
  const scope={trip,registry,capacity:"available"};
  const before=evaluateArrivalEligibility({...scope,now:clock()});
  if(before.reason!=="flight_unavailable")return result(before.reason);
  // Reject missing or invalid route evidence before spending provider capacity.
  const n=+clock();
  if(!route?.report?.font||!route?.report?.hotelName||
     !(Date.parse(route.reviewedAt)<=n&&n<Date.parse(route.expiresAt))||
     route.validFrom>trip.date||route.validUntil<trip.date)return result("route_unreviewed");
  const lookup=liveArrivalFlightSource({env,fetcher,clock,reserve:async()=>{
    if(providerCalls===2)return false;
    providerCalls++;
    return true;
  }});
  const flight=await lookup(trip);
  if(!flight)return result("flight_unverified");
  const verified=evaluateArrivalEligibility({...scope,flight,now:clock()});
  if(verified.state!=="eligible")return result(verified.reason);
  const report=buildVerifiedArrivalReport(verified.snapshot,registry);
  if(!report)return result("report_evidence_rejected");
  const job={id:randomUUID(),trip:{preferences:[]},verified:{
    automaticDelivery:buildLiveDeliveryBinding(verified.snapshot,registry)
  }};
  const {pdf,png}=await renderLiveArrivalReport(job,report);
  const document=await PDFDocument.load(pdf);
  if(document.getPageCount()!==1||png.subarray(0,8).toString("hex")!=="89504e470d0a1a0a"||
     png.readUInt32BE(16)!==1100||png.readUInt32BE(20)!==360)return result("artifact_invalid");
  return result("rendered",{airport:flight.airport,flight:flight.flight,arrivalDate:flight.date,
    localTime:flight.localTime,terminal:flight.terminal,checkedAt:flight.source.checkedAt,
    pdf:{bytes:pdf.length,sha256:digest(pdf)},png:{bytes:png.length,sha256:digest(png)}});
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  try{
    if(process.argv.length!==3) throw Error("Expected one verified trip fixture");
    const input=JSON.parse(await readFile(process.argv[2],"utf8"));
    const receipt=await verifyLiveArrivalNoCharge({trip:input.trip,route:input.route});
    console.log(JSON.stringify(receipt));
    if(receipt.state!=="rendered")process.exitCode=1;
  }catch{
    console.error(JSON.stringify({state:"check_failed",checkout:false,orderPersisted:false,emailSent:false}));
    process.exitCode=1;
  }
}
