import { useEffect, useMemo, useState } from "react";
import type { Bill, FinanceData, Goal, Tag, Txn, TxType } from "./types";
import { todayISO } from "./utils/format";
import { DATA_KEY, loadData, makeId, migrateLegacy, nextDue, OTHER_TAG, parseBackup, validAmount, validateData } from "./finance/data";
import { goalBalance, pendingDueDates, reservedFunds, totalsFor } from "./finance/metrics";
import { StoreContext } from "./storeContext";

export interface Filters {
  tanggalFrom?: string; tanggalTo?: string; tipe?: "" | TxType; isPlanned?: boolean;
  periode?: "mingguan" | "bulanan" | "tahunan" | ""; tagId?: string; accountId?: string;
}
function accountBalances(data: FinanceData, includePlanned = false) {
  const result: Record<string, { masuk: number; keluar: number; sisa: number }> = {};
  for (const a of data.allocations) result[a.id] = { masuk: 0, keluar: 0, sisa: 0 };
  for (const t of data.txns) {
    if (t.dihapus || (!includePlanned && t.isPlanned)) continue;
    const a = result[t.alokasi] ??= { masuk: 0, keluar: 0, sisa: 0 };
    if (t.tipe === "masuk") a.masuk += t.nominal;
    else a.keluar += t.nominal;
    a.sisa = a.masuk - a.keluar;
  }
  return result;
}
function availableAccount(data: FinanceData, id: string) {
  return (accountBalances(data)[id]?.sisa ?? 0) - reservedFunds(data,id);
}
function localDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
}
function filterTransactions(txns: Txn[], f: Filters) {
  const now = new Date();
  let from = f.tanggalFrom, to = f.tanggalTo;
  if (f.periode) {
    const start = new Date(now);
    const end = new Date(now);
    if (f.periode === "mingguan") {
      start.setDate(now.getDate()-((now.getDay()+6)%7));
      end.setTime(start.getTime());
      end.setDate(start.getDate()+6);
    }
    if (f.periode === "bulanan") {
      start.setDate(1);
      end.setMonth(now.getMonth()+1,0);
    }
    if (f.periode === "tahunan") {
      start.setMonth(0,1);
      end.setMonth(11,31);
    }
    from = localDate(start);
    to = localDate(f.isPlanned === false ? now : end);
  }
  return txns.filter(t => (!from || t.tanggal >= from) && (!to || t.tanggal <= to) &&
    (!f.tipe || t.tipe === f.tipe) && (f.isPlanned === undefined || t.isPlanned === f.isPlanned) &&
    (!f.tagId || (t.tagId ?? OTHER_TAG) === f.tagId) && (!f.accountId || t.alokasi === f.accountId));
}
function requireAccount(data: FinanceData, id: string) {
  if (!data.allocations.some(a => a.id === id && !a.archived)) throw new Error("Akun pembayaran tidak tersedia.");
}
function group(data: FinanceData, id: string) {
  const tx = data.txns.find(t => t.id === id);
  if (!tx) throw new Error("Transaksi tidak ditemukan.");
  return tx.transferId ? data.txns.filter(t => t.transferId === tx.transferId) : [tx];
}
function checkFunds(data: FinanceData, items: Txn[], replaced: Txn[] = []) {
  const remaining = {...data,txns:data.txns.filter(t => !replaced.some(old => old.id === t.id))};
  for (const tx of items) {
    if (!replaced.some(old => old.alokasi === tx.alokasi)) requireAccount(data,tx.alokasi);
    if (!validAmount(tx.nominal)) throw new Error("Nominal tidak valid.");
    const oldDebit = replaced.filter(old=>!old.dihapus&&!old.isPlanned&&old.tipe==="keluar"&&old.alokasi===tx.alokasi).reduce((sum,old)=>sum+old.nominal,0);
    const legacyRoutine = replaced.some(old=>old.isRoutine&&old.alokasi===tx.alokasi&&old.nominal===tx.nominal)&&data.allocations.some(a=>a.id===tx.alokasi&&a.routineAmount&&a.archived);
    if (!legacyRoutine && !tx.isPlanned && !tx.dihapus && tx.tipe === "keluar" && tx.nominal > oldDebit && availableAccount(remaining,tx.alokasi) < tx.nominal) throw new Error("Saldo tersedia pada akun tidak mencukupi.");
  }
}
export type Store = FinanceData & {
  storageError?: string;
  add(tx: Txn): Promise<void>;
  saveTransaction(items: Txn[], editId?: string): Promise<void>;
  softDelete(id: string): Promise<void>; restore(id: string): Promise<void>; confirm(id: string): Promise<void>;
  filtered(filters: Filters): Txn[];
  totals(txns?: Txn[]): ReturnType<typeof totalsFor>;
  prediksi(txns?: Txn[]): ReturnType<typeof totalsFor>;
  byAccount(includePlanned?: boolean): ReturnType<typeof accountBalances>;
  availableAccount(id: string): number; reserved: number;
  addAlokasi(id: string,label: string,routineAmount?: number): Promise<void>;
  editAlokasi(id: string,label: string): Promise<void>; removeAlokasi(id: string): Promise<void>; restoreAlokasi(id: string): Promise<void>;
  saveTag(tag: Tag): Promise<void>; saveGoal(goal: Goal): Promise<void>;
  contribute(id: string,amount: number,type: "deposit"|"withdraw"): Promise<void>;
  saveBill(bill: Bill): Promise<void>; settleBill(id: string,dueDate: string,skip?: boolean): Promise<void>;
  importData(raw: unknown): Promise<void>; exportData(): FinanceData;
  addAssistantExample(question: string,intent: string): Promise<void>;
};
export function Provider({children}: {children: React.ReactNode}) {
  const [initial] = useState(() => {
    try { return {data:loadData(),error:undefined}; }
    catch (error) { return {data:migrateLegacy(),error:String(error)}; }
  });
  const [data,setData] = useState(initial.data);
  const [storageError,setStorageError] = useState(initial.error);
  useEffect(() => {
    const migrate = () => {
      try {
        if (!localStorage.getItem(DATA_KEY)) {
          const next=loadData();
          localStorage.setItem(DATA_KEY,JSON.stringify(next));
          setData(next);
        }
      } catch(error){setStorageError(String(error));}
    };
    if (!initial.error) {
      if (navigator.locks) void navigator.locks.request(DATA_KEY,migrate);
      else migrate();
    }
    function refresh(event: StorageEvent) {
      if (event.key !== DATA_KEY) return;
      try { setData(loadData()); setStorageError(undefined); }
      catch (error) { setStorageError(String(error)); }
    }
    window.addEventListener("storage",refresh);
    return () => window.removeEventListener("storage",refresh);
  },[initial.error]);
  const api = useMemo<Store>(() => {
    const lock = async (work: () => void) => {
      if (navigator.locks) await navigator.locks.request(DATA_KEY,work);
      else work();
    };
    const write = (next: FinanceData) => {
      validateData(next);
      localStorage.setItem(DATA_KEY,JSON.stringify(next));
      setData(next);
      setStorageError(undefined);
    };
    const mutate = async (change: (data: FinanceData) => void) => {
      await lock(() => {
        const before = loadData();
        const next = structuredClone(before);
        change(next);
        next.revision = before.revision+1;
        if (loadData().revision !== before.revision) throw new Error("Data berubah di tab lain. Coba lagi.");
        write(next);
      });
    };
    const changeTransactionStatus = (id: string, change: Partial<Txn>) => mutate(next => {
      const old = group(next,id), items = old.map(t => ({...t,...change}));
      if (change.isPlanned === false || change.dihapus === false) checkFunds(next,items,old);
      next.txns = next.txns.map(t => items.find(item => item.id === t.id) ?? t);
      for (const p of next.payments) if (old.some(t => t.id === p.transactionId) && change.dihapus !== undefined) p.status = change.dihapus ? "skipped" : "paid";
    });
    const saveTransaction = (items: Txn[],editId?: string) => mutate(next => {
      const old = editId ? group(next,editId) : [];
      if (old.some(t => t.billPaymentId) && (items.length !== 1 || items[0].tipe !== "keluar" || items[0].isPlanned)) throw new Error("Pembayaran tagihan harus berupa pengeluaran aktual.");
      const saved = items.map((t,index) => ({...t,id:old[index]?.id ?? t.id,billPaymentId:old[index]?.billPaymentId,isRoutine:old[index]?.isRoutine}));
      checkFunds(next,saved,old);
      next.txns = [...saved,...next.txns.filter(t => !old.some(x => x.id === t.id))];
      for (const p of next.payments) if (saved[0].billPaymentId === p.id) p.amount = saved[0].nominal;
    });
    return {
      ...data,storageError,saveTransaction,add:tx => saveTransaction([tx]),
      softDelete:id => changeTransactionStatus(id,{dihapus:true}),restore:id => changeTransactionStatus(id,{dihapus:false}),confirm:id => changeTransactionStatus(id,{isPlanned:false}),
      filtered: filters => filterTransactions(data.txns,filters),totals:list => totalsFor(list ?? data.txns),
      prediksi(list) {
        const base = totalsFor(list ?? data.txns,true);
        if (list) return base;
        const bills = data.bills.reduce((sum,b) => sum+pendingDueDates(b).length*b.amount,0);
        return {...base,keluar:base.keluar+bills,sisa:base.sisa-bills};
      },
      byAccount: planned => accountBalances(data,planned),availableAccount:id => availableAccount(data,id),reserved:reservedFunds(data),
      addAlokasi:(id,label,routineAmount) => mutate(next => {
        if (next.allocations.some(a => a.id === id) || next.bills.some(b => b.id === id)) throw new Error("ID sudah dipakai.");
        if (routineAmount !== undefined && routineAmount !== 0) {
          if (!validAmount(routineAmount)) throw new Error("Nominal rutin tidak valid.");
          const account = next.allocations.find(a => !a.archived);
          if (!account) throw new Error("Tambahkan akun pembayaran dahulu.");
          const date = todayISO();
          next.bills.push({id,name:label,amount:routineAmount,accountId:account.id,tagId:"tagihan",startDate:date,nextDueDate:date,frequency:"monthly",status:"active"});
        } else next.allocations.push({id,label});
      }),
      editAlokasi:(id,label) => mutate(next => {
        const a = next.allocations.find(x => x.id === id);
        if (!a || !label.trim()) throw new Error("Nama akun tidak valid.");
        a.label=label.trim();
      }),
      removeAlokasi:id => mutate(next => {
        const a = next.allocations.find(x => x.id === id);
        if (!a || a.archived) return;
        if (next.allocations.filter(x => !x.archived).length === 1) throw new Error("Minimal satu akun harus aktif.");
        if (next.bills.some(b => b.accountId === id && b.status !== "archived") || next.goals.some(g => g.accountId === id && g.status !== "archived")) throw new Error("Pindahkan tagihan atau target aktif ke akun lain terlebih dahulu.");
        if (accountBalances(next)[id]?.sisa) throw new Error("Pindahkan saldo akun terlebih dahulu sebelum mengarsipkannya.");
        a.archived=true;
      }),
      restoreAlokasi:id => mutate(next => {const a=next.allocations.find(x => x.id===id);if(a)a.archived=false;}),
      saveTag:tag => mutate(next => {
        if (!tag.name.trim() || (tag.id === OTHER_TAG && tag.archived)) throw new Error("Tag tidak valid.");
        if (next.tags.some(t => t.id !== tag.id && t.name.toLowerCase() === tag.name.trim().toLowerCase())) throw new Error("Tag sudah tersedia.");
        const index=next.tags.findIndex(t => t.id===tag.id);
        if(index<0)next.tags.push(tag);else next.tags[index]=tag;
      }),
      saveGoal:goal => mutate(next => {
        const old=next.goals.find(g => g.id===goal.id);
        if(goal.status!=="archived")requireAccount(next,goal.accountId);
        if(goal.status==="completed" && goalBalance(next,goal.id)<goal.targetAmount)throw new Error("Target belum tercapai.");
        if(old && goal.status!=="archived" && (old.accountId!==goal.accountId || old.status==="archived") && goalBalance(next,goal.id)>availableAccount(next,goal.accountId))throw new Error("Saldo akun tujuan tidak mencukupi.");
        if(old)next.goals[next.goals.indexOf(old)]=goal;else next.goals.push(goal);
      }),
      contribute:(id,amount,type) => mutate(next => {
        const goal=next.goals.find(g=>g.id===id);
        if(!goal || goal.status==="archived" || !validAmount(amount))throw new Error("Kontribusi tidak valid.");
        const limit=type==="deposit"?availableAccount(next,goal.accountId):goalBalance(next,id);
        if(amount>limit)throw new Error("Saldo tersedia tidak mencukupi.");
        next.contributions.push({id:makeId(),goalId:id,amount,type,date:todayISO()});
        if(goal.status==="completed"&&goalBalance(next,id)<goal.targetAmount)goal.status="active";
      }),
      saveBill:bill => mutate(next => {
        if(bill.status!=="archived")requireAccount(next,bill.accountId);
        const old=next.bills.find(b=>b.id===bill.id);
        if(old){
          const updated={...bill,startDate:old.startDate,nextDueDate:old.nextDueDate};
          if(old.frequency!==bill.frequency){
            const latest=next.payments.filter(p=>p.billId===bill.id).map(p=>p.dueDate).sort().at(-1);
            updated.nextDueDate=latest?nextDue(updated,latest):updated.startDate;
          }
          next.bills[next.bills.indexOf(old)]=updated;
        }else next.bills.push(bill);
      }),
      settleBill:(id,dueDate,skip=false) => mutate(next => {
        const bill=next.bills.find(b=>b.id===id&&b.status==="active");
        if(!bill)throw new Error("Tagihan tidak aktif.");
        if(next.payments.some(p=>p.billId===id&&p.dueDate===dueDate))return;
        if(bill.nextDueDate!==dueDate)throw new Error("Selesaikan tagihan paling awal terlebih dahulu.");
        const paymentId=`${bill.id}:${dueDate}`,transactionId=`bill-${paymentId}`;
        if(!skip){
          const tx:Txn={id:transactionId,tanggal:todayISO(),tipe:"keluar",nominal:bill.amount,keterangan:bill.name,dihapus:false,isPlanned:false,alokasi:bill.accountId,tagId:bill.tagId,isRoutine:true,billPaymentId:paymentId};
          checkFunds(next,[tx]);next.txns.unshift(tx);
        }
        next.payments.push({id:paymentId,billId:id,dueDate,transactionId:skip?undefined:transactionId,amount:bill.amount,status:skip?"skipped":"paid"});
        bill.nextDueDate=nextDue(bill,dueDate);
      }),
      importData:async raw=>lock(()=>{
        let current=data;
        try{current=loadData();}catch{/* A complete backup can replace corrupt local data. */}
        const imported=structuredClone(parseBackup(raw,current));imported.revision=Math.max(imported.revision,current.revision)+1;write(imported);
      }),
      exportData:()=>loadData(),
      addAssistantExample:(question,intent)=>mutate(next=>{
        next.assistantExamples=[...next.assistantExamples.filter(x=>x.question!==question),{question,intent}];
      }),
    };
  },[data,storageError]);
  return <StoreContext.Provider value={api}>{children}</StoreContext.Provider>;
}
