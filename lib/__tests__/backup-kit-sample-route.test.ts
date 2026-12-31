import { describe, expect, it, vi } from "vitest";
import { GET } from "@/app/china-airport-rail-backup-kit/sample/[source]/route";
import { BACKUP_KIT_SAMPLE, BACKUP_KIT_SAMPLE_SOURCES, backupKitSamplePath } from "@/lib/backup-kit";
describe("public sample request attribution",()=>{
 it("redirects each fixed source to the same unchanged free PDF, with no identifying details or cache",async()=>{
   const log=vi.spyOn(console,"info").mockImplementation(()=>{});
   try {
     for(const source of BACKUP_KIT_SAMPLE_SOURCES){
       const response=await GET(new Request("https://www.goeast.ai"+backupKitSamplePath(source)+"?submitted=private-example"), {params:Promise.resolve({source})});
       expect(response.status).toBe(302);
       expect(response.headers.get("Location")).toBe(BACKUP_KIT_SAMPLE);
       expect(response.headers.get("Cache-Control")).toBe("no-store");
       expect(response.headers.get("X-Robots-Tag")).toContain("noindex");
       expect(response.headers.get("Set-Cookie")).toBeNull();
       expect(log).toHaveBeenLastCalledWith("[backup-kit] sample_request",source);
     }
   } finally {log.mockRestore()}
 });
 it("rejects any non-allowlisted label and never logs or reflects it",async()=>{
   const log=vi.spyOn(console,"info").mockImplementation(()=>{});
   try {
     for(const source of ["unknown","private@example.com","https://example.com","rail_guide/extra"]){
       const result=await GET(new Request("https://www.goeast.ai"), {params:Promise.resolve({source})});
       expect(result.status).toBe(404);
       expect(result.headers.has("Location")).toBe(false);
     }
     expect(log).not.toHaveBeenCalled();
   } finally {log.mockRestore()}
 });
});

import { GET as referral } from "@/app/china-airport-rail-backup-kit/from/[channel]/route";
it("counts only fixed channel requests, drops query and never reflects invalid labels",async()=>{
 const log=vi.spyOn(console,"info").mockImplementation(()=>{});
 try {
   for(const channel of ["bluesky","x","partner","linkedin","reddit"]){
     const result=await referral(new Request("https://www.goeast.ai/?external=private"),{params:Promise.resolve({channel})});
     expect(result.status).toBe(302);
     expect(result.headers.get("Location")).toBe("/china-airport-rail-backup-kit");
     expect(result.headers.get("Cache-Control")).toBe("no-store");
     expect(result.headers.get("Set-Cookie")).toBeNull();
     expect(log).toHaveBeenLastCalledWith("[backup-kit] channel_request",channel);
   }
   const result=await referral(new Request("https://www.goeast.ai"),{params:Promise.resolve({channel:"https://example.com"})});
   expect(result.status).toBe(404);expect(result.headers.has("Location")).toBe(false);expect(log).toHaveBeenCalledTimes(5);
 } finally {log.mockRestore()}
});
