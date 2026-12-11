export const CULTURE_ATLAS_PATH = "/china-culture-map";
export const ATLAS_REVIEWED = "2026-12-11";

type Evidence = "Later interpretation" | "Collection context" | "Historical account" | "Regional context";

export type AtlasStop = {
  id: string;
  tab: string;
  place: string;
  placeZh: string;
  time: string;
  title: string;
  intro: string;
  evidence: Evidence;
  lookFor: string;
  fit: string;
  thinkers: readonly string[];
  art: string;
  stamp: string;
  source: { href: string; label: string };
};

export type AtlasCity = {
  id: string;
  name: string;
  zh: string;
  tag: string;
  x: number;
  y: number;
  stops: readonly AtlasStop[];
};

export const cityAtlas: readonly AtlasCity[] = [
  {
    id: "beijing", name: "Beijing", zh: "北京", tag: "Gardens & learning", x: 65, y: 23,
    stops: [
      { id: "fish-bridge", tab: "At the Summer Palace", place: "Summer Palace · Garden of Harmonious Interests", placeZh: "颐和园 · 谐趣园 · 知鱼桥", time: "Add to a garden visit",
        title: "Are the fish happy?", intro: "In a story from the Zhuangzi, two friends watch fish swim. One says the fish are happy. The other asks how he could know. Centuries later, that exchange gave a bridge in Beijing its name.",
        evidence: "Later interpretation", lookFor: "Find the small stone bridge inside the Garden of Harmonious Interests. Look for 知鱼桥 on its gateway, then look down at the water.", fit: "Pick this if the Summer Palace is already on your list. It is a stop inside the garden, not a separate trip. Check current access if the bridge is your main reason to visit.",
        thinkers: ["zhuangzi"], art: "zhuangzi", stamp: "鱼", source: { href: "https://gygl.beijing.gov.cn/whgy/whgy_wsgc/201912/t20191206_885570.html", label: "Beijing Parks · the story behind the bridge" } },
      { id: "imperial-college", tab: "At the Imperial College", place: "Confucian Temple & Imperial College", placeZh: "北京孔庙和国子监博物馆", time: "A city half-day",
        title: "How Confucius became part of school", intro: "One complex pairs a temple honoring Confucius with an imperial college. Together they show how people, centuries after his death, made learning and ritual part of public life.",
        evidence: "Later interpretation", lookFor: "Start with the temple and then cross to the college. Notice how the setting changes from ceremonies to a place where scholars studied.", fit: "Use this on a day in central Beijing. It is a different outing from the Summer Palace. Check the museum's current booking information before going.",
        thinkers: ["confucius"], art: "confucius", stamp: "礼", source: { href: "https://english.beijing.gov.cn/specials/ticketing/museums/202409/t20240929_3909675.html", label: "Beijing · official museum guide" } },
      { id: "mohist-optics", tab: "At the science museum", place: "China Science and Technology Museum", placeZh: "中国科学技术馆 · 华夏之光", time: "A family museum visit",
        title: "An upside-down image, two thousand years ago", intro: "The Mohist Canon describes an early observation of light. The science museum reconstructed it so visitors can see what changes when light passes through a tiny opening.",
        evidence: "Later interpretation", lookFor: "In the Glory of China gallery, look for 小孔成像, the pinhole imaging display. Think about why the image appears upside down.", fit: "Choose this with children or on a museum day. Check the gallery and exhibit status before making a special trip.",
        thinkers: ["mozi"], art: "mozi", stamp: "光", source: { href: "https://www.cdstm.cn/museum/zphc/hxzg2017x/art/2017/art_166f4587bd924a3f9b98f87607ea214b.html", label: "China Digital Science and Technology Museum · pinhole imaging" } }
    ]
  },
  {
    id: "shanghai", name: "Shanghai", zh: "上海", tag: "Objects & ritual", x: 82, y: 48,
    stops: [
      { id: "bronze-gallery", tab: "At the Bronze Gallery", place: "Shanghai Museum East · Ancient Chinese Bronze Gallery", placeZh: "上海博物馆东馆 · 中国古代青铜馆", time: "A museum detour",
        title: "When a cooking pot meant rank", intro: "A bronze ding could hold food, but in Zhou ritual it could also say something about who was entitled to use it. The gallery gives a tangible way into the world in which the Duke of Zhou's ideas about ritual took shape.",
        evidence: "Collection context", lookFor: "Pick one Western Zhou vessel and follow the label: what did it hold, who commissioned it, and was it meant for a ceremony?", fit: "Use the Pudong East museum, not the People's Square building. The gallery is the stop; individual objects can move.",
        thinkers: ["zhou-gong"], art: "zhougong", stamp: "鼎", source: { href: "https://www.shanghai.gov.cn/pdwl/20260615/f8fd3ced45e642ea8bcd124139fe623c.html", label: "Shanghai Museum East · city visitor guide" } }
    ]
  },
  {
    id: "chengdu", name: "Chengdu", zh: "成都", tag: "Mountains & Daoism", x: 23, y: 55,
    stops: [
      { id: "qingcheng", tab: "On Mount Qingcheng", place: "Dujiangyan area · Mount Qingcheng", placeZh: "都江堰市 · 青城山", time: "A city day trip",
        title: "When a mountain becomes a temple", intro: "Laozi gives us an entry point into Daoist thought. Qingcheng's temples reveal a different chapter: how later religious communities practiced Daoism in this landscape.",
        evidence: "Regional context", lookFor: "As you approach a temple, notice how the path, trees and buildings shape your pace. The connection is to a later tradition, not to a visit by Laozi.", fit: "If you mostly want to see the ancient irrigation works, prioritize Dujiangyan. If the temples are the point, reserve time for Qingcheng instead of trying to rush both.",
        thinkers: ["laozi"], art: "laozi", stamp: "道", source: { href: "https://whc.unesco.org/en/list/1001", label: "UNESCO · Qingcheng & Dujiangyan" } }
    ]
  },
  {
    id: "chongqing", name: "Chongqing", zh: "重庆", tag: "Belief carved in stone", x: 44, y: 62,
    stops: [
      { id: "dazu", tab: "At the Dazu Rock Carvings", place: "Dazu Rock Carvings · Baodingshan", placeZh: "大足石刻 · 宝顶山", time: "A dedicated day trip",
        title: "Three traditions, one landscape", intro: "The carvings make it possible to see Buddhist, Daoist and Confucian influences together. Use the three profiles as ways into the traditions, not as biographies of the people who made the carvings.",
        evidence: "Regional context", lookFor: "Start with one group of carvings at Baodingshan. Look for details from ordinary life and read the on-site explanation before assigning the scene to a particular tradition.", fit: "Dazu is a deliberate trip out from central Chongqing, not an add-on between downtown stops. Plan outward and return transport before you go.",
        thinkers: ["confucius", "laozi", "huineng"], art: "huineng", stamp: "刻", source: { href: "https://whc.unesco.org/en/list/912", label: "UNESCO · Dazu Rock Carvings" } }
    ]
  },
  {
    id: "guangzhou", name: "Guangzhou", zh: "广州", tag: "Old city & Chan", x: 63, y: 82,
    stops: [
      { id: "guangxiao", tab: "At Guangxiao Temple", place: "Old Guangzhou · Guangxiao Temple", placeZh: "广州越秀 · 光孝寺", time: "Add to an old-city visit",
        title: "The teacher who started as a layman", intro: "Guangdong's historical account of Huineng places his ordination at this site, known then as Faxing Temple. It is a way to encounter Chan Buddhism without leaving the city.",
        evidence: "Historical account", lookFor: "Use posted interpretation to identify the Huineng story at the temple. This is a living religious place; follow visitor and photography instructions.", fit: "Make it a second stop on an old-city day, for example after the Chen Clan Academy. Leave Shaoguan for a trip already headed that way.",
        thinkers: ["huineng"], art: "huineng", stamp: "禅", source: { href: "https://www.gdwsw.gov.cn/rwcq/content/post_22311.html", label: "Guangdong historical records · Huineng" } }
    ]
  },
];

export const fieldTrips: readonly {id: string; city: string; cityZh: string; title: string; text: string; thinkers: readonly string[]; source: AtlasStop["source"]; evidence: Evidence}[] = [
  { id: "suzhou", city: "Suzhou", cityZh: "苏州", title: "See the city that was Wu", text: "Walk Panmen to imagine the setting of Sunzi's Spring and Autumn world. The surviving gate is from later periods, not a structure Sunzi used.", thinkers: ["sunzi"], evidence: "Regional context",
    source: { href: "https://www.suzhou.gov.cn/szwgjyhsj/yhsjjbgk/202110/3ad7341d62c24548bd075701ca6bbeda.shtml", label: "Panmen visitor information" } },
  { id: "nanjing", city: "Nanjing", cityZh: "南京", title: "What did an imperial exam ask?", text: "At the Jiangnan Examination Hall, use Mencius and Zhu Xi's Four Books commentary to understand what later candidates studied. Neither thinker needs to have visited the hall.", thinkers: ["mencius", "zhu-xi"], evidence: "Later interpretation",
    source: { href: "https://www.njqh.gov.cn/dmqh/yzqh/jngylsclg/", label: "Imperial Examination Museum" } },
  { id: "xian", city: "Xi’an", cityZh: "西安", title: "Read the words that became stone", text: "The Forest of Steles collection records a Qing carving of two inscriptions written by Zhang Zai. Check if it is on view before planning around it.", thinkers: ["zhang-zai"], evidence: "Collection context",
    source: { href: "https://www.beilin-museum.com/index.php?a=index&aid=3481&c=View&m=home", label: "Forest of Steles collection" } },
  { id: "shaoxing", city: "Shaoxing", cityZh: "绍兴", title: "What does it mean to know and act?", text: "If Shaoxing is already in your Jiangnan itinerary, add the Wang Yangming memorial and former residence site to your old-town visit.", thinkers: ["wang-yangming"], evidence: "Historical account",
    source: { href: "https://www.zjsjw.gov.cn/ljdt/sxp/202610/t20261027_7785589.shtml", label: "Yangming heritage site" } }
];

export function resolveAtlasSelection(cityId?: string | null, stopId?: string | null) {
  const city = cityAtlas.find(item => item.id === cityId) ?? cityAtlas[0];
  const stop = city.stops.find(item => item.id === stopId) ?? city.stops[0];
  return { city, stop };
}

export function atlasStopHref(city: string, stop: string) {
  return CULTURE_ATLAS_PATH + "?" + new URLSearchParams({ city, stop });
}

export function atlasHrefForThinker(slug: string): string | undefined {
  for (const city of cityAtlas) {
    const stop = city.stops.find(item => item.thinkers.includes(slug));
    if (stop) return atlasStopHref(city.id, stop.id) + "#field-note";
  }
  const trip = fieldTrips.find(item => item.thinkers.includes(slug));
  return trip ? CULTURE_ATLAS_PATH + "#" + trip.id : undefined;
}
