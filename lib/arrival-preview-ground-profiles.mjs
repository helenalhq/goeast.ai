// Reviewed exact-property allowlist. An identity entry is not an approved route.
// Settle/render only when the route itself is explicitly qualified.
// Each listed route is qualified only through its own China-local arrival cutoff.
// The caller independently enforces a 24-hour freshness limit at lookup.
const checkedAt="2026-12-02T07:19:00Z",validThrough="2026-12-04";
const source=(name,url)=>Object.freeze({name,url,checkedAt,validThrough});

export const previewArrivalProfiles=Object.freeze({
  "marriott-shatr":Object.freeze({
    id:"marriott-shatr",airport:"PVG",
    report:Object.freeze({hotelName:"Courtyard Shanghai International Tourism and Resorts Zone",font:"noto-shatr"}),
    aliases:Object.freeze(["上海国际旅游度假区万怡酒店","courtyard by marriott shanghai international tourism and resorts zone"]),
    cnName:"上海国际旅游度假区万怡酒店",cnAddress:"上海市浦东新区秀浦路3999弄17号",
    addressEnglish:"No. 17, Lane 3999, Xiupu Road, Pudong, Shanghai 201315",
    cnPrompt:"请送我到上海国际旅游度假区万怡酒店",hotelPhone:"+86 21 5150 9988",
    hotelSource:source("Marriott China","https://www.marriott.com.cn/hotels/shatr-courtyard-shanghai-international-tourism-and-resorts-zone/overview/"),
    route:Object.freeze({
      terminal:"T2",pickupId:"pvg-t2-door-26",mode:"taxi",lastBoarding:null,
      source:source("Shanghai Airport Group (Chinese)","https://www.shairport.com/pudong/czc/index.html"),
      description:"Official 24-hour taxi queue outside PVG T2 arrivals Door 26; service subject to local controls",
      steps:Object.freeze(["After customs, follow official Taxi signs to the ground-level arrivals area.",
        "Join the official taxi queue outside arrivals Door 26; follow any temporary signage or ask airport staff.",
        "Show the exact hotel address to the driver. Confirm late check-in and your booking date directly with the hotel."]),
    }),
  }),
  // Exact PEK T3 daytime rehearsal; requires the dedicated Preview v2 schema.
  "hilton-bjscahi":Object.freeze({
    id:"hilton-bjscahi",airport:"PEK",
    report:Object.freeze({hotelName:"Hilton Beijing Capital Airport",font:"noto-bjscahi"}),
    aliases:Object.freeze(["北京首都机场希尔顿酒店","hilton beijing capital airport"]),
    cnName:"北京首都机场希尔顿酒店",cnAddress:"北京市首都机场三号航站楼三经路1号",
    addressEnglish:"Terminal 3, 1 SanJing Road, Beijing, 100621, China",
    cnPrompt:"请送我到北京首都机场希尔顿酒店",hotelPhone:"+86 10 6458 8888",
    hotelSource:Object.freeze({name:"Hilton Beijing Capital Airport (Chinese)",
      url:"https://www.hilton.com.cn/zh-cn/hotel/Beijing/hilton-beijing-capital-airport-BJSCAHI/maps-directions.html",
      checkedAt:"2026-12-02T13:50:00Z",validThrough:"2026-12-04"}),
    route:Object.freeze({
      terminal:"T3",pickupId:"pek-t3-b1-taxi",mode:"taxi",lastBoarding:null,
      exitWindow:Object.freeze({from:"09:00",before:"18:00"}),
      source:Object.freeze({name:"Beijing Capital International Airport",
        url:"https://www.bcia.com.cn/czc.html",checkedAt:"2026-12-02T13:50:00Z",validThrough:"2026-12-04"}),
      description:"Official T3 taxi queue on B1. Daytime example only; hours and short-trip availability are not verified.",
      steps:Object.freeze(["After customs, stay in Terminal 3 and follow the official Taxi signs to level B1.",
        "Confirm with the dispatcher that a taxi can take you to the nearby Hilton Beijing Capital Airport. Ask the information desk if local arrangements change.",
        "Show the hotel's exact Chinese address. This route is not for Beijing Daxing (PKX)."]),
    }),
  }),
  "hilton-canyphi":Object.freeze({
    id:"hilton-canyphi",airport:"CAN",
    aliases:Object.freeze(["广州白云机场希尔顿酒店","hilton guangzhou baiyun airport"]),
    identitySource:"https://www.hilton.com/en/hotels/canyphi-hilton-guangzhou-baiyun-airport/hotel-location/",
    route:null,
  }),
  "hilton-canyagi":Object.freeze({
    id:"hilton-canyagi",airport:"CAN",
    aliases:Object.freeze(["广州白云机场希尔顿花园酒店","hilton garden inn guangzhou baiyun airport"]),
    identitySource:"https://www.hilton.com/en/hotels/canyagi-hilton-garden-inn-guangzhou-baiyun-airport/hotel-location/",
    route:null,
  }),
  "ihg-guhgh":Object.freeze({
    id:"ihg-guhgh",airport:"CAN",
    report:Object.freeze({hotelName:"Crowne Plaza Guangzhou Huadu",font:"noto-guhgh"}),
    aliases:Object.freeze(["广州花都皇冠假日酒店","crowne plaza guangzhou huadu"]),
    cnName:"广州花都皇冠假日酒店",cnAddress:"广东省广州市花都区迎宾大道189号",
    addressEnglish:"No. 189 Yingbin Avenue, Huadu District, Guangzhou 510800, Guangdong",
    cnPrompt:"请送我到广州花都皇冠假日酒店",hotelPhone:"+86 20 3690 0888",
    hotelSource:Object.freeze({name:"IHG Crowne Plaza Guangzhou Huadu — directions",
      url:"https://www.ihg.com/crowneplaza/hotels/cn/zh/guangzhou/guhgh/hoteldetail/directions",
      checkedAt:"2026-12-02T15:00:00Z",validThrough:"2026-12-04"}),
    // Exact, dated CAN Preview rehearsal only. Not general CAN T3 coverage.
    route:Object.freeze({
      terminal:"T3",pickupId:"can-t3-intl-door-75-short-taxi",mode:"taxi",lastBoarding:null,
      // ANA confirms this route and T3; the dated provider response must agree.
      arrivalFlight:Object.freeze({number:"NH923",origin:"HND",date:"2026-12-04"}),
      // Same-day local exit, with an hour's buffer to the published last shuttle.
      // This is our check window, not a statement of taxi operating hours.
      exitWindow:Object.freeze({from:"12:15",before:"21:30"}),
      source:Object.freeze({name:"Guangdong Airport Group — T3 transport guide",
        url:"https://news.southcn.com/node_414f7aecfc/f206c78395.shtml",
        checkedAt:"2026-12-02T15:00:00Z",validThrough:"2026-12-04"}),
      alternative:Object.freeze({pickup:"T3 departures, Door 63",firstDeparture:"12:15",lastDeparture:"22:30",
        contact:"+86 20 3690 0888",eligibility:"registered hotel guests; confirm the departure with the hotel"}),
      description:"From T3 international arrivals, use the official short-trip taxi queue at level 1, Door 75. Taxi hours and wait time are not verified. Registered guests can ask the hotel to confirm its shuttle from T3 departures Door 63 (published departures 12:15 to 22:30 China time)",
      steps:Object.freeze(["After customs, look for the official taxi signs and exit at T3 arrivals level 1, Door 75.",
        "Use the short-trip taxi queue for Huadu and show the hotel's Chinese address. Do not follow the signs to the domestic taxi or ride-hailing pickup.",
        "If using the hotel shuttle instead, confirm the next departure and guest eligibility with the hotel first. Pickup is at T3 departures Door 63."]),
    }),
  }),
  "accor-b7l0":Object.freeze({
    id:"accor-b7l0",airport:"CKG",
    report:Object.freeze({hotelName:"ibis Chongqing Jiangbei Airport Shuanglong Avenue",font:"noto-b7l0"}),
    aliases:Object.freeze(["宜必思重庆江北机场双龙大道酒店","ibis chongqing jiangbei airport shuanglong avenue hotel"]),
    cnName:"宜必思重庆江北机场双龙大道酒店",cnAddress:"重庆市渝北区双龙大道60号1幢",
    addressEnglish:"Building 1, No. 60 Shuanglong Avenue, Yubei District, Chongqing",
    cnPrompt:"请送我到宜必思重庆江北机场双龙大道酒店",hotelPhone:"+86 23 8602 0999",
    hotelSource:Object.freeze({name:"Accor ibis Chongqing Jiangbei Airport Shuanglong Avenue",
      url:"https://all.accor.com/hotel/B7L0/index.zh.shtml",
      checkedAt:"2026-12-03T06:00:00Z",validThrough:"2026-12-04"}),
    route:Object.freeze({
      terminal:"T3",pickupId:"ckg-t3a-gtc-l1-taxi",mode:"taxi",lastBoarding:null,
      arrivalFlight:Object.freeze({number:"SQ818",origin:"SIN",date:"2026-12-04"}),
      exitWindow:Object.freeze({from:"11:00",before:"17:30"}),
      source:Object.freeze({name:"Chongqing Airport Group GTC connection map",
        url:"https://www.cqa.cn/upfiles/2020-11/20201124151627161.pdf",
        checkedAt:"2026-12-03T06:00:00Z",validThrough:"2026-12-04"}),
      description:"From T3A Level 1 international arrivals, follow Taxi signs upstairs to the Level 2 bridge at Exit 6 or 7, then down to the official taxi queue on the far side. Ask airport staff if the signs differ. Confirm any optional pickup with the exact hotel in advance.",
      steps:Object.freeze(["After customs at T3A Level 1, follow the Taxi signs up to Level 2 toward Exit 6 or 7. Ask airport staff if signs differ.",
        "Cross the link to the ground transport center and follow signs down to the official taxi queue on the far side. Do not go back down inside the terminal.",
        "Show the driver the Chinese address for the Shuanglong Avenue ibis. Do not use a generic airport ibis listing.",
        "For a hotel pickup instead, call the exact property in advance and confirm the pickup point. Hours and wait times are not verified."]),
    }),
  }),
  "ctu-joyhub-air":Object.freeze({
    id:"ctu-joyhub-air",airport:"CTU",
    aliases:Object.freeze(["成都空港云享酒店","joyhub air hotel (chengdu shuangliu international airport)"]),
    identitySource:"https://www.sichuanair.com/value-added-services/value-added-services.html",
    route:null,
  }),
  // Road-transfer rehearsal. This is a different property, never a Joyhub substitute.
  "ihg-ctuta":Object.freeze({
    id:"ihg-ctuta",airport:"TFU",
    report:Object.freeze({hotelName:"Holiday Inn Express Chengdu Tianfu Airport Zone",font:"noto-ctuta"}),
    aliases:Object.freeze(["成都天府临空智选假日酒店","holiday inn express chengdu tianfu airport zone"]),
    cnName:"成都天府临空智选假日酒店",cnAddress:"四川省成都市简阳市站西大道万汇中心",
    addressEnglish:"Wanhui Center, Zhanxi Avenue, Jianyang City, Chengdu, Sichuan 641400",
    cnPrompt:"请送我到成都天府临空智选假日酒店",hotelPhone:"+86 28 8132 8888",
    hotelSource:Object.freeze({name:"IHG Holiday Inn Express Tianfu Airport Zone directions",
      url:"https://www.ihg.com/holidayinnexpress/hotels/cn/zh/chengdu/ctuta/hoteldetail/directions",
      checkedAt:"2026-12-03T06:24:00Z",validThrough:"2026-12-04"}),
    route:Object.freeze({
      terminal:"T1",pickupId:"tfu-t1-l1-taxi-ctuta",mode:"taxi",lastBoarding:null,
      arrivalFlight:Object.freeze({number:"SQ846",origin:"SIN",date:"2026-12-04"}),
      exitWindow:Object.freeze({from:"08:00",before:"17:30"}),
      source:Object.freeze({name:"Chengdu ground transport guide (Sichuan Airport Group information)",
        url:"https://sc.people.com.cn/n2/2023/0324/c379471-40349342.html",
        checkedAt:"2026-12-03T06:24:00Z",validThrough:"2026-12-04"}),
      description:"Use the signed official taxi pickup on the TFU Terminal 1 side on Level 1. Confirm with staff if signs change. The hotel lists an airport shuttle; call ahead to confirm the exact meeting point and a departure.",
      steps:Object.freeze(["After customs at TFU T1, look for Taxi signs toward the Terminal 1 side on Level 1. Ask airport staff if uncertain; the ride-hailing pickup is separate.",
        "Join the official metered taxi queue. Show the driver the Chinese address for the Tianfu Airport Zone Holiday Inn Express in Wanhui Center, Jianyang.",
        "For the hotel shuttle instead, call ahead and confirm the exact meeting point and departure. The hotel publishes a 06:00-22:00 service window, not a guaranteed pickup.",
        "Check hotel arrival arrangements in advance. This is not the in-terminal Joyhub hotel and this route does not start at Chengdu Shuangliu (CTU)."]),
    }),
  }),
  "tfu-joyhub-air":Object.freeze({
    id:"tfu-joyhub-air",airport:"TFU",
    aliases:Object.freeze(["天府空港云享酒店","joyhub air hotel (chengdu tianfu international airport)"]),
    identitySource:"https://www.cdairport.com/news_detail.aspx?cid=6507&t=56",
    route:null,
  }),
});
const profiles=Object.values(previewArrivalProfiles);
const normalize=v=>typeof v==="string"?v.normalize("NFKC").trim().replace(/\s+/g," ").toLowerCase():"";
export const previewEvidenceAirports=Object.freeze([...new Set(profiles.map(r=>r.airport))]);

export function findPreviewArrivalProfile(airport,propertyName){
  const alias=normalize(propertyName);
  const match=profiles.filter(r=>r.airport===airport&&r.aliases.includes(alias));
  return match.length===1?match[0]:null;
}
