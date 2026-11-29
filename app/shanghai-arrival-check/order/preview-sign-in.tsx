"use client";

import { useState, type FormEvent } from "react";

export default function PreviewSignIn(){
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  async function signIn(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const form=event.currentTarget;
    const password=new FormData(form).get("password");
    form.reset();
    setMessage("");
    setBusy(true);
    try{
      const response=await fetch("/api/arrival-orders/orders?action=testSignIn",{
        method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({password}),redirect:"error",
      });
      if(response.ok){window.location.reload();return;}
      setMessage("Preview sign-in failed. Use the dedicated test account password, not your GoEast password.");
    }catch{setMessage("Preview sign-in is unavailable. Try again later.");}
    finally{setBusy(false);}
  }
  return <form className="mt-6 space-y-3" onSubmit={signIn}>
    <label className="block text-sm font-semibold" htmlFor="arrival-test-password">Preview test password</label>
    <input className="w-full rounded border p-2" id="arrival-test-password" name="password" type="password" autoComplete="current-password" required minLength={12} maxLength={128}/>
    <button className="rounded bg-[#086457] px-4 py-2 text-white" type="submit" disabled={busy}>{busy?"Signing in…":"Sign in to test order"}</button>
    {message&&<p role="alert">{message}</p>}
  </form>;
}
