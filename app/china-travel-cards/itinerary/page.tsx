import { itineraryTestAdapter } from "@/lib/itinerary-preview/test-runtime";
import { itineraryLiveContext, itineraryLiveBuyer } from "@/lib/itinerary-preview/live-runtime";
import { itineraryLiveOrigin } from "@/lib/itinerary-preview/live-settings.mjs";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { itineraryPreviewBuyer, itineraryPreviewEnabled, itineraryOrigin } from "@/lib/itinerary-preview/runtime";
import PreviewSignIn from "../../shanghai-arrival-check/order/preview-sign-in";
import ItineraryRequest from "./request";

export const dynamic="force-dynamic";
const route="/china-travel-cards/itinerary";
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
export async function generateMetadata(){
 const live=(await headers()).get("host")==="www.goeast.ai"&&itineraryLiveContext(itineraryLiveOrigin)?.intakeOpen;
 return live?{title:"China Itinerary Review | A practical route before you book | GoEast",
  description:"Get your China itinerary revised around booked flights, realistic high-speed rail transfers and what to book first. Submit your route before you pay.",
  alternates:{canonical:itineraryLiveOrigin+route}}:{title:"China Itinerary Check | GoEast",robots:{index:false,follow:false}};
}
export default async function ItineraryPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const host=(await headers()).get("host"),preview=host==="preview.goeast.ai";
 const live=host==="www.goeast.ai"?itineraryLiveContext(itineraryLiveOrigin):null;
 if(preview?!itineraryPreviewEnabled(itineraryOrigin):!live)notFound();
 const query=await searchParams;
 const id=typeof query.id==="string"&&uuid.test(query.id)?query.id:"";
 if(live&&Object.keys(query).some(key=>key!=="id"))redirect(id?route+"?id="+id:route);
 const signedIn=live?await itineraryLiveBuyer():await itineraryPreviewBuyer();
 const providerTest=preview&&process.env.ITINERARY_PREVIEW_ENABLED==="creem-test";
 if(providerTest&&!itineraryTestAdapter(itineraryOrigin))notFound();
 const next=id?route+"?id="+id:route;
 return <main className="mx-auto max-w-4xl px-5 py-14">
  <header className="mb-8 max-w-2xl">
   <div className="mb-4 inline-block rounded-full bg-teal-50 px-4 py-1.5 text-sm font-semibold text-teal-950">{preview?"Private Preview · no real payments":"Personalized China itinerary review"}</div>
   <h1 className="text-4xl font-semibold tracking-tight text-slate-950 md:text-5xl">Make your China trip easier to book.</h1>
   <p className="mt-4 text-lg leading-relaxed text-slate-600">Send us the route you have in mind. We’ll check the connections, protect what’s already booked, and tell you what to book next.</p>
   {live&&<p className="mt-4 font-semibold text-teal-900">{live.intakeOpen?"US$19.90 per trip · Submit first, pay only after you accept a reviewed offer.":"New requests are not open. If you already submitted a trip, you can still check it here."}</p>}
  </header>
  {signedIn?<ItineraryRequest initialId={id} providerTest={providerTest} live={Boolean(live)} intakeOpen={preview||Boolean(live?.intakeOpen)}/>:
   <section className="max-w-md rounded-2xl border border-slate-200 p-6">
    <h2 className="text-xl font-semibold">{preview?"Sign in to the test account":"Sign in to your GoEast account"}</h2>
    <p className="mt-2 text-sm text-slate-600">{preview?"Only the GoEast Preview test account can submit fictional trips here. Do not use a real booking.":"Use your verified email to submit a trip or reopen your report."}</p>
    {preview?<PreviewSignIn/>:<Link className="mt-4 inline-block rounded-xl bg-teal-800 px-5 py-2.5 text-sm font-semibold text-white" href={"/login?next="+encodeURIComponent(next)}>Sign in</Link>}
   </section>}
  {live&&<footer className="mt-8 flex flex-wrap gap-4 text-sm underline"><Link href="/terms#china-itinerary-review">Terms and refund policy</Link><Link href="/privacy">Privacy</Link><Link href="/contact">Get help</Link></footer>}
 </main>;
}
