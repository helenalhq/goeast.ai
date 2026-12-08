import { notFound } from "next/navigation";
import { arrivalPreviewAuthOptions } from "@/lib/arrival-preview-auth";
import HotelRequest from "./request";
export const dynamic="force-dynamic";
export const metadata={title:"Hotel decision | GoEast Preview",robots:{index:false,follow:false}};
export default function HotelPage(){
 if(!arrivalPreviewAuthOptions())notFound();
 return <HotelRequest/>;
}
