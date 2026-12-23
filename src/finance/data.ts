import type { AllocationItem, Bill, FinanceData, Tag, Txn } from "../types";
import { todayISO } from "../utils/format";

export const DATA_KEY = "jejakuang_finance_v2";
export const OTHER_TAG = "lainnya";
export const defaultTags: Tag[] = [
  { id: "makanan", name: "Makanan", color: "#08794e", archived: false },
  { id: "hobi", name: "Hobi", color: "#7946b8", archived: false },
  { id: "tagihan", name: "Tagihan", color: "#0755d3", archived: false },
  { id: "transportasi", name: "Transportasi", color: "#c17713", archived: false },
  { id: OTHER_TAG, name: "Lainnya", color: "#6a7b96", archived: false },
];

export function makeId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function isDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}

export function nextDue(bill: Pick<Bill, "startDate" | "frequency">, due: string) {
  const [year, month] = due.split("-").map(Number);
  const [, anchorMonth, anchorDay] = bill.startDate.split("-").map(Number);
  const target = new Date(year, bill.frequency === "yearly" ? anchorMonth - 1 + 12 : month, 1);
  const y = target.getFullYear();
  const m = target.getMonth() + 1;
  const day = Math.min(anchorDay, new Date(y, m, 0).getDate());
  return `${y}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function validAmount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function list(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value) || value.some(item => !item || typeof item !== "object" || Array.isArray(item))) {
    throw new Error("Format daftar data tidak valid.");
  }
  return value as Record<string, unknown>[];
}

function uniqueIds(items: { id: string }[]) {
  if (items.some(item => typeof item.id !== "string" || !item.id) || new Set(items.map(item => item.id)).size !== items.length) {
    throw new Error("ID data kosong atau duplikat.");
  }
}

export function validateData(value: unknown): FinanceData {
  if (!value || typeof value !== "object") throw new Error("Backup tidak valid.");
  const data = value as FinanceData;
  if (data.version !== 2 || !Number.isSafeInteger(data.revision) || data.revision < 0) throw new Error("Versi backup tidak didukung.");
  for (const items of [data.txns, data.allocations, data.tags, data.goals, data.contributions, data.bills, data.payments]) {
    list(items);
    uniqueIds(items);
  }
  list(data.assistantExamples);
  if (data.assistantExamples.some(x => typeof x.question !== "string" || typeof x.intent !== "string")) throw new Error("Contoh pertanyaan tidak valid.");
  if (data.allocations.some(a => typeof a.label !== "string" || !a.label.trim()) ||
    data.tags.some(t => typeof t.name !== "string" || !/^#[0-9a-f]{6}$/i.test(t.color) || typeof t.archived !== "boolean")) throw new Error("Akun atau tag tidak valid.");
  if (!data.tags.some(t => t.id === OTHER_TAG && !t.archived)) throw new Error("Tag Lainnya wajib tersedia.");
  if (data.txns.some(t => !isDate(t.tanggal) || !validAmount(t.nominal) || !["masuk", "keluar"].includes(t.tipe) || typeof t.alokasi !== "string" || typeof t.dihapus !== "boolean" || typeof t.isPlanned !== "boolean" || (t.keterangan !== undefined && typeof t.keterangan !== "string") || (t.tagId !== undefined && !data.tags.some(tag => tag.id === t.tagId)))) throw new Error("Transaksi tidak valid.");
  const transfers = new Map<string, Txn[]>();
  for (const t of data.txns) if (t.transferId) transfers.set(t.transferId, [...(transfers.get(t.transferId) ?? []), t]);
  if ([...transfers.values()].some(pair => pair.length !== 2 || pair[0].tipe === pair[1].tipe || pair[0].alokasi === pair[1].alokasi || pair[0].nominal !== pair[1].nominal || pair[0].tanggal !== pair[1].tanggal || pair[0].dihapus !== pair[1].dihapus || pair[0].isPlanned !== pair[1].isPlanned)) throw new Error("Pasangan transfer tidak lengkap.");
  if (data.goals.some(g => typeof g.name !== "string" || !validAmount(g.targetAmount) || !["active","completed","archived"].includes(g.status) || !data.allocations.some(a => a.id === g.accountId) || (g.targetDate && !isDate(g.targetDate)))) throw new Error("Target tidak valid.");
  if (data.contributions.some(c => !data.goals.some(g => g.id === c.goalId) || !validAmount(c.amount) || !isDate(c.date) || !["deposit","withdraw"].includes(c.type))) throw new Error("Kontribusi tidak valid.");
  if(data.goals.some(g=>data.contributions.filter(c=>c.goalId===g.id).reduce((sum,c)=>sum+(c.type==="deposit"?c.amount:-c.amount),0)<0))throw new Error("Saldo kontribusi target tidak valid.");
  if (data.bills.some(b => typeof b.name !== "string" || !validAmount(b.amount) || !isDate(b.startDate) || !isDate(b.nextDueDate) || b.nextDueDate < b.startDate || !["monthly","yearly"].includes(b.frequency) || !["active","paused","archived"].includes(b.status) || !data.allocations.some(a => a.id === b.accountId) || !data.tags.some(t => t.id === b.tagId))) throw new Error("Tagihan tidak valid.");
  if (data.payments.some(p => !data.bills.some(b => b.id === p.billId) || !isDate(p.dueDate) || !validAmount(p.amount) || !["paid","skipped"].includes(p.status) || (p.status === "paid" && !data.txns.some(t => t.id === p.transactionId)))) throw new Error("Riwayat tagihan tidak valid.");
  if (new Set(data.payments.map(p => `${p.billId}:${p.dueDate}`)).size !== data.payments.length) throw new Error("Pembayaran tagihan duplikat.");
  return data;
}

export function migrateLegacy(txnsRaw: unknown = [], allocationsRaw: unknown = []) {
  const allocations: AllocationItem[] = Array.isArray(allocationsRaw)
    ? allocationsRaw.map(item => typeof item === "string" ? {id: item, label: item === "cash" ? "Dompet" : item} : {...item})
    : [];
  if (!allocations.length) allocations.push({ id: "cash", label: "Dompet" });
  const txns = list(txnsRaw).map(item => ({ ...item, isPlanned: !!item.isPlanned, dihapus: !!item.dihapus, tagId: item.isRoutine ? "tagihan" : OTHER_TAG })) as unknown as Txn[];
  for(const id of new Set(txns.map(t=>t.alokasi))){
    if(typeof id==="string"&&id&&!allocations.some(a=>a.id===id))allocations.push({id,label:id==="cash"?"Dompet":id,archived:true});
  }
  // Older recurring logic could recreate a deleted occurrence with the same ID.
  for (let i=0;i<txns.length;i++) {
    if(txns.findIndex(t=>t.id===txns[i].id)!==i)txns[i].id=`${txns[i].id}-legacy-${i}`;
  }
  // Older transfers were stored as two independent transactions with reciprocal descriptions.
  for (const outgoing of txns.filter(t => t.tipe === "keluar" && t.keterangan?.startsWith("Transfer ke ") && !t.transferId)) {
    const source = allocations.find(a => a.id === outgoing.alokasi)?.label ?? outgoing.alokasi;
    const matches = txns.filter(incoming => {
      const target = allocations.find(a => a.id === incoming.alokasi)?.label ?? incoming.alokasi;
      return incoming.tipe === "masuk" && !incoming.transferId && incoming.tanggal === outgoing.tanggal && incoming.nominal === outgoing.nominal && incoming.alokasi !== outgoing.alokasi && incoming.dihapus === outgoing.dihapus && incoming.isPlanned === outgoing.isPlanned && incoming.keterangan?.startsWith(`Terima dari ${source}`) && outgoing.keterangan?.startsWith(`Transfer ke ${target}`) &&
        incoming.keterangan.slice(`Terima dari ${source}`.length) === outgoing.keterangan.slice(`Transfer ke ${target}`.length);
    });
    if (matches.length === 1) {
      outgoing.transferId = `legacy-${outgoing.id}`;
      matches[0].transferId = outgoing.transferId;
    }
  }
  const data: FinanceData = { version: 2, revision: 0, txns, allocations, tags: defaultTags.map(t => ({...t})), goals: [], contributions: [], bills: [], payments: [], assistantExamples: [] };
  const defaultAccount = allocations.find(a => !a.routineAmount&&!a.archived)?.id ?? allocations[0].id;
  for (const a of allocations.filter(a => validAmount(a.routineAmount))) {
    const history = txns.filter(t => t.alokasi === a.id && t.isRoutine && t.tipe === "keluar").sort((x,y) => x.tanggal.localeCompare(y.tanggal));
    const startDate = a.routineStartDate && isDate(a.routineStartDate) ? a.routineStartDate : history[0]?.tanggal ?? todayISO();
    const bill: Bill = { id: `legacy-${a.id}`, name: a.label, amount: a.routineAmount!, accountId: defaultAccount, tagId: "tagihan", startDate, nextDueDate: startDate, frequency: "monthly", status: "active" };
    for (const txn of history) {
      const id = `${bill.id}:${txn.tanggal}`;
      if (data.payments.some(p => p.id === id)) continue;
      txn.billPaymentId = id;
      data.payments.push({ id, billId: bill.id, dueDate: txn.tanggal, transactionId: txn.id, amount: txn.nominal, status: txn.dihapus ? "skipped" : "paid" });
      while (bill.nextDueDate <= txn.tanggal) bill.nextDueDate = nextDue(bill, bill.nextDueDate);
    }
    data.bills.push(bill);
    a.archived = true;
  }
  if (!allocations.some(a => !a.archived)) {
    let id = "cash";
    if (allocations.some(a => a.id === id)) id = "cash-main";
    allocations.push({ id, label: "Dompet" });
    data.bills.forEach(bill => { bill.accountId = id; });
  }
  return validateData(data);
}

export function loadData(): FinanceData {
  const current = localStorage.getItem(DATA_KEY);
  if (current) return validateData(JSON.parse(current));
  const txns = JSON.parse(localStorage.getItem("keuangan_txns_v1") ?? "[]");
  const allocations = JSON.parse(localStorage.getItem("keuangan_alokasi_v1") ?? "[]");
  return migrateLegacy(txns, allocations);
}

export function parseBackup(raw: unknown, fallback?: FinanceData): FinanceData {
  if (raw && typeof raw === "object" && "version" in raw) return validateData(raw);
  if (!raw || typeof raw !== "object" || (!("txns" in raw) && !("allocations" in raw))) {
    throw new Error("Backup tidak berisi transaksi atau alokasi.");
  }
  const txns="txns" in raw?raw.txns:fallback?.txns??[];
  const allocations="allocations" in raw?raw.allocations:fallback?.allocations??[];
  return migrateLegacy(txns,allocations);
}
