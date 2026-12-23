import { useState } from "react";
import { NavLink, useParams } from "react-router-dom";
import { useStore } from "../storeContext";
import { goalBalance, pendingDueDates } from "../finance/metrics";
import { makeId } from "../finance/data";
import { idr, todayISO } from "../utils/format";
import type { Bill, Goal } from "../types";
import Swal from "sweetalert2";

export default function Plan(){
  const {tab}=useParams();
  return <div className="container grid">
    <h2 className="page-title">Rencana keuangan</h2>
    <nav className="segmented" aria-label="Rencana keuangan">
      <NavLink to="/JejakUang/rencana/goals">Financial Goals</NavLink>
      <NavLink to="/JejakUang/rencana/bills">Subs / Bills</NavLink>
    </nav>
    {tab==="bills"?<Bills/>:<Goals/>}
  </div>;
}

function Goals(){
  const store=useStore();
  const defaultAccount=store.allocations.find(a=>!a.archived)?.id??"";
  const blank=():Goal=>({id:"",name:"",targetAmount:0,accountId:defaultAccount,status:"active"});
  const [draft,setDraft]=useState<Goal>(blank);
  const [contribution,setContribution]=useState<Record<string,string>>({});
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  async function run(fn:()=>Promise<void>,done?:()=>void){if(busy)return;setBusy(true);setError("");try{await fn();done?.();}catch(e){setError(String(e));}finally{setBusy(false);}}
  return <>
    {error&&<p className="error-text" role="alert">{error}</p>}
    <form className="card form-stack" onSubmit={e=>{e.preventDefault();void run(()=>store.saveGoal({...draft,id:draft.id||makeId(),name:draft.name.trim()}),()=>setDraft(blank()));}}>
      <h3 className="section-title">{draft.id?"Edit target":"Target baru"}</h3>
      <label>Nama target<input required placeholder="Upgrade Mini PC" value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/></label>
      <label>Nominal target (Rp)<input required type="number" min="1" step="1" value={draft.targetAmount||""} onChange={e=>setDraft({...draft,targetAmount:Number(e.target.value)})}/></label>
      <label>Target tanggal (opsional)<input type="date" value={draft.targetDate??""} onChange={e=>setDraft({...draft,targetDate:e.target.value||undefined})}/></label>
      <label>Akun sumber<select required value={draft.accountId} onChange={e=>setDraft({...draft,accountId:e.target.value})}>{store.allocations.filter(a=>!a.archived||a.id===draft.accountId).map(a=><option key={a.id} value={a.id}>{a.label}</option>)}</select></label>
      <button className="primary" disabled={busy||!draft.name.trim()||!draft.targetAmount}>Simpan target</button>
      {draft.id&&<button type="button" className="secondary" onClick={()=>setDraft(blank())}>Batal</button>}
    </form>
    <section className="card"><div className="muted">Total dana yang disisihkan</div><strong className="amount">{idr.format(store.reserved)}</strong></section>
    {store.goals.length===0&&<p className="card muted">Belum ada target. Buat target tabungan pertama.</p>}
    {store.goals.map(goal=>{
      const saved=goalBalance(store,goal.id),remaining=Math.max(0,goal.targetAmount-saved),percent=Math.min(100,Math.max(0,saved/goal.targetAmount*100));
      const history=store.contributions.filter(c=>c.goalId===goal.id);
      const dates=[...new Set(history.map(c=>c.date))].sort();
      const elapsed=dates.length>1?Math.max(1,(Date.parse(todayISO())-Date.parse(dates[0]))/86400000):0;
      const daily=elapsed&&saved>0?saved/elapsed:0;
      return <article className="card form-stack" key={goal.id}>
        <div className="row" style={{justifyContent:"space-between"}}><h3 className="section-title">{goal.name}</h3><span className="pill">{goal.status==="completed"?"Tercapai":goal.status==="archived"?"Arsip":"Aktif"}</span></div>
        <strong className="amount">{idr.format(saved)} <span className="muted small">/ {idr.format(goal.targetAmount)}</span></strong>
        <progress max={100} value={percent} aria-label={`Progres ${goal.name}`}/>
        <span className="muted">{percent.toFixed(1)}% · Kurang {idr.format(remaining)}{goal.targetDate?` · Target ${goal.targetDate}`:""}</span>
        {daily>0&&remaining>0?<span className="muted small">Estimasi {Math.ceil(remaining/daily)} hari berdasarkan rata-rata kontribusi.</span>:remaining>0&&<span className="muted small">Estimasi muncul setelah ada kontribusi pada beberapa tanggal.</span>}
        {goal.status!=="archived"&&<><label>Nominal kontribusi<input type="number" min="1" step="1" value={contribution[goal.id]??""} onChange={e=>setContribution({...contribution,[goal.id]:e.target.value})}/></label>
          <div className="button-row"><button className="compact-button" disabled={busy||!Number(contribution[goal.id])} onClick={()=>run(()=>store.contribute(goal.id,Number(contribution[goal.id]),"deposit"),()=>setContribution({...contribution,[goal.id]:""}))}>Sisihkan dana</button>
            <button className="compact-button" disabled={busy||!Number(contribution[goal.id])} onClick={()=>run(()=>store.contribute(goal.id,Number(contribution[goal.id]),"withdraw"),()=>setContribution({...contribution,[goal.id]:""}))}>Tarik dana</button>
            {remaining===0&&goal.status!=="completed"&&<button className="compact-button" onClick={()=>run(()=>store.saveGoal({...goal,status:"completed"}))}>Tandai tercapai</button>}</div></>}
        <div className="button-row"><button className="compact-button" onClick={()=>setDraft(goal)}>Edit</button><button className="compact-button" onClick={()=>run(()=>store.saveGoal({...goal,status:goal.status==="archived"?"active":"archived"}))}>{goal.status==="archived"?"Pulihkan":"Arsip"}</button></div>
        {history.length>0&&<details><summary>Riwayat kontribusi ({history.length})</summary>{history.slice().reverse().map(c=><div key={c.id} className="list-row"><span>{c.date}</span><span>{c.type==="deposit"?"+":"−"}{idr.format(c.amount)}</span></div>)}</details>}
      </article>;
    })}
  </>;
}

function Bills(){
  const store=useStore();
  const defaultAccount=store.allocations.find(a=>!a.archived)?.id??"";
  const blank=():Bill=>({id:"",name:"",amount:0,accountId:defaultAccount,tagId:"tagihan",startDate:todayISO(),nextDueDate:todayISO(),frequency:"monthly",status:"active"});
  const [draft,setDraft]=useState<Bill>(blank);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const bills=store.bills.slice().sort((a,b)=>a.nextDueDate.localeCompare(b.nextDueDate));
  const monthly=bills.filter(b=>b.status==="active").reduce((sum,b)=>sum+(b.frequency==="monthly"?b.amount:b.amount/12),0);
  async function run(fn:()=>Promise<void>,done?:()=>void){if(busy)return;setBusy(true);setError("");try{await fn();done?.();}catch(e){setError(String(e));}finally{setBusy(false);}}
  async function settle(bill:Bill,skip=false){
    if(skip||bill.nextDueDate>todayISO()){
      const confirmation=await Swal.fire({
        title:skip?"Lewati periode ini?":"Catat pembayaran lebih awal?",
        text:`${bill.name}, periode ${bill.nextDueDate}. ${skip?"Tidak akan ada pengeluaran yang dicatat.":"Pembayaran akan dicatat hari ini."}`,
        showCancelButton:true,confirmButtonText:skip?"Lewati":"Catat pembayaran",cancelButtonText:"Batal",
      });
      if(!confirmation.isConfirmed)return;
    }
    await run(()=>store.settleBill(bill.id,bill.nextDueDate,skip));
  }
  return <>
    {error&&<p className="error-text" role="alert">{error}</p>}
    <section className="card summary-grid">
      <div><div className="muted small">Rata-rata / bulan</div><strong className="amount">{idr.format(monthly)}</strong></div>
      <div><div className="muted small">Per tahun</div><strong className="amount">{idr.format(monthly*12)}</strong></div>
    </section>
    <form className="card form-stack" onSubmit={e=>{e.preventDefault();const date=todayISO();void run(()=>store.saveBill({...draft,id:draft.id||makeId(),name:draft.name.trim(),startDate:draft.id?draft.startDate:date,nextDueDate:draft.id?draft.nextDueDate:date}),()=>setDraft(blank()));}}>
      <h3 className="section-title">{draft.id?"Edit tagihan":"Tagihan baru"}</h3>
      <label>Nama tagihan<input required placeholder="Internet / Netflix" value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/></label>
      <label>Nominal (Rp)<input required type="number" min="1" step="1" value={draft.amount||""} onChange={e=>setDraft({...draft,amount:Number(e.target.value)})}/></label>
      <div className="field-row-2">
        <label>Frekuensi<select value={draft.frequency} onChange={e=>setDraft({...draft,frequency:e.target.value as Bill["frequency"]})}><option value="monthly">Bulanan</option><option value="yearly">Tahunan</option></select></label>
        <label>Tag<select value={draft.tagId} onChange={e=>setDraft({...draft,tagId:e.target.value})}>{store.tags.filter(t=>!t.archived||t.id===draft.tagId).map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
      </div>
      <label>Akun pembayaran<select required value={draft.accountId} onChange={e=>setDraft({...draft,accountId:e.target.value})}>{store.allocations.filter(a=>!a.archived||a.id===draft.accountId).map(a=><option key={a.id} value={a.id}>{a.label}</option>)}</select></label>
      <p className="muted small">Tanggal awal rutinitas: {draft.id?draft.startDate:todayISO()}. Jadwal mengikuti tanggal awal, termasuk pada bulan yang lebih pendek.</p>
      <button className="primary" disabled={busy||!draft.name.trim()||!draft.amount}>Simpan tagihan</button>
      {draft.id&&<button className="secondary" type="button" onClick={()=>setDraft(blank())}>Batal</button>}
    </form>
    {bills.length===0&&<p className="card muted">Belum ada tagihan terdaftar.</p>}
    {bills.map(b=>{
      const due=b.nextDueDate,today=todayISO(),dates=pendingDueDates(b),history=store.payments.filter(p=>p.billId===b.id);
      return <article className="card form-stack" key={b.id}>
        <div className="row" style={{justifyContent:"space-between",alignItems:"start"}}><h3 className="section-title">{b.name}</h3><span className={b.status==="active"&&due<today?"danger":"muted"}>{b.status==="paused"?"Dijeda":b.status==="archived"?"Arsip":due<today?"Terlambat":due===today?"Jatuh tempo hari ini":"Mendatang"}</span></div>
        <strong className="amount">{idr.format(b.amount)} <span className="muted small">/ {b.frequency==="monthly"?"bulan":"tahun"}</span></strong>
        <span className="muted">Jatuh tempo {due} · {store.allocations.find(a=>a.id===b.accountId)?.label??b.accountId}</span>
        {dates.filter(d=>d<today).length>0&&<span className="danger small">{dates.filter(d=>d<today).length} periode terlambat</span>}
        <div className="button-row">
          {b.status==="active"&&<><button className="compact-button filled" disabled={busy} onClick={()=>settle(b)}>Catat pembayaran</button><button className="compact-button" disabled={busy} onClick={()=>settle(b,true)}>Lewati periode</button></>}
          <button className="compact-button" onClick={()=>setDraft(b)}>Edit</button>
          <button className="compact-button" disabled={busy} onClick={()=>run(()=>store.saveBill({...b,status:b.status==="active"?"paused":"active"}))}>{b.status==="active"?"Jeda":"Aktifkan"}</button>
          {b.status!=="archived"&&<button className="compact-button danger" onClick={()=>run(()=>store.saveBill({...b,status:"archived"}))}>Arsip</button>}
        </div>
        {history.length>0&&<details><summary>Riwayat pembayaran ({history.length})</summary>{history.slice().reverse().map(p=><div className="list-row" key={p.id}><span>{p.dueDate} · {p.status==="paid"?"Lunas":"Dilewati"}</span><span>{idr.format(p.amount)}</span></div>)}</details>}
      </article>;
    })}
  </>;
}
