import { itineraryTestAdapter } from "@/lib/itinerary-preview/test-runtime";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { itineraryPreviewBuyer, itineraryPreviewEnabled, itineraryOrigin } from "@/lib/itinerary-preview/runtime";
import PreviewSignIn from "../../shanghai-arrival-check/order/preview-sign-in";
import ItineraryRequest from "./request";

export const dynamic="force-dynamic";
export const metadata={title:"China Itinerary Check | GoEast Preview",robots:{index:false,follow:false}};

export default async function ItineraryPage({searchParams}:{searchParams:Promise<{id?:string|string[]}>}){
 if((await headers()).get("host")!==new URL(itineraryOrigin).host||!itineraryPreviewEnabled(itineraryOrigin))notFound();
 const {id}=await searchParams;
 const signedIn=await itineraryPreviewBuyer();
 const providerTest=process.env.ITINERARY_PREVIEW_ENABLED==="creem-test";
 if(providerTest&&!itineraryTestAdapter(itineraryOrigin))notFound();
 return <main className="mx-auto max-w-4xl px-5 py-14">
  <header className="mb-8 max-w-2xl">
   <div className="mb-4 inline-block rounded-full bg-teal-50 px-4 py-1.5 text-sm font-semibold text-teal-950">Private Preview · no real payments</div>
   <h1 className="text-4xl font-semibold tracking-tight text-slate-950 md:text-5xl">Make your China trip easier to book.</h1>
   <p className="mt-4 text-lg leading-relaxed text-slate-600">Send us the route you have in mind. We’ll check the connections, protect what’s already booked, and tell you what to book next.</p>
  </header>
  {signedIn?<ItineraryRequest initialId={typeof id==="string"?id:""} providerTest={providerTest}/>:
   <section className="max-w-md rounded-2xl border border-slate-200 p-6">
    <h2 className="text-xl font-semibold">Sign in to the test account</h2>
    <p className="mt-2 text-sm text-slate-600">Only the GoEast Preview test account can submit fictional trips here. Do not use a real booking.</p>
    <PreviewSignIn/>
   </section>}
 </main>;
}
