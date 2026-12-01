import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { allowAutomaticPreview } from "@/lib/arrival-auto-preview-http.mjs";
import { arrivalPageAccess } from "@/lib/arrival-orders-runtime";
import PreviewSignIn from "../preview-sign-in";
import AutomaticStatus from "./status";

export const dynamic="force-dynamic";
export const metadata={title:"GoEast automatic delivery rehearsal",robots:{index:false,follow:false},referrer:"no-referrer"};

export default async function AutomaticArrival({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
  if(!allowAutomaticPreview(process.env)) notFound();
  const access=await arrivalPageAccess((await headers()).get("host"));
  if(!access?.test) notFound();
  const {id}=await searchParams;
  if(typeof id!=="string"||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id)) notFound();
  return <main className="mx-auto max-w-xl space-y-4 px-4 py-10">
    <p className="font-bold text-[#086457]">GOEAST · PRIVATE PREVIEW</p>
    <h1 className="text-3xl font-bold">Your arrival report</h1>
    <p>Test order only. This is a rehearsal report. Do not use it for travel.</p>
    {access.buyer?<AutomaticStatus id={id}/>:<PreviewSignIn/>}
  </main>;
}
