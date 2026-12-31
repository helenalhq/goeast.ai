import {beforeEach,expect,it,vi} from "vitest";
import {NextRequest} from "next/server";
import {POST as start} from "@/app/china-airport-rail-backup-kit/start/route";
import {POST as download} from "@/app/china-airport-rail-backup-kit/download/route";
import {GET as complete} from "@/app/china-airport-rail-backup-kit/complete/route";
import {cookieName,signSession,PATH} from "@/lib/backup-kit-access";
const PRODUCT="prod_GoEastFixture";
const origin="https://test.vercel.app",id="ch_ABC",requestId="gk_"+"a".repeat(64);
const key=Buffer.from("f".repeat(64),"hex");
const mock=vi.hoisted(()=>({creem:vi.fn(),pdf:vi.fn(),paid:vi.fn()}));
vi.mock("@/lib/backup-kit-access",async original=>({...await original<typeof import("@/lib/backup-kit-access")>(),creemRequest:mock.creem,privatePdf:mock.pdf,verifyPayment:mock.paid}));
beforeEach(()=>{vi.unstubAllEnvs();vi.stubEnv("VERCEL_ENV","preview");vi.stubEnv("VERCEL_GIT_COMMIT_REF","feat/goeast-guide-first-pdf-kit-20261231");vi.stubEnv("VERCEL_URL","test.vercel.app");vi.stubEnv("GOEAST_KIT_CREEM_TEST_KEY","creem_test_fixture");vi.stubEnv("GOEAST_KIT_CREEM_TEST_PRODUCT",PRODUCT);vi.stubEnv("GOEAST_KIT_COOKIE_SECRET","f".repeat(64));vi.stubEnv("GOEAST_KIT_PRIVATE_PDF_URL","https://vdmpcrgpvjeuozbalbpt.supabase.co/storage/v1/object/sign/goeast-kit-preview-20261231/GoEast_China_Airport_Rail_Backup_Kit_v1.pdf?token=test-fixture");mock.creem.mockReset();mock.pdf.mockReset();mock.paid.mockReset().mockResolvedValue(false);});
const headers={origin,"sec-fetch-site":"same-origin"};
it("starts a checkout with owned return URL and signed secure cookie",async()=>{mock.creem.mockResolvedValue({id,checkout_url:"https://creem.io/test/checkout/"+PRODUCT+"/ch_ABC"});const response=await start(new NextRequest(origin+PATH+"/start",{method:"POST",headers}));expect(response.status).toBe(303);expect(response.headers.get("location")).toContain("creem.io/test/checkout/");expect(response.headers.get("set-cookie")).toMatch(/HttpOnly/);expect(response.headers.get("set-cookie")).toMatch(/Secure/);expect(response.headers.get("set-cookie")).toMatch(/SameSite=lax/i);expect(mock.creem.mock.calls[0][2]).toMatchObject({product_id:PRODUCT,units:1,success_url:origin+PATH+"/complete"});});
it("rejects unconfigured product before creating any checkout",async()=>{vi.stubEnv("GOEAST_KIT_CREEM_TEST_PRODUCT","");const response=await start(new NextRequest(origin+PATH+"/start",{method:"POST",headers}));expect(response.status).toBe(403);expect(mock.creem).not.toHaveBeenCalled();});
it("rejects cross-site checkout and wrong redirect",async()=>{const response=await start(new NextRequest(origin+PATH+"/start",{method:"POST",headers:{origin:"https://evil.example","sec-fetch-site":"cross-site"}}));expect(response.status).toBe(403);expect(mock.creem).not.toHaveBeenCalled();mock.creem.mockResolvedValue({id,checkout_url:"https://evil.example/test/checkout/ch_ABC"});expect((await start(new NextRequest(origin+PATH+"/start",{method:"POST",headers}))).status).toBe(503);});
it("strips return query parameters; rejects duplicates",async()=>{const response=await complete(new NextRequest(origin+PATH+"/complete?checkout_id="+id+"&customer_id=private&signature=secret"));expect(response.headers.get("location")).toBe(origin+PATH+"/success?checkout_id="+id);const duplicate=await complete(new NextRequest(origin+PATH+"/complete?checkout_id="+id+"&checkout_id=ch_B"));expect(duplicate.headers.get("location")).toBe(origin+PATH+"/success");});
it("denies download without paid verification even with valid cookie",async()=>{const token=signSession({checkoutId:id,requestId,expires:Date.now()+10000},key);const request=new NextRequest(origin+PATH+"/download",{method:"POST",headers:{...headers,cookie:cookieName(id)+"="+token,"content-type":"application/x-www-form-urlencoded"},body:"checkout_id="+id});const response=await download(request);expect(response.status).toBe(403);expect(response.headers.get("cache-control")).toContain("no-store");expect(mock.pdf).not.toHaveBeenCalled();});

it("returns the private PDF as a no-store attachment only after rechecking payment",async()=>{const token=signSession({checkoutId:id,requestId,expires:Date.now()+10000},key),fixtureBytes=Buffer.from("%PDF-fixture");mock.paid.mockResolvedValue(true);mock.pdf.mockResolvedValue(fixtureBytes);const request=new NextRequest(origin+PATH+"/download",{method:"POST",headers:{...headers,cookie:cookieName(id)+"="+token,"content-type":"application/x-www-form-urlencoded"},body:"checkout_id="+id});const response=await download(request);expect(response.status).toBe(200);expect(response.headers.get("content-type")).toBe("application/pdf");expect(response.headers.get("cache-control")).toContain("no-store");expect(response.headers.get("content-disposition")).toContain('attachment;');expect(Buffer.from(await response.arrayBuffer())).toEqual(fixtureBytes);expect(mock.paid).toHaveBeenCalledTimes(1);expect(mock.pdf).toHaveBeenCalledTimes(1);});

const liveOrigin="https://www.goeast.ai",liveSku="prod_LiveFixture";
function liveEnv(){
 vi.stubEnv("VERCEL_ENV","production");vi.stubEnv("VERCEL_GIT_COMMIT_REF","main");vi.stubEnv("GOEAST_KIT_LIVE_ENABLED","true");
 vi.stubEnv("GOEAST_KIT_CREEM_LIVE_KEY","creem_live_fixture");vi.stubEnv("GOEAST_KIT_CREEM_LIVE_PRODUCT",liveSku);
 vi.stubEnv("GOEAST_KIT_LIVE_COOKIE_SECRET","b".repeat(64));vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY","fixture-service-role");vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL","https://vdmpcrgpvjeuozbalbpt.supabase.co");
}
const liveProduct={id:liveSku,status:"active",mode:"prod",price:599,currency:"USD",billing_type:"onetime"};
it("starts production checkout only on canonical host with exact live catalog and matching provider response",async()=>{
 liveEnv();mock.creem.mockImplementation(async(_config,path,body)=>path.includes("/products?")?liveProduct:{mode:"prod",product:liveSku,id,request_id:body.request_id,checkout_url:"https://checkout.creem.io/"+id});
 const res=await start(new NextRequest(liveOrigin+PATH+"/start",{method:"POST",headers:{origin:liveOrigin,"sec-fetch-site":"same-origin"}}));
 expect(res.status).toBe(303);expect(res.headers.get("location")).toBe("https://checkout.creem.io/"+id);expect(mock.creem.mock.calls[0][0].mode).toBe("prod");expect(mock.creem.mock.calls[1][2]).toMatchObject({product_id:liveSku,units:1,success_url:liveOrigin+PATH+"/complete"});
});
it("fails production before payable checkout when origin, flag, or live product terms mismatch",async()=>{
 liveEnv();const foreign=await start(new NextRequest(origin+PATH+"/start",{method:"POST",headers}));expect(foreign.status).toBe(403);expect(mock.creem).not.toHaveBeenCalled();
 const req=()=>new NextRequest(liveOrigin+PATH+"/start",{method:"POST",headers:{origin:liveOrigin,"sec-fetch-site":"same-origin"}});
 vi.stubEnv("GOEAST_KIT_LIVE_ENABLED","false");expect((await start(req())).status).toBe(403);expect(mock.creem).not.toHaveBeenCalled();
 vi.stubEnv("GOEAST_KIT_LIVE_ENABLED","true");mock.creem.mockResolvedValue({...liveProduct,price:123});expect((await start(req())).status).toBe(503);expect(mock.creem).toHaveBeenCalledTimes(1);
});
it("rejects a live return with mismatched provider session details",async()=>{
 liveEnv();mock.creem.mockResolvedValueOnce(liveProduct).mockResolvedValueOnce({mode:"test",product:liveSku,id,request_id:"wrong",checkout_url:"https://checkout.creem.io/"+id});
 expect((await start(new NextRequest(liveOrigin+PATH+"/start",{method:"POST",headers:{origin:liveOrigin,"sec-fetch-site":"same-origin"}}))).status).toBe(503);
});
it("rejects Test cookies, forged cookies and cross-browser requests against production downloads",async()=>{
 liveEnv();mock.paid.mockResolvedValue(true);
 const session={checkoutId:id,requestId,expires:Date.now()+10000};
 for(const token of ["",signSession(session,key),signSession(session,Buffer.from("b".repeat(64),"hex"))+"x"]){
 const req=new NextRequest(liveOrigin+PATH+"/download",{method:"POST",headers:{origin:liveOrigin,"sec-fetch-site":"same-origin",cookie:cookieName(id)+"="+token,"content-type":"application/x-www-form-urlencoded"},body:"checkout_id="+id});
 expect((await download(req)).status).toBe(403);
 }
 expect(mock.paid).not.toHaveBeenCalled();expect(mock.pdf).not.toHaveBeenCalled();
});
