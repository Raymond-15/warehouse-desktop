import { useEffect, useState } from "react";

const INITIAL_FORM = {
  sku: "",
  nama_barang: "",
  category_id: 1,
  location_id: 1,
  satuan: "pcs",
  stok_awal: 0,
  stok_minimum: 5,
};

export default function ItemsPage() {
  const [items, setItems] = useState([]);
  const [keyword, setKeyword] = useState("");
  const [loading, setLoading] = useState(true);

  // State Modal Tambah Barang
  const [showModal, setShowModal] = useState(false);
  const [refs, setRefs] = useState({ categories: [], locations: [] });
  const [form, setForm] = useState(INITIAL_FORM);
  const [feedback, setFeedback] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function loadInitialData() {
      if (window.warehouseAPI) {
        const [itemsRes, refsRes] = await Promise.all([
          window.warehouseAPI.getItems(""),
          window.warehouseAPI.getMasterReferences(),
        ]);
        if (isMounted) {
          if (itemsRes.success) setItems(itemsRes.data);
          if (refsRes.success) setRefs(refsRes.data);
          setLoading(false);
        }
      } else if (isMounted) {
        setLoading(false);
      }
    }

    loadInitialData();
    return () => {
      isMounted = false;
    };
  }, []);

  const fetchItems = async (searchText) => {
    if (!window.warehouseAPI?.getItems) return;
    const res = await window.warehouseAPI.getItems(searchText);
    if (res.success) {
      setItems(res.data);
    }
  };

  const handleSearchChange = (e) => {
    const val = e.target.value;
    setKeyword(val);
    fetchItems(val);
  };

  const handleOpenModal = () => {
    setFeedback(null);
    setForm({
      ...INITIAL_FORM,
      category_id: refs.categories[0]?.id || 1,
      location_id: refs.locations[0]?.id || 1,
    });
    setShowModal(true);
  };

  const handleSaveItem = async (e) => {
    e.preventDefault();
    if (!form.sku.trim() || !form.nama_barang.trim()) {
      setFeedback({
        type: "error",
        text: "Kode Barang dan Nama Barang wajib diisi.",
      });
      return;
    }

    setSaving(true);
    setFeedback(null);

    const res = await window.warehouseAPI.createItem({
      ...form,
      category_id: Number(form.category_id),
      location_id: Number(form.location_id),
      stok_awal: Number(form.stok_awal),
      stok_minimum: Number(form.stok_minimum),
    });

    setSaving(false);

    if (res.success) {
      setShowModal(false);
      setFeedback({
        type: "success",
        text: `Barang "${form.nama_barang}" berhasil ditambahkan.`,
      });
      fetchItems(keyword);
    } else {
      setFeedback({ type: "error", text: res.error });
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Daftar Stok & Master Barang</h2>
          <p>
            Cari posisi rak barang atau daftarkan jenis barang baru ke gudang.
          </p>
        </div>
        <button
          type="button"
          className="btn-primary-lg"
          onClick={handleOpenModal}
        >
          + Tambah Barang Baru
        </button>
      </div>

      {feedback && !showModal && (
        <div className={`alert-box ${feedback.type}`}>{feedback.text}</div>
      )}

      <div className="panel" style={{ marginBottom: "20px" }}>
        <input
          type="text"
          className="input-lg"
          placeholder="Ketik nama barang, kode SKU, atau kode rak untuk mencari..."
          value={keyword}
          onChange={handleSearchChange}
          autoFocus
        />
      </div>

      <div className="panel">
        {loading ? (
          <p style={{ color: "#64748B" }}>Memuat daftar barang...</p>
        ) : items.length === 0 ? (
          <p style={{ color: "#64748B" }}>
            Belum ada data barang yang cocok. Klik tombol{" "}
            <strong>+ Tambah Barang Baru</strong> di kanan atas.
          </p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Kode Barang (SKU)</th>
                <th>Nama Barang</th>
                <th>Kategori</th>
                <th>Lokasi Rak</th>
                <th>Sisa Stok</th>
                <th>Batas Minimum</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const isLow = item.stok_saat_ini <= item.stok_minimum;
                return (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.sku}</strong>
                    </td>
                    <td>{item.nama_barang}</td>
                    <td>{item.nama_kategori || "-"}</td>
                    <td>
                      <strong>{item.kode_rak || "-"}</strong>
                    </td>
                    <td>
                      {isLow ? (
                        <span className="badge-low">
                          {item.stok_saat_ini} {item.satuan}
                        </span>
                      ) : (
                        <strong style={{ color: "#166534" }}>
                          {item.stok_saat_ini} {item.satuan}
                        </strong>
                      )}
                    </td>
                    <td>
                      {item.stok_minimum} {item.satuan}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal Tambah Barang Baru */}
      {showModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3 style={{ fontSize: "20px", marginBottom: "16px" }}>
              Tambah Barang Baru
            </h3>

            {feedback && (
              <div className={`alert-box ${feedback.type}`}>
                {feedback.text}
              </div>
            )}

            <form onSubmit={handleSaveItem}>
              <div className="form-row-2">
                <div className="form-group">
                  <label>Kode Barang / Barcode *</label>
                  <input
                    type="text"
                    className="input-lg"
                    placeholder="Contoh: BRG-001"
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    autoFocus
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Satuan Hitung *</label>
                  <input
                    type="text"
                    className="input-lg"
                    placeholder="pcs / box / roll / kg"
                    value={form.satuan}
                    onChange={(e) =>
                      setForm({ ...form, satuan: e.target.value })
                    }
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Nama Lengkap Barang *</label>
                <input
                  type="text"
                  className="input-lg"
                  placeholder="Contoh: Baut Baja M10"
                  value={form.nama_barang}
                  onChange={(e) =>
                    setForm({ ...form, nama_barang: e.target.value })
                  }
                  required
                />
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label>Kategori</label>
                  <select
                    className="select-lg"
                    value={form.category_id}
                    onChange={(e) =>
                      setForm({ ...form, category_id: e.target.value })
                    }
                  >
                    {refs.categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.nama_kategori}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Lokasi Rak</label>
                  <select
                    className="select-lg"
                    value={form.location_id}
                    onChange={(e) =>
                      setForm({ ...form, location_id: e.target.value })
                    }
                  >
                    {refs.locations.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.kode_rak}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label>Stok Awal Saat Ini</label>
                  <input
                    type="number"
                    min="0"
                    className="input-lg"
                    value={form.stok_awal}
                    onChange={(e) =>
                      setForm({ ...form, stok_awal: e.target.value })
                    }
                  />
                </div>
                <div className="form-group">
                  <label>Batas Peringatan Stok Tipis</label>
                  <input
                    type="number"
                    min="0"
                    className="input-lg"
                    value={form.stok_minimum}
                    onChange={(e) =>
                      setForm({ ...form, stok_minimum: e.target.value })
                    }
                  />
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "12px",
                  marginTop: "8px",
                }}
              >
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setShowModal(false)}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn-primary-lg"
                  disabled={saving}
                >
                  {saving ? "Menyimpan..." : "Simpan Barang"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
