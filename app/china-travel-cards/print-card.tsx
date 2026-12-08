"use client";
import s from "./travel-cards.module.css";
export default function PrintCard({target}:{target:string}){
 return <button className={s.print} type="button" onClick={()=>{
   document.body.dataset.goEastPrintCard=target;
   try {window.print();} finally {delete document.body.dataset.goEastPrintCard;}
 }}>Print or save this card</button>;
}
