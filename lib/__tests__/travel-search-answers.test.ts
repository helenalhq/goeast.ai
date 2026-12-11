import { describe, expect, it } from "vitest";
import { getInsightWithHtml } from "@/lib/insights";
import sitemap from "@/app/sitemap";
import { BEIJING_TRANSFER_REVIEWED, cityArrivalPath } from "@/lib/arrival-guides";

describe("GoEast search answers", () => {
  it("renders a stable, public answer with nearby primary sources", async () => {
    const guide = await getInsightWithHtml("china-high-speed-rail-12306-guide");
    expect(guide?.content).toContain('id="hangzhou-pudong-flight"');
    expect(guide?.content).toContain("if missing the first workable train");
    expect(guide?.content).toContain("www.ceairgroup.com");
    expect(guide?.content).toContain("Station bag drop does not protect separately booked rail and air tickets");
  });

  it("keeps the Beijing question on the existing guide URL with its actual edit date", () => {
    const target = "https://www.goeast.ai" + cityArrivalPath("beijing");
    const urls = sitemap().filter(entry => entry.url === target);
    expect(urls).toHaveLength(1);
    expect(urls[0].lastModified).toEqual(new Date(BEIJING_TRANSFER_REVIEWED));
  });
});
