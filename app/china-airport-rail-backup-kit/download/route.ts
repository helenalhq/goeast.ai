import {NextRequest,NextResponse} from "next/server";
import {checkoutIdValid,cookieName,getKitConfig,privateHeaders,privatePdf,readSession,validOrigin,verifyPayment} from "@/lib/backup-kit-access";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const fail=(status:number)=>new NextResponse("Download unavailable. Return to the payment confirmation in the same browser. Do not pay again.",{status,headers:privateHeaders});
export async function POST(req:NextRequest){
 const config=getKitConfig();
 if(!config||!validOrigin(req.headers.get("origin"),req.headers.get("sec-fetch-site"),req.nextUrl.origin,config.origins))return fail(403);
 let form:FormData;try{form=await req.formData();}catch{return fail(400);}
 const ids=form.getAll("checkout_id"),id=ids[0];
 if(ids.length!==1||!checkoutIdValid(id))return fail(400);
 const session=readSession(req.cookies.get(cookieName(id))?.value,config.key,id);
 if(!session||!await verifyPayment(config,session))return fail(403);
 const bytes=await privatePdf(config);if(!bytes)return fail(503);
 return new NextResponse(new Uint8Array(bytes),{status:200,headers:{...privateHeaders,"Content-Type":"application/pdf","Content-Disposition":'attachment; filename="GoEast_China_Airport_Rail_Backup_Kit.pdf"',"Content-Length":String(bytes.length)}});
}