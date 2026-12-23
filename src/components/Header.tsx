import { useState } from "react";
import { FaEyeSlash, FaEye, FaRegCommentDots, FaTimes, FaPaperPlane, FaExchangeAlt } from "react-icons/fa";
import Swal from "sweetalert2";
import ImportExportModal from "./ImportExportModal";
import { useMoneyVisibility } from "./moneyVisibility";
import { sendFeedbackToTelegram } from "../utils/telegram";

export default function Header() {
  const { show, toggle } = useMoneyVisibility();

  // Feedback State
  const [showFeedback, setShowFeedback] = useState(false);
  const [fbType, setFbType] = useState("Saran"); // Kritik | Saran
  const [fbMessage, setFbMessage] = useState("");

  const [isSending, setIsSending] = useState(false);

  // Import/Export State
  const [showImportExport, setShowImportExport] = useState(false);

  const handleSendFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbMessage.trim()) return;

    setIsSending(true);
    const success = await sendFeedbackToTelegram(fbType, fbMessage);
    setIsSending(false);

    if (success) {
      Swal.fire({
          icon: "success",
          title: "Terima Kasih!",
          text: "Pesan Anda telah terkirim.",
          timer: 2000,
          showConfirmButton: false,
      });
      setFbMessage("");
      setShowFeedback(false);
    } else {
        Swal.fire({
            icon: "error",
            title: "Gagal",
            text: "Gagal mengirim pesan. Coba lagi nanti.",
        });
    }
  };

  const iconButtonStyle: React.CSSProperties = {
    width: 36,
    height: 36,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "12px", // Lebih rounded
    border: "1px solid var(--border)",
    background: "var(--card)",
    color: "var(--text)",
    cursor: "pointer",
    transition: "all 0.2s ease",
    fontSize: "14px",
  };

  return (
    <>
      <header
        className="header"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          padding: "12px 16px",
          borderBottom: "1px solid var(--border)",
          background: "var(--card)",
          position: "sticky",
          top: 0,
          zIndex: 50,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <img
            src="./icons/icon192.png"
            alt="Logo"
            style={{ width: 32, height: 32, borderRadius: 8 }}
          />
          <h1
            style={{
              fontSize: 18,
              fontWeight: 700,
              margin: 0,
              color: "var(--text)",
              letterSpacing: "-0.5px",
            }}
          >
            Jejak Uang
          </h1>
        </div>
        
        <div style={{ display: "flex", gap: 8 }}>
            {/* Import/Export Button */}
            <button
                type="button"
                onClick={() => setShowImportExport(true)}
                title="Impor / Ekspor Data"
                aria-label="Impor / Ekspor Data"
                aria-expanded={showImportExport}
                style={{
                  ...iconButtonStyle,
                  background: showImportExport ? "var(--primary-tint)" : iconButtonStyle.background,
                  color: showImportExport ? "var(--accent)" : "var(--muted)",
                }}
            >
                <FaExchangeAlt />
            </button>

            {/* Feedback Button */}
            <button
                type="button"
                onClick={() => setShowFeedback(true)}
                aria-label="Kirim masukan"
                aria-expanded={showFeedback}
                style={{
                  ...iconButtonStyle,
                  background: showFeedback ? "var(--primary-tint)" : iconButtonStyle.background,
                  color: showFeedback ? "var(--accent)" : "var(--muted)",
                }}
            >
                <FaRegCommentDots />
            </button>

            {/* Eye Button */}
            <button
                type="button"
                onClick={toggle}
                aria-label={show ? "Sembunyikan saldo" : "Tampilkan saldo"}
                style={{
                    ...iconButtonStyle,
                     color: show ? "var(--accent)" : "var(--muted)",
                     background: show ? "var(--primary-tint)" : iconButtonStyle.background,
                }}
            >
                {show ? <FaEye /> : <FaEyeSlash />}
            </button>
        </div>
      </header>

      {/* Feedback Modal */}
      {showFeedback && (
        <div
            style={{
                position: "fixed",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                background: "rgba(0,0,0,0.6)",
                zIndex: 100,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: 16,
                backdropFilter: "blur(4px)",
            }}
            onClick={() => setShowFeedback(false)}
        >
            <div
                className="card"
                onClick={(e) => e.stopPropagation()}
                style={{
                    width: "100%",
                    maxWidth: "400px",
                    animation: "fadeIn 0.2s ease-out",
                    border: "1px solid var(--border)",
                    boxShadow: "0 10px 40px rgba(0,0,0,0.5)",
                }}
            >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                    <h3 style={{ margin: 0 }}>Kirim Masukan</h3>
                    <button 
                        onClick={() => setShowFeedback(false)}
                        aria-label="Tutup masukan"
                        style={{ background: "none", border: "none", color: "var(--muted)", cursor: "pointer", fontSize: 16 }}
                    >
                        <FaTimes />
                    </button>
                </div>
                
                <form onSubmit={handleSendFeedback} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    <div className="field">
                        <label>Tipe Masukan</label>
                        <select 
                            value={fbType} 
                            onChange={(e) => setFbType(e.target.value)}
                            style={{ width: "100%" }}
                        >
                            <option value="Saran">Saran</option>
                            <option value="Kritik">Kritik</option>
                        </select>
                    </div>
                    
                    <div className="field">
                        <label>Pesan</label>
                        <textarea
                            rows={4}
                            placeholder="Tulis kritik atau saran Anda di sini..."
                            value={fbMessage}
                            onChange={(e) => setFbMessage(e.target.value)}
                            style={{ resize: "vertical" }}
                            disabled={isSending}
                        />
                    </div>

                    <button 
                        className="primary" 
                        type="submit" 
                        disabled={!fbMessage.trim() || isSending}
                        style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}
                    >
                        {isSending ? (
                            "Mengirim..." 
                        ) : (
                            <>
                                <FaPaperPlane size={12} /> Kirim
                            </>
                        )}
                    </button>
                </form>
            </div>
        </div>
      )}
      
      {/* Import/Export Modal */}
      {showImportExport && (
        <ImportExportModal onClose={() => setShowImportExport(false)} />
      )}
    </>
  );
}
