import type { FinanceData } from "../types";
import { idr, todayISO } from "../utils/format";
import { actualTransactions, goalBalance, monthlyHistory, pendingDueDates, reservedFunds, tagTotals, totalsFor } from "./metrics";
import { classify, ewma, linearRegression, mad, median, tokenize } from "./models";

function clamp(value:number){return Math.max(0,Math.min(100,value));}
export function analyzeFinance(data:FinanceData,today=todayISO()){
  const actual=actualTransactions(data);
  const month=today.slice(0,7);
  const current=actual.filter(t=>t.tanggal.startsWith(month));
  const overall=totalsFor(actual),totals=totalsFor(current);
  const history=monthlyHistory(data,today);
  const last3=history.slice(-3);
  const avgExpense=last3.length?last3.reduce((sum,m)=>sum+m.keluar,0)/last3.length:0;
  const monthlyBills=data.bills.filter(b=>b.status==="active").reduce((sum,b)=>sum+b.amount/(b.frequency==="yearly"?12:1),0);
  const settled=data.payments.filter(p=>p.dueDate<=today&&p.status==="paid");
  const onTime=settled.filter(p=>data.txns.some(t=>t.id===p.transactionId&&!t.dihapus&&t.tanggal<=p.dueDate)).length;
  const missed=data.bills.reduce((sum,b)=>sum+pendingDueDates(b,today).filter(d=>d<today).length,0)+data.payments.filter(p=>p.status==="skipped"&&p.dueDate<=today).length;
  const incomeAverage=last3.length?last3.reduce((s,m)=>s+m.masuk,0)/last3.length:totals.masuk;
  const stats=[
    {name:"Arus kas & tabungan",weight:30,value:totals.masuk>0?clamp((totals.masuk-totals.keluar)/totals.masuk*200):null,detail:`Pemasukan ${idr.format(totals.masuk)}, pengeluaran ${idr.format(totals.keluar)} bulan ini.`},
    {name:"Kemampuan membayar tagihan",weight:25,value:incomeAverage>0&&monthlyBills>0?clamp((1-monthlyBills/incomeAverage)*100):null,detail:`Tagihan rata-rata ${idr.format(monthlyBills)} per bulan.`},
    {name:"Cadangan dana",weight:20,value:avgExpense>0?clamp((overall.sisa-reservedFunds(data))/avgExpense/3*100):null,detail:`Saldo tersedia ${idr.format(overall.sisa-reservedFunds(data))}; target cadangan 3 bulan pengeluaran rata-rata.`},
    {name:"Ketepatan tagihan",weight:15,value:settled.length+missed>0?100*onTime/(settled.length+missed):null,detail:`${onTime} tepat waktu, ${settled.length-onTime+missed} terlambat/dilewati.`},
    {name:"Konsistensi pengeluaran",weight:10,value:last3.length>=3&&avgExpense>0?clamp(100-mad(last3.map(m=>m.keluar))/avgExpense*100):null,detail:"Variasi pengeluaran pada tiga bulan lengkap terakhir."},
  ];
  const coverage=stats.reduce((sum,s)=>sum+(s.value===null?0:s.weight),0);
  const score=coverage>=30&&stats[0].value!==null?Math.round(stats.reduce((sum,s)=>sum+(s.value??0)*s.weight,0)/coverage):null;
  const tags=tagTotals(data,current),previous=history.at(-1);
  const previousComparable=previous?.records.filter(t=>Number(t.tanggal.slice(-2))<=Number(today.slice(-2)));
  const changes=tags.map(tag=>{
    const prior=previousComparable?tagTotals(data,previousComparable).find(t=>t.id===tag.id)?.amount??0:null;
    return {...tag,previous:prior,change:prior?Math.round((tag.amount-prior)/prior*100):null};
  });
  const anomalies: {id:string;name:string;amount:number;baseline:number;date:string}[]=[];
  for(const transaction of current.filter(t=>t.tipe==="keluar")){
    const prior=actual.filter(t=>t.tipe==="keluar"&&t.tanggal<transaction.tanggal&&t.tagId===transaction.tagId).map(t=>t.nominal);
    if(prior.length<5)continue;
    const baseline=median(prior),spread=mad(prior);
    if(transaction.nominal>baseline+Math.max(3*1.4826*spread,baseline*.5))anomalies.push({id:transaction.id,name:transaction.keterangan??data.tags.find(t=>t.id===transaction.tagId)?.name??"Pengeluaran",amount:transaction.nominal,baseline,date:transaction.tanggal});
  }
  const forecast=last3.length>=2?ewma(last3.map(m=>m.keluar)):null;
  const incomeTrend=linearRegression(last3.map(m=>m.masuk)),spendingTrend=linearRegression(last3.map(m=>m.flexible));
  const first=last3[0],last=last3.at(-1);
  const lifestyle=last3.length>=3&&first.masuk>0&&first.flexible>0&&last&&last.masuk>0&&incomeTrend&&spendingTrend?{
    from:first.month,to:last.month,incomeGrowth:(last.masuk-first.masuk)/first.masuk*100,
    spendingGrowth:(last.flexible-first.flexible)/first.flexible*100,
    ratioBefore:first.flexible/first.masuk*100,ratioAfter:last.flexible/last.masuk*100,
    signal:spendingTrend.slope>0&&last3.every((m,i)=>i===0||m.flexible>=last3[i-1].flexible)&&spendingTrend.slope/first.flexible>Math.max(0,incomeTrend.slope/first.masuk)&&last.flexible/last.masuk>first.flexible/first.masuk,
    top:tagTotals(data,last.records.filter(t=>!t.isRoutine&&!t.isOneOff&&t.tagId!=="tagihan")).map(tag=>({...tag,increase:tag.amount-(tagTotals(data,first.records.filter(t=>!t.isRoutine&&!t.isOneOff&&t.tagId!=="tagihan")).find(t=>t.id===tag.id)?.amount??0)})).sort((a,b)=>b.increase-a.increase)[0]??null,
  }:null;
  return {score,coverage,stats,tags,changes,anomalies,forecast,lifestyle,month,historyMonths:history.length};
}

export const intents = [
  {id:"spending",label:"Pengeluaran / kategori",questions:["berapa pengeluaran makanan bulan ini","uang keluar untuk hobi selama minggu ini","total belanja transportasi bulan lalu","habis berapa untuk belanja","pengeluaran per tag","berapa biaya makan","pengeluaran terbesar bulan ini"]},
  {id:"income",label:"Pemasukan",questions:["berapa pemasukan bulan ini","total pendapatan bulan lalu","gaji masuk berapa","penghasilan saya minggu ini","uang masuk tahun ini"]},
  {id:"balance",label:"Saldo",questions:["berapa saldo sekarang","sisa uang di dompet","saldo tersedia setelah target","berapa uang tersisa","saldo aktual dan prediksi"]},
  {id:"bills",label:"Tagihan",questions:["tagihan apa yang jatuh tempo minggu ini","berapa tagihan bulanan","langganan yang harus dibayar","kapan bayar internet","tagihan terlambat","berapa total biaya subscription"]},
  {id:"goal",label:"Target tabungan",questions:["target upgrade mini pc kurang berapa","berapa progres goal","kapan target saya tercapai","estimasi waktu tabungan","uang yang dibutuhkan untuk mencapai target","berapa dana sudah disisihkan"]},
  {id:"health",label:"Financial Health Score",questions:["kenapa financial health score turun","berapa skor kesehatan keuangan","nilai kesehatan finansial","jelaskan financial health score","penilaian keuangan saya"]},
  {id:"trend",label:"Tren pengeluaran",questions:["pengeluaran apa yang meningkat dibanding bulan lalu","apakah pengeluaran saya bertambah","lifestyle inflation","pertumbuhan pengeluaran dan pemasukan","kategori yang naik","tren belanja saya"]},
  {id:"anomaly",label:"Pengeluaran tidak biasa",questions:["ada pengeluaran tidak biasa","deteksi anomali transaksi","pengeluaran mencurigakan","belanja di luar kebiasaan","transaksi yang sangat besar"]},
];
function period(question:string,today:string,includeFuture=false){
  const text=question.toLowerCase(),date=new Date(today+"T12:00:00");
  const format=(d:Date)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
  const explicit=text.match(/\d{4}-\d{2}-\d{2}/g);
  if(explicit?.length)return {from:explicit[0],to:explicit[1]??explicit[0]};
  if(text.includes("bulan lalu")){
    return {from:format(new Date(date.getFullYear(),date.getMonth()-1,1)),to:format(new Date(date.getFullYear(),date.getMonth(),0))};
  }
  if(text.includes("hari ini"))return{from:today,to:today};
  if(text.includes("kemarin")){const previous=new Date(date);previous.setDate(previous.getDate()-1);return{from:format(previous),to:format(previous)};}
  if(text.includes("minggu lalu")){const start=new Date(date);start.setDate(date.getDate()-(date.getDay()+6)%7-7);const end=new Date(start);end.setDate(start.getDate()+6);return{from:format(start),to:format(end)};}
  if(text.includes("minggu ini")){const start=new Date(date);start.setDate(date.getDate()-(date.getDay()+6)%7);const end=new Date(start);end.setDate(start.getDate()+6);return{from:format(start),to:format(end)};}
  if(text.includes("tahun lalu"))return{from:`${date.getFullYear()-1}-01-01`,to:`${date.getFullYear()-1}-12-31`};
  if(text.includes("tahun ini"))return{from:today.slice(0,4)+"-01-01",to:includeFuture?today.slice(0,4)+"-12-31":today};
  const names=["januari","februari","maret","april","mei","juni","juli","agustus","september","oktober","november","desember"];
  const index=names.findIndex(name=>text.includes(name));
  if(index>=0){const year=Number(text.match(/\b20\d{2}\b/)?.[0]??date.getFullYear());return{from:format(new Date(year,index,1)),to:format(new Date(year,index+1,0))};}
  if(text.includes("semua")||text.includes("sepanjang"))return{from:"",to:today};
  return{from:today.slice(0,7)+"-01",to:includeFuture?format(new Date(date.getFullYear(),date.getMonth()+1,0)):today};
}
export interface Answer {text:string;intent:string|null;confidence:number;report?:string}
export function answerQuestion(data:FinanceData,question:string,today=todayISO()):Answer{
  const examples=intents.flatMap(i=>i.questions.map(question=>({question,intent:i.id}))).concat(data.assistantExamples.filter(e=>intents.some(i=>i.id===e.intent)));
  const model=classify(question,examples),text=question.toLowerCase();
  const exact=data.assistantExamples.find(e=>e.question.toLowerCase().trim()===text.trim());
  const intent=exact?.intent??model.intent;
  const range=period(question,today,intent==="bills");
  const output=(answer:string,report?:string):Answer=>({text:answer,intent,confidence:exact?1:model.confidence,report});
  if(!intent)return output("Pertanyaan belum cukup jelas. Pilih atau tanyakan tentang pengeluaran, pemasukan, saldo, tagihan, target, skor kesehatan, atau tren.");
  const matches=(name:string)=>tokenize(text).join(" ").includes(tokenize(name).join(" "))&&!!tokenize(name).length;
  const tag=data.tags.filter(t=>matches(t.name)).sort((a,b)=>b.name.length-a.name.length)[0];
  const account=data.allocations.filter(a=>matches(a.label)).sort((a,b)=>b.label.length-a.label.length)[0];
  const actual=actualTransactions(data);
  const selection=actual.filter(t=>(!range.from||t.tanggal>=range.from)&&t.tanggal<=range.to&&(!tag||t.tagId===tag.id)&&(!account||t.alokasi===account.id));
  const totals=totalsFor(selection),analysis=analyzeFinance(data,today);
  const label=`${range.from||"awal pencatatan"} sampai ${range.to}`;
  const report=(type:string)=>`/JejakUang/laporan?${new URLSearchParams({from:range.from,to:range.to,tag:tag?.id??"",account:account?.id??"",type})}`;
  if(intent==="spending"){
    const largest=tagTotals(data,selection)[0];
    return output(`Pengeluaran aktual ${tag?.name??"semua tag"}${account?` pada ${account.label}`:""} (${label}) adalah ${idr.format(totals.keluar)}.${largest?` Tag terbesar: ${largest.name} (${idr.format(largest.amount)}).`:" Belum ada pengeluaran yang cocok."}`,report("keluar"));
  }
  if(intent==="income")return output(`Pemasukan aktual (${label}) adalah ${idr.format(totals.masuk)} dari ${selection.filter(t=>t.tipe==="masuk").length} transaksi.`,report("masuk"));
  if(intent==="balance"){
    const all=totalsFor(actual);
    const accountTx=account?data.txns.filter(t=>!t.dihapus&&!t.isPlanned&&t.alokasi===account.id):[];
    const balance=account?accountTx.reduce((sum,t)=>sum+(t.tipe==="masuk"?t.nominal:-t.nominal),0):all.sisa;
    return output(`Saldo aktual ${account?.label??"semua akun"} ${idr.format(balance)}. Dana disisihkan ${idr.format(reservedFunds(data,account?.id))}; saldo tersedia ${idr.format(balance-reservedFunds(data,account?.id))}.`);
  }
  if(intent==="bills"){
    const bills=data.bills.filter(b=>b.status==="active"&&(!account||b.accountId===account.id));
    const upcoming=bills.flatMap(b=>pendingDueDates(b,today).filter(d=>!range.from||d>=range.from).filter(d=>d<=range.to).map(d=>({name:b.name,due:d,amount:b.amount})));
    const monthly=bills.reduce((sum,b)=>sum+b.amount/(b.frequency==="yearly"?12:1),0);
    return output(upcoming.length?`Tagihan pada ${label}: ${upcoming.map(b=>`${b.name} (${b.due}, ${idr.format(b.amount)})`).join("; ")}. Total ${idr.format(upcoming.reduce((s,b)=>s+b.amount,0))}. Rata-rata bulanan ${idr.format(monthly)}.`:`Tidak ada tagihan jatuh tempo pada ${label}. Rata-rata tagihan aktif per bulan ${idr.format(monthly)}.`);
  }
  if(intent==="goal"){
    const named=data.goals.find(g=>g.status!=="archived"&&matches(g.name));
    const active=data.goals.filter(g=>g.status!=="archived"),goal=named??(active.length===1?active[0]:undefined);
    if(!goal)return output(active.length?`Pilih nama target: ${active.map(g=>g.name).join(", ")}.`:"Belum ada target tabungan yang aktif.");
    const saved=goalBalance(data,goal.id),remaining=Math.max(0,goal.targetAmount-saved);
    const dates=[...new Set(data.contributions.filter(c=>c.goalId===goal.id).map(c=>c.date))].sort();
    const elapsed=dates.length>1?(Date.parse(today)-Date.parse(dates[0]))/86400000:0;
    return output(`${goal.name}: ${idr.format(saved)} dari ${idr.format(goal.targetAmount)} (${(saved/goal.targetAmount*100).toFixed(1)}%). Kekurangan ${idr.format(remaining)}.${elapsed>0&&saved>0&&remaining>0?` Estimasi ${Math.ceil(remaining/(saved/elapsed))} hari dari kontribusi historis.`:remaining?" Histori belum cukup untuk estimasi waktu.":""}`);
  }
  if(intent==="health")return output(analysis.score===null?"Skor belum tersedia. Catat pemasukan dan pengeluaran aktual terlebih dahulu.":`Financial Health Score ${analysis.score}/100 dengan cakupan data ${analysis.coverage}%. ${analysis.stats.filter(s=>s.value!==null).map(s=>`${s.name}: ${Math.round(s.value!)}/100. ${s.detail}`).join(" ")}`);
  if(intent==="anomaly")return output(analysis.anomalies.length?analysis.anomalies.map(a=>`${a.name} pada ${a.date}: ${idr.format(a.amount)} dibanding median ${idr.format(a.baseline)}.`).join(" "):"Belum ada pengeluaran tidak biasa yang terdeteksi. Model memerlukan minimal lima transaksi historis dalam tag yang sama.");
  if(intent==="trend"){
    const trend=analysis.lifestyle;
    if(text.includes("lifestyle")||text.includes("inflasi"))return output(trend?`Periode ${trend.from}–${trend.to}: pengeluaran fleksibel berubah ${trend.spendingGrowth.toFixed(1)}%, pendapatan ${trend.incomeGrowth.toFixed(1)}%. ${trend.signal?"Ada indikasi kenaikan gaya hidup.":"Belum ada indikasi kenaikan gaya hidup persisten."}`:"Butuh setidaknya tiga bulan lengkap dengan pemasukan dan pengeluaran fleksibel yang dapat dibandingkan.");
    const change=analysis.changes.filter(c=>c.previous!==null).sort((a,b)=>(b.amount-(b.previous??0))-(a.amount-(a.previous??0)))[0];
    return output(change?`${change.name} bulan ini ${idr.format(change.amount)}, bulan sebelumnya hingga tanggal yang sama ${idr.format(change.previous??0)}.${change.change!==null?` Perubahan ${change.change}%.`:""}`:"Histori bulan sebelumnya belum cukup untuk membandingkan tren.");
  }
  return output("Pertanyaan belum dapat dihitung. Coba tanyakan kembali dengan periode dan kategori yang lebih spesifik.");
}
