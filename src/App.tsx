import { Suspense, lazy } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import BottomNav from "./components/BottomNav";
import { Provider } from "./store";
import { useStore } from "./storeContext";
import Header from "./components/Header";

// Lazy load pages
const Home = lazy(() => import("./pages/Home"));
const Report = lazy(() => import("./pages/Report"));
const AddTxn = lazy(() => import("./pages/AddTxn"));
const Settings = lazy(() => import("./pages/Settings"));
const Plan = lazy(() => import("./pages/Plan"));
const Insight = lazy(() => import("./pages/Insight"));

function StorageNotice(){
  const {storageError}=useStore();
  return storageError?<div className="container"><p className="card danger" role="alert">Data lokal tidak dapat dibaca. Gunakan impor backup untuk memulihkan data. {storageError}</p></div>:null;
}

export default function App() {
  return (
    <Provider>
      <BrowserRouter>
      <Header/>
        <StorageNotice/>
        <Suspense fallback={
            <div style={{ display: "flex", justifyContent: "center", padding: 20, color: "var(--muted)" }}>
                Memuat...
            </div>
        }>
            <Routes>
            <Route path="JejakUang/" element={<Home />} />
            <Route path="JejakUang/laporan" element={<Report />} />
            <Route path="JejakUang/tambah" element={<AddTxn />} />
            <Route path="JejakUang/tambah/:id" element={<AddTxn />} />
            <Route path="JejakUang/settings" element={<Settings />} />
            <Route path="JejakUang/rencana" element={<Plan />} />
            <Route path="JejakUang/rencana/:tab" element={<Plan />} />
            <Route path="JejakUang/insight" element={<Insight />} />
            </Routes>
        </Suspense>
        <BottomNav />
      </BrowserRouter>
    </Provider>
  );
}
