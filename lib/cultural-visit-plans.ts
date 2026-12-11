/** Editorial visit sequences, not live schedules or ticket instructions. */
export const atlasVisitPlans: Readonly<Record<string, {
  title: string;
  scope: string;
  steps: readonly [string, string];
  planAhead: string;
  visitorUrl: string;
}>> = {
  beijing: {
    title: "A closer look at the Summer Palace",
    scope: "One outing · Summer Palace",
    steps: [
      "Start with the lake and Longevity Hill. Use the official route map to pick an entrance and get your bearings.",
      "Find the Garden of Harmonious Interests (谐趣园). Stop at the Fish-Knowing Bridge (知鱼桥) and look down at the water.",
    ],
    planAhead: "If you only have time for central Beijing, pick the Confucian Temple and Imperial College instead. Don’t treat them as the next stop on the garden walk.",
    visitorUrl: "https://english.beijing.gov.cn/specials/parktours/guidevisitors/summerpalace/",
  },
  shanghai: {
    title: "Two galleries, one museum",
    scope: "One museum visit · Pudong",
    steps: [
      "At Shanghai Museum East, start in the Ancient Chinese Bronze Gallery. Compare two Western Zhou vessel labels.",
      "Continue to the Ancient Chinese Ceramics Gallery. Pick one object and compare what its label says about its use with the bronze you saw first.",
    ],
    planAhead: "Check that your directions and any reservation say Shanghai Museum East (东馆), not the People’s Square museum.",
    visitorUrl: "https://www.shanghaimuseum.cn/mu/frontend/pg/en/service/visit-east",
  },
  chengdu: {
    title: "Make room for the mountain",
    scope: "Day trip · Dujiangyan area",
    steps: [
      "Choose Mount Qingcheng as the focus if you want to see how Daoism took shape in temples and landscape.",
      "Use Jianfu Temple (建福宫) as a landmark to look for. Slow down at one temple rather than racing to check off the mountain.",
    ],
    planAhead: "If the irrigation works are your priority, choose Dujiangyan instead. Plan access, walking and the return journey before trying to do both.",
    visitorUrl: "https://whc.unesco.org/en/list/1001/",
  },
  chongqing: {
    title: "Give Dazu its own day",
    scope: "Day trip · Outside central Chongqing",
    steps: [
      "Make Baodingshan (宝顶山) your main stop when you visit the Dazu Rock Carvings.",
      "If the museum is open and you have time, follow up with the Dazu Rock Carvings Museum for context on how the caves were made and preserved.",
    ],
    planAhead: "Check access for the site you intend to see and arrange the return trip before you leave central Chongqing.",
    visitorUrl: "https://english.cq.gov.cn/specials/explore/ARatedTouristAttractions/202608/t20260818_15948250.html",
  },
  guangzhou: {
    title: "Two stops in old Guangzhou",
    scope: "City outing · Liwan and Yuexiu",
    steps: [
      "Start at the Chen Clan Academy (陈家祠) for its ancestral halls and decorative craft.",
      "Continue to Guangxiao Temple (光孝寺) to see a living religious site and look for Huineng’s story.",
    ],
    planAhead: "These are separate sites. Check both admissions and plan the transfer. At Guangxiao, follow signs for quiet areas and photography.",
    visitorUrl: "https://www.lw.gov.cn/ywb/fw/sh/content/post_10573842.html",
  },
};
