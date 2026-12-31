import {NextRequest,NextResponse} from "next/server";
import {PATH,SESSION_SECONDS,checkoutIdValid,cookieName,checkoutUrl,creemRequest,getKitConfig,liveProductValid,newRequestId,privateHeaders,signSession,validOrigin} from "@/lib/backup-kit-access";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function POST(req:NextRequest){
 const config=getKitConfig(),origin=req.nextUrl.origin;
 if(!config||!validOrigin(req.headers.get("origin"),req.headers.get("sec-fetch-site"),origin,config.origins))return new NextResponse("Checkout unavailable.",{status:403,headers:privateHeaders});
 // Confirm the live catalog terms before creating a payable session. Test flow remains unchanged.
 if(config.mode==="prod"&&!liveProductValid(await creemRequest(config,"/v1/products?product_id="+encodeURIComponent(config.productId)),config.productId))return new NextResponse("Checkout unavailable. Please return to the kit page and try again.",{status:503,headers:privateHeaders});
 const requestId=newRequestId(),checkout=await creemRequest(config,"/v1/checkouts",{product_id:config.productId,request_id:requestId,units:1,success_url:origin+PATH+"/complete",metadata:{kind:"goeast_backup_kit",source:"goeast_web"}});
 const url=checkoutIdValid(checkout?.id)?checkoutUrl(checkout?.checkout_url,config.productId,checkout.id,config.mode):null;
 if(!checkout||!checkoutIdValid(checkout.id)||!url||(config.mode==="prod"&&(checkout.mode!=="prod"||checkout.request_id!==requestId||(typeof checkout.product==="string"?checkout.product:typeof checkout.product==="object"&&checkout.product!==null?(checkout.product as { id?:unknown }).id:null)!==config.productId)))return new NextResponse("Checkout unavailable. Please return to the kit page and try again.",{status:503,headers:privateHeaders});
 const out=NextResponse.redirect(url,303);for(const [k,v] of Object.entries(privateHeaders))out.headers.set(k,v);
 out.cookies.set(cookieName(checkout.id),signSession({checkoutId:checkout.id,requestId,expires:Date.now()+SESSION_SECONDS*1000},config.key),{httpOnly:true,secure:true,sameSite:"lax",path:PATH,maxAge:SESSION_SECONDS});
 return out;
}