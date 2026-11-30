import { describe, expect, it, vi } from "vitest";
import { allowAutomaticPreview, automaticPreviewRead } from "../arrival-auto-preview-http.mjs";
const origin="https://preview.goeast.ai";
const id="6199761a-8da4-45e0-bb10-867da0d376fe";
const status=vi.fn(async()=>({state:"generating",deadline:"2026-11-30T10:30:00.000Z"}));
const download=vi.fn(async()=>Buffer.from("%PDF-test"));
const deps={origin,owner:"owner-qa",store:{status,download}};
const read=(query="",config:Parameters<typeof automaticPreviewRead>[1]=deps)=>automaticPreviewRead(new Request(origin+"/api/arrival-orders/automatic?id="+id+query),config);
describe("isolated arrival automatic Preview HTTP contract",()=>{
  it("allows the canonical test environment by default and refuses any other deployment",()=>{
    const settings={VERCEL_ENV:"preview",ARRIVAL_ORDERS_MODE:"test",ARRIVAL_AUTO_PREVIEW_READ:"yes",ARRIVAL_ORDERS_DB_PROJECT:"prmwojrejszfdmoqebxb",ARRIVAL_ORDERS_ORIGIN:origin};
    expect(allowAutomaticPreview(settings)).toBe(true);
    expect(allowAutomaticPreview({...settings,VERCEL_ENV:"production"})).toBe(false);
    expect(allowAutomaticPreview({...settings,ARRIVAL_ORDERS_DB_PROJECT:"vdmpcrgpvjeuozbalbpt"})).toBe(false);
    expect(allowAutomaticPreview({...settings,ARRIVAL_AUTO_PREVIEW_READ:undefined})).toBe(true);
    expect(allowAutomaticPreview({...settings,ARRIVAL_AUTO_PREVIEW_READ:"no"})).toBe(false);
    expect(allowAutomaticPreview({...settings,ARRIVAL_ORDERS_ORIGIN:"https://www.goeast.ai"})).toBe(false);
  });
  it("refuses anonymous, other-host and write requests",async()=>{
    expect((await read("",{...deps,owner:null})).status).toBe(401);
    expect((await automaticPreviewRead(new Request("https://www.goeast.ai/?id="+id),deps)).status).toBe(404);
    expect((await automaticPreviewRead(new Request(origin+"/?id="+id,{method:"POST"}),deps)).status).toBe(405);
    expect(status).not.toHaveBeenCalled();
  });
  it("refresh reads only owner status and marks it private",async()=>{
    const response=await read();
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({state:"generating",deadline:"2026-11-30T10:30:00.000Z"});
    expect(status).toHaveBeenCalledWith(id,"owner-qa");
    expect(download).not.toHaveBeenCalled();
  });
  it("serves only supported formats with private attachment headers",async()=>{
    expect((await read("&file=html")).status).toBe(404);
    expect((await read("&file=pdf&file=png")).status).toBe(404);
    const response=await read("&file=pdf");
    expect(download).toHaveBeenCalledWith(id,"owner-qa","pdf");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("content-disposition")).toMatch(/attachment/);
    expect(await response.text()).toBe("%PDF-test");
    expect((await read("&file=pdf",{...deps,store:{...deps.store,download:vi.fn(async()=>null)}})).status).toBe(404);
  });
});
