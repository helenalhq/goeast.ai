import type { MetadataRoute } from "next";

// Keep private routes out of crawler queues for each group, not merely *;
// authorization/noindex remain independent controls.
const publicPaths = ["/", "/api/skills$", "/china-travel-cards/hotel/sample$"];
const restrictedPaths = ["/api/", "/china-airport-rail-backup-kit/start", "/china-airport-rail-backup-kit/complete", "/china-airport-rail-backup-kit/success", "/china-airport-rail-backup-kit/download", "/account", "/login", "/auth/", "/shanghai-arrival-check/order", "/china-travel-cards/hotel", "/china-travel-cards/itinerary?*id=", "/consult/iching/result", "/ziwei/synastry/result"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: publicPaths,
        disallow: restrictedPaths,
      },
      {
        userAgent: [
          "GPTBot",
          "ChatGPT-User",
          "OAI-SearchBot",
          "ClaudeBot",
          "anthropic-ai",
          "PerplexityBot",
          "Google-Extended",
          "Applebot-Extended",
          "Bytespider",
          "CCBot",
        ],
        allow: [...publicPaths, "/llms.txt", "/llms-full.txt"],
        disallow: restrictedPaths,
      },
    ],
    sitemap: "https://www.goeast.ai/sitemap.xml",
    host: "https://www.goeast.ai",
  };
}
