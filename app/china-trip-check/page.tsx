import type { Metadata } from "next";
import { notFound } from "next/navigation";
import TripCheck from "./trip-check";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {title:"China Trip Check | GoEast",robots:{index:false,follow:false}};
export default function Page(){
  if(process.env.VERCEL_ENV==="production") notFound();
  return <TripCheck/>;
}
