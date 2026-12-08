import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import { arrivalPreviewAuthOptions } from "@/lib/arrival-preview-auth";
import { HOTEL_LIVE_ORIGIN,HOTEL_PATH,cleanHotelReturn,hotelLiveSettings } from "@/lib/hotel-checkout.mjs";
import { hotelLiveDb } from "@/lib/hotel-preview-db";
import HotelRequest from "./request";
export const dynamic="force-dynamic";
export const metadata={title:"Hotel decision | GoEast",robots:{index:false,follow:false}};
export default async function HotelPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const host=(await headers()).get("host"),preview=host==="preview.goeast.ai";
 let returnPath=HOTEL_PATH;
 if(preview){
  if(!arrivalPreviewAuthOptions())notFound();
 }else{
  if(host!==new URL(HOTEL_LIVE_ORIGIN).host||!hotelLiveSettings(HOTEL_LIVE_ORIGIN)||!hotelLiveDb(HOTEL_LIVE_ORIGIN))notFound();
  const cleaned=cleanHotelReturn(await searchParams);
  if(cleaned.redirectTo)redirect(cleaned.redirectTo);
  if(cleaned.id)returnPath+='?id='+cleaned.id;
 }
 return <HotelRequest preview={preview} loginPath={"/login?next="+encodeURIComponent(returnPath)}/>;
}
