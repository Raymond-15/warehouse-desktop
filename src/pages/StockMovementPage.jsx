import { useEffect, useRef, useState } from "react";

export default function StockMovementPage({ tipe }) {
  const isIncoming = tipe === "IN";
  const searchInputRef = useRef(null);

  const [items, setItems] = useState([]);
  const [searchText, setSearchText] = useState("");
  const [selectedItemId, setSelectedItemId] = useState("");
  const [jumlah, setJumlah] = useState("");
  const [referensi, setReferensi] = useState("");
  const [catatan, setCatatan] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function loadItems() {
      if (window.warehouseAPI?.getItems) {
        const res = await window.warehouseAPI.getItems("");
        if (isMounted && res.success) {
          setItems(res.data);
        }
      }
    }

    loadItems();
    return () => {
      isMounted = false;
    };
  }, [tipe]);

  const filteredItems = items.filter((item) => {
    const q = searchText.trim().toLowerCase();
    if (!q) return true;
    return (
      item.nama_barang.toLowerCase().includes(q) ||
      item.sku.toLowerCase().includes(q) ||
      (item.kode_rak && item.kode_rak.toLowerCase().includes(q))
    );
  });

  const selectedItem = items.find(
    (i) => String(i.id) === String(selectedItemId),
  );
  const qtyNumber = Number(jumlah) || 0;
  const stokAkhir = selectedItem
    ? isIncoming
      ? selectedItem.stok_saat_ini + qtyNumber
      : selectedItem.stok_saat_ini - qtyNumber
    : 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedItem) {
      setFeedback({
        type: "error",
        text: "Pilih barang terlebih dahulu dari daftar.",
      });
      return;
    }
    if (qtyNumber <= 0) {
      setFeedback({ type: "error", text: "Masukkan jumlah barang minimal 1." });
      return;
    }

    setSubmitting(true);
    setFeedback(null);

    const res = await window.warehouseAPI.recordStockMovement({
      item_id: selectedItem.id,
      tipe,
      jumlah: qtyNumber,
      referensi,
      catatan,
    });

    setSubmitting(false);

    if (res.success) {
      const aksiLabel = isIncoming ? "ditambahkan ke" : "dikeluarkan dari";
      setFeedback({
        type: "success",
        text: `Tersimpan! ${qtyNumber} ${res.data.satuan} "${res.data.nama_barang}" telah ${aksiLabel} stok. Sisa stok sekarang: ${res.data.stok_sesudah} ${res.data.satuan}.`,
      });

      // Reset form & muat ulang daftar stok terbaru
      setJumlah("");
      setReferensi("");
      setCatatan("");
      setSearchText("");
      setSelectedItemId("");

      const updatedRes = await window.warehouseAPI.getItems("");
      if (updatedRes.success) {
        setItems(updatedRes.data);
      }

      searchInputRef.current?.focus();
    } else {
      setFeedback({ type: "error", text: res.error });
    }
  };

  return (
    <div style={{ maxWidth: "820px" }}>
      <div className="page-header">
        <div>
          <h2 style={{ color: isIncoming ? "#166534" : "#991B1B" }}>
            {isIncoming ? "+ Catat Barang Masuk" : "- Catat Barang Keluar"}
          </h2>
          <p>
            {isIncoming
              ? "Pilih barang yang diterima untuk menambah jumlah stok gudang."
              : "Pilih barang yang diambil atau dikirim untuk mengurangi stok gudang."}
          </p>
        </div>
      </div>

      {feedback && (
        <div className={`alert-box ${feedback.type}`}>{feedback.text}</div>
      )}

      <div className="panel">
        <form onSubmit={handleSubmit}>
          {/* Langkah 1: Cari & Pilih Barang */}
          <div className="form-group">
            <label>1. Cari Nama atau Kode Barang</label>
            <input
              ref={searchInputRef}
              type="text"
              className="input-lg"
              placeholder="Ketik nama barang / SKU / scan barcode..."
              value={searchText}
              onChange={(e) => {
                setSearchText(e.target.value);
                const exact = items.find(
                  (it) =>
                    it.sku.toLowerCase() ===
                    e.target.value.trim().toLowerCase(),
                );
                if (exact) {
                  setSelectedItemId(String(exact.id));
                }
              }}
              autoFocus
            />
          </div>

          <div className="form-group">
            <label>2. Pilih Barang dari Daftar *</label>
            <select
              className="select-lg"
              value={selectedItemId}
              onChange={(e) => setSelectedItemId(e.target.value)}
              required
            >
              <option value="">
                -- Klik untuk memilih barang ({filteredItems.length} tersedia)
                --
              </option>
              {filteredItems.map((item) => (
                <option key={item.id} value={item.id}>
                  [{item.sku}] {item.nama_barang} — Rak: {item.kode_rak || "-"}{" "}
                  (Sisa: {item.stok_saat_ini} {item.satuan})
                </option>
              ))}
            </select>
          </div>

          {/* Langkah 2: Jumlah & Referensi */}
          <div className="form-row-2">
            <div className="form-group">
              <label>
                3. Jumlah Barang {isIncoming ? "Masuk" : "Keluar"}{" "}
                {selectedItem ? `(${selectedItem.satuan})` : ""} *
              </label>
              <input
                type="number"
                min="1"
                className="input-lg"
                style={{ fontSize: "20px", fontWeight: "700" }}
                placeholder="0"
                value={jumlah}
                onChange={(e) => setJumlah(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label>4. Nomor Surat Jalan / Referensi (Opsional)</label>
              <input
                type="text"
                className="input-lg"
                placeholder={
                  isIncoming ? "Contoh: SJ-2026-01" : "Contoh: REQ-TEKNISI-04"
                }
                value={referensi}
                onChange={(e) => setReferensi(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label>5. Catatan Tambahan (Opsional)</label>
            <input
              type="text"
              className="input-lg"
              placeholder={
                isIncoming
                  ? "Contoh: Diterima dari supplier"
                  : "Contoh: Diambil oleh Pak Budi untuk proyek"
              }
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
            />
          </div>

          {/* Pratinjau Stok Sebelum & Sesudah */}
          {selectedItem && (
            <div className="preview-box">
              <div>
                <div style={{ fontSize: "14px", color: "#475569" }}>
                  Stok Saat Ini
                </div>
                <div className="num">
                  {selectedItem.stok_saat_ini} {selectedItem.satuan}
                </div>
              </div>
              <div
                style={{
                  fontSize: "24px",
                  fontWeight: "800",
                  color: "#64748B",
                }}
              >
                →
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontSize: "14px", color: "#475569" }}>
                  Perkiraan Stok Akhir
                </div>
                <div
                  className="num"
                  style={{ color: stokAkhir < 0 ? "#DC2626" : "#166534" }}
                >
                  {stokAkhir} {selectedItem.satuan}
                </div>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className={`btn-action-large ${isIncoming ? "in" : "out"}`}
            style={{ width: "100%" }}
          >
            {submitting
              ? "MENYIMPAN TRANSAKSI..."
              : isIncoming
                ? "SIMPAN BARANG MASUK (+)"
                : "SIMPAN BARANG KELUAR (-)"}
          </button>
        </form>
      </div>
    </div>
  );
}
