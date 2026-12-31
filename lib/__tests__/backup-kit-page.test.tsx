// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import BackupKitPage, { metadata } from "@/app/china-airport-rail-backup-kit/page";

const log = vi.hoisted(() => vi.fn());
vi.mock("@/lib/analytics", () => ({ logEvent: log }));
afterEach(() => { cleanup(); log.mockClear(); vi.unstubAllEnvs(); });

it("offers an honest free PDF sample and a planned rather than purchasable full kit", () => {
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("VERCEL_GIT_COMMIT_REF", "feat/goeast-guide-first-pdf-kit-20261231");
  const { container } = render(<BackupKitPage/>);
  expect(screen.getByRole("heading", { level: 1, name: "China Airport & Rail Backup Kit" })).toBeTruthy();
  const sample = screen.getByRole("link", { name: "Download free sample (PDF)" });
  const asideHeading = screen.getByRole("heading", { name: "Free sample" });
  const detailHeading = screen.getByRole("heading", { name: "What is in the free sample?" });
  expect(asideHeading.compareDocumentPosition(detailHeading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(sample.getAttribute("href")).toBe("/downloads/china-airport-rail-backup-kit-sample.pdf");
  expect(sample.hasAttribute("download")).toBe(true);
  sample.addEventListener("click", event => event.preventDefault());
  fireEvent.click(sample);
  expect(log).toHaveBeenCalledWith("backup_kit_sample_clicked", { source: "kit_page" });
  expect(screen.getByText(/Planned full kit · US\$5\.99 one-time/)).toBeTruthy();
  expect(screen.getByRole("heading", { name: "What the 17-page full kit includes" })).toBeTruthy();
  expect(screen.getByText("Purchase is not yet available. Payment is not enabled.")).toBeTruthy();
  expect(container.querySelector("a[href*='creem.io'], form, [itemtype*='Offer']")).toBeNull();
  expect(container.querySelector("script[type='application/ld+json']")?.textContent).not.toContain('"@type":"Offer"');
  expect(metadata.alternates?.canonical).toBe("https://www.goeast.ai/china-airport-rail-backup-kit");
});


it("links the actual sample screenshot to the downloadable PDF", () => {
  render(<BackupKitPage/>);
  expect(screen.getByAltText("Preview of the China Airport & Rail Backup Kit: Shanghai transfer worksheet and bilingual phrase cards")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Download the free preview shown here" }).getAttribute("href")).toBe("/downloads/china-airport-rail-backup-kit-sample.pdf");
});

it("starts a server checkout only in the intended configured Preview branch, never production or other branches", () => {
  vi.stubEnv("VERCEL_ENV", "preview");
  vi.stubEnv("VERCEL_GIT_COMMIT_REF", "feat/goeast-guide-first-pdf-kit-20261231");
  vi.stubEnv("VERCEL_URL", "test.vercel.app");
  vi.stubEnv("GOEAST_KIT_CREEM_TEST_KEY", "creem_test_fixture");
  vi.stubEnv("GOEAST_KIT_CREEM_TEST_PRODUCT", "prod_GoEastFixture");
  vi.stubEnv("GOEAST_KIT_COOKIE_SECRET", "f".repeat(64));
  vi.stubEnv("GOEAST_KIT_PRIVATE_PDF_URL", "https://vdmpcrgpvjeuozbalbpt.supabase.co/storage/v1/object/sign/goeast-kit-preview-20261231/GoEast_China_Airport_Rail_Backup_Kit_v1.pdf?token=test-fixture");
  const ui = render(<BackupKitPage/>);
  expect(screen.getByRole("button", { name: "Test checkout · US$5.99" }).closest("form")?.getAttribute("action")).toBe("/china-airport-rail-backup-kit/start");
  expect(screen.getByText(/No real payment/)).toBeTruthy();
  vi.stubEnv("GOEAST_KIT_CREEM_TEST_PRODUCT", "");
  ui.rerender(<BackupKitPage/>);
  expect(screen.queryByRole("button", { name: /Test checkout/ })).toBeNull();
  vi.stubEnv("GOEAST_KIT_CREEM_TEST_PRODUCT", "prod_GoEastFixture");
  vi.stubEnv("VERCEL_GIT_COMMIT_REF", "other-preview");
  ui.rerender(<BackupKitPage/>);
  expect(screen.queryByRole("button", { name: /Test checkout/ })).toBeNull();
  vi.stubEnv("VERCEL_GIT_COMMIT_REF", "feat/goeast-guide-first-pdf-kit-20261231");
  vi.stubEnv("VERCEL_ENV", "production");
  ui.rerender(<BackupKitPage/>);
  expect(screen.queryByRole("button", { name: /Test checkout/ })).toBeNull();
});

it("shows live one-time payment, accurate offer and order recovery without Test copy only when production is enabled",()=>{
 vi.stubEnv("VERCEL_ENV","production");vi.stubEnv("VERCEL_GIT_COMMIT_REF","main");vi.stubEnv("GOEAST_KIT_LIVE_ENABLED","true");
 vi.stubEnv("GOEAST_KIT_CREEM_LIVE_KEY","creem_live_fixture");vi.stubEnv("GOEAST_KIT_CREEM_LIVE_PRODUCT","prod_LiveFixture");vi.stubEnv("GOEAST_KIT_LIVE_COOKIE_SECRET","b".repeat(64));
 vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL","https://vdmpcrgpvjeuozbalbpt.supabase.co");vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY","fixture-service-role");
 const {container,rerender}=render(<BackupKitPage/>);
 expect(screen.getByRole("button",{name:"Buy complete PDF · US$5.99"}).closest("form")?.getAttribute("action")).toBe("/china-airport-rail-backup-kit/start");
 expect(screen.getByRole("link",{name:"Access your Creem order"}).getAttribute("href")).toBe("https://creem.io/portal/login");
 expect(container.textContent).not.toMatch(/Test checkout|Planned full kit|Live checkout is not enabled|not available for live purchase yet/);
 expect([...container.querySelectorAll('script[type="application/ld+json"]')].some(x=>x.textContent?.includes('"@type":"Offer"'))).toBe(true);
 vi.stubEnv("GOEAST_KIT_LIVE_ENABLED","false");rerender(<BackupKitPage/>);expect(screen.queryByRole("button",{name:/Buy complete PDF/})).toBeNull();
});
