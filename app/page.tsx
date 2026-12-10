"use client";

import CustomerMap from "@/components/CustomerMap";
import BusinessTools from "@/components/BusinessTools";
import FollowUps from "@/components/FollowUps";
import MessageTemplates from "@/components/MessageTemplates";
import LeadFiles from "@/components/LeadFiles";
import DashboardOverview from "@/components/DashboardOverview";
import Calendar from "@/components/Calendar";
import WeatherForecast from "@/components/WeatherForecast";
import Invoices from "@/components/Invoices";
import Jobs from "@/components/Jobs";
import CrewPay from "@/components/CrewPay";
import DailySchedule from "@/components/DailySchedule";
import RoofReport from "@/components/RoofReport";
import { edgeLength, type RoofEdge } from "@/lib/roof";
import CustomerWorkspace from "@/components/CustomerWorkspace";
import CustomerHub from "@/components/CustomerHub";
import Realtors from "@/components/Realtors";
import EstimateBuilder from "@/components/EstimateBuilder";
import EstimateTemplateLibrary from "@/components/EstimateTemplateLibrary";
import SentEstimates from "@/components/SentEstimates";
import RoofMap, { type RoofPoint } from "@/components/RoofMap";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

type Lead = {
  user_id?: string;
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  address_line?: string;
  city?: string;
  state?: string;
  zip_code?: string;
  status: string;
  source: string;
  value: number;
  estimate_amount?: number | null;
  estimate_created_on?: string | null;
  notes: string;
  job_type?: string;
  salesperson?: string;
  additional_contacts?: {name:string;role:string;phone:string;email:string}[];
  completed_at?: string|null;
  created_at?: string;
};

type SavedRoofMeasurement = {id:string;created_at:string;sections:RoofSection[];edges:RoofEdge[];waste_percent:number};

type RoofSection = {
  id: number;
  name: string;
  footprintSqFt: number;
  pitch: number;
  points?: RoofPoint[];
};

const statuses = ["New Lead", "Inspection", "Estimate Sent", "Won"];
const isLostBid = (lead:Lead) => lead.status === "Lost" && !lead.completed_at;
const isPendingDecision = (lead:Lead) => !lead.completed_at && lead.status === "Pending Decision";
const isActivePipeline = (lead:Lead) => !lead.completed_at && !isLostBid(lead) && !isPendingDecision(lead);

const starterLeads: Lead[] = [
  {
    id: "demo-1",
    name: "Maria Lopez",
    phone: "210-555-0142",
    email: "maria@example.com",
    address: "4827 Culebra Rd, San Antonio, TX",
    status: "New Lead",
    source: "Facebook",
    value: 14500,
    notes: "Wind damage. Wants inspection."
  },
  {
    id: "demo-2",
    name: "James Carter",
    phone: "210-555-0199",
    email: "james@example.com",
    address: "11803 Potranco Rd, San Antonio, TX",
    status: "Inspection",
    source: "Referral",
    value: 18200,
    notes: "Inspection appointment Thursday."
  },
  {
    id: "demo-3",
    name: "Angela Ruiz",
    phone: "210-555-0114",
    email: "angela@example.com",
    address: "9010 Marbach Rd, San Antonio, TX",
    status: "Estimate Sent",
    source: "Google",
    value: 12950,
    notes: "Waiting on insurance response."
  }
];

const money = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n || 0);

function mapDbLead(row: any): Lead {
  return {
    id: String(row.id),
    user_id: row.user_id,
    name: row.name ?? "",
    phone: row.phone ?? "",
    email: row.email ?? "",
    address: row.address ?? "",
    address_line: row.address_line ?? "",
    city: row.city ?? "",
    state: row.state ?? "",
    zip_code: row.zip_code ?? "",
    status: row.status ?? "New Lead",
    source: row.source ?? "Other",
    value: Number(row.potential_value ?? 0),
    estimate_amount: row.estimate_amount == null ? null : Number(row.estimate_amount),
    estimate_created_on: row.estimate_created_on ?? null,
    notes: row.notes ?? "",
    job_type: row.job_type ?? "Roof Replacement - Residential",
    salesperson: row.salesperson ?? "",
    additional_contacts: Array.isArray(row.additional_contacts)?row.additional_contacts:[],
    completed_at: row.completed_at ?? null,
    created_at: row.created_at ?? ""
  };
}

export default function Home() {
  const supabase = useMemo(() => createClient(), []);
  const cloudMode = isSupabaseConfigured();

  const [tab, setTab] = useState("Dashboard");
  const [leads, setLeads] = useState<Lead[]>(cloudMode ? [] : starterLeads);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [search, setSearch] = useState("");
  const [customerListView,setCustomerListView]=useState<"Active"|"Pending Decision"|"Completed"|"Lost Bids">("Active");
  const [createdYear,setCreatedYear]=useState("all");
  const [customerSort,setCustomerSort]=useState("newest");
  const [customerYearBasis,setCustomerYearBasis]=useState("estimate");
  const [customerPageSort,setCustomerPageSort]=useState("address");
  const [invoiceUnpaidOnly,setInvoiceUnpaidOnly]=useState(false);
  const [salespersonFolder,setSalespersonFolder]=useState("__all__");
  const [localReady, setLocalReady] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [newLeadAddress,setNewLeadAddress]=useState("");
  const [sections, setSections] = useState<RoofSection[]>([
    { id: 1, name: "Main Roof", footprintSqFt: 1800, pitch: 6 }
  ]);
  const [calendarDay,setCalendarDay]=useState("");
  const [customerContext,setCustomerContext]=useState("");
  const [customerHubId,setCustomerHubId]=useState("");
  const [estimateOption,setEstimateOption]=useState<{name:string;scope:string;price:number}|null>(null);
  const [estimateWorksheetMode,setEstimateWorksheetMode]=useState(false);
  const [selectedLeadId, setSelectedLeadId] = useState("");
  const [edges, setEdges] = useState<RoofEdge[]>([]);
  const updateFacetGeometry=useCallback((id:number,points:RoofPoint[],footprintSqFt:number)=>{
    setSections(current=>current.map(facet=>facet.id===id?{...facet,points,footprintSqFt}:facet));
  },[]);
  const updateEdgeGeometry=useCallback((id:string,points:RoofPoint[],horizontalFt:number)=>{
    setEdges(current=>current.map(edge=>edge.id===id?{...edge,points,horizontalFt}:edge));
  },[]);
  const [measurementReady, setMeasurementReady] = useState(false);
  const [savedMeasurements,setSavedMeasurements]=useState<SavedRoofMeasurement[]>([]);
  const [editingMeasurementId,setEditingMeasurementId]=useState("");
  const [measurementRevision,setMeasurementRevision]=useState(0);
  const [measurementMessage,setMeasurementMessage]=useState("");
  function loadMeasurementIntoEditor(record:SavedRoofMeasurement){
    setSections(record.sections||[]);
    setEdges(record.edges||[]);
    setWaste(Number(record.waste_percent??10));
    setEditingMeasurementId(record.id);
    setMeasurementRevision(n=>n+1);
    setMeasurementMessage("Loaded saved measurement from "+new Date(record.created_at).toLocaleString()+". Edit it and save changes.");
  }

  const [waste, setWaste] = useState(10);
  const [userId, setUserId] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(!cloudMode);
  const [authError, setAuthError] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [requestReset, setRequestReset] = useState(false);

  useEffect(() => {
    if (!cloudMode) {
      const saved = localStorage.getItem("richardcrm.leads");
      if (saved) {
        try {
          setLeads(JSON.parse(saved));
        } catch {}
      }
      setLocalReady(true);
      return;
    }

    if (!supabase) return;

    const params = new URLSearchParams(window.location.search);
    const hash = new URLSearchParams(window.location.hash.slice(1));
    if (params.get("reset") === "1" || hash.get("type") === "recovery") setRecovering(true);
    if (hash.has("error") || params.has("error")) {
      setAuthError("This recovery link is invalid or expired. Request a new reset email and use the newest link.");
      setRequestReset(true);
      setRecovering(false);
      window.history.replaceState(null, "", window.location.pathname);
    }
    let active = true;
    supabase.auth.getUser().then(({ data, error }) => {
      if (!active) return;
      setUserId(data.user?.id ?? null);
      if (error && error.name !== "AuthSessionMissingError") setAuthError(error.message);
      setAuthReady(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") setRecovering(true);
      setUserId(session?.user?.id ?? null);
      setAuthReady(true);
      if (!session?.user) { setLeads([]); setSelectedLeadId(""); }
    });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, [cloudMode, supabase]);

  useEffect(() => {
    if (!cloudMode && localReady) {
      localStorage.setItem("richardcrm.leads", JSON.stringify(leads));
    }
  }, [cloudMode, leads, localReady]);

  useEffect(() => {
    if (!cloudMode || !supabase || !userId) return;
    let active = true;
    supabase.from("leads").select("*").order("created_at", { ascending: false }).then(({ data, error }) => {
      if (!active) return;
      if (error) setAuthError(error.message);
      else if (data) setLeads(data.map(mapDbLead));
    });
    return () => { active = false; };
  }, [cloudMode, supabase, userId]);

  useEffect(() => {
    let active=true;
    setMeasurementReady(false);setSections([]);setEdges([]);setWaste(10);
    setSavedMeasurements([]);setEditingMeasurementId("");setMeasurementMessage("");
    async function load(){
      try{
        if(!selectedLeadId)return;
        if(cloudMode){
          if(!supabase||!userId)throw new Error("Sign in to view saved measurements.");
          const {data,error}=await supabase.from("roof_measurements")
            .select("id,created_at,sections,edges,waste_percent")
            .eq("lead_id",selectedLeadId).order("created_at",{ascending:false}).limit(100);
          if(error)throw error;
          if(!active)return;
          const records=(data||[]) as SavedRoofMeasurement[];
          setSavedMeasurements(records);
          if(records.length){
            const first=records[0];
            setSections(first.sections||[]);setEdges(first.edges||[]);setWaste(Number(first.waste_percent??10));
            setEditingMeasurementId(first.id);
          }
          try{
            const draftText=localStorage.getItem("richardcrm.measurement-failed-save."+selectedLeadId);
            if(draftText){
              const draft=JSON.parse(draftText) as {sections?:RoofSection[];edges?:RoofEdge[];waste?:number;editingId?:string};
              if(Array.isArray(draft.sections)&&draft.sections.length){
                setSections(draft.sections);setEdges(Array.isArray(draft.edges)?draft.edges:[]);
                setWaste(Number.isFinite(draft.waste)?draft.waste!:10);
                setEditingMeasurementId(draft.editingId&&records.some(item=>item.id===draft.editingId)?draft.editingId:"");
                setMeasurementMessage("Recovered a locally backed-up roof diagram after an earlier failed save. The tracing is NOT saved in the cloud yet. Click Save Measurement again and check the confirmation.");
              }
            }
          }catch{setMeasurementMessage("A locally backed-up diagram could not be read. Do not clear browser storage.");}
        }else{
          const saved=localStorage.getItem("richardcrm.measurements.local."+selectedLeadId);
          if(saved){
            const record=JSON.parse(saved);
            const item:SavedRoofMeasurement={id:"local",created_at:record.created_at||new Date().toISOString(),sections:record.sections||[],edges:record.edges||[],waste_percent:record.waste_percent??10};
            if(active){setSavedMeasurements([item]);setEditingMeasurementId("local");setSections(item.sections);setEdges(item.edges);setWaste(Number(item.waste_percent));}
          }
        }
      }catch(error){if(active)setMeasurementMessage(error instanceof Error?error.message:"Could not load saved measurement.");}
      finally{if(active)setMeasurementReady(true);}
    }
    void load();
    return()=>{active=false;};
  },[selectedLeadId,userId,cloudMode,supabase]);
  const openPipeline = leads.filter(isActivePipeline).reduce((sum, l) => sum + Number(l.estimate_amount ?? 0), 0);
  const wonRevenue = leads.filter((l) => l.status === "Won" || Boolean(l.completed_at)).reduce((sum, l) => sum + Number(l.estimate_amount ?? 0), 0);
  const inspectionCount = leads.filter((l) => l.status === "Inspection").length;

  const roofTotals = useMemo(() => {
    const raw = sections.reduce((sum, s) => sum + (Number(s.footprintSqFt) || 0) * Math.sqrt(1 + (s.pitch / 12) ** 2), 0);
    const withWaste = raw * (1 + waste / 100);
    return { raw, withWaste, squares: withWaste / 100 };
  }, [sections, waste]);

  async function signIn(formData: FormData) {
    if (!supabase) return;
    setAuthError("");
    setSyncing(true);

    const email = String(formData.get("email") || "");
    const password = String(formData.get("password") || "");

    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setAuthError(error.message);
    setSyncing(false);
  }

  async function sendReset(formData: FormData) {
    if (!supabase) return;
    setSyncing(true); setAuthError("");
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(String(formData.get("email") || "").trim(), {
        redirectTo: window.location.origin + "/?reset=1"
      });
      if (error) throw error;
      setAuthError("If this email has a CRM account, a reset link has been requested. Check your inbox and spam folder. Open the newest link in this same browser.");
    } catch (error) { setAuthError(error instanceof Error ? error.message : "Could not request a reset email."); }
    finally { setSyncing(false); }
  }

  async function updatePassword(formData: FormData) {
    if (!supabase || !userId) return;
    const password = String(formData.get("password") || "");
    if (password.length < 8) { setAuthError("Use at least 8 characters."); return; }
    if (password !== String(formData.get("confirmPassword") || "")) { setAuthError("The passwords do not match."); return; }
    setSyncing(true); setAuthError("");
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) throw signOutError;
      setRecovering(false); setRequestReset(false);
      window.history.replaceState(null, "", window.location.pathname);
      setAuthError("Password updated. Sign in with your new password.");
    } catch (error) { setAuthError(error instanceof Error ? error.message : "Could not update your password."); }
    finally { setSyncing(false); }
  }

  async function signOut() {
    if (supabase) await supabase.auth.signOut();
  }

  async function addLead(formData: FormData) {
    const amountText = String(formData.get("estimate_amount") || "").trim().replace(/^\$\s*/, "");
    if (amountText && !/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(amountText)) {
      setAuthError("Enter a valid estimate amount, such as $10,000 or $10,000.50."); return;
    }
    const estimateAmount = amountText ? Number(amountText.replace(/,/g,"")) : null;
    if (estimateAmount!==null && (!Number.isFinite(estimateAmount) || estimateAmount>9999999999.99)) {
      setAuthError("Estimate amount must be between $0 and $9,999,999,999.99."); return;
    }
    const estimateDate = String(formData.get("estimate_created_on") || "").trim() || null;
    if (estimateDate && !/^\d{4}-\d{2}-\d{2}$/.test(estimateDate)) {
      setAuthError("Choose a valid estimate-created date."); return;
    }
    if(formData.get("job_type")==="Custom"&&!String(formData.get("custom_job_type")||"").trim()){setAuthError("Enter a custom job type.");return;}
    const draft = {
      name: String(formData.get("name") || ""),
      phone: String(formData.get("phone") || ""),
      email: String(formData.get("email") || ""),
      address: [String(formData.get("address_line") || "").trim(),String(formData.get("city") || "").trim(),[String(formData.get("state") || "").trim(),String(formData.get("zip_code") || "").trim()].filter(Boolean).join(" ")].filter(Boolean).join(", "),
      address_line: String(formData.get("address_line") || "").trim(),
      city: String(formData.get("city") || "").trim(),
      state: String(formData.get("state") || "").trim(),
      zip_code: String(formData.get("zip_code") || "").trim(),
      status: editingLead?.status || "New Lead",
      source: String(formData.get("source") || "Other"),
      estimate_amount: estimateAmount,
      estimate_created_on: estimateDate,
      notes: String(formData.get("notes") || ""),
      job_type: String(formData.get("job_type")==="Custom"?formData.get("custom_job_type"):formData.get("job_type")||"Roof Replacement - Residential").trim(),
      salesperson: String(formData.get("salesperson") || "").trim(),
      additional_contacts: [0,1,2].map(i=>({name:String(formData.get("contact_name_"+i)||"").trim(),role:String(formData.get("contact_role_"+i)||"").trim(),phone:String(formData.get("contact_phone_"+i)||"").trim(),email:String(formData.get("contact_email_"+i)||"").trim()})).filter(c=>c.name||c.phone||c.email)
    };

    setSyncing(true);
    try {
      if (cloudMode) {
        if (!supabase || !userId) throw new Error("Sign in before saving a lead.");
        const query = editingLead
          ? supabase.from("leads").update({...draft,updated_at:new Date().toISOString()}).eq("id",editingLead.id)
          : supabase.from("leads").insert({...draft,user_id:userId});
        const {data,error} = await query.select().single();
        if (error) throw error;
        const saved = mapDbLead(data);
        setLeads(current=>editingLead?current.map(item=>item.id===saved.id?saved:item):[saved,...current]);
      } else {
        const saved: Lead = {...draft,id:editingLead?.id || crypto.randomUUID(),value:editingLead?.value||0,created_at:editingLead?.created_at||new Date().toISOString()};
        setLeads(current=>editingLead?current.map(item=>item.id===saved.id?saved:item):[saved,...current]);
      }
      setShowForm(false); setEditingLead(null); setNewLeadAddress(""); setAuthError("");
    } catch (error) { setAuthError(error instanceof Error?error.message:"Could not save lead."); }
    finally { setSyncing(false); }
  }

  async function setPendingDecision(id:string,pending:boolean){
    if(syncing)return;
    setSyncing(true);setAuthError("");
    const status=pending?"Pending Decision":"New Lead";
    try{
      if(cloudMode){if(!supabase||!userId)throw Error("Sign in before changing lead status.");const {error}=await supabase.from("leads").update({status,completed_at:null,updated_at:new Date().toISOString()}).eq("id",id).select("id").single();if(error)throw error;}
      setLeads(current=>current.map(lead=>lead.id===id?{...lead,status,completed_at:null}:lead));
    }catch(error){setAuthError(error instanceof Error?error.message:"Could not update pending decision.");}
    finally{setSyncing(false);}
  }

  async function toggleCompleted(id:string,completed:boolean){
    if(syncing)return;
    setSyncing(true);
    const date=completed?new Date().toISOString():null;
    try{
      if(cloudMode){
        if(!supabase||!userId)throw new Error("Sign in first.");
        const {error}=await supabase.from("leads").update({completed_at:date}).eq("id",id).select("id").single();
        if(error)throw error;
      }
      setLeads(current=>current.map(lead=>lead.id===id?{...lead,completed_at:date}:lead));
    }catch(error){setAuthError(error instanceof Error?error.message:"Could not change completion status.");}
    finally{setSyncing(false);}
  }

  async function archiveLostBid(id:string){
    const lead=leads.find(item=>item.id===id);
    if(!lead||syncing||!window.confirm("Move "+lead.name+" to Lost Bids? This keeps the customer and its records, and removes it from the active pipeline."))return;
    setSyncing(true);setAuthError("");
    try{
      if(cloudMode){
        if(!supabase||!userId)throw new Error("Sign in first.");
        const {error}=await supabase.from("leads").update({status:"Lost",completed_at:null,updated_at:new Date().toISOString()}).eq("id",id).select("id").single();
        if(error)throw error;
      }
      setLeads(current=>current.map(item=>item.id===id?{...item,status:"Lost",completed_at:null}:item));
    }catch(error){setAuthError(error instanceof Error?error.message:"Could not move this bid.");}
    finally{setSyncing(false);}
  }

  async function restoreLostBid(id:string){
    if(syncing)return;
    setSyncing(true);setAuthError("");
    try{
      if(cloudMode){
        if(!supabase||!userId)throw new Error("Sign in first.");
        const {error}=await supabase.from("leads").update({status:"New Lead",completed_at:null,updated_at:new Date().toISOString()}).eq("id",id).select("id").single();
        if(error)throw error;
      }
      setLeads(current=>current.map(item=>item.id===id?{...item,status:"New Lead",completed_at:null}:item));
    }catch(error){setAuthError(error instanceof Error?error.message:"Could not restore bid.");}
    finally{setSyncing(false);}
  }

  async function moveLead(id: string, direction: number) {
    const lead = leads.find(item=>item.id===id);
    if (!lead || syncing) return;
    const index=statuses.indexOf(lead.status);
    if(index<0 || lead.completed_at)return;
    const nextStatus=statuses[Math.max(0,Math.min(statuses.length-1,index+direction))];
    setSyncing(true);
    try {
      if (cloudMode) {
        if (!supabase || !userId) throw new Error("Sign in first.");
        const {error} = await supabase.from("leads").update({status:nextStatus,updated_at:new Date().toISOString()}).eq("id",id).select("id").single();
        if (error) throw error;
      }
      setLeads(current=>current.map(item=>item.id===id?{...item,status:nextStatus}:item));
    } catch(error) { setAuthError(error instanceof Error?error.message:"Could not update stage."); }
    finally { setSyncing(false); }
  }

  async function deleteLead(id: string) {
    const target = leads.find(lead => lead.id === id);
    if (syncing || !target) return;
    const confirmation = window.prompt(`Permanently delete ${target.name} and associated CRM records? This cannot be undone. Uploaded files must be removed first.\n\nType DELETE to confirm:`);
    if (confirmation !== "DELETE") return;
    setSyncing(true);
    try {
      if (cloudMode) {
        if (!supabase || !userId) throw new Error("Sign in first.");
        const attachments=await supabase.storage.from("customer-files").list((leads.find(lead=>lead.id===id)?.user_id||userId)+"/"+id,{limit:1});
        if(attachments.error) throw attachments.error;
        if(attachments.data?.length) throw new Error("Remove this customer's uploaded files in Customer Workspace before deleting the customer.");
        const {error}=await supabase.from("leads").delete().eq("id",id).select("id").single();
        if (error) throw error;
      } else {
        const allJobs = JSON.parse(localStorage.getItem("richardcrm.jobs.v1") || "[]");
        const allInvoices = JSON.parse(localStorage.getItem("richardcrm.invoices.v1") || "[]");
        if(allInvoices.some((invoice: {job_id:string})=>allJobs.some((job:{id:string;lead_id:string})=>job.id===invoice.job_id&&job.lead_id===id))) throw new Error("This customer has invoices. Keep the customer and job to preserve payment records.");
        localStorage.removeItem("richardcrm.measurements.local."+id);
        localStorage.removeItem("richardcrm.estimates.v1."+id);
        const jobs = JSON.parse(localStorage.getItem("richardcrm.jobs.v1") || "[]");
        localStorage.setItem("richardcrm.jobs.v1",JSON.stringify(jobs.filter((job: {lead_id: string})=>job.lead_id!==id)));
      }
      setLeads(current=>current.filter(item=>item.id!==id));
      if(customerContext===id)setCustomerContext("");
      if(selectedLeadId===id) setSelectedLeadId("");
    } catch(error) { setAuthError(error instanceof Error?error.message:"Could not delete lead."); }
    finally { setSyncing(false); }
  }

  function updateSection(id: number, patch: Partial<RoofSection>) {
    setSections((current) => current.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }

  async function deleteMeasurement() {
    const id=editingMeasurementId;
    if(!selectedLeadId||!id||syncing)return;
    const record=savedMeasurements.find(item=>item.id===id);
    if(!record)return;
    if(!window.confirm("Permanently delete the entire saved roof measurement from "+new Date(record.created_at).toLocaleString()+"? All roof facets, edges and lines in this measurement will be removed. This cannot be undone."))return;
    setSyncing(true);
    setMeasurementMessage("");
    try{
      if(cloudMode){
        if(!supabase||!userId)throw new Error("Sign in to delete roof measurements.");
        const {data,error}=await supabase.from("roof_measurements").delete()
          .eq("id",id).eq("lead_id",selectedLeadId).eq("user_id",userId)
          .select("id");
        if(error)throw error;
        if(!data?.length)throw new Error("Measurement was not deleted. Check your access and try again.");
      }else{
        localStorage.removeItem("richardcrm.measurements.local."+selectedLeadId);
      }
      const remaining=savedMeasurements.filter(item=>item.id!==id);
      setSavedMeasurements(remaining);
      setEditingMeasurementId("");
      setSections([]);
      setEdges([]);
      setWaste(10);
      setMeasurementRevision(value=>value+1);
      setMeasurementMessage("Saved measurement permanently deleted. You can start a new measurement or choose another saved record.");
    }catch(error){
      setMeasurementMessage(error instanceof Error?error.message:"Could not delete measurement.");
    }finally{setSyncing(false);}
  }

  async function saveMeasurement() {
    const lead = leads.find(item => item.id === selectedLeadId);
    if (!lead || !sections.length) {
      setAuthError("Choose a customer and add at least one roof section before saving."); return;
    }
    if (sections.some(section => !Number.isFinite(section.footprintSqFt) || section.footprintSqFt <= 0 || !Number.isFinite(section.pitch) || section.pitch < 0 || section.pitch > 12)) {
      setAuthError("Every roof section needs a positive area and pitch between 0/12 and 12/12."); return;
    }
    const completeEdges=edges.filter(edge=>Number.isFinite(edge.horizontalFt)&&edge.horizontalFt>0&&Number.isFinite(edge.riseFt)&&edge.riseFt>=0);
    const omittedEdges=edges.length-completeEdges.length;
    const record = {
      lead_id: lead.id, property_address: lead.address, waste_percent: waste,
      footprint_sqft: sections.reduce((sum, section) => sum + section.footprintSqFt, 0),
      roof_surface_sqft: roofTotals.raw, roofing_squares: roofTotals.squares, sections, edges:completeEdges
    };
    setSyncing(true);
    try {
      let savedId=editingMeasurementId;
      let createdAt=new Date().toISOString();
      if(cloudMode){
        if(!supabase||!userId)throw new Error("Sign in to save roof measurements.");
        if(editingMeasurementId){
          const {data,error}=await supabase.from("roof_measurements").update(record)
            .eq("id",editingMeasurementId).eq("lead_id",selectedLeadId)
            .select("id,created_at").single();
          if(error)throw error;
          savedId=data.id;createdAt=data.created_at;
        }else{
          const {data,error}=await supabase.from("roof_measurements").insert({...record,user_id:userId})
            .select("id,created_at").single();
          if(error)throw error;
          savedId=data.id;createdAt=data.created_at;
        }
      }else{
        localStorage.setItem("richardcrm.measurements.local."+selectedLeadId,JSON.stringify({...record,created_at:createdAt}));
        savedId="local";
      }
      const current:SavedRoofMeasurement={id:savedId,created_at:createdAt,sections:sections.map(section=>({...section})),edges:completeEdges.map(edge=>({...edge})),waste_percent:waste};
      setEditingMeasurementId(savedId);
      setSavedMeasurements(old=>[current,...old.filter(item=>item.id!==savedId)].sort((a,b)=>b.created_at.localeCompare(a.created_at)));
      localStorage.removeItem("richardcrm.measurement-failed-save."+selectedLeadId);
      setMeasurementMessage((editingMeasurementId?"Saved changes to the existing roof measurement.":"New roof measurement saved.")+(omittedEdges?` ${omittedEdges} incomplete edge(s) without measured lengths were not included. Complete them and save again if needed.`:""));
    } catch (error) {
      const detail=error instanceof Error?error.message:"Unable to save measurement.";
      try{localStorage.setItem("richardcrm.measurement-failed-save."+selectedLeadId,JSON.stringify({sections,edges,waste,editingId:editingMeasurementId,backedUpAt:new Date().toISOString()}));}catch{}
      setMeasurementMessage("Roof diagram NOT saved to cloud: "+detail+". Your tracing has been backed up in this browser so you can retry. Do not clear browser storage.");
      setAuthError("Roof diagram could not be saved: "+detail);
    }
    finally { setSyncing(false); }
  }

  if (cloudMode && !authReady) {
    return <div className="empty">Loading secure CRM…</div>;
  }

  if (cloudMode && (!userId || recovering || requestReset)) {
    return (
      <div className="app" style={{ display: "grid", placeItems: "center", gridTemplateColumns: "1fr", padding: 20 }}>
        <div className="card" style={{ width: "min(480px, 100%)" }}>
          <div className="logo" style={{ marginBottom: 8 }}>Star Roofing <span>CRM</span></div>
          <h1 style={{fontSize:24}}>{recovering ? "Choose a new password" : requestReset ? "Reset your password" : "Sign in"}</h1>
          {recovering && userId ? (
            <form action={updatePassword}>
              <div className="field"><label htmlFor="new-password">New password</label><input id="new-password" name="password" type="password" autoComplete="new-password" minLength={8} required /></div>
              <div className="field" style={{marginTop:12}}><label htmlFor="confirm-password">Confirm new password</label><input id="confirm-password" name="confirmPassword" type="password" autoComplete="new-password" minLength={8} required /></div>
              <div className="actions"><button className="btn" disabled={syncing}>{syncing ? "Saving…" : "Save New Password"}</button></div>
            </form>
          ) : recovering ? (
            <p className="notice">No valid recovery session was found. Request a new reset email and open the newest link in the browser where you requested it.</p>
          ) : requestReset ? (
            <form action={sendReset}>
              <p className="muted">Enter the email you use to sign into this CRM.</p>
              <div className="field"><label htmlFor="reset-email">Email</label><input id="reset-email" name="email" type="email" autoComplete="email" required /></div>
              <div className="actions"><button className="btn" disabled={syncing}>{syncing ? "Sending…" : "Send Reset Email"}</button></div>
            </form>
          ) : (
            <form action={signIn}>
              <p className="muted">Private sign-in for your roofing leads and measurements.</p>
              <div className="field"><label htmlFor="signin-email">Email</label><input id="signin-email" name="email" type="email" autoComplete="username" required /></div>
              <div className="field" style={{ marginTop: 12 }}><label htmlFor="signin-password">Password</label><input id="signin-password" name="password" type="password" autoComplete="current-password" minLength={6} required /></div>
              <div className="actions"><button className="btn" disabled={syncing}>{syncing ? "Working…" : "Sign In"}</button></div>
            </form>
          )}
          <div className="actions">
            {(recovering || requestReset) && <button className="mini" disabled={syncing} onClick={() => { setRecovering(false); setRequestReset(false); setAuthError(""); window.history.replaceState(null,"",window.location.pathname); }}>Back to Sign In</button>}
            {!requestReset && (!recovering || !userId) && <button className="mini" disabled={syncing} onClick={() => {setRecovering(false);setRequestReset(true);setAuthError("");}}>Forgot password?</button>}
          </div>
          {authError && <div className="notice" role="status" style={{ marginTop: 14 }}>{authError}</div>}
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="sidebarBrand"><img src="https://starroofingtx.com/wp-content/uploads/2024/09/2021-01-29__1_-removebg-preview.png" alt="Star Roofing" width={206} height={101} style={{maxWidth:"100%",height:"auto",objectFit:"contain"}}/><span className="sidebarCrmLabel">CRM</span></div>
        <div className="tagline">Private roofing sales + measurement workspace</div>

        <div className="nav">
          {["Dashboard", "Pipeline", "Customers", "Customer Page", "Customer Map", "Follow-ups", "Calendar", "Contractors, Suppliers, Salespeople", "Realtors", "Message Templates", "Estimate Templates", "Weather", "Completed Customers", "Lost Bids"].map((item) => (
            <button key={item} className={tab === item ? "active" : ""} onClick={() => {setEstimateOption(null);if(item==="Customer Page"){setCustomerHubId("");setSearch("");}setTab(item);}}>
              {item}
            </button>
          ))}
        </div>

        <div style={{ marginTop: 24 }}>
          <div className="small muted">{cloudMode ? "Cloud database connected" : "Local demo storage"}</div>
          {cloudMode && <button className="mini" style={{ marginTop: 8 }} onClick={signOut}>Sign Out</button>}
        </div>
      </aside>

      <main className="main">
        <div className="header">
          <div>
            <h1>{tab}</h1>
            <div className="muted">Manage roofing leads, customers, estimates and roof measurements.</div>
          </div>
          <button className="btn" onClick={() => { setEditingLead(null); setNewLeadAddress(""); setShowForm(true); }}>+ New Lead</button>
        </div>

        {authError && <div className="notice" style={{ marginBottom: 16 }}>{authError}</div>}

        {tab === "Weather" && <WeatherForecast/>}
        {tab === "Realtors" && <Realtors userId={userId} cloudMode={cloudMode}/> }
        {tab === "Contractors, Suppliers, Salespeople" && <CrewPay cloudMode={cloudMode} userId={userId}/>}

        {tab === "Dashboard" && (
          <>
            <div className="grid stats">
              <div className="card">
                <div className="statTitle">Total Leads</div>
                <div className="statValue">{leads.length}</div>
                <div className="statFoot">All active and closed opportunities</div>
              </div>
              <div className="card">
                <div className="statTitle">Inspections</div>
                <div className="statValue">{inspectionCount}</div>
                <div className="statFoot">Leads currently in inspection stage</div>
              </div>
              <div className="card">
                <div className="statTitle">Open Pipeline</div>
                <div className="statValue">{money(openPipeline)}</div>
                <div className="statFoot">Total of manually entered estimate amounts for open leads</div>
              </div>
              <div className="card">
                <div className="statTitle">Won Lead Value</div>
                <div className="statValue">{money(wonRevenue)}</div>
                <div className="statFoot">Estimate amounts for won leads; payments shown below</div>
              </div>
            </div>

            <DashboardOverview customers={leads} userId={userId} cloudMode={cloudMode} onOpen={(target,customer,day)=>{setCustomerContext(customer||"");if(day)setCalendarDay(day);setInvoiceUnpaidOnly(target==="Invoices");setTab(target);}}/>
            <div className="card" style={{ marginTop: 18 }}>
              <div className="sectionTitle">
                <h2>Recent Leads</h2>
                <button className="btn secondary" onClick={() => setTab("Pipeline")}>View Pipeline</button>
              </div>
              <div className="tableWrap">
                <table className="table">
                  <thead>
                    <tr><th>Customer</th><th>Address</th><th>Status</th><th>Source</th><th>Estimate Amount</th></tr>
                  </thead>
                  <tbody>
                    {leads.slice(0, 8).map((lead) => (
                      <tr key={lead.id}>
                        <td><strong>{lead.name}</strong><div className="small muted">{lead.phone}</div></td>
                        <td>{lead.address}</td>
                        <td><span className="badge">{lead.status}</span></td>
                        <td>{lead.source}</td>
                        <td>{lead.estimate_amount==null?"Not entered":money(lead.estimate_amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {tab === "Pipeline" && (
          <div>
            <div className="pipeline">
              {statuses.map((status) => {
                const column = leads.filter((lead) => isActivePipeline(lead) && lead.status === status);
                return (
                  <div className="pipeCol" key={status}>
                    <div className="pipeHead"><span>{status}</span><span className="badge">{column.length}</span></div>
                    {column.map((lead) => (
                      <div className="lead" key={lead.id}>
                        <strong>{lead.name}</strong>
                        <div className="meta"><strong>{lead.address}</strong></div>
                        <div className="meta">{lead.phone}</div>
                        <div style={{marginTop:8,fontWeight:800}}>{lead.estimate_amount==null?"No estimate entered":money(lead.estimate_amount)}</div>
                        <div className="leadActions">
                          <button className="mini" onClick={()=>{setCustomerHubId(lead.id);setCustomerContext(lead.id);setTab("Customer Page");}}>Open Customer Page</button>
                          {status!==statuses[0]&&<button className="mini" disabled={syncing} onClick={()=>void moveLead(lead.id,-1)}>← Back</button>}
                          {status!==statuses[statuses.length-1]&&<button className="mini" disabled={syncing} onClick={()=>void moveLead(lead.id,1)}>Next →</button>}
                          <button className="mini" disabled={syncing} onClick={()=>void toggleCompleted(lead.id,true)}>Move to Completed</button>
                           <button className="mini" disabled={syncing} onClick={()=>void setPendingDecision(lead.id,true)}>Pending decision</button>
                          <button className="mini" disabled={syncing} onClick={()=>void archiveLostBid(lead.id)}>Lost Bid</button>
                        </div>
                      </div>
                    ))}
                    {!column.length&&<div className="empty">No leads here yet.</div>}
                  </div>
                );
              })}
            </div>
            <div className="card" style={{marginTop:18,maxWidth:500}}>
              <h3>Closed customer folders</h3>
              <p className="small muted">Completed work and unsuccessful bids are stored separately from the active pipeline. Use the buttons to view or restore those customers.</p>
              <div className="roofToolbar">
                <button className="btn secondary" onClick={()=>setTab("Completed Customers")}>Completed Customers ({leads.filter(lead=>Boolean(lead.completed_at)).length})</button>
                <button className="btn secondary" onClick={()=>setTab("Lost Bids")}>Lost Bids ({leads.filter(isLostBid).length})</button>
              </div>
            </div>
          </div>
        )}

        {tab === "Completed Customers" && (
          <div className="card"><h2>Completed Customers</h2><p className="muted">Finished jobs are filed here and removed from the active pipeline. Customer records, photos, estimates and payments stay saved.</p>
          {leads.filter(lead=>Boolean(lead.completed_at)).length===0?<p className="muted">No completed customers yet.</p>:leads.filter(lead=>Boolean(lead.completed_at)).map(lead=><div className="card" key={lead.id} style={{marginTop:12}}>
            <div className="kpi"><span><strong>{lead.name}</strong><br/>{lead.address}<br/>Completed {lead.completed_at?new Date(lead.completed_at).toLocaleDateString():""}</span><strong>{lead.estimate_amount==null?"No estimate entered":money(lead.estimate_amount)}</strong></div>
            <div className="roofToolbar"><button className="mini" onClick={()=>{setCustomerHubId(lead.id);setCustomerContext(lead.id);setTab("Customer Page");}}>Open Customer Page</button><button className="mini" disabled={syncing} onClick={()=>void toggleCompleted(lead.id,false)}>Return to Pipeline</button></div>
          </div>)}</div>
        )}

        {tab === "Lost Bids" && (
          <div className="card"><h2>Lost Bids</h2><p className="muted">Bids you did not win are filed here. These customers are not counted in the active pipeline.</p>
          {leads.filter(isLostBid).length===0?<p className="muted">No lost bids yet.</p>:leads.filter(isLostBid).map(lead=><div className="card" key={lead.id} style={{marginTop:12}}>
            <div className="kpi"><span><strong>{lead.name}</strong><br/>{lead.address}</span><strong>{lead.estimate_amount==null?"No estimate entered":money(lead.estimate_amount)}</strong></div>
            <div className="roofToolbar"><button className="mini" onClick={()=>{setCustomerHubId(lead.id);setCustomerContext(lead.id);setTab("Customer Page");}}>Open Customer Page</button><button className="mini" disabled={syncing} onClick={()=>void restoreLostBid(lead.id)}>Return to Pipeline</button></div>
          </div>)}</div>
        )}

        {tab === "Customers" && (
          <div className="card">
            <div className="sectionTitle"><h2>Customer & Property Records</h2></div><div className="roofToolbar"><button className={customerListView==="Active"?"btn":"btn secondary"} onClick={()=>setCustomerListView("Active")}>Active customers</button><button className={customerListView==="Pending Decision"?"btn":"btn secondary"} onClick={()=>setCustomerListView("Pending Decision")}>Pending decision ({leads.filter(isPendingDecision).length})</button><button className={customerListView==="Completed"?"btn":"btn secondary"} onClick={()=>setCustomerListView("Completed")}>Completed customers</button><button className={customerListView==="Lost Bids"?"btn":"btn secondary"} onClick={()=>setCustomerListView("Lost Bids")}>Lost Bids</button></div>
            <div className="field" style={{maxWidth:420,marginBottom:12}}><label htmlFor="salesperson-folder">Salesperson folder</label><select id="salesperson-folder" value={salespersonFolder} onChange={event=>setSalespersonFolder(event.target.value)}><option value="__all__">Master folder — all salespeople</option><option value="__unassigned__">Unassigned leads</option>{Array.from(new Set(leads.map(lead=>(lead.salesperson||"").trim()).filter(Boolean))).sort((a,b)=>a.localeCompare(b)).map(name=><option key={name} value={name}>{name} — {leads.filter(lead=>(lead.salesperson||"").trim()===name).length} leads</option>)}</select></div>
             <div className="roofToolbar" style={{marginBottom:12,alignItems:"end"}}>
                <div className="field"><label htmlFor="customer-year">Customer year</label><select id="customer-year" value={createdYear} onChange={e=>setCreatedYear(e.target.value)}><option value="all">All years</option>{Array.from(new Set(leads.map(l=>{const d=customerYearBasis==="estimate"?l.estimate_created_on:l.created_at;return d?new Date(d).getFullYear():null;}).filter((v):v is number=>v!==null&&Number.isFinite(v)))).sort((a,b)=>b-a).map(y=><option key={y} value={String(y)}>{y}</option>)}</select></div>
                <div className="field"><label htmlFor="customer-year-basis">Year based on</label><select id="customer-year-basis" value={customerYearBasis} onChange={e=>{setCustomerYearBasis(e.target.value);setCreatedYear("all");}}><option value="estimate">Contract / estimate date</option><option value="created">Lead created date</option></select></div>
                <div className="field"><label htmlFor="customer-sort">Sort customers</label><select id="customer-sort" value={customerSort} onChange={e=>setCustomerSort(e.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="city">City A–Z</option><option value="state">State A–Z</option><option value="zip">ZIP code</option><option value="address">Street A–Z</option></select></div>
             </div>
             <div className="field"><label htmlFor="customer-search">Search customers</label><input id="customer-search" value={search} onChange={event=>setSearch(event.target.value)} placeholder="Name, address, phone or email" /></div>
            <div className="tableWrap">
              <table className="table">
                <thead>
                  <tr><th>Property</th><th>Name</th><th>Phone</th><th>Email</th><th>Salesperson</th><th>City</th><th>State</th><th>ZIP</th><th>Lead Created Date</th>{customerListView==="Completed"&&<th>Completed Date</th>}<th>Notes</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {leads.filter(lead=>(customerListView==="Completed"?Boolean(lead.completed_at):customerListView==="Lost Bids"?isLostBid(lead):customerListView==="Pending Decision"?isPendingDecision(lead):isActivePipeline(lead))&&(createdYear==="all"||((customerYearBasis==="estimate"?lead.estimate_created_on:lead.created_at)&&String(new Date((customerYearBasis==="estimate"?lead.estimate_created_on:lead.created_at)!).getFullYear())===createdYear))&&(salespersonFolder==="__all__"||(salespersonFolder==="__unassigned__"?!lead.salesperson?.trim():(lead.salesperson||"").trim()===salespersonFolder))&&[lead.name,lead.address,lead.phone,lead.email,lead.salesperson||""].join(" ").toLowerCase().includes(search.toLowerCase())).sort((a,b)=>customerSort==="oldest"?(a.created_at||"").localeCompare(b.created_at||""):customerSort==="city"?(a.city||"").localeCompare(b.city||""):customerSort==="state"?(a.state||"").localeCompare(b.state||""):customerSort==="zip"?(a.zip_code||"").localeCompare(b.zip_code||""):customerSort==="address"?(a.address_line||a.address).localeCompare(b.address_line||b.address):(b.created_at||"").localeCompare(a.created_at||"")).map((lead) => (
                    <tr key={lead.id}>
                      <td><button type="button" className="mini" onClick={()=>{setCustomerHubId(lead.id);setCustomerContext(lead.id);setTab("Customer Page");}} style={{fontWeight:700,textAlign:"left"}}>{lead.address||"Address missing"}</button>{lead.address&&<div><a href={"https://www.google.com/maps/dir/?api=1&destination="+encodeURIComponent(lead.address)} target="_blank" rel="noopener noreferrer" className="mini" style={{display:"inline-block",marginTop:4}}>Directions</a></div>}</td>
                      <td>{lead.name}</td>
                      <td>{lead.phone || "—"}</td>
                      <td>{lead.email || "—"}</td>
                       <td>{lead.salesperson||"Unassigned"}</td><td>{lead.city||"—"}</td><td>{lead.state||"—"}</td><td>{lead.zip_code||"—"}</td>
                      <td title={lead.created_at||"Creation date unavailable"}>{lead.created_at?new Date(lead.created_at).toLocaleDateString("en-US",{year:"numeric",month:"short",day:"numeric"}):"—"}</td>
                      {customerListView==="Completed"&&<td>{lead.completed_at?new Date(lead.completed_at).toLocaleDateString("en-US",{year:"numeric",month:"short",day:"numeric"}):"—"}</td>}
                      <td>{lead.notes || "—"}</td>
                      <td><div className="roofToolbar"><button className="mini" onClick={()=>{setCustomerHubId(lead.id);setCustomerContext(lead.id);setTab("Customer Page");}}>Open Page</button><button className="mini" disabled={syncing} onClick={()=>{setEditingLead(lead);setShowForm(true);}}>Edit</button><button className="mini" disabled={syncing} onClick={()=>void toggleCompleted(lead.id,!Boolean(lead.completed_at))}>{lead.completed_at?"Reopen":"Complete"}</button>{!lead.completed_at&&!isLostBid(lead)&&<button className="mini" disabled={syncing} onClick={()=>void setPendingDecision(lead.id,!isPendingDecision(lead))}>{isPendingDecision(lead)?"Return to Active":"Pending decision"}</button>}{isLostBid(lead)?<button className="mini" disabled={syncing} onClick={()=>void restoreLostBid(lead.id)}>Restore Bid</button>:!lead.completed_at&&<button className="mini" disabled={syncing} onClick={()=>void archiveLostBid(lead.id)}>Lost Bids</button>}<button className="mini" disabled={syncing} style={{color:"#b42318",borderColor:"#b42318"}} aria-label={"Delete customer "+lead.name} onClick={()=>void deleteLead(lead.id)}>Delete</button></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {["Inspections","Profit Calculator","Estimate Options","Warranties"].includes(tab) && <BusinessTools key={tab} mode={tab} customers={leads} userId={userId} cloudMode={cloudMode} initialCustomerId={customerContext} onOpen={(target,id,option)=>{if(id)setCustomerContext(id);setEstimateOption(option||null);setTab(target);}}/>}
        {tab === "Customer Map" && <CustomerMap customers={leads} userId={userId} onAddLead={(address)=>{setEditingLead(null);setNewLeadAddress(address);setShowForm(true);}} onOpen={(target,id)=>{setCustomerContext(id);if(target==="Customer Page")setCustomerHubId(id);setTab(target);}}/>}
        {tab === "Follow-ups" && <FollowUps customers={leads} userId={userId} onOpen={(target,id)=>{setCustomerContext(id);setTab(target);}}/>}
        {tab === "Message Templates" && <MessageTemplates customers={leads} userId={userId} initialCustomerId={customerContext}/>}
        {tab === "Estimate Templates" && <EstimateTemplateLibrary customers={leads} userId={userId} cloudMode={cloudMode} onOpenBuilder={(id,useRoofComparison=false)=>{setCustomerContext(id);setEstimateOption(null);setEstimateWorksheetMode(useRoofComparison);setTab("Estimates");}}/>}
        {tab === "Lead Files" && <LeadFiles leads={leads} userId={userId} initialLeadId={customerContext} onSelect={setCustomerContext}/>}
        {tab === "Calendar" && <Calendar customers={leads} userId={userId} cloudMode={cloudMode} onOpen={(target,customer,day)=>{if(customer)setCustomerContext(customer);if(day)setCalendarDay(day);setTab(target);}}/>}
        {tab === "Invoices" && <Invoices customers={leads} userId={userId} cloudMode={cloudMode} initialCustomerId={customerContext} unpaidOnly={invoiceUnpaidOnly}/>}
        {tab === "Jobs" && <Jobs customers={leads} userId={userId} cloudMode={cloudMode} initialCustomerId={customerContext} />}
        {tab === "Daily Schedule" && <DailySchedule userId={userId} cloudMode={cloudMode} initialDay={calendarDay} />}
        {tab === "Customer Page" && (customerHubId && leads.some(lead=>lead.id===customerHubId) ? <CustomerHub key={customerHubId} customer={leads.find(lead=>lead.id===customerHubId)!} userId={userId} cloudMode={cloudMode} onEstimateSaved={(date,amount)=>setLeads(current=>current.map(lead=>lead.id===customerHubId?{...lead,estimate_created_on:date,estimate_amount:amount}:lead))} onLostBid={()=>void archiveLostBid(customerHubId)} onRestoreBid={()=>void restoreLostBid(customerHubId)} onBack={()=>setTab("Customers")} onEdit={()=>{setEditingLead(leads.find(lead=>lead.id===customerHubId)!);setShowForm(true);}} onMeasure={()=>{setSelectedLeadId(customerHubId);setTab("Roof Measure");}} /> : <div className="card"><h2>Select a customer property</h2><p className="muted">Choose the property whose records you want to open. No customer is selected by default.</p>
          <div className="field" style={{maxWidth:350,marginBottom:12}}><label htmlFor="customer-page-sort">Sort customer properties</label><select id="customer-page-sort" value={customerPageSort} onChange={e=>setCustomerPageSort(e.target.value)}><option value="address">Address A–Z</option><option value="name">Customer name A–Z</option><option value="zip">ZIP code</option><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="estimate">Estimate date (newest)</option></select></div>
           <div className="field"><label htmlFor="customer-page-search">Search properties or customer names</label><input id="customer-page-search" value={search} onChange={event=>setSearch(event.target.value)} placeholder="Search address, name, email or phone" /></div>
          <div className="tableWrap" style={{marginTop:16}}><table className="table customerPageList"><thead><tr><th>Property</th><th>Customer</th><th>Phone</th><th>Email</th><th>Status</th><th>Action</th></tr></thead><tbody>
          {leads.filter(lead=>[lead.name,lead.address,lead.phone,lead.email].join(" ").toLowerCase().includes(search.toLowerCase())).sort((a,b)=>customerPageSort==="name"?a.name.localeCompare(b.name):customerPageSort==="zip"?(a.zip_code||"").localeCompare(b.zip_code||""):customerPageSort==="newest"?(b.created_at||"").localeCompare(a.created_at||""):customerPageSort==="oldest"?(a.created_at||"").localeCompare(b.created_at||""):customerPageSort==="estimate"?(b.estimate_created_on||"").localeCompare(a.estimate_created_on||""):a.address.localeCompare(b.address)).map(lead=><tr key={lead.id}><td><strong>{lead.address||"Address not provided"}</strong>{lead.address&&<div><a href={"https://www.google.com/maps/dir/?api=1&destination="+encodeURIComponent(lead.address)} target="_blank" rel="noopener noreferrer" className="mini" style={{display:"inline-block",marginTop:4}}>Directions</a></div>}</td><td>{lead.name}</td><td>{lead.phone||"—"}</td><td>{lead.email||"—"}</td><td>{lead.completed_at?"Completed":lead.status}</td><td><button className="mini" onClick={()=>{setCustomerHubId(lead.id);setCustomerContext(lead.id);}}>Open Page</button></td></tr>)}
          </tbody></table></div>
          {!leads.some(lead=>[lead.name,lead.address,lead.phone,lead.email].join(" ").toLowerCase().includes(search.toLowerCase()))&&<p className="muted" style={{marginTop:14}}>No matching customers.</p>}
          </div>)}
        {tab === "Customer Workspace" && <CustomerWorkspace customers={leads} userId={userId} initialCustomerId={customerContext} onSelect={setCustomerContext} onOpen={setTab} />}
        {tab === "Estimates" && <EstimateBuilder key={customerContext+"-"+String(estimateWorksheetMode)} initialWorksheet={estimateWorksheetMode} initialOption={estimateOption} customers={leads} userId={userId} cloudMode={cloudMode} initialCustomerId={customerContext} />}
        {tab === "Sent Estimates" && <SentEstimates customers={leads} userId={userId} cloudMode={cloudMode} onOpenCustomer={id=>{setCustomerContext(id);setEstimateOption(null);setTab("Estimates");}} />}
        {tab === "Roof Measure" && (
          <>
          <div className="card" style={{marginBottom:16}}>
            <div className="field"><label htmlFor="measurement-customer">Customer / property</label>
              <select id="measurement-customer" value={selectedLeadId} onChange={event => setSelectedLeadId(event.target.value)}>
                <option value="">Choose a customer</option>
                {leads.map(lead => <option key={lead.id} value={lead.id}>{lead.name} — {lead.address}</option>)}
              </select>
            </div>
          </div>
          {selectedLeadId&&measurementReady&&<div className="card" style={{marginBottom:16}}>
            <h2>Saved roof measurements</h2>
            {savedMeasurements.length>0?<><div className="field"><label htmlFor="saved-roof-record">Choose a saved measurement to edit</label>
            <select id="saved-roof-record" value={editingMeasurementId} onChange={event=>{
              if(event.target.value===""){setEditingMeasurementId("");setSections([]);setEdges([]);setWaste(10);setMeasurementRevision(n=>n+1);setMeasurementMessage("New measurement started.");return;}
              const record=savedMeasurements.find(row=>row.id===event.target.value);if(record)loadMeasurementIntoEditor(record);
            }}>
              <option value="">+ Start a new measurement</option>
              {savedMeasurements.map((record,index)=><option key={record.id} value={record.id}>{new Date(record.created_at).toLocaleString()}{index===0?" (latest)":""}</option>)}
            </select></div>
            <p className="small muted">Selecting an existing measurement loads its roof sections, mapped outlines, edge lengths, and waste factor. Saving updates that record, rather than creating a duplicate.</p></>:<p className="muted">No saved measurement yet. Trace the roof or add measurements manually, then save.</p>}
            {measurementMessage&&<p className="notice" role="status">{measurementMessage}</p>}
          </div>}
          {selectedLeadId && measurementReady ? <RoofMap onDeleteMeasurement={()=>void deleteMeasurement()} canDeleteMeasurement={Boolean(editingMeasurementId)} deletingMeasurement={syncing} facets={sections} edges={edges} onFacetUpdate={updateFacetGeometry} onEdgeUpdate={updateEdgeGeometry} onEdge={edge=>setEdges(current=>[...current,edge])} key={selectedLeadId+"-"+measurementRevision} address={leads.find(lead => lead.id === selectedLeadId)?.address || ""} onFacet={facet => setSections(current => [...current, {...facet, name: "Facet " + (current.length+1)}])} /> : <p className="notice">{selectedLeadId?"Loading saved roof measurement…":"Choose a customer to open the satellite measurement workspace."}</p>}
          <div className="measureLayout">
            <div className="card">
              <div className="sectionTitle">
                <div>
                  <h2>Roof Measurement Calculator</h2>
                  <div className="small muted">Enter footprint areas by roof section and select pitch.</div>
                </div>
                <button
                  className="btn secondary"
                  onClick={() =>
                    setSections((s) => [...s, { id: Date.now(), name: `Section ${s.length + 1}`, footprintSqFt: 0, pitch: 6 }])
                  }
                >
                  + Add Section
                </button>
              </div>

              <div className="notice" style={{ marginBottom: 14 }}>
                This calculator converts horizontal footprint areas into estimated sloped roof area. Use manually measured footprints or add facets from the satellite workspace above. Waste applies to material quantities, not roof surface area.
              </div>

              <div className="measureRows">
                {sections.map((section) => (
                  <div className="measureRow" key={section.id}>
                    <div className="field">
                      <label>Roof section</label>
                      <input value={section.name} onChange={(e) => updateSection(section.id, { name: e.target.value })} />
                    </div>
                    <div className="field">
                      <label>Footprint sq ft</label>
                      <input type="number" min="0" value={section.footprintSqFt} onChange={(e) => updateSection(section.id, { footprintSqFt: Number(e.target.value) })} />
                    </div>
                    <div className="field">
                      <label>Pitch</label>
                      <select value={section.pitch} onChange={(e) => updateSection(section.id, { pitch: Number(e.target.value) })}>
                        {Array.from({ length: 13 }, (_, i) => <option key={i} value={i}>{i}/12</option>)}
                      </select>
                    </div>
                    <button className="mini remove" onClick={() => setSections((s) => s.filter((x) => x.id !== section.id))}>Remove</button>
                  </div>
                ))}
              </div>
            </div>

            <div className="card">
              <div className="resultHero">
                <div className="small muted">Estimated roofing squares</div>
                <div className="big">{roofTotals.squares.toFixed(2)}</div>
                <div className="small muted">1 square = 100 sq ft</div>
              </div>

              <div className="field" style={{ marginBottom: 12 }}>
                <label>Waste factor</label>
                <select value={waste} onChange={(e) => setWaste(Number(e.target.value))}>
                  {[0, 5, 10, 12, 15, 20].map((n) => <option key={n} value={n}>{n}%</option>)}
                </select>
              </div>

              <div className="kpi"><span>Roof surface</span><strong>{Math.round(roofTotals.raw).toLocaleString()} sq ft</strong></div>
              <div className="kpi"><span>With waste</span><strong>{Math.round(roofTotals.withWaste).toLocaleString()} sq ft</strong></div>
              <div className="kpi"><span>Squares</span><strong>{roofTotals.squares.toFixed(2)}</strong></div>
              <div className="kpi"><span>Bundles @ 3/square</span><strong>{Math.ceil(roofTotals.squares * 3)}</strong></div>

              <button className="btn" style={{ width: "100%", marginTop: 14 }} onClick={saveMeasurement} disabled={syncing || !measurementReady || !selectedLeadId || sections.length === 0}>
                {syncing ? "Saving…" : editingMeasurementId ? "Save Changes to Measurement" : "Save New Measurement"}
              </button>
            </div>
          </div>
          <div className="card" style={{marginTop:16}}>
            <div className="sectionTitle"><h2>Ridge, hip, valley, eave & rake lengths</h2><button className="btn secondary" disabled={!selectedLeadId || !measurementReady} onClick={()=>setEdges(current=>[...current,{id:crypto.randomUUID(),kind:"eave",horizontalFt:0,riseFt:0}])}>Add manual edge</button></div>
            <p className="small muted">Trace two endpoints on the satellite map or enter measured horizontal distance. Supply endpoint height difference for sloped lengths.</p>
            {edges.map(edge=><div className="measureRow" key={edge.id}>
              <div className="field"><label htmlFor={"edge-kind-"+edge.id}>Edge type</label><select id={"edge-kind-"+edge.id} value={edge.kind} onChange={event=>setEdges(current=>current.map(item=>item.id===edge.id?{...item,kind:event.target.value as RoofEdge["kind"]}:item))}>{["ridge","hip","valley","eave","rake"].map(kind=><option key={kind}>{kind}</option>)}</select></div>
              <div className="field"><label htmlFor={"edge-horizontal-"+edge.id}>Horizontal ft</label><input id={"edge-horizontal-"+edge.id} type="number" min="0" step="0.1" value={edge.horizontalFt} onChange={event=>setEdges(current=>current.map(item=>item.id===edge.id?{...item,horizontalFt:Number(event.target.value),points:undefined}:item))}/></div>
              <div className="field"><label htmlFor={"edge-height-"+edge.id}>Height difference ft</label><input id={"edge-height-"+edge.id} type="number" min="0" step="0.1" value={edge.riseFt} onChange={event=>setEdges(current=>current.map(item=>item.id===edge.id?{...item,riseFt:Number(event.target.value)}:item))}/></div>
              <div><strong>{edgeLength(edge).toFixed(1)} ft</strong><br/><button className="mini" onClick={()=>setEdges(current=>current.filter(item=>item.id!==edge.id))}>Remove</button></div>
            </div>)}
            {!edges.length && <p className="muted">No roof edges measured yet.</p>}
          </div>
          <RoofReport customer={leads.find(lead=>lead.id===selectedLeadId)} sections={sections} edges={edges} waste={waste}/>
          </>
        )}
      </main>

      {showForm && (
        <div className="modalBack" onClick={() => setShowForm(false)}>
          <div className="card modal" onClick={(e) => e.stopPropagation()}>
            <div className="sectionTitle"><h2>{editingLead ? "Edit Customer" : "Add Roofing Lead"}</h2></div>
            <form action={addLead} key={editingLead?.id || newLeadAddress || "new"}>
              <div className="formGrid">
                <div className="field full"><label>Street address</label><input name="address_line" defaultValue={editingLead?.address_line||editingLead?.address||newLeadAddress} placeholder="Street number and name"/></div><div className="field"><label>City</label><input name="city" defaultValue={editingLead?.city||""}/></div><div className="field"><label>State</label><input name="state" maxLength={30} defaultValue={editingLead?editingLead.state||"":"TX"}/></div><div className="field"><label>ZIP Code</label><input name="zip_code" inputMode="numeric" maxLength={10} defaultValue={editingLead?.zip_code||""}/></div>
                <div className="field" aria-hidden="true" style={{minHeight:1}}></div><div className="field"><label>Customer name</label><input name="name" defaultValue={editingLead?.name ?? ""} required /></div>
                <div className="field"><label>Phone</label><input name="phone" defaultValue={editingLead?.phone ?? ""} /></div>
                <div className="field"><label>Email</label><input name="email" defaultValue={editingLead?.email ?? ""} type="email" /></div>
                <div className="field"><label>Salesperson / lead owner</label><input name="salesperson" maxLength={200} defaultValue={editingLead?.salesperson||""}/></div><div className="field"><label>Job type</label><select name="job_type" defaultValue={editingLead?.job_type&& !["Repair - Roof","Repair - Other","Remodeling","Gutters","Metal Roof","Roof Replacement - Residential","Roof Replacement - Commercial"].includes(editingLead.job_type)?"Custom":editingLead?.job_type||"Roof Replacement - Residential"}>{["Repair - Roof","Repair - Other","Remodeling","Gutters","Metal Roof","Roof Replacement - Residential","Roof Replacement - Commercial"].map(value=><option key={value}>{value}</option>)}<option value="Custom">Other / custom job type</option></select></div><div className="field"><label>Lead source</label>
                  <select name="source" defaultValue={editingLead?.source || "Facebook"}>
                    <option>Facebook</option><option>Google</option><option>Referral</option><option>Realtor</option><option>Door Knock</option><option>Other</option>
                  </select>
                </div>
                 <div className="field"><label htmlFor="customer-estimate-date">Estimate created (date)</label><input id="customer-estimate-date" name="estimate_created_on" type="date" defaultValue={editingLead?.estimate_created_on||""}/></div>
                 <div className="field"><label htmlFor="customer-estimate-amount">Estimate amount ($)</label><input id="customer-estimate-amount" name="estimate_amount" type="text" inputMode="decimal" placeholder="$10,000.00" defaultValue={editingLead?.estimate_amount==null?"":Number(editingLead.estimate_amount).toLocaleString("en-US",{style:"currency",currency:"USD"})} onBlur={e=>{const v=e.currentTarget.value.trim().replace(/[$,\s]/g,"");if(v&&/^\d+(?:\.\d{1,2})?$/.test(v)&&Number.isFinite(Number(v)))e.currentTarget.value=Number(v).toLocaleString("en-US",{style:"currency",currency:"USD"});}}/></div>
                <div className="field full"><label>Custom job type (only when Other / custom is selected)</label><input name="custom_job_type" maxLength={200} defaultValue={editingLead?.job_type&&!["Repair - Roof","Repair - Other","Remodeling","Gutters","Metal Roof","Roof Replacement - Residential","Roof Replacement - Commercial"].includes(editingLead.job_type)?editingLead.job_type:""} placeholder="Enter your own job type"/></div>
                <div className="field full"><label>Summary notes (dated notes can be added on the Customer Page)</label><textarea name="notes" defaultValue={editingLead?.notes || ""} /></div>
                <div className="field full"><h3>Additional contacts</h3><p className="muted">Optional spouse, real estate agent, or third-party representative.</p></div>
                {[0,1,2].map(i=><div className="field full" key={i}><strong>Contact {i+2}</strong><div className="formGrid"><div className="field"><label>Name</label><input name={"contact_name_"+i} defaultValue={editingLead?.additional_contacts?.[i]?.name||""}/></div><div className="field"><label>Relationship</label><input name={"contact_role_"+i} placeholder="Spouse / Agent / Representative" defaultValue={editingLead?.additional_contacts?.[i]?.role||""}/></div><div className="field"><label>Phone</label><input name={"contact_phone_"+i} defaultValue={editingLead?.additional_contacts?.[i]?.phone||""}/></div><div className="field"><label>Email</label><input name={"contact_email_"+i} type="email" defaultValue={editingLead?.additional_contacts?.[i]?.email||""}/></div></div></div>)}
              </div>
              <div className="actions">
                <button type="button" className="btn secondary" onClick={() => setShowForm(false)}>Cancel</button>
                <button className="btn" type="submit" disabled={syncing}>{syncing ? "Saving…" : "Save Lead"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
