import { useEffect, useState } from "react";

export default function Dashboard({ onNavigate }) {
  const [summary, setSummary] = useState({
    totalJenis: 0,
    totalStok: 0,
    jumlahStokMenipis: 0,
    lowStockItems: [],
    masukHariIni: 0,
    keluarHariIni: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function fetchInitialSummary() {
      if (window.warehouseAPI?.getDashboardSummary) {
        const res = await window.warehouseAPI.getDashboardSummary();
        if (isMounted && res.success && res.data) {
          setSummary(res.data);
        }
      }
      if (isMounted) {
        setLoading(false);
      }
    }

    fetchInitialSummary();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleRefresh = async () => {
    setLoading(true);
    if (window.warehouseAPI?.getDashboardSummary) {
      const res = await window.warehouseAPI.getDashboardSummary();
      if (res.success && res.data) {
        setSummary(res.data);
      }
    }
    setLoading(false);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Beranda Operasional Gudang</h2>
          <p>
            Pilih jenis pencatatan barang atau periksa stok yang perlu ditambah.
          </p>
        </div>
        <button type="button" className="btn-sm" onClick={handleRefresh}>
          Muat Ulang Data
        </button>
      </div>

      {/* 4 Kartu Ringkasan Utama */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="label">Total Jenis Barang</div>
          <div className="value">{summary.totalJenis}</div>
        </div>
        <div className="stat-card">
          <div className="label">Total Unit di Gudang</div>
          <div className="value">{summary.totalStok}</div>
        </div>
        <div
          className={`stat-card ${summary.jumlahStokMenipis > 0 ? "warning" : ""}`}
        >
          <div className="label">Perlu Restok (Menipis)</div>
          <div className="value">{summary.jumlahStokMenipis} Item</div>
        </div>
        <div className="stat-card">
          <div className="label">Transaksi Hari Ini</div>
          <div className="value" style={{ fontSize: "22px" }}>
            +{summary.masukHariIni} Masuk / -{summary.keluarHariIni} Keluar
          </div>
        </div>
      </div>

      {/* 2 Tombol Besar untuk Aksi Harian Lapangan */}
      <div className="quick-actions">
        <button
          type="button"
          className="btn-action-large in"
          onClick={() => onNavigate("stock-in")}
        >
          + CATAT BARANG MASUK
        </button>

        <button
          type="button"
          className="btn-action-large out"
          onClick={() => onNavigate("stock-out")}
        >
          - CATAT BARANG KELUAR
        </button>
      </div>

      {/* Daftar Peringatan Stok Menipis */}
      <div className="panel">
        <div className="panel-title">Peringatan Barang Stok Menipis</div>

        {loading ? (
          <p style={{ color: "#64748B" }}>Memuat data dari database lokal...</p>
        ) : summary.lowStockItems.length === 0 ? (
          <p style={{ color: "#166534", fontWeight: 600 }}>
            Semua stok barang dalam kondisi aman (di atas batas minimum).
          </p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Kode Barang</th>
                <th>Nama Barang</th>
                <th>Lokasi Rak</th>
                <th>Sisa Stok</th>
                <th>Batas Minimum</th>
              </tr>
            </thead>
            <tbody>
              {summary.lowStockItems.map((item) => (
                <tr key={item.id}>
                  <td>
                    <strong>{item.sku}</strong>
                  </td>
                  <td>{item.nama_barang}</td>
                  <td>{item.kode_rak || "-"}</td>
                  <td>
                    <span className="badge-low">
                      {item.stok_saat_ini} {item.satuan}
                    </span>
                  </td>
                  <td>
                    {item.stok_minimum} {item.satuan}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
