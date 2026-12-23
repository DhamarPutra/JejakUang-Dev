import type { Bill, FinanceData, Txn } from "../types";
import { todayISO } from "../utils/format";
import { nextDue, OTHER_TAG } from "./data";

export function goalBalance(data: FinanceData, id: string) {
  return data.contributions.filter(c => c.goalId === id).reduce((sum,c) => sum + (c.type === "deposit" ? c.amount : -c.amount),0);
}
export function reservedFunds(data: FinanceData, accountId?: string) {
  return data.goals.filter(g => g.status !== "archived" && (!accountId || g.accountId === accountId)).reduce((sum,g) => sum + goalBalance(data,g.id),0);
}
export function pendingDueDates(bill: Bill, today = todayISO()) {
  if (bill.status !== "active") return [];
  const dates = [bill.nextDueDate];
  while (dates[dates.length - 1] < today && dates.length < 1200) dates.push(nextDue(bill, dates[dates.length - 1]));
  return dates;
}
export function totalsFor(list: Txn[], includePlanned = false) {
  const active = list.filter(t => !t.dihapus && !t.transferId && (includePlanned || !t.isPlanned));
  const masuk = active.filter(t => t.tipe === "masuk").reduce((sum,t) => sum+t.nominal,0);
  const keluar = active.filter(t => t.tipe === "keluar").reduce((sum,t) => sum+t.nominal,0);
  return { masuk, keluar, sisa: masuk-keluar };
}
export function actualTransactions(data:FinanceData) {
  return data.txns.filter(t=>!t.dihapus&&!t.isPlanned&&!t.transferId);
}
export function tagTotals(data:FinanceData,txns:Txn[]){
  const values=new Map<string,number>();
  for(const t of txns.filter(t=>!t.dihapus&&!t.transferId&&t.tipe==="keluar")){
    const id=t.tagId??OTHER_TAG;values.set(id,(values.get(id)??0)+t.nominal);
  }
  return [...values].map(([id,amount])=>({id,name:data.tags.find(t=>t.id===id)?.name??"Lainnya",amount})).sort((a,b)=>b.amount-a.amount);
}
export function monthsBefore(today:string,count:number) {
  const [year,month]=today.split("-").map(Number);
  return Array.from({length:count},(_,i)=>{
    const date=new Date(year,month-1-count+i,1);
    return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}`;
  });
}
export function monthlyHistory(data:FinanceData,today=todayISO()){
  const txns=actualTransactions(data);
  const earliest=txns.map(t=>t.tanggal).sort()[0];
  return monthsBefore(today,12).filter(month=>earliest && month+"-01">=earliest).map(month=>{
    const records=txns.filter(t=>t.tanggal.startsWith(month));
    const totals=totalsFor(records);
    const flexible=records.filter(t=>t.tipe==="keluar"&&!t.isRoutine&&!t.isOneOff&&t.tagId!=="tagihan").reduce((sum,t)=>sum+t.nominal,0);
    return {month,...totals,flexible,records};
  });
}
