import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useStore } from "../storeContext";
import { idr } from "../utils/format";
import { intents } from "../finance/intelligence";
import type { Answer, analyzeFinance } from "../finance/intelligence";
import type { FinanceData } from "../types";

type Analysis = ReturnType<typeof analyzeFinance>;
type Exchange = {question:string;answer:Answer};
export default function Insight(){
  const store=useStore();
  const worker=useRef<Worker|null>(null);
  const request=useRef(0);
  const pending=useRef(new Map<number,string>());
  const [analysis,setAnalysis]=useState<Analysis|null>(null);
  const [question,setQuestion]=useState("");
  const [messages,setMessages]=useState<Exchange[]>([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [correction,setCorrection]=useState("");
  useEffect(()=>{
    const instance=new Worker(new URL("../finance/intelligence.worker.ts",import.meta.url),{type:"module"});
    worker.current=instance;
    instance.onmessage=(event:MessageEvent<{id:number;analysis?:Analysis;answer?:Answer;error?:string}>)=>{
      const result=event.data;
      if(result.error){setError(result.error);setBusy(false);return;}
      if(result.analysis)setAnalysis(result.analysis);
      if(result.answer){const asked=pending.current.get(result.id);if(asked){setMessages(previous=>[...previous,{question:asked,answer:result.answer!}]);pending.current.delete(result.id);}setBusy(false);}
    };
    instance.onerror=()=>{setError("Mesin analisis lokal tidak dapat dimuat. Coba buka ulang halaman.");setBusy(false);};
    return()=>{instance.terminate();worker.current=null;};
  },[]);
  const snapshot=useMemo<FinanceData>(()=>({version:2,revision:store.revision,txns:store.txns,allocations:store.allocations,tags:store.tags,goals:store.goals,contributions:store.contributions,bills:store.bills,payments:store.payments,assistantExamples:store.assistantExamples}),[store]);
  useEffect(()=>{
    worker.current?.postMessage({id:++request.current,data:snapshot});
  },[snapshot]);
  function ask(value:string){
    if(!value.trim()||busy||!worker.current)return;
    const id=++request.current;
    pending.current.set(id,value.trim());setBusy(true);setError("");setQuestion("");
    worker.current.postMessage({id,data:snapshot,question:value.trim()});
  }
  const latest=messages.at(-1);
  async function saveCorrection(){
    if(!correction||!latest)return;
    try{await store.addAssistantExample(latest.question,correction);setCorrection("");setQuestion(latest.question);}
    catch(e){setError(String(e));}
  }
  return <div className="container grid">
    <div className="page-title"><h2>Financial Intelligence</h2><span className="pill success">Lokal · offline</span></div>
    {error&&<p className="error-text" role="alert">{error}</p>}
    {!analysis?<div className="card muted" role="status">Menghitung dari transaksi lokal…</div>:<>
      <section className="card form-stack">
        <h3 className="section-title">Financial Health Score</h3>
        <div className="score-number">{analysis.score??"—"}{analysis.score!==null&&<span> / 100</span>}</div>
        {analysis.score!==null?<progress max="100" value={analysis.score} aria-label="Skor kesehatan finansial"/>:<p className="muted">Catat pemasukan dan pengeluaran aktual agar skor dapat dihitung.</p>}
        <span className="muted small">Cakupan indikator {analysis.coverage}% · {analysis.month}</span>
        {analysis.stats.map(stat=><details key={stat.name}><summary className="list-row"><span>{stat.name}</span><strong>{stat.value===null?"Belum cukup data":`${Math.round(stat.value)}/100`}</strong></summary><p className="muted small">{stat.detail} Bobot {stat.weight}%.</p></details>)}
      </section>
      <section className="card form-stack">
        <h3 className="section-title">Spending Insight</h3>
        {analysis.tags.length?analysis.changes.slice(0,5).map(tag=><div className="list-row" key={tag.id}><span>{tag.name}</span><div style={{textAlign:"right"}}><strong>{idr.format(tag.amount)}</strong>{tag.previous!==null&&<div className="muted small">Bulan lalu {idr.format(tag.previous)}</div>}</div></div>):<p className="muted">Belum ada pengeluaran aktual bulan ini.</p>}
        {analysis.forecast!==null&&<p>Estimasi pengeluaran bulanan (EWMA): <strong>{idr.format(analysis.forecast)}</strong></p>}
        <h4>Pengeluaran di luar kebiasaan</h4>
        {analysis.anomalies.length?analysis.anomalies.map(a=><Link className="list-row" key={a.id} to={`/JejakUang/laporan?from=${a.date}&to=${a.date}`}><span>{a.name} <small className="muted">{a.date}</small></span><strong className="danger">{idr.format(a.amount)}</strong></Link>):<p className="muted">Tidak ada anomali terdeteksi. Analisis MAD memerlukan lima transaksi historis per tag.</p>}
        <Link to="/JejakUang/laporan">Lihat rincian laporan</Link>
      </section>
      <section className="card form-stack">
        <h3 className="section-title">Lifestyle Inflation</h3>
        {analysis.lifestyle?<><strong className={analysis.lifestyle.signal?"warning-text":"success"}>{analysis.lifestyle.signal?"Indikasi kenaikan gaya hidup":"Belum ada indikasi kenaikan gaya hidup"}</strong><div className="muted">{analysis.lifestyle.from} – {analysis.lifestyle.to}</div><div className="list-row"><span>Pertumbuhan pendapatan</span><strong>{analysis.lifestyle.incomeGrowth.toFixed(1)}%</strong></div><div className="list-row"><span>Pertumbuhan pengeluaran fleksibel</span><strong>{analysis.lifestyle.spendingGrowth.toFixed(1)}%</strong></div><div className="list-row"><span>Rasio pengeluaran / pendapatan</span><strong>{analysis.lifestyle.ratioBefore.toFixed(1)}% → {analysis.lifestyle.ratioAfter.toFixed(1)}%</strong></div>{analysis.lifestyle.top&&analysis.lifestyle.top.increase>0&&<p className="muted">Kenaikan terbesar: {analysis.lifestyle.top.name} {idr.format(analysis.lifestyle.top.increase)}.</p>}</>:<p className="muted">Butuh tiga bulan lengkap dengan pemasukan dan pengeluaran fleksibel untuk mempelajari tren. Saat ini {analysis.historyMonths} bulan lengkap tercatat.</p>}
      </section>
    </>}
    <section className="card form-stack">
      <h3 className="section-title">Financial Assistant</h3>
      <p className="muted small">Model bahasa Naive Bayes lokal. Jawaban dihitung dari transaksi dan rencana pada perangkat ini.</p>
      {!messages.length&&<div className="button-row">{["Berapa pengeluaran makanan bulan ini?","Tagihan apa yang jatuh tempo minggu ini?","Target saya kurang berapa?"].map(q=><button className="compact-button" key={q} disabled={busy} onClick={()=>ask(q)}>{q}</button>)}</div>}
      <div className="chat-history" aria-live="polite">{messages.map((m,index)=><div className="chat-exchange" key={index}><p className="chat-user">{m.question}</p><p className="chat-assistant">{m.answer.text}</p>{m.answer.report&&<Link to={m.answer.report}>Buka transaksi terkait</Link>}</div>)}</div>
      <form className="form-stack" onSubmit={e=>{e.preventDefault();ask(question);}}><label>Pertanyaan<input value={question} onChange={e=>setQuestion(e.target.value)} placeholder="Tanya keuanganmu…" disabled={busy}/></label><button className="primary" disabled={busy||!question.trim()}>{busy?"Menghitung…":"Tanya"}</button></form>
      {latest&&<details><summary>Perbaiki pemahaman asisten</summary><div className="form-stack"><label>Maksud pertanyaan<select value={correction} onChange={e=>setCorrection(e.target.value)}><option value="">Pilih topik</option>{intents.map(i=><option key={i.id} value={i.id}>{i.label}</option>)}</select></label><button className="secondary" disabled={!correction||busy} onClick={()=>void saveCorrection()}>Ajarkan asisten</button></div></details>}
    </section>
  </div>;
}
