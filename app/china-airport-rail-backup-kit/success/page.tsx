import type {Metadata} from "next";
import Link from "next/link";
import {cookies} from "next/headers";
import {PATH,checkoutIdValid,cookieName,getKitConfig,readSession,verifyPayment} from "@/lib/backup-kit-access";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Your GoEast kit download",robots:{index:false,follow:false},referrer:"no-referrer"};
export default async function Page({searchParams}:{searchParams:Promise<{checkout_id?:string|string[]}>}){
 const params=await searchParams,id=checkoutIdValid(params.checkout_id)?params.checkout_id:null,config=getKitConfig();
 const session=config&&id?readSession((await cookies()).get(cookieName(id))?.value,config.key,id):null;
 const paid=!!(config&&session&&await verifyPayment(config,session));
 return <main className="min-h-[60vh] bg-cream px-4 py-12"><section className="mx-auto max-w-xl rounded-2xl border border-sand bg-white p-6 sm:p-9">
 <p className="text-xs font-bold uppercase tracking-widest text-[#2c5950]">GoEast travel toolkit{config?.mode==="test"?" · Test mode":""}</p>
 <h1 className="mt-3 font-serif text-3xl font-bold text-ink">{paid?"Your PDF is ready to download":"We could not verify this payment yet"}</h1>
 <p className="mt-4 leading-relaxed text-[#334e46]">{paid?(config?.mode==="test"?"Your test payment is confirmed. ":"Your payment is confirmed. ")+"Save the complete 17-page kit to your device for offline use. No email or GoEast account is required for this download.":"If you have paid, do not pay again. Refresh this page in the same browser. If the page still does not verify your payment, use the recovery options below."}</p>
 {paid&&id?<form action={PATH+"/download"} method="post" className="mt-6"><input type="hidden" name="checkout_id" value={id}/><button type="submit" className="w-full rounded-lg bg-[#155548] px-4 py-4 font-bold text-white hover:bg-[#12352e]">Download complete kit (PDF)</button><p className="mt-3 text-sm text-[#334e46]">Save the file now. You can reopen this page in this browser for up to 24 hours from the start of checkout.</p></form>:id?<Link href={PATH+"/success?checkout_id="+encodeURIComponent(id)} className="mt-6 block rounded-lg border border-[#155548] px-4 py-3 text-center font-bold text-[#155548]">Check payment again</Link>:null}
 {id&&<p className="mt-4 break-all text-xs text-[#405b4b]">Support reference: {id}</p>}
 <p className="mt-4 text-sm leading-relaxed text-[#334e46]">For later access, use the order-access link in your Creem receipt. {config?.mode==="prod"&&<>You can also <a href="https://creem.io/portal/login" target="_blank" rel="noopener noreferrer" className="font-semibold underline">request access to your Creem order</a> using your purchase email. </>}If the receipt or download is unavailable, <a href="mailto:help@goeast.ai" className="font-semibold underline">help@goeast.ai</a> with your support reference and purchase email. Do not pay again.</p>
 <Link className="mt-6 inline-block font-semibold text-[#155548] underline" href={PATH}>Back to the toolkit</Link>
 </section></main>;
}