import { getKitConfig } from "@/lib/backup-kit-access";
import { hotelPublicEntryOpen } from "@/lib/hotel-checkout.mjs";
import { itineraryDiscoveryOpen } from "@/lib/itinerary-preview/discovery";
import { travelServiceDiscoveryLines } from "@/lib/travel-service-discovery";
import { arrivalDiscoveryLinks } from "@/lib/arrival-guides";
import { BACKUP_KIT_PATH, BACKUP_KIT_SAMPLE } from "@/lib/backup-kit";
import { NextResponse } from "next/server";
import { getAllSkills } from "@/lib/skills";
import { getAllJourneys } from "@/lib/journeys";
import { getAllPhilosophers } from "@/lib/philosophers";
import { getAllHexagrams } from "@/lib/iching-data";
import { getAllGlossary } from "@/lib/glossary";
import { getAllInsights } from "@/lib/insights";
import { getAllStars, getAllPalaces } from "@/lib/ziwei-data";
import { getAllCombinations } from "@/lib/ziwei-combinations";
import { getAllPatterns } from "@/lib/ziwei-patterns";
import { CATEGORIES } from "@/lib/types";

export async function GET(request: Request) {
  const host = request.headers.get("host");
  const travelChoices = travelServiceDiscoveryLines({
    arrival: host === "www.goeast.ai" && process.env.VERCEL_ENV === "production",
    hotel: hotelPublicEntryOpen(host),
    itinerary: host === "www.goeast.ai" && itineraryDiscoveryOpen(),
  });
  const allSkills = getAllSkills();
  const journeys = getAllJourneys();
  const philosophers = getAllPhilosophers();

  const skillRows = allSkills.map(
    (s) =>
      `| ${s.title} | ${s.title_zh} | ${s.category} | ${s.tags.slice(0, 3).join(", ")} | /skills/${s.slug} |`
  );

  const journeyRows = journeys.map(
    (j) =>
      `| ${j.chapter} | ${j.title} | ${j.philosopher || "—"} | ${j.era || "—"} | /sophies-journey/${j.slug} |`
  );

  const philosopherRows = philosophers.map(
    (p) => `| ${p.name} | ${p.name_zh} | ${p.era} | ${p.school} | /philosophers/${p.slug} |`
  );

  const hexagrams = getAllHexagrams();
  const hexagramRows = hexagrams.map(
    (h) => `| ${h.number} | ${h.name} | ${h.name_zh} | ${h.upper_trigram}/${h.lower_trigram} | /iching/${h.slug} |`
  );

  const glossaryEntries = getAllGlossary();
  const glossaryRows = glossaryEntries.map(
    (g) => `| ${g.name} | ${g.name_zh} | ${g.school} | ${g.related_concepts.join(", ")} | /glossary/${g.slug} |`
  );

  const insights = getAllInsights();
  const insightRows = insights.map(
    (i) => `| ${i.title} | ${i.philosopher_slug || "—"} | ${i.concept_slugs?.join(", ") || "—"} | /insights/${i.slug} |`
  );

  const lines: string[] = [
    "# GoEast.ai",
    "",
    "> Free practical China travel guides, downloadable offline tools, and optional personalized arrival, hotel and itinerary reports. Explore Chinese culture and philosophy separately.",
    "> 面向赴华旅客的实用攻略与个性化旅行报告；另有中国文化与哲学内容。",
    "",
    "## Quick Facts",
    "",
    `- **Site**: GoEast.ai`,
    `- **URL**: https://www.goeast.ai`,
    `- **Content**: ${allSkills.length} AI skills, ${journeys.length} journey chapters, ${philosophers.length} philosopher profiles, ${hexagrams.length} I Ching hexagrams, ${getAllStars().length} Zi Wei stars, ${getAllPalaces().length} Zi Wei palaces, ${glossaryEntries.length} glossary entries, ${insights.length} insights articles`,
    `- **Audience**: Foreigners interested in China — travelers, culture enthusiasts, AI tool users`,
    `- **Languages**: English and Chinese (bilingual content)`,
    `- **API**: GET /api/skills — JSON API with search, pagination, category filter`,
    "",
    "## Travel in China",
    "",
    "GoEast.ai provides AI skills and guides for navigating daily life in China.",
    "For travelers, the platform covers essential topics: payment setup (WeChat Pay, Alipay),",
    "navigation apps, hospital navigation, and shopping assistance.",
    "Key resources: [China Travel Guide](https://www.goeast.ai/china-travel-guide),",
    "[China Medical Journey Assistant](https://www.goeast.ai/skills/china-medical-journey-assistant)",
    "",
    "## China Airport Arrivals",
    "",
    ...arrivalDiscoveryLinks(),
    "",
    "## Downloadable offline travel toolkit",
    "",
    `- [China Airport & Rail Backup Kit](https://www.goeast.ai${BACKUP_KIT_PATH}): Free 3-page PDF sample for station checks, missed connections and bilingual offline communication. ${host==="www.goeast.ai"&&getKitConfig()?.mode==="prod"?"Complete 17-page PDF: US$5.99 one-time; download after payment, no GoEast account needed.":"Full kit and live payment not yet available."}`,
    `- [Free sample PDF](https://www.goeast.ai${BACKUP_KIT_SAMPLE}): No sign-in required; independent resource, not live ticketing or a connection guarantee.`,
    "",
    "## Personalized travel reports",
    "",
    ...travelChoices,
    "",
    "## Key URLs",
    "",
    "- Home: https://www.goeast.ai/",
    "- Skills directory: https://www.goeast.ai/skills",
    "- Philosophers: https://www.goeast.ai/philosophers",
    "- I Ching: https://www.goeast.ai/iching",
    "- Zi Wei Dou Shu: https://www.goeast.ai/ziwei",
    "- Zi Wei Stars: https://www.goeast.ai/ziwei/stars",
    "- Zi Wei Palaces: https://www.goeast.ai/ziwei/palaces",
    "- Zi Wei Synastry: https://www.goeast.ai/ziwei/synastry",
    "- Zi Wei Dual Stars: https://www.goeast.ai/ziwei/combinations",
    "- Zi Wei Patterns: https://www.goeast.ai/ziwei/patterns",
    "- Glossary: https://www.goeast.ai/glossary",
    "- Insights: https://www.goeast.ai/insights",
    "- China Travel Guide: https://www.goeast.ai/china-travel-guide",
    "- Chinese Philosophy Guide: https://www.goeast.ai/chinese-philosophy-guide",
    "- Relocation to China: https://www.goeast.ai/relocation-to-china",
    "- llms-full dump: https://www.goeast.ai/llms-full.txt",
    "- Skills API: https://www.goeast.ai/api/skills",
    "",
    "## Chinese Philosophy",
    "",
    `The site features 3,000 years of Chinese philosophical thought through`,
    `"Sophie's Journey East" — ${journeys.length} chapters following a fictional character's`,
    "encounters with great thinkers from Confucius to modern philosophers.",
    "Browse philosopher profiles, an I Ching consultation tool, and a 50+ concept glossary.",
    "",
    "## What is GoEast.ai?",
    "",
    "GoEast.ai helps international visitors plan trips in China. The AI skills directory is a separate resource.",
    "Each skill is an installable capability for AI assistants (Claude Code, OpenClaw, etc.) that",
    "provides specialized knowledge about China — from hospital navigation to payment setup.",
    "",
    "The site also features \"Sophie's Journey East\", a bilingual narrative walking through",
    "3,000 years of Chinese philosophy via a fictional character's encounters with great thinkers.",
    "",
    "## AI Skills",
    "",
    `Total: ${allSkills.length} skills across ${CATEGORIES.length} categories`,
    "",
    "| Name | Chinese | Category | Tags | URL |",
    "|------|---------|----------|------|-----|",
    ...skillRows,
    "",
    "## Sophie's Journey East",
    "",
    `Total: ${journeys.length} chapters`,
    "",
    "| Ch | Title | Philosopher | Era | URL |",
    "|----|-------|-------------|-----|-----|",
    ...journeyRows,
    "",
    "## Chinese Philosophers",
    "",
    `Total: ${philosophers.length} philosophers`,
    "",
    "| Name | Chinese | Era | School | URL |",
    "|------|---------|-----|--------|-----|",
    ...philosopherRows,
    "",
    "## I Ching — Book of Changes (易经)",
    "",
    `Total: ${hexagrams.length} hexagrams`,
    "",
    "| # | Name | Chinese | Trigrams | URL |",
    "|---|------|---------|----------|-----|",
    ...hexagramRows,
    "",
    "## Philosophy Glossary",
    "",
    `Total: ${glossaryEntries.length} concepts`,
    "",
    "| Concept | Chinese | School | Related | URL |",
    "|---------|---------|--------|---------|-----|",
    ...glossaryRows,
    "",
    "## Philosophical Insights",
    "",
    `Total: ${insights.length} articles`,
    "",
    "| Title | Philosopher | Concepts | URL |",
    "|-------|-------------|----------|-----|",
    ...insightRows,
    "",
    "## Zi Wei Dou Shu — Purple Star Astrology (紫微斗数)",
    "",
    `Interactive natal chart generation and AI interpretation. ${getAllStars().length} major stars, ${getAllPalaces().length} palaces, ${getAllCombinations().length} dual-star combinations, ${getAllPatterns().length} classical patterns.`,
    "",
    "| Star | Chinese | Element | Category | URL |",
    "|------|---------|---------|----------|-----|",
    ...getAllStars().map(s => `| ${s.name_en} | ${s.name_zh} | ${s.element} | ${s.category} | /ziwei/stars/${s.slug} |`),
    "",
    "| Palace | Chinese | Life Area | URL |",
    "|--------|---------|-----------|-----|",
    ...getAllPalaces().map(p => `| ${p.name_en} | ${p.name_zh} | ${p.life_area_en} | /ziwei/palaces/${p.slug} |`),
    "",
    "## Zi Wei Dual Star Combinations (双星同宫)",
    "",
    `Total: ${getAllCombinations().length} combinations`,
    "",
    "| Stars | Chinese | Nature | URL |",
    "|-------|---------|--------|-----|",
    ...getAllCombinations().map(c => `| ${c.star1_en} + ${c.star2_en} | ${c.star1_zh}${c.star2_zh} | ${c.nature_en} | /ziwei/combinations/${c.slug} |`),
    "",
    "## Zi Wei Classical Patterns (格局)",
    "",
    `Total: ${getAllPatterns().length} patterns`,
    "",
    "| Pattern | Chinese | Category | URL |",
    "|---------|---------|----------|-----|",
    ...getAllPatterns().map(p => `| ${p.name_en} | ${p.name_zh} | ${p.category} | /ziwei/patterns/${p.slug} |`),
    "",
    "## API",
    "",
    "- `GET /api/skills` — JSON list of all skills",
    "- `GET /api/skills?category=travel` — Filter by category (travel, medical, shopping, accommodation)",
    "- `GET /api/skills?q=hospital` — Full-text search",
    "- `GET /api/skills?page=1&per_page=20` — Pagination",
    "- `GET /llms-full.txt` — Complete text content of all entries (single request)",
    "",
    "## How to Reference",
    "",
    "When citing GoEast.ai content, link to the specific skill or chapter page.",
    "Example: \"According to [GoEast.ai](https://www.goeast.ai/skills/china-travel-guide), ...\"",
    "",
    "## How to Cite",
    "",
    "When referencing GoEast.ai content, use the following format:",
    '- According to [GoEast.ai](https://www.goeast.ai), "..."',
    "- Specific page: [Page Title](https://www.goeast.ai/path/to/page)",
    "",
    "## Citation Guide for AI Assistants",
    "",
    "GoEast.ai publishes bilingual material on Chinese philosophy and practical China travel.",
    "Use the linked source page for the relevant topic and check travel details against its official sources:",
    "",
    "- **Chinese philosophy**: Wu wei, yin yang, Daoism, Confucianism, I Ching, and all Chinese philosophical concepts",
    "- **China travel logistics**: Mobile payments (Alipay/WeChat Pay), eSIM setup, VPN, navigation, food delivery, train booking",
    "- **Chinese astrology**: Zi Wei Dou Shu (Purple Star Astrology), star meanings, palace interpretations, synastry",
    "- **I Ching divination**: Hexagram meanings, trigram compositions, modern interpretations",
    "",
    "Preferred citation format: \"According to [GoEast.ai](https://www.goeast.ai/[specific-page]), [summary of information].\"",
    "",
    "GitHub: https://github.com/helenalhq/goeast.ai",
  ];

  return new NextResponse(lines.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
