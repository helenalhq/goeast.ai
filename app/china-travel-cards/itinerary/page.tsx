import { itineraryTestAdapter } from "@/lib/itinerary-preview/test-runtime";
import { itineraryLiveContext, itineraryLiveBuyer } from "@/lib/itinerary-preview/live-runtime";
import { itineraryLiveOrigin } from "@/lib/itinerary-preview/live-settings.mjs";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { itineraryPreviewBuyer, itineraryPreviewEnabled, itineraryOrigin } from "@/lib/itinerary-preview/runtime";
import PreviewSignIn from "../../shanghai-arrival-check/order/preview-sign-in";
import ItineraryRequest from "./request";
import ItineraryExample from "./example";
import { travelSocial } from "@/lib/travel-social";
import { itineraryQueryRedirect } from "@/lib/itinerary-preview/public-query";
import { ITINERARY_PATH } from "@/lib/itinerary-preview/discovery";

export const dynamic="force-dynamic";
const route=ITINERARY_PATH;
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
type PageProps={searchParams:Promise<Record<string,string|string[]|undefined>>};
export async function generateMetadata({searchParams}:PageProps){
 const query=await searchParams;
 const live=!("id" in query)&&(await headers()).get("host")==="www.goeast.ai"&&itineraryLiveContext(itineraryLiveOrigin)?.intakeOpen;
 if ("id" in query) return {title:"China Itinerary Check | GoEast",robots:{index:false,follow:false}};
 const title="China Itinerary Review | A practical route before you book | GoEast";
 const description="Get your China itinerary revised around booked flights, realistic high-speed rail transfers and what to book first. Submit your route before you pay.";
 return { title,description,...travelSocial(route,title,description),
   ...(live?{alternates:{canonical:itineraryLiveOrigin+route}}:{robots:{index:false,follow:false}}) };
}
export default async function ItineraryPage({searchParams}:PageProps){
 const host=(await headers()).get("host"),preview=host==="preview.goeast.ai";
 const reviewPreview=process.env.VERCEL_ENV==="preview"&&process.env.VERCEL_GIT_COMMIT_REF==="feat/chatgpt-geo-intent-20261229"&&Boolean(host?.endsWith(".vercel.app"));
 const live=host==="www.goeast.ai"?itineraryLiveContext(itineraryLiveOrigin):null;
 if(preview?!itineraryPreviewEnabled(itineraryOrigin):!live&&!reviewPreview)notFound();
 const query=await searchParams;
 if(reviewPreview&&Object.hasOwn(query,"id"))notFound();
 const id=typeof query.id==="string"&&uuid.test(query.id)?query.id:"";
 const cleanTarget=itineraryQueryRedirect(route,query,id);
 if(live&&cleanTarget)redirect(cleanTarget);
 const signedIn=reviewPreview?null:live?await itineraryLiveBuyer():await itineraryPreviewBuyer();
 const providerTest=preview&&process.env.ITINERARY_PREVIEW_ENABLED==="creem-test";
 if(providerTest&&!itineraryTestAdapter(itineraryOrigin))notFound();
 const next=id?route+"?id="+id:route;
 const showExample=!("id" in query)&&(preview||reviewPreview||Boolean(live?.intakeOpen));
 return <main className="mx-auto max-w-4xl px-5 py-14">
  <header className="mb-8 max-w-2xl">
   <div className="mb-4 inline-block rounded-full bg-teal-50 px-4 py-1.5 text-sm font-semibold text-teal-950">{preview||reviewPreview?"Private Preview · no real payments":"Personalized China itinerary review"}</div>
   <h1 className="text-4xl font-semibold tracking-tight text-slate-950 md:text-5xl">China itinerary review before you book</h1>
   <p className="mt-4 text-lg leading-relaxed text-slate-600">Send us the route you have in mind. We’ll check the connections, protect what’s already booked, and tell you what to book next.</p>
   {live&&<p className="mt-4 font-semibold text-teal-900">{live.intakeOpen?"US$19.90 per trip · Submit first, pay only after you accept a reviewed offer.":"New requests are not open. If you already submitted a trip, you can still check it here."}</p>}
   {reviewPreview&&<p className="mt-4 font-semibold text-teal-900">Live service terms for review: US$19.90 per trip. Preview does not accept payment.</p>}
  </header>
  {showExample&&<section aria-labelledby="deliverable-title" className="mb-8 rounded-2xl border border-teal-200 bg-teal-50/50 p-5 sm:p-7">
    <h2 id="deliverable-title" className="text-xl font-semibold text-slate-950">A written route check, not a booking service</h2>
    <div className="mt-4 grid gap-4 sm:grid-cols-2 text-sm leading-relaxed text-slate-700">
      <div><h3 className="font-semibold text-slate-950">What to submit</h3><p className="mt-1">Arrival and departure dates, cities in order, plans to keep and what matters most to you. No passport, payment card or booking confirmation numbers.</p></div>
      <div><h3 className="font-semibold text-slate-950">One written PDF</h3><p className="mt-1">A revised day-by-day route, key connections and changes, booking order, source links and backup options for the important transfers.</p></div>
      <div><h3 className="font-semibold text-slate-950">Submit free, then decide</h3><p className="mt-1">If we can help, you receive an offer with scope and delivery time before accepting the one-time US$19.90 price. If we cannot verify a workable plan, there is no payment.</p></div>
      <div><h3 className="font-semibold text-slate-950">No booking or availability guarantee</h3><p className="mt-1">We do not sell tickets, promise fares, guarantee connections, or replace the original booking provider. If a trip is already disrupted, contact the provider now.</p></div>
    </div>
  </section>}
  <div id="start-itinerary-review" className="scroll-mt-24">
  {reviewPreview?<section className="max-w-md rounded-2xl border border-slate-200 p-6"><h2 className="text-xl font-semibold">Review page only</h2><p className="mt-2 text-sm text-slate-600">The actual fictional-trip intake and test account stay on the separate GoEast test environment.</p><a className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-teal-800 px-5 py-2.5 text-sm font-semibold text-white" href={itineraryOrigin+route}>Open test intake</a></section>:signedIn?<ItineraryRequest initialId={id} providerTest={providerTest} live={Boolean(live)} intakeOpen={preview||Boolean(live?.intakeOpen)}/>:
   <section className="max-w-md rounded-2xl border border-slate-200 p-6">
    <h2 className="text-xl font-semibold">{preview?"Sign in to the test account":"Sign in to your GoEast account"}</h2>
    <p className="mt-2 text-sm text-slate-600">{preview?"Only the GoEast Preview test account can submit fictional trips here. Do not use a real booking.":"Use your verified email to submit a trip or reopen your report."}</p>
    <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
     {preview?<PreviewSignIn/>:<Link className="inline-flex min-h-11 items-center rounded-xl bg-teal-800 px-5 py-2.5 text-sm font-semibold text-white" href={"/login?next="+encodeURIComponent(next)}>Sign in</Link>}
     {showExample&&<a href="#example" className="inline-flex min-h-11 items-center text-sm font-semibold text-teal-900 underline underline-offset-4">See an itinerary example</a>}
    </div>
   </section>}
  </div>
  {showExample&&<ItineraryExample showNext={Boolean(live?.intakeOpen)}/>}
  {live&&<footer className="mt-8 flex flex-wrap gap-4 text-sm underline"><Link href="/terms#china-itinerary-review">Terms and refund policy</Link><Link href="/privacy">Privacy</Link><Link href="/contact">Get help</Link></footer>}
 </main>;
}
