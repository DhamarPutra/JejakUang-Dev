import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import Swal from "sweetalert2";
import { useStore } from "../storeContext";
import { OTHER_TAG } from "../finance/data";
import { tagTotals } from "../finance/metrics";
import { idr } from "../utils/format";
import type { Txn } from "../types";

export default function Report() {
  const store = useStore();
  const [params] = useSearchParams();
  const [period,setPeriod] = useState<"bulanan"|"mingguan"|"tahunan"|"">("");
  const [from,setFrom] = useState(params.get("from") ?? "");
  const [to,setTo] = useState(params.get("to") ?? "");
  const [tag,setTag] = useState(params.get("tag") ?? "");
  const [account,setAccount] = useState(params.get("account") ?? "");
  const [kind,setKind] = useState<""|"masuk"|"keluar">(params.get("type")==="masuk"?"masuk":params.get("type")==="keluar"?"keluar":"");
  const [status,setStatus] = useState("all");
  const [query,setQuery] = useState("");
  const [prediction,setPrediction] = useState(false);
  const filtered = store.filtered({periode:period,tanggalFrom:from,tanggalTo:to,tagId:tag,accountId:account,tipe:kind});
  const chartData = useMemo(()=>{
    const chartTransactions=store.filtered({periode:period,tanggalFrom:from,tanggalTo:to,accountId:account,tipe:"keluar"});
    return tagTotals(store,chartTransactions.filter(t=>prediction||!t.isPlanned)).map(item=>({...item,value:item.amount,color:store.tags.find(t=>t.id===item.id)?.color??"#6a7b96"}));
  },[store,period,from,to,account,prediction]);
  const total=chartData.reduce((sum,item)=>sum+item.value,0);
  const transactions = filtered.filter(t => (status==="all"||(status==="deleted"?t.dihapus:status==="planned"?!t.dihapus&&t.isPlanned:!t.dihapus&&!t.isPlanned)) &&
    (!query || `${t.keterangan??""} ${t.nominal} ${store.tags.find(tag=>tag.id===t.tagId)?.name??""}`.toLowerCase().includes(query.toLowerCase())))
    .sort((a,b)=>b.tanggal.localeCompare(a.tanggal));
  async function action(fn:()=>Promise<void>){try{await fn();}catch(error){void Swal.fire({icon:"error",title:"Gagal",text:String(error)});}}
  async function remove(tx:Txn){
    const confirm=await Swal.fire({title:"Hapus transaksi?",text:tx.transferId?"Kedua sisi transfer akan dipindahkan ke sampah.":"Transaksi dipindahkan ke sampah.",icon:"warning",showCancelButton:true,customClass:{confirmButton:"confirm-danger"},confirmButtonText:"Hapus",cancelButtonText:"Batal"});
    if(confirm.isConfirmed)await action(()=>store.softDelete(tx.id));
  }
  return <div className="container grid">
    <div className="page-title"><h2>Laporan</h2><Link to="/JejakUang/insight">Financial Intelligence</Link></div>
    <section className="card form-stack">
      <h3 className="section-title">Pengeluaran per tag</h3>
      <div className="field-row-2">
        <label>Periode<select value={period} onChange={e=>setPeriod(e.target.value as typeof period)}><option value="">Semua / custom</option><option value="mingguan">Minggu ini</option><option value="bulanan">Bulan ini</option><option value="tahunan">Tahun ini</option></select></label>
        <label>Akun<select value={account} onChange={e=>setAccount(e.target.value)}><option value="">Semua akun</option>{store.allocations.map(a=><option key={a.id} value={a.id}>{a.label}</option>)}</select></label>
      </div>
      {!period&&<div className="field-row-2"><label>Dari<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>Sampai<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label></div>}
      <label className="checkbox-label"><input type="checkbox" checked={prediction} onChange={e=>setPrediction(e.target.checked)}/> Sertakan transaksi terencana</label>
      <strong className="amount">{idr.format(total)}</strong>
      {chartData.length?<><div style={{width:"100%",height:210}}>
        <ResponsiveContainer><PieChart><Pie data={chartData} dataKey="value" nameKey="name" innerRadius={54} outerRadius={88} onClick={entry=>setTag(entry.id)}>{chartData.map(item=><Cell key={item.id} fill={item.color} cursor="pointer"/>)}</Pie><Tooltip formatter={(v:number)=>idr.format(v)}/></PieChart></ResponsiveContainer>
      </div><div className="grid">{chartData.map(item=><button key={item.id} className="list-button" onClick={()=>setTag(item.id)}><span><i style={{background:item.color}} className="tag-dot"/>{item.name}</span><span>{idr.format(item.value)} · {(item.value/total*100).toFixed(1)}%</span></button>)}</div></>:<p className="muted">Belum ada pengeluaran pada periode ini.</p>}
    </section>
    <section className="card form-stack">
      <h3 className="section-title">Riwayat transaksi</h3>
      <input aria-label="Cari transaksi" placeholder="Cari transaksi…" value={query} onChange={e=>setQuery(e.target.value)}/>
      <div className="field-row-2">
        <label>Tag<select value={tag} onChange={e=>setTag(e.target.value)}><option value="">Semua tag</option>{store.tags.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
        <label>Tipe<select value={kind} onChange={e=>setKind(e.target.value as typeof kind)}><option value="">Semua tipe</option><option value="masuk">Masuk</option><option value="keluar">Keluar</option></select></label>
      </div>
      <label>Status<select value={status} onChange={e=>setStatus(e.target.value)}><option value="all">Semua</option><option value="actual">Aktual</option><option value="planned">Terencana</option><option value="deleted">Sampah</option></select></label>
    </section>
    {transactions.length?transactions.map(tx=><article className="card transaction-row" key={tx.id}>
      <div className="row" style={{justifyContent:"space-between",alignItems:"start"}}>
        <div><strong>{tx.keterangan || (tx.transferId?"Transfer":tx.tipe==="masuk"?"Pemasukan":"Pengeluaran")}</strong><p className="muted small">{tx.tanggal} · {store.allocations.find(a=>a.id===tx.alokasi)?.label??tx.alokasi} · {tx.transferId?"Transfer":store.tags.find(t=>t.id===(tx.tagId??OTHER_TAG))?.name??"Lainnya"}</p></div>
        <strong className={tx.transferId?"muted":tx.tipe==="masuk"?"success":"danger"}>{tx.tipe==="masuk"?"+":"−"} {idr.format(tx.nominal)}</strong>
      </div>
      <div className="button-row">
        {tx.dihapus?<button className="compact-button" onClick={()=>action(()=>store.restore(tx.id))}>Pulihkan</button>:<>
          <Link className="compact-button" to={`/JejakUang/tambah/${tx.id}`}>Edit</Link>
          <button className="compact-button danger" onClick={()=>remove(tx)}>Hapus</button>
          {tx.isPlanned&&<button className="compact-button" onClick={()=>action(()=>store.confirm(tx.id))}>Konfirmasi</button>}
        </>}
        {tx.isPlanned&&<span className="pill">Terencana</span>}{tx.dihapus&&<span className="pill">Dihapus</span>}
      </div>
    </article>):<div className="card muted">Belum ada transaksi yang sesuai.</div>}
  </div>;
}
