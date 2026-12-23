import { useState } from "react";
import { Link } from "react-router-dom";
import { useStore } from "../storeContext";
import { makeId, OTHER_TAG } from "../finance/data";
import { idr, todayISO } from "../utils/format";
import type { Tag } from "../types";

export default function Settings(){
  const store=useStore();
  const [label,setLabel]=useState("");
  const [id,setId]=useState("");
  const [routine,setRoutine]=useState("");
  const [account,setAccount]=useState(store.allocations.find(a=>!a.archived)?.id??"");
  const [tag,setTag]=useState<Tag>({id:"",name:"",color:"#0755d3",archived:false});
  const [editAccount,setEditAccount]=useState("");
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  async function run(fn:()=>Promise<void>,done?:()=>void){if(busy)return;setBusy(true);setError("");try{await fn();done?.();}catch(e){setError(String(e));}finally{setBusy(false);}}
  return <div className="container grid">
    <h2 className="page-title">Settings</h2>
    {error&&<p className="error-text" role="alert">{error}</p>}
    <section className="card form-stack">
      <h3 className="section-title">Akun dan tagihan rutin</h3>
      <form className="form-stack" onSubmit={e=>{
        e.preventDefault();
        const finalId=id.trim()||label.trim().toLowerCase().replace(/[^a-z0-9]+/g,"-")||makeId();
        const done=()=>{setLabel("");setId("");setRoutine("");setEditAccount("");};
        if(editAccount)void run(()=>store.editAlokasi(editAccount,label),done);
        else if(routine&&Number(routine)>0) {
          const date=todayISO();
          void run(()=>store.saveBill({id:makeId(),name:label.trim(),amount:Number(routine),accountId:account,tagId:"tagihan",startDate:date,nextDueDate:date,frequency:"monthly",status:"active"}),done);
        } else void run(()=>store.addAlokasi(finalId,label.trim()),done);
      }}>
        <label>Nama<input required value={label} onChange={e=>setLabel(e.target.value)} placeholder="Contoh: Dompet / Internet"/></label>
        {!editAccount&&<div className="field-row-2">
          <label>ID akun (opsional)<input value={id} onChange={e=>setId(e.target.value)}/></label>
          <label>Nominal rutin (opsional)<input type="number" min="0" step="1" value={routine} onChange={e=>setRoutine(e.target.value)}/></label>
        </div>}
        {Number(routine)>0&&<><label>Akun pembayaran<select required value={account} onChange={e=>setAccount(e.target.value)}>{store.allocations.filter(a=>!a.archived).map(a=><option key={a.id} value={a.id}>{a.label}</option>)}</select></label><span className="muted small">Jatuh tempo pertama {todayISO()}, lalu setiap bulan pada tanggal tersebut.</span></>}
        <button className="primary" disabled={busy||!label.trim()}>{editAccount?"Simpan perubahan":Number(routine)>0?"Tambah tagihan rutin":"Tambah akun"}</button>
        {editAccount&&<button type="button" className="secondary" onClick={()=>{setEditAccount("");setLabel("");}}>Batal</button>}
      </form>
      {store.allocations.map(a=><div className="list-row" key={a.id}>
        <div><strong>{a.label}</strong><p className="muted small">{a.archived?"Diarsipkan":idr.format(store.byAccount()[a.id]?.sisa??0)}</p></div>
        <div className="button-row">{a.archived?<button className="compact-button" onClick={()=>run(()=>store.restoreAlokasi(a.id))}>Pulihkan</button>:<>
          <button className="compact-button" onClick={()=>{setEditAccount(a.id);setLabel(a.label);setRoutine("");}}>Edit</button>
          <button className="compact-button danger" onClick={()=>run(()=>store.removeAlokasi(a.id))}>Arsip</button>
        </>}</div>
      </div>)}
      <Link className="compact-button" to="/JejakUang/rencana/bills">Kelola tagihan dan langganan</Link>
    </section>
    <section className="card form-stack">
      <h3 className="section-title">Kelola tag</h3>
      <form className="form-stack" onSubmit={e=>{e.preventDefault();void run(()=>store.saveTag({...tag,id:tag.id||makeId(),name:tag.name.trim()}),()=>setTag({id:"",name:"",color:"#0755d3",archived:false}));}}>
        <div className="field-row-2"><label>Nama tag<input required value={tag.name} onChange={e=>setTag({...tag,name:e.target.value})}/></label><label>Warna<input type="color" value={tag.color} onChange={e=>setTag({...tag,color:e.target.value})}/></label></div>
        <button className="primary" disabled={busy||!tag.name.trim()}>{tag.id?"Simpan tag":"Tambah tag"}</button>
        {tag.id&&<button type="button" className="secondary" onClick={()=>setTag({id:"",name:"",color:"#0755d3",archived:false})}>Batal</button>}
      </form>
      {store.tags.map(t=><div className="list-row" key={t.id}><span><i className="tag-dot" style={{background:t.color}}/>{t.name}{t.archived?" (arsip)":""}</span><div className="button-row"><button className="compact-button" onClick={()=>setTag(t)}>Edit</button>{t.id!==OTHER_TAG&&<button className="compact-button" onClick={()=>run(()=>store.saveTag({...t,archived:!t.archived}))}>{t.archived?"Pulihkan":"Arsip"}</button>}</div></div>)}
    </section>
  </div>;
}
