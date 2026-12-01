import { useEffect, useState } from "react";

export default function HistoryPage() {
  const [movements, setMovements] = useState([]);
  const [filterTipe, setFilterTipe] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function loadHistory() {
      if (window.warehouseAPI?.getMovements) {
        const res = await window.warehouseAPI.getMovements({
          limit: 150,
          tipe: filterTipe,
        });
        if (isMounted && res.success) {
          setMovements(res.data);
        }
      }
      if (isMounted) {
        setLoading(false);
      }
    }

    loadHistory();
    return () => {
      isMounted = false;
    };
  }, [filterTipe]);

  const handleFilterChange = (newTipe) => {
    setLoading(true);
    setFilterTipe(newTipe);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Riwayat Keluar-Masuk Barang</h2>
          <p>
            Catatan lengkap setiap perubahan stok yang tersimpan di database.
          </p>
        </div>

        {/* Tombol Filter Cepat */}
        <div style={{ display: "flex", gap: "8px" }}>
          <button
            type="button"
            className={filterTipe === "" ? "btn-primary-lg" : "btn-secondary"}
            style={{ minHeight: "42px", padding: "8px 16px" }}
            onClick={() => handleFilterChange("")}
          >
            Semua
          </button>
          <button
            type="button"
            className={filterTipe === "IN" ? "btn-primary-lg" : "btn-secondary"}
            style={{
              minHeight: "42px",
              padding: "8px 16px",
              backgroundColor: filterTipe === "IN" ? "#16A34A" : undefined,
            }}
            onClick={() => handleFilterChange("IN")}
          >
            Barang Masuk (+)
          </button>
          <button
            type="button"
            className={
              filterTipe === "OUT" ? "btn-primary-lg" : "btn-secondary"
            }
            style={{
              minHeight: "42px",
              padding: "8px 16px",
              backgroundColor: filterTipe === "OUT" ? "#DC2626" : undefined,
            }}
            onClick={() => handleFilterChange("OUT")}
          >
            Barang Keluar (-)
          </button>
        </div>
      </div>

      <div className="panel">
        {loading ? (
          <p style={{ color: "#64748B" }}>Memuat riwayat transaksi...</p>
        ) : movements.length === 0 ? (
          <p style={{ color: "#64748B" }}>
            Belum ada catatan transaksi pada filter ini.
          </p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Jenis</th>
                <th>Barang</th>
                <th>Jumlah</th>
                <th>Perubahan Stok</th>
                <th>Referensi / Catatan</th>
              </tr>
            </thead>
            <tbody>
              {movements.map((m) => {
                const isIn = m.tipe === "IN";
                return (
                  <tr key={m.id}>
                    <td style={{ fontSize: "14px", color: "#475569" }}>
                      {m.created_at}
                    </td>
                    <td>
                      <span
                        style={{
                          padding: "4px 10px",
                          borderRadius: "6px",
                          fontWeight: 700,
                          fontSize: "13px",
                          backgroundColor: isIn ? "#DCFCE7" : "#FEE2E2",
                          color: isIn ? "#166534" : "#991B1B",
                        }}
                      >
                        {isIn
                          ? "MASUK (+)"
                          : m.tipe === "OUT"
                            ? "KELUAR (-)"
                            : "PENYESUAIAN"}
                      </span>
                    </td>
                    <td>
                      <strong>{m.nama_barang}</strong>
                      <div style={{ fontSize: "13px", color: "#64748B" }}>
                        {m.sku}
                      </div>
                    </td>
                    <td>
                      <strong style={{ color: isIn ? "#166534" : "#991B1B" }}>
                        {isIn ? "+" : "-"}
                        {m.jumlah} {m.satuan}
                      </strong>
                    </td>
                    <td>
                      {m.stok_sebelum} →{" "}
                      <strong>
                        {m.stok_sesudah} {m.satuan}
                      </strong>
                    </td>
                    <td style={{ fontSize: "14px" }}>
                      {m.referensi && (
                        <div>
                          <strong>Ref:</strong> {m.referensi}
                        </div>
                      )}
                      {m.catatan && (
                        <div style={{ color: "#475569" }}>{m.catatan}</div>
                      )}
                      {!m.referensi && !m.catatan && "-"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
