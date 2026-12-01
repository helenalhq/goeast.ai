import { expect, it } from "vitest";
import { renderVercelArrivalQA } from "../arrival-vercel-renderer.mjs";
import { PDFDocument } from "pdf-lib";

const id="10000000-0000-4000-8000-000000000001";
const project="prmwojrejszfdmoqebxb";
const env={VERCEL_ENV:"preview",ARRIVAL_ORDERS_MODE:"test",ARRIVAL_ORDERS_ORIGIN:"https://preview.goeast.ai",ARRIVAL_ORDERS_DB_PROJECT:project,ARRIVAL_AUTO_PREVIEW_SETTLEMENT:"yes"};
const trip={date:"2026-12-04",flight:"ZZ0001",hotel:"GOEAST INTERNAL QA - NOT A CUSTOMER",terminal:"T1",localTime:"17:05",preferences:["no_mobile_data"]};
it("makes a readable QA PDF and Chinese card using the Next.js Node runtime alone",async()=>{
  const files=await renderVercelArrivalQA(id,{env,trip});
  expect(files.pdf.data.toString("ascii",0,5)).toBe("%PDF-");
  expect((await PDFDocument.load(files.pdf.data)).getPageCount()).toBe(1);
  expect(files.png.data.readUInt32BE(16)).toBe(1100);
  expect(files.png.data.readUInt32BE(20)).toBe(360);
  expect(files.png.data.length).toBeGreaterThan(5000);
});
it("rejects all real or production input",async()=>{
  await expect(renderVercelArrivalQA(id,{env:{...env,VERCEL_ENV:"production"},trip})).rejects.toThrow();
  await expect(renderVercelArrivalQA(id,{env,trip:{...trip,flight:"CA100"}})).rejects.toThrow();
});

it("renders a separate Daxing synthetic PDF but rejects a swapped airport or terminal",async()=>{
  const pkx={...trip,airport:"PKX",flight:"ZZ0004",terminal:"Main terminal"};
  const files=await renderVercelArrivalQA(id,{env,trip:pkx});
  expect((await PDFDocument.load(files.pdf.data)).getPageCount()).toBe(1);
  expect(files.png.data.length).toBeGreaterThan(5000);
  await expect(renderVercelArrivalQA(id,{env,trip:{...pkx,airport:"PVG"}})).rejects.toThrow();
  await expect(renderVercelArrivalQA(id,{env,trip:{...pkx,terminal:"T2"}})).rejects.toThrow();
});
