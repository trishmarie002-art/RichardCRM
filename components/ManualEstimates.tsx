"use client";
import {useEffect,useMemo,useState} from "react";
import {createClient} from "@/lib/supabase/client";

type Estimate={id:string;estimate_date:string;amount:number;description:string;created_at?:string};
const money=(v:number)=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(v);
const storageKey=(id:string)=>"richardcrm.manual-estimates.v1."+id;
export default function ManualEstimates({leadId,userId,cloudMode,originalDate,originalAmount}:{leadId:string;userId:string|null;cloudMode:boolean;originalDate?:string|null;originalAmount?:number|null}){
 const db=useMemo(()=>createClient(),[]);
 const [records,setRecords]=useState<Estimate[]>([]);
 const [date,setDate]=useState("");
 const [amount,setAmount]=useState("");
 const [description,setDescription]=useState("");
 const [busy,setBusy]=useState(false);
 const [loading,setLoading]=useState(true);
 const [message,setMessage]=useState("");
 useEffect(()=>{let active=true;async function load(){setLoading(true);setMessage("");try{
  if(cloudMode){if(!db||!userId)throw Error("Sign in to view estimates.");const {data,error}=await db.from("crm_manual_estimates").select("id,estimate_date,amount,description,created_at").eq("lead_id",leadId).order("estimate_date",{ascending:false});if(error)throw error;if(active)setRecords((data||[]) as Estimate[]);}
  else if(active)setRecords(JSON.parse(localStorage.getItem(storageKey(leadId))||"[]"));
 }catch(error){if(active)setMessage(error instanceof Error?error.message:"Unable to load additional estimates.");}finally{if(active)setLoading(false);}}void load();return()=>{active=false;};},[db,userId,cloudMode,leadId]);
 async function save(){const value=Number(amount.replace(/[$,\s]/g,""));if(!date||!description.trim()||!Number.isFinite(value)||value<0||value>9999999999.99||!/^\d+(?:\.\d{1,2})?$/.test(amount.replace(/[$,\s]/g,""))){setMessage("Enter the estimate date, amount, and what the estimate is for.");return;}setBusy(true);setMessage("");try{
  const row:Estimate={id:crypto.randomUUID(),estimate_date:date,amount:value,description:description.trim()};
  if(cloudMode){if(!db||!userId)throw Error("Sign in before saving.");const {error}=await db.from("crm_manual_estimates").insert({...row,lead_id:leadId,user_id:userId});if(error)throw error;}
  const next=[row,...records].sort((a,b)=>b.estimate_date.localeCompare(a.estimate_date));setRecords(next);
  if(!cloudMode)localStorage.setItem(storageKey(leadId),JSON.stringify(next));
  setDate("");setAmount("");setDescription("");setMessage("Additional estimate saved.");
 }catch(error){setMessage(error instanceof Error?error.message:"Unable to save estimate.");}finally{setBusy(false);}}
 async function remove(row:Estimate){if(!window.confirm("Delete this additional estimate? This cannot be undone."))return;setBusy(true);setMessage("");try{
  if(cloudMode){if(!db)throw Error("Not connected.");const {error}=await db.from("crm_manual_estimates").delete().eq("id",row.id);if(error)throw error;}
  const next=records.filter(item=>item.id!==row.id);setRecords(next);if(!cloudMode)localStorage.setItem(storageKey(leadId),JSON.stringify(next));setMessage("Estimate deleted.");
 }catch(error){setMessage(error instanceof Error?error.message:"Unable to delete estimate.");}finally{setBusy(false);}}
 return <div className="card" style={{marginBottom:16}}>
  <h3>Additional customer estimates</h3><p className="muted">Keep multiple repair or remodeling quotes for one customer. Each has its own date, amount and description. This ledger is separate from formal proposals, invoices and payment records.</p>
  <div className="formGrid">
   <div className="field"><label>Estimate date</label><input type="date" value={date} onChange={e=>setDate(e.target.value)} disabled={busy}/></div>
   <div className="field"><label>Estimate amount ($)</label><input inputMode="decimal" placeholder="$0.00" value={amount} onChange={e=>setAmount(e.target.value)} onBlur={()=>{const n=Number(amount.replace(/[$,\s]/g,""));if(amount.trim()&&Number.isFinite(n))setAmount(money(n));}} disabled={busy}/></div>
   <div className="field full"><label>What is the estimate for?</label><input placeholder="Example: Kitchen remodel, gutter repair" maxLength={300} value={description} onChange={e=>setDescription(e.target.value)} disabled={busy}/></div>
  </div>
  <div className="roofToolbar"><button className="btn" onClick={()=>void save()} disabled={busy}>{busy?"Saving…":"Add another estimate"}</button></div>
  {message&&<p className="notice" role="status">{message}</p>}
  {loading?<p className="muted">Loading estimates…</p>:<div className="tableWrap"><table className="table"><thead><tr><th>Date</th><th>Amount</th><th>Estimate for</th><th></th></tr></thead><tbody>
   {originalAmount!=null&&<tr><td>{originalDate||"—"}</td><td>{money(originalAmount)}</td><td>Original estimate (edit above)</td><td></td></tr>}
   {records.map(row=><tr key={row.id}><td>{row.estimate_date}</td><td>{money(Number(row.amount))}</td><td>{row.description}</td><td><button className="mini" disabled={busy} onClick={()=>void remove(row)}>Delete</button></td></tr>)}
  </tbody></table></div>}
  <p className="small muted">Additional estimates total: {money(records.reduce((sum,row)=>sum+Number(row.amount),0))}. Estimates are separate quotes, not automatically combined into one job price.</p>
 </div>;
}
