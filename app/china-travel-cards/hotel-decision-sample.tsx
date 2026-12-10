import PrintCard from "./print-card";
import s from "./travel-cards.module.css";

const hotelLinks={
  andaz:"https://www.hyatt.com/andaz/en-US/shaaz-andaz-xintiandi-shanghai/hotel-info",
  bund:"https://www.hyatt.com/grand-hyatt/en-US/shang-hyatt-on-the-bund-shanghai/hotel-info?hotelId=4521",
  area:"https://english.shanghai.gov.cn/en-Latest-WhatsNew/20261029/c7111612c8b742a8bd6d7baffae3e7b3.html",
  cn:"https://www.hyatt.com/zh-CN/destinations/shanghai",
  metro:"https://www.hyatt.com/andaz/zh-CN/shaaz-andaz-xintiandi-shanghai/faqs",
};

function Source({href,children}:{href:string;children:React.ReactNode}){
  return <a href={href} target="_blank" rel="noreferrer">{children} ↗</a>;
}

export default function HotelDecisionSample(){
 return <section className={s.sample} id="hotel-sample"><div className={s.sectionTop}><div><p className={s.kicker}>SAMPLE 01 / STAY</p><h2>Choose Xintiandi for this Shanghai stay</h2></div><PrintCard target="hotel-sample"/></div>
   <p className={s.context}>Fictional brief: 3 nights, two adults, two days around Xintiandi, Fuxing Park and Huaihai Road, one evening at the Bund. You already shortlisted Andaz Xintiandi and Hyatt on the Bund. No stay dates or room budget were supplied.</p>
   <div className={s.verdict}><strong>Pick Andaz Xintiandi if both are within your budget.</strong><p>It puts your two daytime plans in the Xintiandi–Fuxing Park area. Make the Bund a separate evening rather than putting the waterfront at the center of all three days.</p></div>
   <div className={s.compare}><article><h3>Best fit · Andaz Xintiandi</h3><p>88 Songshan Road. Hyatt lists its closest metro stop as Site of the First CPC National Congress · South Huangpi Road, Line 1. The city guide groups Xintiandi, Sinan Mansions and Fuxing Park into one walkable area.</p><p lang="zh-CN" className={s.driver}>上海新天地安达仕酒店 · 上海市嵩山路88号</p><Source href={hotelLinks.andaz}>Official property</Source></article>
     <article><h3>Pick instead · Hyatt on the Bund</h3><p>199 Huangpu Road. Choose it if the waterfront and skyline are the point of the stay, or if its room terms are much better. Check the room type if the view matters; don’t assume every room has it.</p><p lang="zh-CN" className={s.driver}>上海外滩茂悦大酒店 · 上海市黄浦路199号</p><Source href={hotelLinks.bund}>Official property</Source></article></div>
   <h3>Book in this order</h3><ol><li>Compare the same dates, party size, room type and cancellation deadline on the two property pages.</li><li>Select the exact Andaz Xintiandi branch if it fits. Do not confuse it with Andaz Shanghai Xujiahui; use the Songshan Road address on the booking.</li><li>Save the Chinese driver line above. Keep dining and waterfront plans flexible if your arrival slips.</li></ol>
   <p className={s.limit}>Checked Dec 8, 2026: property identities and published addresses, hotel-reported metro access and the neighborhood layout. Not checked: availability, rates, room view or walking times for your dates.</p>
   <div className={s.sources}><Source href={hotelLinks.cn}>Hyatt Chinese directory</Source><Source href={hotelLinks.metro}>Hotel metro information</Source><Source href={hotelLinks.area}>Shanghai city guide</Source></div>
  </section>;
}
