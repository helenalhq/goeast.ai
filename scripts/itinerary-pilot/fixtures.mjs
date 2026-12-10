export const today="2026-12-10";
export const now=today+"T12:00:00Z";
export const deadline="2026-12-11T06:00:00Z";
const add=(s,i)=>new Date(Date.parse(s+"T00:00:00Z")+i*86400000).toISOString().slice(0,10);
const source=(title,url,kind="route",validThrough="2026-12-17")=>({title,url,kind,checkedOn:today,validThrough});
const S={
 bx:source("Beijing West to Xi'an North: provider route listings","https://www.trip.com/trains/china/route/beijing-to-xian/"),
 xc:source("Xi'an North to Chengdu East: provider route listings","https://www.trip.com/trains/china/route/xian-north-to-chengdu-east/"),
 cc:source("Chengdu East to Chongqing North: provider route listings","https://www.trip.com/trains/china/route/chengdu-east-to-chongqing/"),
 rc:source("Chongqing to Chengdu: railway service announcements","https://www.cq.gov.cn/ywdt/bmts/202609/t20260904_16034356.html"),
 cs:source("Chongqing North to Shanghai Hongqiao: provider route listings","https://www.trip.com/trains/china/route/chongqing-to-shanghai/"),
 csh:source("Chengdu East to Shanghai Hongqiao: provider route listings","https://www.trip.com/trains/china/route/chengdu-east-to-shanghai-hongqiao/"),
 br:source("Beijing West to Chongqing North: provider route listings","https://www.trip.com/trains/china/route/beijing-west-to-chongqing/"),
 rz:source("New Chongqing East to Zhangjiajie West corridor: National Railway Administration","https://www.nra.gov.cn/xwzx/tpsp/tpxx/202506/t20250627_349122.shtml"),
 zr:source("Zhangjiajie West to Chongqing East: station-specific example","https://jkq.cq.gov.cn/zwxx/jkdt/202508/t20250819_14913559.html"),
 zs:source("Zhangjiajie West to Shanghai Hongqiao: provider route listings","https://www.trip.com/trains/china/route/zhangjiajie-west-to-shanghai-hongqiao/"),
 gs:source("Guangzhou South to Changsha South: China Railway Guangzhou report","https://www.hunan.gov.cn/hnszf/hnyw/zwdt/202406/t20240607_33322119.html"),
 sz:source("Changsha South to Zhangjiajie West: railway adjustment notice","https://www.huaihua.gov.cn/huaihua/c101115/202601/25855f672d864f5aac91259a882fe2e6.shtml?from=app"),
 rs:source("Chongqing East to Changsha route: Hunan government transport brief","https://www.enghunan.gov.cn/hneng/News/Localnews/202604/t20260418_33957885.html"),
 sg:source("Shanghai, Suzhou and Nanjing: Suzhou government rail corridor","https://www.suzhou.gov.cn/szsrmzf/szyw/202408/aaa61cd59f6a4f4bb8b524b6fc7312c5.shtml"),
 nh:source("Nanjing South to Hangzhou East: official December rail notice","https://www.12306.cn/mormhweb/zxdt_news/202612/t20261208_46719.html"),
 hs:source("Hangzhou East to Shanghai Hongqiao: official December rail notice","https://kyfw.12306.cn/mormhweb/zxdt_news/202612/t20261209_46723.html"),
 bh:source("Beijing South to Shanghai Hongqiao: railway timetable announcement","https://english.beijing.gov.cn/livinginbeijing/transportation/railway/202612/t20261210_4980758.html"),
 gz:source("Guangzhou South and Shenzhen North: MTR destination and train guide","https://www.highspeed.mtr.com.hk/en/guide/destination.html"),
 museum:source("The Palace Museum: official calendar and ticket guidance","https://intl.dpm.org.cn/visit.html","venue"),
 army:source("Emperor Qinshihuang's Mausoleum Site Museum: visitor and ticket information","https://bmy.com.cn/guide/","venue"),
 pandas:source("Chengdu Research Base of Giant Panda Breeding: official tickets","https://m.panda.org.cn/en/service/ticket/","venue"),
 zpark:source("Zhangjiajie National Forest Park: Wulingyuan entrances","https://enghunan.gov.cn/hneng/SP/sp2023/2023MayDay/202304/t20230426_29324679.html","venue"),
 tian:source("Tianmen Mountain: Hunan tourism reference","https://enghunan.gov.cn/hneng/SP/sp2023/2023MayDay/202304/t20230426_29324673.html","venue"),
 pull:source("Pullman Zhangjiajie: hotel operator's Wulingyuan address","https://all.accor.com/hotel/7934/index.en.shtml","hotel"),
 air:source("Shanghai Airport Group: Airport Link Line hours and terminals","https://www.shanghaiairport.com/ensh/syt/index.html","airport"),
 rail:source("12306: ticket sales and release reminders","https://www.beijing.gov.cn/fuwu/bmfw/sy/jrts/202401/t20240103_3523412.html","rule"),
 gardens:source("Suzhou Bureau of Culture: Humble Administrator's Garden evening visit","https://wglj.suzhou.gov.cn/szwhgdhlyj/yeyuan/202609/e60613bccec042c0812b1bd8ca7db12b.shtml","venue")
};

const edge=(from, to, key, action, backup)=>({fromStation:from,toStation:to,sourceIds:[key],action,backup});
const E={
 bx:edge("Beijing West","Xi'an North","bx","Search from Beijing West and inspect the station in the actual result, not just the results-page title.","Take a later confirmed direct train and keep Xi'an arrival evening flexible."),
 xc:edge("Xi'an North","Chengdu East","xc","Book the rail leg after the Xi'an hotel nights are set; leave the Chengdu arrival evening unscheduled.","Shift to an earlier confirmed service on the same route or move the next timed item."),
 cc:edge("Chengdu East","Chongqing North","cc","Search for a confirmed stop at Chongqing North; do not assume all trains from Chengdu use the same Chongqing station.","If using Chongqing West or Shapingba, recalculate the hotel transfer before paying."),
 rc:edge("Chongqing North","Chengdu East","rc","Use the actual dates in 12306; the source's dated additions are examples, not standing services.","Pick another confirmed station pair only after checking the hotel journey; keep the evening flexible."),
 cs:edge("Chongqing North","Shanghai Hongqiao","cs","Treat the long train as a full transfer day. Check Hongqiao versus Shanghai South against your hotel.","If the only rail option arrives late, stay the final night in Chongqing only if your Shanghai dates still leave a safety day; otherwise leave Chongqing earlier."),
 csh:edge("Chengdu East","Shanghai Hongqiao","csh","Compare dated trains and, if separately checked, daytime flights. Keep the last day separate from the intercity move.","Move a sightseeing slot rather than relying on a same-day return flight."),
 br:edge("Beijing West","Chongqing North","br","Treat the southern rail move as the day's main activity.","Keep the Chongqing arrival evening optional if a slower train is the only suitable option."),
 rz:edge("Chongqing East","Zhangjiajie West","rz","Plan a separate hotel-to-Chongqing East transfer and onward transport to Wulingyuan after arrival.","Take a confirmed earlier dated train or delay the first park reservation to the next full day."),
 zr:edge("Zhangjiajie West","Chongqing East","zr","Look up actual-date morning or daytime options, not the old dated trial services.","If only late trains are available, adjust check-in logistics rather than relying on a closed local service."),
 zs:edge("Zhangjiajie West","Shanghai Hongqiao","zs","Reserve a full day for this long transfer. Compare travel-day options before confirming the hotel.","If full, move the transfer a day earlier only after confirming the lodging changes; do not attach it to the international flight."),
 gs:edge("Guangzhou South","Changsha South","gs","Book only from the named rail station, not Guangzhou East by default.","Take a later confirmed direct service; avoid morning timed attractions after a late international arrival."),
 sz:edge("Changsha South","Zhangjiajie West","sz","Search a direct dated departure, then check your hotel transfer to Wulingyuan.","Change the park slot to the next day instead of assuming a tight connection."),
 rs:edge("Chongqing East","Changsha South","rs","Search dated results before locking either hotel; the general corridor says nothing about seats on your travel day.","Keep an extra evening unbooked if only the slower time band is available."),
 sg1:edge("Shanghai","Suzhou","sg","Search city-center Shanghai Station to central Suzhou; use the exact station code on the issued ticket.","If the best train uses Hongqiao or Suzhou North, add ground transfer time before committing."),
 sg2:edge("Suzhou","Nanjing","sg","Search both central stations; select a route that actually lists those stops.","Nanjing South or Suzhou North can work if you verify hotel travel and do not keep the old station instructions."),
 nh:edge("Nanjing South","Hangzhou East","nh","Search the exact city and travel date in 12306, especially after the timetable change.","Choose a confirmed later departure and keep the West Lake evening flexible."),
 hs:edge("Hangzhou East","Shanghai Hongqiao","hs","Leave a complete Shanghai night before a long-haul flight.","A later train still works if the onward flight remains the next day and check-in is arranged."),
 bh:edge("Beijing South","Shanghai Hongqiao","bh","Search the ticketed date, not the new headline minimum journey time.","Use a later listed service and keep flexible time after arrival."),
 gz:edge("Guangzhou South","Shenzhen North","gz","Select the exact station shown in the ticket result. Do not confuse Shenzhen North with Futian.","Use a confirmed earlier or later service, and recheck the hotel ground transfer."),
};
function build(id,start,stops,moves,{goal,summary,bookings=[],lock=[],extra=[],dropped=[],inputCities}){
 let from=start;
 const stays=stops.map(([city,program,why])=>{
  const s={city,from,to:add(from,program.length),why};
  from=s.to;return s;
 });
 const end=stays.at(-1).to, cities=inputCities??stays.map(s=>s.city);
 const brief={start,end,cities,goal,fixed:lock.map((description,i)=>({id:"fixed-"+i,description}))};
 const legs=moves.map((edge,i)=>{
  const {dated,...e}=edge, date=stays[i+1].from;
  return {from:stays[i].city,to:stays[i+1].city,date,mode:"Train",...e,...(dated?{status:"confirmed_on_date",service:dated}:{status:"route_only",verifyOn:[add(date,-14),today].sort().at(-1)})};
 });
 const days=stops.flatMap(([city,p],i)=>p.map((plan,j)=>({city,date:add(stays[i].from,j),plan})));
 days.push({city:stays.at(-1).city,date:end,plan:"Departure day: keep the confirmed outbound plan. Check the airport or station again before leaving the hotel."});
 const sources=[...new Set([...legs.flatMap(l=>l.sourceIds),...extra,...bookings.map(x=>x[2])])].map(id=>({id,...S[id]}));
 const draft={summary,stays,legs,dropped,days,sources,
 fixed:brief.fixed.map(x=>({id:x.id,action:x.description,sourceIds:["brief"]})),
 bookings:bookings.map(([date,task,id])=>({date,task,sourceIds:[id]})).sort((a,b)=>a.date.localeCompare(b.date))};
 return {id,brief,decision:{kind:"quote",draft,cents:1990,deliveryBy:deadline}};
}
S.dated={...source("China Railway 12306: published extra services on Dec 13","https://www.12306.cn/mormhweb/zxdt_news/202612/t20261208_46719.html","dated_transport","2026-12-13"),serviceDate:"2026-12-13",fromStation:"Nanjing South",toStation:"Hangzhou East",service:"G9425"};
const yes=[
 build("01-five-city-classic","2027-01-10",[
  ["Beijing",["Arrival. Keep the first afternoon flexible.","Monday: no Palace Museum booking. Use a flexible nearby walk.","Tuesday: Palace Museum only if reserved, with a flexible afternoon.","Keep one day for the Great Wall rather than filling it with timed city tickets."],"Keep four nights around the planned entry flight."],
  ["Xi'an",["Take the train and check into the hotel before flexible city sights.","Put the Terracotta Army on this half-to-full day, with the return to the city left flexible."],"Two nights give the museum its own day."],
  ["Chengdu",["Travel from Xi'an; check in before a flexible dinner.","Use a Panda Base entry slot if secured; leave the rest of the day open.","Keep a flexible city day for actual pacing or a panda fallback."],"Add time for the panda visit without stacking it onto a train day."],
  ["Chongqing",["Move hotels. One flexible riverfront outing if arrival is early.","Choose one central neighborhood and keep the evening flexible."],"Two nights separate the short move from the long eastbound train."],
  ["Shanghai",["Full rail transfer day; no timed attraction.","Choose the Bund or nearby city sights at your own pace.","Keep a second flexible city day; no out-of-town trip immediately before departure."],"Keep a buffer before the fixed international departure."]
 ],[E.bx,E.xc,E.cc,E.cs],{goal:"See pandas and historical sights, without sacrificing the fixed Shanghai flight.",summary:"Keep all five overnight stops. Give the long Chongqing-Shanghai move its own day. Move the Palace Museum from Monday to Tuesday and keep the two final full days in Shanghai.",lock:["Keep Beijing arrival on Jan 10 and the Shanghai Pudong international departure on Jan 24 (traveler-provided anchors)."],bookings:[["2027-01-05","Start checking Jan 12 Palace Museum reservations. Follow the actual official opening and release notices.","museum"],["2027-01-05","Pick a Panda Base session for Jan 17 once official inventory is released; budget transit and carry the booking ID document.","pandas"],["2027-01-08","Check Terracotta Army entry for Jan 15; make the booking through the museum's visitor channels.","army"],["2027-01-10","For every rail segment, verify the exact station and service on the ticketed date; turn on release alerts.","rail"]],extra:["air"]}),
 build("02-four-city-zhangjiajie","2027-06-04",[
  ["Beijing",["Arrive and recover before committing to a timed attraction.","Reserve the Palace Museum if offered; keep an alternative city walk.","Use one full day for the Great Wall.","Keep a flexible final Beijing day."],"Keep the entry city and space key bookings."],
  ["Chongqing",["Regard the long rail move as the main activity.","Explore a central hillside neighborhood at your pace.","Keep a flexible day for river views and transfer preparation."],"Do not make the city a single-night stop."],
  ["Zhangjiajie",["Check in at the Wulingyuan hotel; verify the actual entrance before booking the park.","Spend the day in Wulingyuan National Forest Park.","Schedule Tianmen Mountain separately and recheck cableway notices.","Leave this day flexible for weather or a second park visit."],"Keep the weather buffer and distinguish two separate attractions."],
  ["Shanghai",["Long transfer. Keep evening plans flexible and no international departure today.","Flexible city landmarks around the river.","Keep indoor and outdoor options so the day can be rearranged.","Check the departure terminal and keep the final evening local."],"Arrive several nights before the fixed Shanghai departure."]
 ],[E.br,E.rz,E.zs],{goal:"Keep the booked endpoint flights and prioritize the mountains.",summary:"Keep all four stops. Stay near Wulingyuan for the forest park, but budget a separate transfer for Tianmen Mountain. Do not put Shanghai departure on the rail transfer day.",lock:["Keep Beijing inbound June 4 and Shanghai outbound June 19."],bookings:[["2027-05-25","Check whether Forest Park reservations are open for June 12; use the actual Wulingyuan entrance in the booking.","zpark"],["2027-06-05","Check Tianmen Mountain operating and cableway notices before committing to June 13.","tian"],["2027-06-06","Confirm the branch: Pullman Zhangjiajie is in Wulingyuan. Do not use a generic downtown hotel pin.","pull"],["2027-06-08","Check dated schedules for the longer Shanghai rail leg and reserve only when the exact stations are offered.","rail"]]}),
 build("03-family-four-city","2027-03-03",[
  ["Beijing",["No timed ticket on arrival day.","Use a morning Palace Museum slot if confirmed, then a flexible break.","Put the Great Wall on a separate day rather than extending museum time."],"Preserve the first three nights; avoid the original arrival-day timed entry."],
  ["Xi'an",["Travel and give the children recovery time before an evening walk.","Use a separate museum morning without wheeling luggage to the venue."],"Keep two nights and split the transfer and museum."],
  ["Chengdu",["Move to Chengdu and keep the evening free.","Choose one Panda Base session; avoid adding an inflexible second venue."],"Pandas get their own morning."],
  ["Shanghai",["Treat the long journey as the main activity and go straight to the hotel if it ends late.","Keep one flexible day for the family's priority in Shanghai."],"Arrive before the already-booked departure day."]
 ],[E.bx,E.xc,E.csh],{goal:"First visit with three children. Preserve the Shanghai departure.",summary:"Keep all four cities but remove the arrival-day timed tickets. Separate the Terracotta Army and pandas from intercity moves. Keep sleep and meal stops ahead of optional sights.",lock:["Keep the Shanghai departure on March 12."],bookings:[["2027-02-25","Check the Palace Museum ticket window and identity requirements. Do not buy two hard-start activities for the same day.","museum"],["2027-03-01","Confirm the museum visit and use the museum's official ticketing channel rather than depending on a train-day slot.","army"],["2027-03-01","Check the Panda Base ticket channels and accompanying children's requirements for the chosen date.","pandas"]]}),
 build("04-five-city-southwest","2027-04-11",[
  ["Guangzhou",["Arrive and keep the first evening flexible.","Spend the day locally; hold timed tickets until arrival logistics are clear."],"Keep the southern gateway and two nights."],
  ["Changsha",["Transfer to Changsha South. Do not continue to the mountains on the same day.","Use a local flexible day and double-check the next rail station."],"Break up two rail legs and leave time to unpack."],
  ["Zhangjiajie",["Transfer; use the travel day for the hotel and park orientation.","Wulingyuan forest park if conditions and ticket allow.","Weather contingency; Tianmen Mountain is a separate visit, not an entry gate for the forest park."],"Keep a day to reshuffle outdoor plans."],
  ["Chongqing",["Travel to Chongqing East; go to the hotel before optional evening sights.","Use one unhurried central-city day."],"Allow a full city day instead of a through-connection."],
  ["Chengdu",["Use an actual dated Chongqing-Chengdu train; leave the evening flexible.","Panda Base only if confirmed.","Local day as a backup for the panda visit or onward arrangements."],"Protect the confirmed departure on the next day."]
 ],[E.gs,E.sz,E.zr,E.rc],{goal:"Travel from Guangzhou to Chengdu with outdoor time and no same-day rail connections.",summary:"Keep five cities. Stop overnight in Changsha rather than committing to two tickets in one day. Allow three nights for weather in Zhangjiajie and arrive in Chengdu well ahead of departure.",lock:["Keep Chengdu outbound April 23; do not attach it to the inbound rail day."],bookings:[["2027-04-05","Check releases for the two southern rail moves; do not assume the old paper timetable.","rail"],["2027-04-08","Confirm the Wulingyuan entrance and official park reservations before arranging a private transfer.","zpark"],["2027-04-10","Check Panda Base entry for the complete day, not the Chongqing arrival day.","pandas"]]}),
 build("05-yangtze-four-city-loop","2027-05-03",[
  ["Shanghai",["Arrival day. No advance-paid attractions tonight.","Flexible city day; leave luggage and onward logistics simple."],"Two nights at the arrival gateway."],
  ["Suzhou",["Take the train from central Shanghai; choose flexible central sights.","If wanted, check the separate evening garden ticket and calendar; keep a flexible night if it is unavailable."],"Keep Suzhou as a real stay rather than two rushed excursions."],
  ["Nanjing",["Move to Nanjing and leave the evening open.","Protect the entire family meeting and avoid trips outside the city."],"Preserve the fixed family date."],
  ["Hangzhou",["Move to Hangzhou East; keep West Lake plans flexible.","Take the lake day at an unhurried pace."],"Give the lake a full, non-transfer day."],
  ["Shanghai",["Return to Shanghai the day before departure and check the airport code."],"Protect the outbound by sleeping in Shanghai first."]
 ],[E.sg1,E.sg2,E.nh,E.hs],{goal:"Meet family in Nanjing and make the Shanghai return flight without a same-day transfer.",summary:"Keep the four-city loop and all four rail segments. Drop the proposed extra Suzhou day trip on the final Shanghai night; keep May 8 free for the family meeting in Nanjing.",lock:["Keep the May 8 family meeting in Nanjing and the May 12 flight from Shanghai."],bookings:[["2027-04-25","Check the Suzhou evening garden calendar. This is a separate booking from daytime entry.","gardens"],["2027-04-25","Confirm exact station pairs, particularly Nanjing versus Nanjing South and terminal for Shanghai departure.","rail"]],extra:["air"]}),
 build("06-six-city-north-to-south","2027-03-25",[
  ["Beijing",["Arrival. No timed bookings.","Reserve a separate Palace Museum visit if available.","Keep a flexible full sightseeing day."],"Do not place a timed attraction after the inbound flight."],
  ["Xi'an",["Transfer and settle in.","Keep the Terracotta Army on its own day."],"Two nights with time for the museum."],
  ["Chengdu",["Rail transfer; leave the evening open.","Use one panda session if available."],"Give the Panda Base its own morning."],
  ["Chongqing",["Take the regional leg and leave the evening flexible.","Explore at the family's pace; prepare the correct departure station for Changsha."],"Hold two nights to avoid a double transfer."],
  ["Changsha",["Rail transfer to Changsha South; keep arrival local.","One flexible full day to preserve pace."],"Separate the two longer southern railway segments."],
  ["Guangzhou",["Transfer and check in before any optional sights.","One day before the fixed departure: no excursion requiring another railway segment."],"Keep a final full day prior to the flight."]
 ],[E.bx,E.xc,E.cc,E.rs,{...E.gs,fromStation:"Changsha South",toStation:"Guangzhou South",action:"Check the southbound service on the actual day. Keep the Guangzhou flight on a separate day.",backup:"Move the departure from Changsha earlier or adjust the non-fixed activity rather than reducing the flight buffer."}],{goal:"Make six cities work without moving either fixed flight.",summary:"This is a six-city review, not a three-city package split. Keep both international flights, protect complete days for Xi'an and the pandas, and do not turn Changsha into a same-day connection.",lock:["Keep Beijing inbound March 25 and Guangzhou outbound April 7."],bookings:[["2027-03-12","Set rail reminders for each dated leg. Confirm the correct stop when the timetable appears.","rail"],["2027-03-18","Check availability for the Palace Museum on your first full day.","museum"],["2027-03-22","Check the Qin Mausoleum visitor and booking policy for March 29.","army"],["2027-03-23","Check Panda Base channels for the planned Chengdu full day, not the arrival evening.","pandas"]]}),
 build("07-near-date-operator-notice","2026-12-11",[
  ["Nanjing",["Start with flexible city sights.","Keep this day clear of rail transfers."],"Leave two nights before the pre-departure rail move."],
  ["Hangzhou",["Take the dated published train only if it is still offered and you obtain tickets.","Leave this day for West Lake at your own pace."],"Do not force a cross-town timed tour on arrival day."]
 ],[{...E.nh,sourceIds:["dated"],dated:"G9425",action:"12306's notice lists G9425 on Dec 13. Check actual departure time and seat availability before booking."}],{goal:"Find a Dec 13 move backed by an operator notice, without claiming a seat.",summary:"Use the documented Nanjing South to Hangzhou East service as a candidate, not a confirmed booking. If unavailable, select a dated direct alternative before paying for a timed attraction.",lock:["Keep the Dec 15 end of the itinerary."],bookings:[["2026-12-10","Check current listing and seat supply before choosing Dec 13 G9425. Published operation is not an issued ticket.","dated"]]}),
 build("08-two-city-rail-baseline","2027-02-22",[
 ["Beijing",["Arrival on Monday. No Palace Museum today.","Palace Museum only if reserved; otherwise keep a flexible local day.","Keep the Great Wall separate from the rail day."],"Three nights for the first visit."],
 ["Shanghai",["Transfer only; keep ticket-dependent sights off today.","Keep one full day of flexible city sights before the departure."],"Keep one full day between the train and departure."]
 ],[E.bh],{goal:"First visit, two cities, avoid mixing up Beijing South and Beijing West.",summary:"Keep Beijing and Shanghai. Move the Palace Museum off Monday. Book a train from the actual Beijing South listing, and keep the last Shanghai stay intact.",lock:["Keep Shanghai departure Feb 27."],bookings:[["2027-02-12","Check exact departure stations and window in 12306; check the separate reservation pilot only if applicable.","rail"],["2027-02-17","Check Palace Museum tickets for Feb 23 and keep the flexible alternative.","museum"]]})
];
const blocked=[
 {id:"09-airport-no-quote",brief:{start:"2026-12-17",end:"2026-12-18",cities:["Shanghai"],fixed:[{id:"airports",description:"Separate tickets: land at Shanghai Hongqiao at 22:20 and depart Pudong at 00:10 next day; checked luggage."}],goal:"Guarantee this connection without changing either ticket."},decision:{kind:"unavailable",reason:"Hongqiao T2's regular last Airport Link train leaves at 22:00, before arrival. We cannot verify the cross-airport transfer and baggage/check-in window; move the arrival earlier or to the previous day before reconsidering."},evidence:[S.air]},
 {id:"10-unclear-branch-needs-info",brief:{start:"2027-03-13",end:"2027-03-26",cities:["Beijing","Xi'an","Chengdu","Chongqing","Zhangjiajie","Shanghai"],fixed:[{id:"departure",description:"Booked Shanghai international departure, airport and local time not supplied."}],goal:"Confirm a same-day Zhangjiajie to Shanghai airport connection for the last day."},decision:{kind:"need_info",reason:"Which Shanghai airport and local departure time appear on the booked ticket? We cannot recommend a same-day transfer without those two details. No payment is due."},evidence:[S.air,S.zs]}
];
export const cases=[...yes,...blocked];

// Date-window case: only the first leg has an applicable advance request pilot.
// Historical route examples document station pairs, never upcoming service.
S.jinghu=source("China State Railway via CARS: eligible reservation requests, 30 to 17 days",
 "https://www.rails.cn/html/news/2/2026/20260930_69393.html","rule");
S.regularRail=source("12306: ordinary sale window is 15 days including travel day, stations release at different times",
 "https://help.12306.cn/cms/answer/h5/001531826595438842083440b580b2e0","rule");
S.shDirect=source("12306: Shanghai Hongqiao to Hangzhou East recent service notice (route example only)",
 "https://kyfw.12306.cn/mormhweb/zxdt_news/202612/t20261209_46723.html");
S.hhDirect=source("12306: Hangzhou West to Huangshan North corridor example (past dates)",
 "https://hzfw.12306.cn/mormhweb/zxdt_news/202307/t20230703_39570.html");
S.huangshanShanghai=source("12306: Huangshan North to Shanghai Hongqiao station-pair example (past date)",
 "https://hzfw.12306.cn/mormhweb/zxdt_news/202309/t20230921_40028.html");
export const mixedWindow=build("11-mixed-rail-window","2026-12-26",[
 ["Beijing",["Arrival; keep sightseeing optional.","Keep a flexible day in Beijing."],"Separate the inbound flight from the rail transfer."],
 ["Shanghai",["Take a dated service only after you have a ticket.","Keep one city day flexible.","Plan New Year's Eve locally.","Stay local to avoid a holiday return crunch.","Pack bags and reconfirm the next exact station."],"The Dec 28 timetable change is real; the new timetable is not a seat confirmation."],
 ["Hangzhou",["Arrive at Hangzhou East; check the hotel location.","Keep the lake day flexible and check transfer options to Hangzhou West."],"Use a separate transfer to Hangzhou West before the Huangshan leg."],
 ["Huangshan",["Arrive Huangshan North and plan the separate ground transfer.","Keep one full day for the mountain if operating conditions allow.","Keep this day unbooked as a weather or Shanghai transfer buffer."],"Leave flexibility to move the Shanghai return forward."],
 ["Shanghai",["Clear the intercity leg a day before the flight; sleep in Shanghai."],"Keep the fixed Jan 8 Pudong departure off the rail transfer day."]
],[
 {...E.bh,action:"Check the separate 12306 reservation tab now if eligible; Dec 28 has a new timetable. Verify exact stations and the departure at regular sale.",backup:"Use a later confirmed daytime train; if necessary retain the prior Beijing night without shortening the PVG buffer.",reservationSourceId:"jinghu",sourceIds:["bh","jinghu","regularRail"]},
 edge("Shanghai Hongqiao","Hangzhou East","shDirect","Recheck Jan 2 availability at the ordinary sale window. A December operator example does not promise the January service.","Use a dated service at another station only after checking the hotel journey."),
 edge("Hangzhou West","Huangshan North","hhDirect","Search Jan 4 from Hangzhou West; do not assume Hangzhou East is the departure at purchase.","If no viable direct train is listed, recheck another departure day before locking mountain tickets."),
 edge("Huangshan North","Shanghai Hongqiao","huangshanShanghai","Look up dated Jan 7 services when tickets open. Do not infer a 2027 departure from the past route listing.","If the only viable transport is earlier, move the rail leg to Jan 6 and add a Shanghai night rather than depending on same-day travel to PVG.")
],{
 goal:"Keep the Shanghai Pudong international departure on Jan 8 and distinguish ordinary railway sales from advance reservation requests.",
 summary:"Keep Jan 8 at Pudong fixed. Return to Shanghai on Jan 7 or earlier. The Dec 28 Beijing-Shanghai rail leg has a special reservation request option, but the January legs need their own date and station checks.",
 lock:["Keep the Jan 8 Shanghai Pudong international departure (traveler-provided)."],
 extra:["regularRail","air"],
 bookings:[
  ["2026-12-10","Check whether 12306 shows an eligible Dec 28 Beijing-Shanghai reservation request. Do not make a non-refundable decision based on a request.","jinghu"],
  ["2026-12-14","Recheck the actual Beijing South departure and opening time; no train number is promised by the corridor announcement.","bh"],
  ["2026-12-19","Check Jan 2 Shanghai Hongqiao to Hangzhou East. Check the release time for the actual station.","regularRail"],
  ["2026-12-21","Check Jan 4 Hangzhou West to Huangshan North; arrange a separately timed trip to Hangzhou West if required.","regularRail"],
  ["2026-12-24","Check Jan 7 Huangshan North to Shanghai. Move earlier if needed rather than relying on a same-day rail-air connection.","regularRail"],
  ["2027-01-07","Confirm the booked PVG terminal and ground travel with Shanghai Airport before departure.","air"]
 ]
});
