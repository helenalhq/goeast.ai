// Reviewed exact-property allowlist. An identity entry is not an approved route.
// Settle/render only when the route itself is explicitly qualified.
// PVG T2 / SHATR only: two future China-local arrival dates for this rehearsal.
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
  // Daytime evidence-only candidate. No report or checkout approval.
  "hilton-bjscahi":Object.freeze({
    id:"hilton-bjscahi",airport:"PEK",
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
    aliases:Object.freeze(["广州花都皇冠假日酒店","crowne plaza guangzhou huadu"]),
    identitySource:"https://www.ihg.com/crowneplaza/hotels/cn/zh/guangzhou/guhgh/hoteldetail/directions",
    route:null,
  }),
  "accor-b7l0":Object.freeze({
    id:"accor-b7l0",airport:"CKG",
    aliases:Object.freeze(["宜必思重庆江北国际机场酒店","ibis chongqing jiangbei airport shuanglong avenue hotel"]),
    identitySource:"https://all.accor.com/hotel/B7L0/index.en.shtml",
    route:null,
  }),
  "ctu-joyhub-air":Object.freeze({
    id:"ctu-joyhub-air",airport:"CTU",
    aliases:Object.freeze(["成都空港云享酒店","joyhub air hotel (chengdu shuangliu international airport)"]),
    identitySource:"https://www.sichuanair.com/value-added-services/value-added-services.html",
    route:null,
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
