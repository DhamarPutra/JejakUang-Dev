import { test } from "node:test";
import assert from "node:assert/strict";
import { migrateLegacy, nextDue, parseBackup, validateData } from "../src/finance/data";
import { actualTransactions, goalBalance, monthlyHistory, reservedFunds, totalsFor, tagTotals } from "../src/finance/metrics";
import { analyzeFinance, answerQuestion, intents } from "../src/finance/intelligence";
import { classify, ewma, linearRegression, mad, median } from "../src/finance/models";
import type { FinanceData, Txn } from "../src/types";

function record(id:string,tanggal:string,tipe:Txn["tipe"],nominal:number,fields:Partial<Txn>={}):Txn{
  return {id,tanggal,tipe,nominal,alokasi:"cash",dihapus:false,isPlanned:false,tagId:"lainnya",...fields};
}

test("legacy routine date anchors to first recorded transaction and preserves payments",()=>{
  const d=migrateLegacy([
    record("r1","2025-01-23","keluar",100000,{alokasi:"net",isRoutine:true}),
    record("r2","2025-02-23","keluar",100000,{alokasi:"net",isRoutine:true}),
  ],[{id:"cash",label:"Dompet"},{id:"net",label:"Internet",routineAmount:100000}]);
  assert.equal(d.bills[0].startDate,"2025-01-23");
  assert.equal(d.bills[0].nextDueDate,"2025-03-23");
  assert.equal(d.payments.length,2);
  assert.equal(d.txns.length,2);
  assert.equal(d.bills[0].accountId,"cash");
});
test("monthly and annual schedules retain original anchor",()=>{
  const monthly={frequency:"monthly" as const,startDate:"2024-01-31"};
  assert.equal(nextDue(monthly,"2024-01-31"),"2024-02-29");
  assert.equal(nextDue(monthly,"2024-02-29"),"2024-03-31");
  const annual={frequency:"yearly" as const,startDate:"2024-02-29"};
  assert.equal(nextDue(annual,"2024-02-29"),"2025-02-28");
  assert.equal(nextDue(annual,"2027-02-28"),"2028-02-29");
});
test("old transfer pairs are recognized and excluded from analytics",()=>{
  const data=migrateLegacy([
    record("in","2025-02-01","masuk",500000,{alokasi:"bank",keterangan:"Terima dari Dompet: savings"}),
    record("out","2025-02-01","keluar",500000,{keterangan:"Transfer ke Bank: savings"}),
    record("salary","2025-02-01","masuk",1000000),
  ],[{id:"cash",label:"Dompet"},{id:"bank",label:"Bank"}]);
  assert.equal(data.txns[0].transferId,data.txns[1].transferId);
  assert.deepEqual(totalsFor(data.txns),{masuk:1000000,keluar:0,sisa:1000000});
});
test("goals reserve funds without creating fictitious expenses",()=>{
  const data=migrateLegacy();
  data.txns.push(record("income","2026-05-01","masuk",1000000));
  data.goals.push({id:"pc",name:"Upgrade Mini PC",targetAmount:700000,accountId:"cash",status:"active"});
  data.contributions.push({id:"c1",goalId:"pc",amount:250000,type:"deposit",date:"2026-05-02"});
  assert.equal(goalBalance(data,"pc"),250000);
  assert.equal(reservedFunds(data),250000);
  assert.equal(totalsFor(data.txns).sisa,1000000);
});
test("backup validation rejects malformed amounts and duplicate bill periods",()=>{
  const data=migrateLegacy();
  const bad:FinanceData={...data,txns:[record("x","2026-01-01","keluar",-1)]};
  assert.throws(()=>validateData(bad));
  const bill={id:"b1",name:"Internet",amount:10000,accountId:"cash",tagId:"tagihan",startDate:"2026-01-01",nextDueDate:"2026-02-01",frequency:"monthly" as const,status:"active" as const};
  const payment={id:"p1",billId:bill.id,dueDate:"2026-01-01",amount:10000,status:"skipped" as const};
  assert.throws(()=>validateData({...data,bills:[bill],payments:[payment,{...payment,id:"p2"}]}));
  assert.deepEqual(parseBackup(JSON.parse(JSON.stringify(data))),data);
});
test("standalone models compute reproducible forecasts and statistics",()=>{
  assert.equal(median([4,2,8,10]),6);
  assert.equal(mad([10,10,11,12,50]),1);
  assert.equal(ewma([100,200],0.5),150);
  assert.equal(linearRegression([100,200,300])?.slope,100);
});
function sample(){
  const data=migrateLegacy();
  for(let i=1;i<=4;i++){
    const month=`2026-0${i}`;
    data.txns.push(record(`income${i}`,`${month}-01`,"masuk",1000000),record(`spend${i}`,`${month}-02`,"keluar",100000*i,{tagId:"makanan"}));
  }
  data.txns.push(record("planned","2026-05-02","keluar",50000,{isPlanned:true,tagId:"makanan"}));
  data.txns.push(record("one-off","2026-04-04","keluar",1000000,{isOneOff:true,tagId:"hobi"}));
  data.txns.push(record("may","2026-05-01","keluar",25000,{tagId:"makanan"}));
  data.txns.push(record("may-income","2026-05-01","masuk",1000000));
  return data;
}
test("health and lifestyle use actual transactions and complete months",()=>{
  const d=sample(),result=analyzeFinance(d,"2026-05-10");
  assert.equal(monthlyHistory(d,"2026-05-10").length,4);
  assert.equal(result.historyMonths,4);
  assert.equal(result.lifestyle?.signal,true);
  assert.equal(result.lifestyle?.spendingGrowth,100);
  assert.ok(result.score!==null&&result.score>=0&&result.score<=100);
  assert.equal(tagTotals(d,actualTransactions(d).filter(t=>t.tanggal.startsWith("2026-05")))[0].amount,25000);
});
test("held-out Indonesian questions classify and calculate from local data",()=>{
  const d=sample();
  const examples=intents.flatMap(intent=>intent.questions.map(question=>({question,intent:intent.id})));
  const cases=[["berapa total biaya makanan selama bulan ini","spending"],["total penghasilan bulan ini","income"],["berapa sisa saldo dompet","balance"],["kapan tagihan internet harus dibayar","bills"],["tabungan target masih kurang berapa","goal"],["jelaskan kesehatan finansial saya","health"],["tren pengeluaran dibanding sebelumnya","trend"],["transaksi di luar kebiasaan","anomaly"]];
  for(const [question,expected] of cases)assert.equal(classify(question,examples).intent,expected,question);
  assert.match(answerQuestion(d,"berapa total biaya makanan selama bulan ini","2026-05-10").text,/25\.000/);
  assert.equal(answerQuestion(d,"ceritakan sejarah planet mars","2026-05-10").intent,null);
});
