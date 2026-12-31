// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import BackupKitPage, { metadata } from "@/app/china-airport-rail-backup-kit/page";

const log = vi.hoisted(() => vi.fn());
vi.mock("@/lib/analytics", () => ({ logEvent: log }));
afterEach(() => { cleanup(); log.mockClear(); });

it("offers an honest free PDF sample and a planned rather than purchasable full kit", () => {
  const { container } = render(<BackupKitPage/>);
  expect(screen.getByRole("heading", { level: 1, name: "China Airport & Rail Backup Kit" })).toBeTruthy();
  const sample = screen.getByRole("link", { name: "Download free sample (PDF)" });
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
