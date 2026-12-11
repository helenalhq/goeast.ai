import type { Metadata } from "next";

export const ARRIVAL_HUB = "/china-arrival-guide";
export const SHANGHAI_SAMPLE = "/china-arrival-check";
export const ARRIVAL_REVIEWED = "2026-11-29";
export const BEIJING_TRANSFER_REVIEWED = "2026-12-11";
const SITE = "https://www.goeast.ai";
const SHARE_IMAGE = "/images/china-arrival-share.png";
type Airport = { code: string; name: string; chinese: string; option: string; source: string };
type City = {
  slug: string; name: string; airports: Airport[]; summary: string;
  late: string; question: string; answer: string; sourceLabel: string; source: string;
};

export const arrivalCities: City[] = [
  {
    slug: "shanghai", name: "Shanghai",
    summary: "Pudong (PVG) and Hongqiao (SHA) are on different sides of Shanghai. Check the airport code before you choose a route or give your hotel an arrival estimate.",
    airports: [
      { code: "PVG", name: "Pudong International Airport", chinese: "上海浦东国际机场", option: "Metro Line 2 is a daytime option toward central Shanghai. Check the last usable connection to your hotel, not just the last train out of the airport.", source: "https://english.shanghai.gov.cn/en-Individuals-Transportation-PublicTransport/20260813/7366238930024ac8b22e5adf82217bd8.html" },
      { code: "SHA", name: "Hongqiao International Airport", chinese: "上海虹桥国际机场", option: "Start with Line 10 at Terminal 1. Terminal 2 also has Line 2; Hongqiao Railway Station is a separate stop, so do not follow a railway-station pin to meet a driver at the terminal.", source: "https://english.shanghai.gov.cn/en-Individuals-Transportation-PublicTransport/20260813/7366238930024ac8b22e5adf82217bd8.html" },
    ],
    late: "If baggage claim or a delay makes your final metro connection unlikely, go to the signed official taxi queue at your terminal. Show your hotel’s Chinese name, branch and street address; check payment before departure.",
    question: "Does the Airport Link Line go directly to Hongqiao Terminal 1?",
    answer: "No. Its Hongqiao airport stop is at Terminal 2. If you need Terminal 1, check the separate terminal connection and allow extra time; do not plan on a direct ride to T1.",
    sourceLabel: "Shanghai government: Airport Link Line station guide", source: "https://english.shanghai.gov.cn/en-Transportation/20241231/f66f14bbd4b549ab88e6f3aec375790c.html",
  },
  {
    slug: "beijing", name: "Beijing",
    summary: "Beijing has two major airports with different express lines. PEK is Capital Airport, and PKX is Daxing. The airport code matters more than the generic “Beijing” label on a hotel transfer booking.",
    airports: [
      { code: "PEK", name: "Beijing Capital International Airport", chinese: "北京首都国际机场", option: "Capital Airport Express serves T2 and T3 and connects at Sanyuanqiao, Dongzhimen and Beixinqiao. Choose the interchange that fits the exact hotel branch.", source: "https://www.bcia.com.cn/wljc.html" },
      { code: "PKX", name: "Beijing Daxing International Airport", chinese: "北京大兴国际机场", option: "Daxing Airport Express is a separate line. Check the route from PKX to Caoqiao and your onward service before buying a ticket.", source: "https://english.beijing.gov.cn/specials/beijingservice/pkx/trafficsix/" },
    ],
    late: "Confirm the actual airport and your last hotel connection before using an express train. If you miss it, check the official airport bus for your destination or use the signed taxi queue rather than traveling to a closed interchange.",
    question: "Can I use the same Airport Express from PEK and PKX?",
    answer: "No. Capital Airport Express and Daxing Airport Express are different lines. A route to Dongzhimen for PEK is not a route out of PKX.",
    sourceLabel: "Beijing government: Capital Airport ground transport", source: "https://english.beijing.gov.cn/specials/beijingservice/pek/trafficsix/",
  },
  {
    slug: "guangzhou", name: "Guangzhou",
    summary: "Start with your current Baiyun (CAN) terminal. Guangzhou announced the move of T1 flights to T3 in May 2026; older instructions sending arrivals to T1 can be misleading.",
    airports: [
      { code: "CAN", name: "Guangzhou Baiyun International Airport", chinese: "广州白云国际机场", option: "From T3, take the airport shuttle to Gaozeng for Metro Line 3 or Line 9. Check both the shuttle and the onward metro for your arrival date; do not assume there is a direct metro stop at T3.", source: "https://www.eguangzhou.gov.cn/gzlatest/content/post_43024.html" },
    ],
    late: "After baggage claim, verify the shuttle and the onward metro separately. If the transfer chain no longer works, use the signed taxi pickup and show the hotel’s district as well as its Chinese street address.",
    question: "Should I follow older Baiyun directions for Terminal 1?",
    answer: "Not without checking. Guangzhou published a May 2026 move from T1 to T3, with old T1 rail stops no longer served as described in that notice. Confirm your current terminal with the airline.",
    sourceLabel: "Guangzhou government: T1 to T3 relocation notice", source: "https://www.eguangzhou.gov.cn/gzlatest/content/post_42957.html",
  },
  {
    slug: "chongqing", name: "Chongqing",
    summary: "At Jiangbei (CKG), distinguish the airside T3B satellite from the landside transport you need after collecting your baggage. Save the Chinese address and entrance for your hotel before you fly.",
    airports: [
      { code: "CKG", name: "Chongqing Jiangbei International Airport", chinese: "重庆江北国际机场", option: "Confirm your arrival terminal with your airline. In December 2025, four airlines moved their remaining domestic passenger flights from T2 to T3. After collecting your bags at T3, check whether Metro Line 10 suits your route. The station named Jiangbei Airport T2 Terminal is a different stop; do not use it as your default pickup point.", source: "https://www.cq.gov.cn/ywdt/bmts/202512/t20251222_15262188.html" },
    ],
    late: "If a metro transfer or a steep walk with luggage is impractical, use the signed taxi queue. Save the lobby entrance or street level as well as the hotel name; a map pin alone may not describe how to reach the lobby.",
    question: "Is T3B a separate airport or city pickup point?",
    answer: "It is a satellite concourse at Chongqing Jiangbei, linked to T3A by the airport’s internal shuttle. Follow arrivals and baggage signs before choosing a landside pickup point.",
    sourceLabel: "Chongqing government: T3B satellite opening", source: "https://www.cq.gov.cn/zwgk/zfxxgkzl/fdzdgknr/zdxm/dtxx/202504/t20250409_14506467.html",
  },
  {
    slug: "chengdu", name: "Chengdu",
    summary: "Tianfu (TFU) and Shuangliu (CTU) are separate airports. Open your airline itinerary before you use a hotel shuttle or search for the airport on a map.",
    airports: [
      { code: "TFU", name: "Chengdu Tianfu International Airport", chinese: "成都天府国际机场", option: "Look up Line 18 toward the South Railway Station area and verify the final connection to your hotel. Check the timetable after baggage claim if you land late.", source: "https://www.icao.int/sites/default/files/APAC/Meetings/2024/2024%20ATMAS%20TF-5/4-Information%20Papers/IP01_ICAO-AI.1-Meeting-Bulletin.pdf" },
      { code: "CTU", name: "Chengdu Shuangliu International Airport", chinese: "成都双流国际机场", option: "At Shuangliu, Metro Line 10 serves T1 and T2. If you arrive at T2, also check Lines 19 and 30 at the separately signed Terminal 2 East station if they suit your hotel. Do not follow Tianfu directions for a CTU ticket.", source: "https://www.cdairport.com/traffic3.aspx?t=36" },
    ],
    late: "Check the current airport bus for the airport on your ticket, not a citywide generic schedule. If no usable route remains, go to the signed taxi queue and show the hotel name and street address in Chinese.",
    question: "Can I use Tianfu directions if my ticket says CTU?",
    answer: "No. CTU is Shuangliu; TFU is Tianfu. Choose the route for the airport on the operating airline’s itinerary.",
    sourceLabel: "Civil Aviation Administration of China: Sichuan airport directory", source: "https://www.caac.gov.cn/GYMH/MHGK/MYJC/XNDQ/SC/",
  },
];

export function cityArrivalPath(slug: string) {
  return ARRIVAL_HUB + "/" + slug;
}

export function arrivalMetadata(path: string, title: string, description: string): Metadata {
  return {
    title: { absolute: title + " | GoEast" },
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", title, description, siteName: "GoEast", url: path, images: [{ url: SHARE_IMAGE, width: 1200, height: 630, alt: "GoEast China Arrival Guide: airport to hotel" }] },
    twitter: { card: "summary_large_image", title, description, images: [SHARE_IMAGE] },
    ...(process.env.VERCEL_ENV === "preview" ? { robots: { index: false, follow: false } } : {}),
  };
}

export function arrivalDiscoveryLinks() {
  return [
    `- [China Airport Arrival Guide](${SITE}${ARRIVAL_HUB}): Free airport-to-hotel guides, including late arrivals and offline backups.`,
    ...arrivalCities.map(city => `- [${city.name} airport arrival guide](${SITE}${cityArrivalPath(city.slug)}): ${city.airports.map(a => a.code).join(", ")}.`),
    `- [China Arrival Check](${SITE}${SHANGHAI_SAMPLE}): Selected five-city airport-to-hotel routes and free sample PDFs. Guide coverage does not imply order availability.`,
  ];
}
