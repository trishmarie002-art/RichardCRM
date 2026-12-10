"use client";
import {useEffect,useMemo,useState} from "react";
import {createClient} from "@/lib/supabase/client";
type Realtor={id:string;full_name:string;phone:string;email:string;company:string;notes:string};
const blank={full_name:"",phone:"",email:"",company:"",notes:""};
export default function Realtors({userId,cloudMode}:{userId:string|null;cloudMode:boolean}){
 const db=useMemo(()=>createClient(),[]),[people,setPeople]=useState<Realtor[]>([]),[form,setForm]=useState(blank),[editing,setEditing]=useState(""),[query,setQuery]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const key="richardcrm.realtors.v1";
 useEffect(()=>{let active=true;async function load(){try{
  if(cloudMode){if(!db||!userId)throw Error("Sign in to view Realtors.");const {data,error}=await db.from("crm_realtors").select("id,full_name,phone,email,company,notes").order("full_name");if(error)throw error;if(active)setPeople(data as Realtor[]);}
  else if(active)setPeople(JSON.parse(localStorage.getItem(key)||"[]"));
 }catch(error){if(active)setMessage(error instanceof Error?error.message:"Unable to load Realtors.");}}void load();return()=>{active=false;};},[cloudMode,db,userId]);
 async function save(){if(!form.full_name.trim()){setMessage("Enter the Realtor's name.");return;}setBusy(true);setMessage("");try{
  const row={...form,full_name:form.full_name.trim(),id:editing||crypto.randomUUID()};
  if(cloudMode){if(!db||!userId)throw Error("Sign in to save.");const request=editing?db.from("crm_realtors").update(form).eq("id",editing):db.from("crm_realtors").insert({...row,user_id:userId});const {error}=await request.select("id").single();if(error)throw error;}
  const next=[row,...people.filter(p=>p.id!==row.id)].sort((a,b)=>a.full_name.localeCompare(b.full_name));setPeople(next);if(!cloudMode)localStorage.setItem(key,JSON.stringify(next));
  setForm(blank);setEditing("");setMessage("Realtor saved.");
 }catch(error){setMessage(error instanceof Error?error.message:"Could not save Realtor.");}finally{setBusy(false);}}
 async function remove(id:string){if(!window.confirm("Remove this Realtor from the directory?"))return;setBusy(true);setMessage("");try{
  if(cloudMode){if(!db)throw Error("Not connected.");const {error}=await db.from("crm_realtors").delete().eq("id",id);if(error)throw error;}
  const next=people.filter(p=>p.id!==id);setPeople(next);if(!cloudMode)localStorage.setItem(key,JSON.stringify(next));setMessage("Realtor removed.");
 }catch(error){setMessage(error instanceof Error?error.message:"Could not delete Realtor.");}finally{setBusy(false);}}
 const filtered=people.filter(p=>[p.full_name,p.phone,p.email,p.company].join(" ").toLowerCase().includes(query.toLowerCase()));
 return <div className="card"><h2>Realtors directory</h2><p className="muted">Keep a separate list of Realtor contacts and their brokerage or company.</p>
  <div className="formGrid">
   <div className="field"><label>Realtor name</label><input value={form.full_name} onChange={e=>setForm({...form,full_name:e.target.value})} maxLength={200}/></div>
   <div className="field"><label>Phone</label><input type="tel" value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/></div>
   <div className="field"><label>Email</label><input type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></div>
   <div className="field"><label>Company / brokerage</label><input value={form.company} onChange={e=>setForm({...form,company:e.target.value})}/></div>
   <div className="field full"><label>Notes</label><textarea value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/></div>
  </div>
  <div className="roofToolbar"><button className="btn" onClick={()=>void save()} disabled={busy}>{editing?"Save Realtor changes":"Add Realtor"}</button>{editing&&<button className="mini" onClick={()=>{setEditing("");setForm(blank);}}>Cancel edit</button>}</div>
  {message&&<p className="notice" role="status">{message}</p>}
  <div className="field" style={{marginTop:14}}><label>Search Realtors</label><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Name, company, email or phone"/></div>
  <div className="tableWrap"><table className="table"><thead><tr><th>Name</th><th>Phone</th><th>Email</th><th>Company</th><th>Actions</th></tr></thead><tbody>{filtered.map(p=><tr key={p.id}><td><strong>{p.full_name}</strong>{p.notes&&<div className="small muted">{p.notes}</div>}</td><td>{p.phone||"—"}</td><td>{p.email||"—"}</td><td>{p.company||"—"}</td><td><div className="roofToolbar"><button className="mini" disabled={busy} onClick={()=>{setEditing(p.id);setForm({full_name:p.full_name,phone:p.phone,email:p.email,company:p.company,notes:p.notes});}}>Edit</button><button className="mini" disabled={busy} onClick={()=>void remove(p.id)}>Delete</button></div></td></tr>)}</tbody></table>{!filtered.length&&<p className="muted">No matching Realtors.</p>}</div>
 </div>;
}
