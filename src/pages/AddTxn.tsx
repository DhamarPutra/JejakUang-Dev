import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useStore } from "../storeContext";
import { makeId, OTHER_TAG } from "../finance/data";
import { formatRupiahInput, idr, parseRupiahInput, todayISO } from "../utils/format";
import type { Txn, TxType } from "../types";
import Swal from "sweetalert2";

export default function AddTxn() {
  const { id } = useParams();
  return <TransactionForm key={id ?? "new"} id={id} />;
}

function TransactionForm({id}: {id?: string}) {
  const store = useStore();
  const navigate = useNavigate();
  const selected = store.txns.find(t => t.id === id);
  const pair = selected?.transferId ? store.txns.filter(t => t.transferId === selected.transferId) : [];
  const accounts = store.allocations.filter(a => !a.archived || a.id === selected?.alokasi || pair.some(t => t.alokasi === a.id));
  const defaultAccount = store.allocations.find(a => a.id === "cash" && !a.archived)?.id ?? store.allocations.find(a => !a.archived)?.id ?? "";
  const [tanggal,setTanggal] = useState(selected?.tanggal ?? todayISO());
  const [tipe,setTipe] = useState<TxType>(selected?.transferId ? "alokasi" : selected?.tipe ?? "masuk");
  const [alokasi,setAlokasi] = useState(selected?.alokasi ?? defaultAccount);
  const [dari,setDari] = useState(pair.find(t => t.tipe === "keluar")?.alokasi ?? "");
  const [ke,setKe] = useState(pair.find(t => t.tipe === "masuk")?.alokasi ?? "");
  const [nominal,setNominal] = useState(selected ? String(selected.nominal) : "");
  const [keterangan,setKeterangan] = useState(selected?.keterangan ?? "");
  const [planned,setPlanned] = useState(selected?.isPlanned ?? false);
  const [tag,setTag] = useState(selected?.tagId ?? OTHER_TAG);
  const [oneOff,setOneOff] = useState(selected?.isOneOff ?? false);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const amount = parseRupiahInput(nominal);
  const source = tipe === "alokasi" ? dari : alokasi;
  const previousOut = (pair.length ? pair : selected ? [selected] : []).find(t => !t.isPlanned && !t.dihapus && t.tipe === "keluar" && t.alokasi === source)?.nominal ?? 0;
  const limit = store.availableAccount(source)+previousOut;
  const over = tipe !== "masuk" && amount > limit;
  const billPayment = !!selected?.billPaymentId;
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!amount || !tanggal || !source || (tipe === "alokasi" && (!ke || ke === dari))) {setError("Lengkapi transaksi dan pilih akun yang berbeda untuk transfer.");return;}
    setBusy(true);setError("");
    try {
      const base = {tanggal,nominal:amount,keterangan:keterangan.trim() || undefined,dihapus:false,isPlanned:planned,tagId:tag,isOneOff:tipe==="keluar"&&oneOff};
      let items: Txn[];
      if (tipe === "alokasi") {
        const transferId = selected?.transferId ?? makeId();
        items = [
          {...base,id:makeId(),tipe:"keluar",alokasi:dari,transferId},
          {...base,id:makeId(),tipe:"masuk",alokasi:ke,transferId},
        ];
      } else items = [{...base,id:makeId(),tipe,alokasi}];
      await store.saveTransaction(items,id);
      setTanggal(todayISO());setTipe("masuk");setAlokasi(defaultAccount);setDari("");setKe("");setNominal("");setKeterangan("");setPlanned(false);setTag(OTHER_TAG);setOneOff(false);
      if(id)navigate("/JejakUang/laporan");
      void Swal.fire({icon:"success",title:"Berhasil",text:id?"Transaksi diperbarui":"Transaksi ditambahkan",timer:1200,showConfirmButton:false});
    } catch(e){setError(e instanceof Error ? e.message : "Penyimpanan gagal.");}
    finally{setBusy(false);}
  }
  if (id && (!selected || selected.dihapus)) return <div className="container"><p>Transaksi tidak tersedia.</p><button className="secondary" onClick={()=>navigate("/JejakUang/laporan")}>Kembali ke laporan</button></div>;
  return <div className="container">
    <form className="card form-card form-stack" onSubmit={submit}>
      <h2 className="section-title">{id?"Edit transaksi":"Tambah transaksi"}</h2>
      <div className="field-row-2">
        <label>Tanggal<input type="date" required value={tanggal} max={planned ? undefined : todayISO()} onChange={e=>setTanggal(e.target.value)}/></label>
        <label>Tipe<select value={tipe} disabled={billPayment || !!selected?.transferId} onChange={e=>setTipe(e.target.value as TxType)}>
          <option value="masuk">Masuk</option><option value="keluar">Keluar</option><option value="alokasi">Transfer alokasi</option>
        </select></label>
      </div>
      <label>Nominal<input inputMode="numeric" required placeholder="Rp 0" value={nominal ? formatRupiahInput(amount) : ""} onChange={e=>setNominal(e.target.value)} /></label>
      {over && !planned && <p className="error-text">Saldo tersedia {idr.format(Math.max(0,limit))}.</p>}
      {tipe === "alokasi" ? <div className="field-row-2">
        <label>Dari<select required value={dari} onChange={e=>setDari(e.target.value)}><option value="">Pilih akun</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.label}</option>)}</select></label>
        <label>Ke<select required value={ke} onChange={e=>setKe(e.target.value)}><option value="">Pilih akun</option>{accounts.filter(a=>a.id!==dari).map(a=><option key={a.id} value={a.id}>{a.label}</option>)}</select></label>
      </div> : <>
        <label>Alokasi<select required value={alokasi} onChange={e=>setAlokasi(e.target.value)}>{accounts.map(a=><option key={a.id} value={a.id}>{a.label}</option>)}</select></label>
        <label>Tag<select value={tag} onChange={e=>setTag(e.target.value)}>{store.tags.filter(t=>!t.archived||t.id===tag).map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
      </>}
      <label>Keterangan<textarea rows={3} placeholder="Catatan (opsional)" value={keterangan} onChange={e=>setKeterangan(e.target.value)}/></label>
      {tipe==="keluar"&&!billPayment&&<label className="checkbox-label"><input type="checkbox" checked={oneOff} onChange={e=>setOneOff(e.target.checked)}/> Pengeluaran sekali waktu</label>}
      <label className="checkbox-label"><input type="checkbox" checked={planned} disabled={billPayment} onChange={e=>{setPlanned(e.target.checked);if(!e.target.checked&&tanggal>todayISO())setTanggal(todayISO());}}/> Akan datang</label>
      {error && <p className="error-text" role="alert">{error}</p>}
      <button className="primary" type="submit" disabled={busy||!amount||(over&&!planned)}>{busy?"Menyimpan…":id?"Simpan perubahan":"Simpan transaksi"}</button>
      {id && <button className="secondary" type="button" onClick={()=>navigate("/JejakUang/laporan")}>Batal</button>}
    </form>
  </div>;
}
