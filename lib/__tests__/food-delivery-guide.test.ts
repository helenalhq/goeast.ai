import { describe, expect, it } from "vitest";
import { getInsightWithHtml } from "@/lib/insights";

const slug = "china-food-delivery-foreigner-guide";

describe("food delivery guide", () => {
  it("shows the current platforms and a complete hotel takeaway", async () => {
    const guide = await getInsightWithHtml(slug);
    expect(guide?.slug).toBe(slug);
    expect(guide?.title).toBe("How to Order Food Delivery in China as a Foreigner");
    expect(guide?.takeaways).toContain("Use your hotel’s Chinese address and confirm the allowed pickup point.");
    expect(guide?.content).toContain("淘宝闪购");
    expect(guide?.content).not.toMatch(/search ["“]饿了么|it works here|20-40 minutes/i);
  });

  it("gives a usable hotel note and one link to the existing free example without guaranteeing payments", async () => {
    const guide = await getInsightWithHtml(slug);
    expect(guide?.content).toContain("请把外卖送到酒店大堂的指定取餐处");
    expect(guide?.content.match(/href="\/china-arrival-check#examples"/g)).toHaveLength(1);
    expect(guide?.faqs?.[1].answer).toContain("Minimum orders and discounts vary.");
    expect(guide?.faqs?.[1].answer_zh).toContain("起送门槛和优惠因订单而异");
  });
});
