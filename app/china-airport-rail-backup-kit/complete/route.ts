import {NextRequest,NextResponse} from "next/server";
import {PATH,checkoutIdValid,getKitConfig,privateHeaders} from "@/lib/backup-kit-access";
export const dynamic="force-dynamic";
export async function GET(req:NextRequest){
 const config=getKitConfig();
 if(!config||!config.origins.includes(req.nextUrl.origin))return new NextResponse("Checkout unavailable.",{status:404,headers:privateHeaders});
 const ids=req.nextUrl.searchParams.getAll("checkout_id");
 const dest=new URL(PATH+"/success",req.nextUrl.origin);
 if(ids.length===1&&checkoutIdValid(ids[0]))dest.searchParams.set("checkout_id",ids[0]);
 const out=NextResponse.redirect(dest,303);for(const [k,v] of Object.entries(privateHeaders))out.headers.set(k,v);return out;
}