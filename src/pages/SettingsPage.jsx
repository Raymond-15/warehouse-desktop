import { useEffect, useState } from "react";

export default function SettingsPage({ isOnline, updateState }) {
  const [appInfo, setAppInfo] = useState({
    version: "1.0.0",
    platform: "-",
    userDataPath: "-",
  });
  const [backupFeedback, setBackupFeedback] = useState(null);
  const [updateFeedback, setUpdateFeedback] = useState("");
  const [busyBackup, setBusyBackup] = useState(false);
  const [busyCheck, setBusyCheck] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function loadSystemInfo() {
      if (window.warehouseAPI?.getAppInfo) {
        const res = await window.warehouseAPI.getAppInfo();
        if (isMounted && res.success && res.data) {
          setAppInfo(res.data);
        }
      }
    }

    loadSystemInfo();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleBackupDatabase = async () => {
    if (!window.warehouseAPI?.backupDatabase) return;
    setBusyBackup(true);
    setBackupFeedback(null);

    const res = await window.warehouseAPI.backupDatabase(true);
    setBusyBackup(false);

    if (!res.success) {
      setBackupFeedback({ type: "error", text: res.error });
    } else if (!res.data?.canceled) {
      setBackupFeedback({
        type: "success",
        text: `Berhasil! File cadangan database disimpan di: ${res.data.savedPath}`,
      });
    }
  };

  const handleCheckUpdate = async () => {
    if (!window.warehouseAPI?.checkForUpdates) return;
    setBusyCheck(true);
    setUpdateFeedback("Memeriksa ketersediaan pembaruan fitur...");

    const res = await window.warehouseAPI.checkForUpdates();
    setBusyCheck(false);

    if (!res.success) {
      setUpdateFeedback(res.error);
    } else if (res.data?.message) {
      setUpdateFeedback(res.data.message);
    } else {
      setUpdateFeedback("Pengecekan selesai.");
    }
  };

  return (
    <div style={{ maxWidth: "820px" }}>
      <div className="page-header">
        <div>
          <h2>Backup Data & Pembaruan Aplikasi</h2>
          <p>
            Amankan data stok gudang secara berkala dan kelola pembaruan fitur.
          </p>
        </div>
      </div>

      {/* Kartu 1: Backup Database Lokal */}
      <div className="panel" style={{ marginBottom: "20px" }}>
        <h3 className="panel-title">1. Cadangkan Data Gudang (Backup)</h3>
        <p style={{ color: "#475569", marginBottom: "16px" }}>
          Simpan salinan file database (<code>.db</code>) ke flashdisk atau
          folder cadangan agar data stok tetap aman jika komputer mengalami
          kerusakan.
        </p>

        {backupFeedback && (
          <div className={`alert-box ${backupFeedback.type}`}>
            {backupFeedback.text}
          </div>
        )}

        <button
          type="button"
          className="btn-primary-lg"
          onClick={handleBackupDatabase}
          disabled={busyBackup}
        >
          {busyBackup
            ? "Menyalin Database..."
            : "Pilih Folder & Cadangkan Database Sekarang"}
        </button>

        <div style={{ marginTop: "14px", fontSize: "13px", color: "#64748B" }}>
          Lokasi penyimpanan database aktif: <code>{appInfo.userDataPath}</code>
        </div>
      </div>

      {/* Kartu 2: Status Offline/Online & Pembaruan Fitur */}
      <div className="panel">
        <h3 className="panel-title">2. Pembaruan Fitur Aplikasi</h3>
        <p style={{ color: "#475569", marginBottom: "16px" }}>
          Aplikasi bekerja 100% offline. Hubungkan komputer ke internet hanya
          saat ingin memeriksa dan memasang pembaruan fitur terbaru.
        </p>

        <div
          style={{
            backgroundColor: "#F8FAFC",
            border: "1px solid #CBD5E1",
            borderRadius: "10px",
            padding: "14px 16px",
            marginBottom: "16px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div>
            <div>
              <strong>Versi Aplikasi Terpasang:</strong> v{appInfo.version}
            </div>
            <div style={{ fontSize: "14px", color: "#475569" }}>
              Status Koneksi Saat Ini:{" "}
              <strong style={{ color: isOnline ? "#166534" : "#92400E" }}>
                {isOnline ? "Online (Terhubung Internet)" : "Offline (Lokal)"}
              </strong>
            </div>
          </div>

          <button
            type="button"
            className="btn-secondary"
            onClick={handleCheckUpdate}
            disabled={busyCheck || !isOnline}
          >
            {busyCheck ? "Memeriksa..." : "Cek Pembaruan Fitur"}
          </button>
        </div>

        {updateFeedback && (
          <div style={{ fontSize: "14px", fontWeight: 600, color: "#1E3A8A" }}>
            {updateFeedback}
          </div>
        )}

        {updateState?.status === "not-available" && (
          <div
            style={{
              fontSize: "14px",
              fontWeight: 600,
              color: "#166534",
              marginTop: "6px",
            }}
          >
            Aplikasi sudah menggunakan versi terbaru.
          </div>
        )}
      </div>
    </div>
  );
}
