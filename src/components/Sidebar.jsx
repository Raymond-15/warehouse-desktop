const MENU_ITEMS = [
  { id: "dashboard", label: "Beranda" },
  { id: "stock-in", label: "Barang Masuk (+)" },
  { id: "stock-out", label: "Barang Keluar (-)" },
  { id: "items", label: "Daftar Stok Barang" },
  { id: "master-data", label: "Kategori & Lokasi Rak" },
  { id: "history", label: "Riwayat Transaksi" },
  { id: "settings", label: "Backup & Pengaturan" },
];

export default function Sidebar({
  activePage,
  onNavigate,
  isOnline,
  appVersion,
}) {
  const handleQuit = () => {
    if (window.warehouseAPI?.quitApp) {
      window.warehouseAPI.quitApp();
    } else {
      window.close();
    }
  };

  return (
    <aside className="sidebar">
      <div>
        <div className="sidebar-brand">
          <h1>GUDANG KITA</h1>
          <span>Sistem Stok Offline</span>
        </div>

        <nav className="nav-list">
          {MENU_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-btn ${activePage === item.id ? "active" : ""}`}
              onClick={() => onNavigate(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </div>

      <div className="sidebar-footer">
        <div className="status-box">
          <div className="status-indicator">
            <span className={`dot ${isOnline ? "online" : "offline"}`} />
            <span>{isOnline ? "Online (Siap Update)" : "Mode Offline"}</span>
          </div>
          <div style={{ color: "#94A3B8", fontSize: "12px" }}>
            Data tersimpan di komputer • v{appVersion || "1.0.0"}
          </div>
        </div>

        <button type="button" className="btn-quit" onClick={handleQuit}>
          Keluar Aplikasi
        </button>
      </div>
    </aside>
  );
}
