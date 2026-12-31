import { MetadataRoute } from "next";
import { getSkillSlugs, getSkillBySlug } from "@/lib/skills";
import { getJourneySlugs } from "@/lib/journeys";
import { getPhilosopherSlugs } from "@/lib/philosophers";
import { CATEGORIES } from "@/lib/types";
import { getAllHexagrams } from "@/lib/iching-data";
import { getGlossarySlugs } from "@/lib/glossary";
import { getInsightSlugs, getInsightBySlug } from "@/lib/insights";
import { getAllStars, getAllPalaces } from "@/lib/ziwei-data";
import { getAllCombinations } from "@/lib/ziwei-combinations";
import { getAllPatterns } from "@/lib/ziwei-patterns";
import { ARRIVAL_HUB, ARRIVAL_REVIEWED, BEIJING_TRANSFER_REVIEWED, SHANGHAI_SAMPLE, arrivalCities, cityArrivalPath } from "@/lib/arrival-guides";
import { ITINERARY_SERVICE_PATH } from "@/lib/itinerary-preview/discovery";
import { HOTEL_SAMPLE_PATH } from "@/lib/travel-service-discovery";
import { BACKUP_KIT_PATH, BACKUP_KIT_REVIEWED } from "@/lib/backup-kit";
import { ATLAS_REVIEWED, CULTURE_ATLAS_PATH } from "@/lib/cultural-atlas";
import fs from "fs";
import path from "path";

/** Get the last modified date for a content file, with optional frontmatter date override */
function getContentDate(slug: string, dir: string, frontmatterDate?: string): Date {
  if (frontmatterDate) {
    const parsed = new Date(frontmatterDate);
    if (!isNaN(parsed.getTime())) return parsed;
  }
  const filePath = path.join(process.cwd(), "content", dir, `${slug}.md`);
  if (fs.existsSync(filePath)) {
    return fs.statSync(filePath).mtime;
  }
  return new Date();
}

/** Content dates for app-code pages (not content files): set explicitly when
 *  the page's visible content actually changes — never `new Date()`, which
 *  would mark every build as a content update. */
const CONTENT_DATES = {
  home: new Date(BACKUP_KIT_REVIEWED),
  consultIching: new Date("2026-11-02"),
  exampleWritingHabit: new Date("2026-11-02"),
};

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://www.goeast.ai";

  const skillPages = getSkillSlugs().map((slug) => {
    const skill = getSkillBySlug(slug);
    return {
      url: `${baseUrl}/skills/${slug}`,
      lastModified: getContentDate(slug, "skills", skill?.updated_at),
      changeFrequency: "weekly" as const,
      priority: 0.8,
    };
  });

  const categoryPages = CATEGORIES.map((cat) => ({
    url: `${baseUrl}/categories/${cat.id}`,
    lastModified: new Date(),
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

  const journeyPages = getJourneySlugs().map((slug) => ({
    url: `${baseUrl}/sophies-journey/${slug}`,
    lastModified: getContentDate(slug, "journeys"),
    changeFrequency: "monthly" as const,
    priority: 0.8,
  }));

  const philosopherPages = getPhilosopherSlugs().map((slug) => ({
    url: `${baseUrl}/philosophers/${slug}`,
    lastModified: getContentDate(slug, "philosophers"),
    changeFrequency: "monthly" as const,
    priority: 0.8,
  }));

  const ichingHexagramPages = getAllHexagrams().map((h) => ({
    url: `${baseUrl}/iching/${h.slug}`,
    lastModified: new Date(),
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  const ziweiStarPages = getAllStars().map((s) => ({
    url: `${baseUrl}/ziwei/stars/${s.slug}`,
    lastModified: new Date(),
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  const ziweiPalacePages = getAllPalaces().map((p) => ({
    url: `${baseUrl}/ziwei/palaces/${p.slug}`,
    lastModified: new Date(),
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  const ziweiCombinationPages = getAllCombinations().map((c) => ({
    url: `${baseUrl}/ziwei/combinations/${c.slug}`,
    lastModified: new Date(),
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  const ziweiPatternPages = getAllPatterns().map((p) => ({
    url: `${baseUrl}/ziwei/patterns/${p.slug}`,
    lastModified: new Date(),
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  const glossaryPages = getGlossarySlugs().map((slug) => ({
    url: `${baseUrl}/glossary/${slug}`,
    lastModified: getContentDate(slug, "glossary"),
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));

  const insightPages = getInsightSlugs().map((slug) => {
    const insight = getInsightBySlug(slug);
    return {
      url: `${baseUrl}/insights/${slug}`,
      lastModified: getContentDate(slug, "insights", insight?.updated_at || insight?.published_at),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    };
  });

  return [
    { url: baseUrl + ITINERARY_SERVICE_PATH, lastModified: new Date("2026-12-29") },
    { url: baseUrl + BACKUP_KIT_PATH, lastModified: new Date(BACKUP_KIT_REVIEWED) },
    ...(process.env.VERCEL_ENV === "production" ? [{ url: baseUrl + HOTEL_SAMPLE_PATH, lastModified: new Date("2026-12-11") }, { url: baseUrl + CULTURE_ATLAS_PATH, lastModified: new Date(ATLAS_REVIEWED) }] : []),
    ...[ARRIVAL_HUB, SHANGHAI_SAMPLE, ...arrivalCities.map(city => cityArrivalPath(city.slug))].map(route => ({
      url: baseUrl + route,
      lastModified: new Date(route === cityArrivalPath("beijing") ? BEIJING_TRANSFER_REVIEWED : ARRIVAL_REVIEWED),
    })),
    {
      url: baseUrl,
      lastModified: CONTENT_DATES.home,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${baseUrl}/sophies-journey`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/skills`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.8,
    },
    ...journeyPages,
    ...philosopherPages,
    ...ichingHexagramPages,
    ...ziweiStarPages,
    ...ziweiPalacePages,
    ...ziweiCombinationPages,
    ...ziweiPatternPages,
    ...glossaryPages,
    ...insightPages,
    ...skillPages,
    ...categoryPages,
    {
      url: `${baseUrl}/philosophers`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/iching`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/daily-iching`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/ziwei`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/ziwei/stars`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/ziwei/palaces`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/ziwei/combinations`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/ziwei/patterns`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/ziwei/synastry`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/glossary`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/insights`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/china-travel-guide`,
      lastModified: new Date(BACKUP_KIT_REVIEWED),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/chinese-philosophy-guide`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/relocation-to-china`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${baseUrl}/consult`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/consult/iching`,
      lastModified: CONTENT_DATES.consultIching,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/examples/iching-writing-habit`,
      lastModified: CONTENT_DATES.exampleWritingHabit,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${baseUrl}/pricing`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${baseUrl}/about`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.3,
    },
    {
      url: `${baseUrl}/submit`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.3,
    },
    {
      url: `${baseUrl}/contact`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.3,
    },
  ];
}
