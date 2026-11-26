"use client";
import { useActionState, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { adminResellerAction } from "@/actions/reseller";
import { Feedback } from "./customer";
import { useLocale } from "@/components/locale-provider";
const subscribe = () => () => {};
export function AdminResellerForm({op,id,children,phone}:{op:string;id?:string;children?:ReactNode;phone?:string}){
 const codeInput=useRef<HTMLInputElement>(null);
 const hydrated=useSyncExternalStore(subscribe,()=>true,()=>false);
 const {t}=useLocale();const [state,action,pending]=useActionState(adminResellerAction,{});const [notice,setNotice]=useState("");
 async function copyCode() {
  const input=codeInput.current;
  if (!input || !state.code) return;
  setNotice("");
  try {
   if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(state.code);
    setNotice("Copied");
    return;
   }
  } catch { /* Local HTTP or browser permissions can block the clipboard API. */ }
  const previousFocus=document.activeElement;
  input.focus({preventScroll:true});
  input.select();
  input.setSelectionRange(0,input.value.length);
  try {
   if (document.execCommand("copy")) {
    if (previousFocus instanceof HTMLElement) previousFocus.focus({preventScroll:true});
    setNotice("Copied");
    return;
   }
  } catch { /* Leave the visible code selected for manual copying. */ }
  setNotice("Select the value and copy it manually.");
 }
 return <form className={"form reseller-operation reseller-operation-"+op} action={action}><div className="reseller-operation-title"><h3>{t(({review:"Review and decide",code:"Issue a personal activation code",member:"Access controls",pricing:"Reseller pricing",paid:"Payment verification",settings:"Program configuration","revoke-code":"Code controls"} as Record<string,string>)[op] || "Settings")}</h3></div><input type="hidden" name="op" value={op}/><input type="hidden" name="id" value={id||""}/><fieldset className="reseller-fields" disabled={!hydrated || pending}>{children}</fieldset><Feedback state={state}/>{state.code&&<section className="reseller-issued-code"><p>{t("Copy this code now. It will not be displayed again.")}</p><input ref={codeInput} aria-label={t("Activation code")} readOnly value={state.code} dir="ltr" onFocus={e=>e.target.select()}/><button type="button" className="button secondary" onClick={copyCode}>{t("Copy")}</button>{phone&&<a className="button secondary" href={"https://wa.me/"+phone.replace(/\D/g,"")+"?text="+encodeURIComponent(t("Your reseller activation code")+": "+state.code)} target="_blank" rel="noopener noreferrer">{t("Share on WhatsApp")}</a>}<p role="status">{t(notice)}</p></section>}<div className="reseller-operation-footer"><button className={"button "+(op==="revoke-code"?"secondary":"primary")} disabled={!hydrated || pending}>{t(pending?"Saving…":op==="code"?"Generate activation code":op==="revoke-code"?"Revoke unused code" :"Save changes")}</button></div></form>;
}
