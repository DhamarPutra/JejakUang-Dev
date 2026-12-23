import { useRef, useState } from "react";
import { useStore } from "../storeContext";
import { todayISO } from "../utils/format";
import Swal from "sweetalert2";

export default function ImportExportModal({onClose}:{onClose:()=>void}){
  const store=useStore();
  const file=useRef<HTMLInputElement>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  function download(){
    try{
      const data=store.exportData();
      const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
      const link=document.createElement("a");link.href=url;link.download=`jejak_uang_backup_${todayISO()}.json`;link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
      setError("");
    }catch(e){setError(String(e));}
  }
  async function restore(input:HTMLInputElement){
    const selected=input.files?.[0];
    if(!selected)return;
    setBusy(true);setError("");
    try{
      const parsed:unknown=JSON.parse(await selected.text());
      const confirmation=await Swal.fire({title:"Impor backup?",text:"Seluruh data finansial lokal akan diganti dengan isi file backup.",icon:"warning",showCancelButton:true,confirmButtonText:"Impor",cancelButtonText:"Batal"});
      if(confirmation.isConfirmed){await store.importData(parsed);onClose();}
    }catch(e){setError(String(e));}
    finally{input.value="";setBusy(false);}
  }
  return <div className="modal-overlay" onClick={onClose}>
    <section className="card modal-panel form-stack" role="dialog" aria-modal="true" aria-labelledby="backup-title" onClick={e=>e.stopPropagation()}>
      <div className="row" style={{justifyContent:"space-between"}}><h3 id="backup-title" className="section-title">Impor & Ekspor Data</h3><button className="compact-button" aria-label="Tutup impor dan ekspor" onClick={onClose}>×</button></div>
      <p className="muted">Backup JSON mencakup transaksi, akun, tag, target, tagihan, pembayaran dan contoh pembelajaran asisten.</p>
      {error&&<p className="error-text" role="alert">{error}</p>}
      <div className="button-row"><button className="secondary" disabled={busy} onClick={download}>Ekspor backup</button><button className="primary" disabled={busy} onClick={()=>file.current?.click()}>{busy?"Memproses…":"Impor backup"}</button></div>
      <input ref={file} type="file" accept=".json,application/json" hidden style={{display:"none"}} onChange={e=>void restore(e.currentTarget)}/>
    </section>
  </div>;
}
