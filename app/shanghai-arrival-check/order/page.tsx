import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import { arrivalPageAccess } from "@/lib/arrival-orders-runtime";
import PreviewSignIn from "./preview-sign-in";
import { cleanArrivalReturn } from "@/lib/arrival-live-release";
import OrderForm from "./order-form";

export const dynamic="force-dynamic";
export const metadata={title:"Your GoEast Arrival Check",robots:{index:false,follow:false}};
export default async function OrderPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
  const access=await arrivalPageAccess((await headers()).get("host"));
  if(!access) notFound();
  const {id:validId,redirectTo}=cleanArrivalReturn(await searchParams);
  if(redirectTo) redirect(redirectTo);
  if(!access.buyer&&!access.test) redirect("/login?next="+encodeURIComponent("/shanghai-arrival-check/order"+(validId?"?id="+validId:"")));
  return <main className="mx-auto max-w-2xl px-4 py-10 text-[#162d2f]">
    <p className="text-sm font-bold tracking-widest text-[#086457]">{access.fiveCity?"GOEAST · CHINA ARRIVAL CHECK":"GOEAST · SHANGHAI ARRIVAL CHECK"}</p>
    <h1 className="mt-2 text-3xl font-bold">{access.fiveCity?"Your airport-to-hotel plan":"Your Shanghai arrival plan"}</h1>
    {access.test&&<p className="mt-3 rounded bg-amber-50 p-3">Test only. Use entirely fictional trip details. No real charges or emails.</p>}
    {access.buyer?<OrderForm id={validId} intakeOpen={access.intakeOpen} fiveCity={access.fiveCity} preflight={access.preflight} draftPreview={access.draftPreview}/>:<PreviewSignIn/>}
  </main>;
}
