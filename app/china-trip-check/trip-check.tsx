"use client";
import { useRef,useState } from "react";
import { airports,cities,stations,exampleTrip,reviewTrip,tripCheckPrice,type Trip } from "@/lib/trip-check";
import s from "./trip-check.module.css";

const blank:Trip={cities:[],arrivalDate:"",arrivalTime:"",endDate:"",hotel:"",airport:"",station:"",departureDate:"",onwardTime:""};
export default function TripCheck(){
  const [trip,setTrip]=useState(blank);
  const [example,setExample]=useState(false);
  const [result,setResult]=useState<ReturnType<typeof reviewTrip>>();
  const output=useRef<HTMLElement>(null);
  const set=(key:keyof Trip,value:string|string[])=>{setTrip(p=>({...p,[key]:value}));setExample(false);setResult(undefined);};
  const show=(p:Trip,sample:boolean)=>{
    setExample(sample);setResult(reviewTrip(p));
    requestAnimationFrame(()=>{output.current?.focus();output.current?.scrollIntoView({block:"start"});});
  };
  const extra=trip.cities.slice(1);
  const cityFields=[trip.cities[0]||"", extra[0]||"", extra[1]||""];
  return <main className={s.page}>
    <section className={s.hero}>
      <span className={s.kicker}>GOEAST / TRAVEL LAB</span>
      <h1>Will your China itinerary work?</h1>
      <p>Spot the airport mix-up, tight train connection, or unconfirmed hotel branch before it costs you a booking.</p>
      <div className={s.actions}>
        <a href="#your-trip" className={s.primary}>Check a trip</a>
        <button className={s.secondary} onClick={()=>{setTrip(exampleTrip);show(exampleTrip,true);}}>See a worked example</button>
      </div>
      <p className={s.note}>Preview is free · Planned full audit: {tripCheckPrice} per trip · No payment or account required here</p>
    </section>
    <div className={s.grid}>
      <section className={s.card} id="your-trip">
        <span className={s.kicker}>01 / YOUR PLAN</span><h2>Enter the essentials</h2>
        <p>Up to 3 supported cities and 7 days. This preview checks one onward rail connection. Times are local in China. Never enter passport or payment details.</p>
        <form className={s.form} onSubmit={e=>{
          e.preventDefault();
          const data=new FormData(e.currentTarget);
          const edited={...trip};
          for(const field of ["arrivalDate","arrivalTime","endDate","hotel","departureDate","onwardTime"] as const)
            edited[field]=String(data.get(field)??"");
          setTrip(edited);
          show(edited,example && Object.keys(edited).every(key=>edited[key as keyof Trip]===exampleTrip[key as keyof Trip]));
        }}>
          <div className={s.fields}>{cityFields.map((value,i)=><label key={i}>{i===0?"First city":i===1?"Next city (optional)":"Final city (optional)"}
            <select required={i===0} value={value} onChange={e=>{const list=[...cityFields];list[i]=e.target.value;set("cities",list.filter(Boolean));}}>
              <option value="">Select city</option>{cities.map(c=><option key={c}>{c}</option>)}</select></label>)}</div>
          <div className={s.fields}>
            <label>Landing airport<select required value={trip.airport} onChange={e=>set("airport",e.target.value)}><option value="">Select airport</option>{Object.entries(airports).filter(([,city])=>!trip.cities[0]||city===trip.cities[0]).map(([code,city])=><option value={code} key={code}>{city} · {code}</option>)}</select></label>
            <label>Landing date<input required type="date" name="arrivalDate" value={trip.arrivalDate} onChange={e=>set("arrivalDate",e.target.value)} /></label>
            <label>Landing time<input required type="time" name="arrivalTime" value={trip.arrivalTime} onChange={e=>set("arrivalTime",e.target.value)} /></label>
          </div>
          <div className={s.fields}>
            <label>Last trip date<input required type="date" name="endDate" value={trip.endDate} onChange={e=>set("endDate",e.target.value)} /></label>
            <label>Hotel branch (optional)<input maxLength={120} name="hotel" value={trip.hotel} onChange={e=>set("hotel",e.target.value)} placeholder="Property name from booking" autoComplete="off" /></label>
          </div>
          <label>Onward rail departure station (optional)<select value={trip.station} onChange={e=>set("station",e.target.value)}><option value="">No rail connection to check</option>{stations.map(x=><option key={x}>{x}</option>)}</select></label>
          {trip.station&&<div className={s.fields}><label>Train date<input required type="date" name="departureDate" value={trip.departureDate} onChange={e=>set("departureDate",e.target.value)}/></label><label>Train departure<input required type="time" name="onwardTime" value={trip.onwardTime} onChange={e=>set("onwardTime",e.target.value)}/></label></div>}
          <button className={s.primary} type="submit">Run preliminary check</button>
          <small>Your inputs stay in this tab; this preview does not submit or store them.</small>
        </form>
      </section>
      <section className={s.card+" "+s.result} ref={output} tabIndex={-1} aria-live="polite">
        <span className={s.kicker}>02 / WHAT TO CHANGE</span><h2>{example?"Worked example":"Your action list"}</h2>
        {example&&<p className={s.badge}>Fictional itinerary · Shanghai → Chengdu</p>}
        {result?<><p>{result.message}</p>
          {result.findings.map(f=><article key={f.id} className={s.finding}><span>{f.priority}</span><h3>{f.title}</h3><p>{f.detail}</p>{f.source&&<a href={f.source} target="_blank" rel="noreferrer">Airport operator source ↗</a>}</article>)}
          {result.findings.length>0&&<button className={s.secondary} onClick={()=>window.print()}>Print or save summary</button>}
        </>:<p>Enter your route or open the sample. You’ll see what to change first, what still needs confirmation, and where to check it.</p>}
        <p className={s.note}>No bookings, guaranteed connection times, or live support.</p>
      </section>
    </div>
  </main>;
}
