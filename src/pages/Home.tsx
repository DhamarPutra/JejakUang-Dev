import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Legend,
} from "recharts";
import { useMemo, useState } from "react";
import { FiArrowDownLeft, FiArrowUpRight } from "react-icons/fi";
import { useStore } from "../storeContext";
import { pendingDueDates } from "../finance/metrics";
import { Link } from "react-router-dom";
import Money from "../components/Money";

export default function Home() {
  const store = useStore();
  const { txns, totals, prediksi, byAccount, allocations, bills } = store;
  const nextBill = bills.filter(b=>b.status==="active").sort((a,b)=>a.nextDueDate.localeCompare(b.nextDueDate))[0];
  const t = totals(); // aktual (tanpa planned)
  const tPred = prediksi(); // termasuk planned
  const perAcc = useMemo(() => byAccount(false), [byAccount]);

  // Toggle: tampilkan garis prediksi di grafik
  const [showPredLine, setShowPredLine] = useState(true);

  // Susun data harian: gabungkan tanggal dari transaksi aktual & planned
  const data = useMemo(() => {
    const actualMap = new Map<string, { masuk: number; keluar: number }>();
    const plannedMap = new Map<string, { masuk: number; keluar: number }>();

    txns
      .filter((x) => !x.dihapus && !x.transferId)
      .forEach((t) => {
        const m = t.isPlanned ? plannedMap : actualMap;
        const cur = m.get(t.tanggal) || { masuk: 0, keluar: 0 };
        if (t.tipe === "masuk") cur.masuk += t.nominal;
        else cur.keluar += t.nominal;
        m.set(t.tanggal, cur);
      });
    for (const bill of bills) {
      for (const date of pendingDueDates(bill)) {
        const planned = plannedMap.get(date) ?? { masuk: 0, keluar: 0 };
        planned.keluar += bill.amount;
        plannedMap.set(date,planned);
      }
    }

    // ambil union semua tanggal
    const dates = new Set<string>([
      ...Array.from(actualMap.keys()),
      ...Array.from(plannedMap.keys()),
    ]);
    const arrDates = Array.from(dates).sort((a, b) => a.localeCompare(b));

    // kumulatif
    let accMasuk = 0;
    let accKeluar = 0;
    let accPlannedMasuk = 0;
    let accPlannedKeluar = 0;

    return arrDates.map((tanggal) => {
      const a = actualMap.get(tanggal) || { masuk: 0, keluar: 0 };
      const p = plannedMap.get(tanggal) || { masuk: 0, keluar: 0 };

      accMasuk += a.masuk;
      accKeluar += a.keluar;

      accPlannedMasuk += p.masuk;
      accPlannedKeluar += p.keluar;

      const sisa = accMasuk - accKeluar; // aktual
      const sisaPred = sisa + (accPlannedMasuk - accPlannedKeluar); // prediksi

      return {
        tanggal,
        masuk: a.masuk,
        keluar: a.keluar,
        sisa,
        sisaPred,
      };
    });
  }, [txns,bills]);

  return (
    <div className="container">
      <div className="grid">
        <section className="balance-card" aria-label="Saldo">
          <div className="balance-label">Saldo aktual</div>
          <Money value={t.sisa} className="actual-balance" />
          <div className="predicted-balance">
            <span className="balance-label">Saldo prediksi</span>
            <Money value={tPred.sisa} />
          </div>
          <div className="predicted-balance">
            <span className="balance-label">Saldo tersedia setelah target</span>
            <Money value={t.sisa - store.reserved} />
          </div>
        </section>

        <div className="summary-grid">
          <div className="card">
            <div className="summary-label">
              <FiArrowDownLeft color="var(--success)" size={17} aria-hidden="true" />
              Pemasukan
            </div>
            <Money value={t.masuk} />
          </div>
          <div className="card">
            <div className="summary-label">
              <FiArrowUpRight color="var(--danger)" size={17} aria-hidden="true" />
              Pengeluaran
            </div>
            <Money value={t.keluar} />
          </div>
        </div>

        <div className="card">
          <h2 className="section-title">Alokasi</h2>
          <div className="grid">
            {allocations
              .filter((item) => !item.archived)
              .map((item) => {
              return (
                <div
                  key={item.id}
                  className="row"
                  style={{ justifyContent: "space-between" }}
                >
                  <span className="muted" style={{ textTransform: "capitalize" }}>
                    {item.label}
                  </span>
                  <Money value={perAcc[item.id]?.sisa || 0} />
                </div>
              );
            })}
          </div>
          </div>

        <section className="card form-stack">
          <h2 className="section-title">Rencana keuangan</h2>
          <div className="list-row"><span>{store.goals.filter(g=>g.status==="active").length} target aktif</span><Link to="/JejakUang/rencana/goals">Kelola</Link></div>
          <div className="list-row"><span>{nextBill?`${nextBill.name} · ${nextBill.nextDueDate}`:"Belum ada tagihan"}</span><Link to="/JejakUang/rencana/bills">Tagihan</Link></div>
          <Link className="compact-button filled" to="/JejakUang/insight">Financial Intelligence</Link>
        </section>
        <div className="card">
          <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
            <h2 className="section-title" style={{ margin: 0 }}>Grafik Keuangan</h2>
            <div className="row" style={{ gap: 8 }}>
              <label
                className="pill"
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={showPredLine}
                  onChange={(e) => setShowPredLine(e.target.checked)}
                  style={{ width: 16, height: 16, accentColor: "var(--primary)" }}
                />
                Tampilkan Prediksi
              </label>
            </div>
          </div>

          {data.length === 0 ? (
            <div className="chart-empty">Grafik akan muncul setelah ada transaksi.</div>
          ) : (
          <div style={{ width: "100%", height: 280, marginTop: 16 }}>
            <ResponsiveContainer>
              <LineChart
                data={data}
                margin={{ left: 8, right: 16, top: 8, bottom: 8 }}
              >
                <XAxis
                  dataKey="tanggal"
                  hide={false}
                  tick={{ fill: "var(--muted)", fontSize: 12 }}
                />
                <YAxis
                  tickFormatter={(v) => v.toLocaleString("id-ID")}
                  tick={{ fill: "var(--muted)", fontSize: 12 }}
                />
                <Tooltip
                  formatter={(v: number) => v.toLocaleString("id-ID")}
                  contentStyle={{
                    background: "var(--card)",
                    border: "1px solid var(--border)",
                  }}
                  labelStyle={{ color: "var(--muted)" }}
                />
                <Legend wrapperStyle={{ color: "var(--muted)" }} />
                <Line
                  type="monotone"
                  dataKey="masuk"
                  stroke="var(--success)"
                  name="Masuk"
                  dot={false}
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="keluar"
                  stroke="var(--danger)"
                  name="Keluar"
                  dot={false}
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="sisa"
                  stroke="var(--accent)"
                  name="Sisa"
                  dot={false}
                  strokeWidth={2}
                />
                {showPredLine && (
                  <Line
                    type="monotone"
                    dataKey="sisaPred"
                    stroke="var(--warning)"
                    name="Sisa (Prediksi)"
                    dot={false}
                    strokeWidth={2}
                    strokeDasharray="6 4"
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
          )}
        </div>
      </div>
    </div>
  );
}
