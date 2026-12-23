export type TxType = "masuk" | "keluar" | "alokasi";
export type Alokasi = string;

export interface AllocationItem {
  id: string;
  label: string;
  routineAmount?: number;
  archived?: boolean;
  routineStartDate?: string;
}

export interface Txn {
  id: string;
  tanggal: string;
  tipe: TxType;
  nominal: number;
  keterangan?: string;
  dihapus: boolean;
  isPlanned: boolean;
  alokasi: Alokasi;
  isRoutine?: boolean;
  tagId?: string;
  transferId?: string;
  billPaymentId?: string;
  isOneOff?: boolean;
}

export interface Tag {
  id: string;
  name: string;
  color: string;
  archived: boolean;
}

export interface Goal {
  id: string;
  name: string;
  targetAmount: number;
  targetDate?: string;
  accountId: string;
  status: "active" | "completed" | "archived";
}

export interface GoalContribution {
  id: string;
  goalId: string;
  amount: number;
  type: "deposit" | "withdraw";
  date: string;
}

export interface Bill {
  id: string;
  name: string;
  amount: number;
  accountId: string;
  tagId: string;
  startDate: string;
  nextDueDate: string;
  frequency: "monthly" | "yearly";
  status: "active" | "paused" | "archived";
}

export interface BillPayment {
  id: string;
  billId: string;
  dueDate: string;
  transactionId?: string;
  status: "paid" | "skipped";
  amount: number;
}

export interface AssistantExample {
  question: string;
  intent: string;
}

export interface FinanceData {
  version: 2;
  revision: number;
  txns: Txn[];
  allocations: AllocationItem[];
  tags: Tag[];
  goals: Goal[];
  contributions: GoalContribution[];
  bills: Bill[];
  payments: BillPayment[];
  assistantExamples: AssistantExample[];
}
