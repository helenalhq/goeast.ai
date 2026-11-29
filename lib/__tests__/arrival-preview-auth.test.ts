import { afterEach, expect, it, vi } from "vitest";
import { arrivalPreviewAuthOptions, arrivalPreviewRequest, ARRIVAL_PREVIEW_COOKIE } from "../arrival-preview-auth";

const project="prmwojrejszfdmoqebxb";
const origin="https://preview.goeast.ai";
afterEach(()=>vi.unstubAllEnvs());
it("only uses the designated project and an isolated cookie in Preview",()=>{
  vi.stubEnv("VERCEL_ENV","preview");
  vi.stubEnv("ARRIVAL_ORDERS_MODE","test");
  vi.stubEnv("ARRIVAL_ORDERS_ORIGIN",origin);
  vi.stubEnv("ARRIVAL_ORDERS_DB_PROJECT",project);
  vi.stubEnv("ARRIVAL_ORDERS_TEST_SUPABASE_KEY","sb_publishable_example");
  expect(arrivalPreviewAuthOptions()).toEqual({url:`https://${project}.supabase.co`,key:"sb_publishable_example"});
  expect(ARRIVAL_PREVIEW_COOKIE).toMatch(/^__Host-/);
  vi.stubEnv("ARRIVAL_ORDERS_DB_PROJECT","vdmpcrgpvjeuozbalbpt");
  expect(arrivalPreviewAuthOptions()).toBeNull();
  vi.stubEnv("ARRIVAL_ORDERS_DB_PROJECT",project);
  vi.stubEnv("ARRIVAL_ORDERS_TEST_SUPABASE_KEY","sb_secret_example");
  expect(arrivalPreviewAuthOptions()).toBeNull();
  vi.stubEnv("ARRIVAL_ORDERS_TEST_SUPABASE_KEY","sb_publishable_example");
  vi.stubEnv("VERCEL_ENV","production");
  expect(arrivalPreviewAuthOptions()).toBeNull();
});
it("rejects unrelated hosts for read and write, and requires origin on POST",()=>{
  expect(arrivalPreviewRequest(new Request(origin+"/api/arrival-orders/orders"),origin)).toBe(true);
  expect(arrivalPreviewRequest(new Request("https://wrong.example/api/arrival-orders/orders"),origin)).toBe(false);
  expect(arrivalPreviewRequest(new Request(origin+"/api/arrival-orders/orders",{method:"POST"}),origin)).toBe(false);
  expect(arrivalPreviewRequest(new Request(origin+"/api/arrival-orders/orders",{method:"POST",headers:{origin}}),origin)).toBe(true);
});
