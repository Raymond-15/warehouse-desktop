import { useEffect, useState } from "react";

export default function MasterDataPage() {
  const [activeTab, setActiveTab] = useState("locations");
  const [categories, setCategories] = useState([]);
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);

  // Form state Lokasi Rak
  const [editingLocationId, setEditingLocationId] = useState(null);
  const [kodeRak, setKodeRak] = useState("");
  const [keteranganZona, setKeteranganZona] = useState("");

  // Form state Kategori
  const [editingCategoryId, setEditingCategoryId] = useState(null);
  const [namaKategori, setNamaKategori] = useState("");
  const [deskripsiKategori, setDeskripsiKategori] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadMasterData() {
      if (window.warehouseAPI) {
        const [catRes, locRes] = await Promise.all([
          window.warehouseAPI.getCategories(),
          window.warehouseAPI.getLocations(),
        ]);
        if (isMounted) {
          if (catRes.success) setCategories(catRes.data);
          if (locRes.success) setLocations(locRes.data);
          setLoading(false);
        }
      } else if (isMounted) {
        setLoading(false);
      }
    }

    loadMasterData();
    return () => {
      isMounted = false;
    };
  }, []);

  const refreshData = async () => {
    if (!window.warehouseAPI) return;
    const [catRes, locRes] = await Promise.all([
      window.warehouseAPI.getCategories(),
      window.warehouseAPI.getLocations(),
    ]);
    if (catRes.success) setCategories(catRes.data);
    if (locRes.success) setLocations(locRes.data);
  };

  const resetForms = () => {
    setEditingLocationId(null);
    setKodeRak("");
    setKeteranganZona("");
    setEditingCategoryId(null);
    setNamaKategori("");
    setDeskripsiKategori("");
  };

  const handleSwitchTab = (tabName) => {
    setActiveTab(tabName);
    setFeedback(null);
    resetForms();
  };

  // --- Handler Lokasi Rak ---
  const handleSaveLocation = async (e) => {
    e.preventDefault();
    setFeedback(null);

    const payload = {
      id: editingLocationId,
      kode_rak: kodeRak,
      keterangan_zona: keteranganZona,
    };

    const res = editingLocationId
      ? await window.warehouseAPI.updateLocation(payload)
      : await window.warehouseAPI.createLocation(payload);

    if (res.success) {
      setFeedback({
        type: "success",
        text: editingLocationId
          ? `Lokasi rak "${kodeRak.toUpperCase()}" berhasil diperbarui.`
          : `Lokasi rak baru "${kodeRak.toUpperCase()}" berhasil ditambahkan.`,
      });
      resetForms();
      refreshData();
    } else {
      setFeedback({ type: "error", text: res.error });
    }
  };

  const handleEditLocation = (loc) => {
    setFeedback(null);
    setEditingLocationId(loc.id);
    setKodeRak(loc.kode_rak);
    setKeteranganZona(loc.keterangan_zona || "");
  };

  const handleDeleteLocation = async (loc) => {
    const confirmed = window.confirm(
      `Hapus lokasi rak "${loc.kode_rak}"? Tindakan ini tidak dapat dibatalkan.`,
    );
    if (!confirmed) return;

    const res = await window.warehouseAPI.deleteLocation(loc.id);
    if (res.success) {
      if (editingLocationId === loc.id) resetForms();
      setFeedback({
        type: "success",
        text: `Lokasi rak "${loc.kode_rak}" telah dihapus.`,
      });
      refreshData();
    } else {
      setFeedback({ type: "error", text: res.error });
    }
  };

  // --- Handler Kategori Barang ---
  const handleSaveCategory = async (e) => {
    e.preventDefault();
    setFeedback(null);

    const payload = {
      id: editingCategoryId,
      nama_kategori: namaKategori,
      deskripsi: deskripsiKategori,
    };

    const res = editingCategoryId
      ? await window.warehouseAPI.updateCategory(payload)
      : await window.warehouseAPI.createCategory(payload);

    if (res.success) {
      setFeedback({
        type: "success",
        text: editingCategoryId
          ? `Kategori "${namaKategori}" berhasil diperbarui.`
          : `Kategori baru "${namaKategori}" berhasil ditambahkan.`,
      });
      resetForms();
      refreshData();
    } else {
      setFeedback({ type: "error", text: res.error });
    }
  };

  const handleEditCategory = (cat) => {
    setFeedback(null);
    setEditingCategoryId(cat.id);
    setNamaKategori(cat.nama_kategori);
    setDeskripsiKategori(cat.deskripsi || "");
  };

  const handleDeleteCategory = async (cat) => {
    const confirmed = window.confirm(
      `Hapus kategori "${cat.nama_kategori}"? Tindakan ini tidak dapat dibatalkan.`,
    );
    if (!confirmed) return;

    const res = await window.warehouseAPI.deleteCategory(cat.id);
    if (res.success) {
      if (editingCategoryId === cat.id) resetForms();
      setFeedback({
        type: "success",
        text: `Kategori "${cat.nama_kategori}" telah dihapus.`,
      });
      refreshData();
    } else {
      setFeedback({ type: "error", text: res.error });
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Kategori & Lokasi Rak Penyimpanan</h2>
          <p>
            Atur daftar kode rak dan pengelompokan barang agar mudah dicari di
            lapangan.
          </p>
        </div>
      </div>

      {/* Pilihan Tab Besar */}
      <div style={{ display: "flex", gap: "12px", marginBottom: "20px" }}>
        <button
          type="button"
          className={
            activeTab === "locations" ? "btn-primary-lg" : "btn-secondary"
          }
          onClick={() => handleSwitchTab("locations")}
        >
          Lokasi Rak ({locations.length})
        </button>
        <button
          type="button"
          className={
            activeTab === "categories" ? "btn-primary-lg" : "btn-secondary"
          }
          onClick={() => handleSwitchTab("categories")}
        >
          Kategori Barang ({categories.length})
        </button>
      </div>

      {feedback && (
        <div className={`alert-box ${feedback.type}`}>{feedback.text}</div>
      )}

      {/* TAB 1: LOKASI RAK */}
      {activeTab === "locations" && (
        <>
          <div className="panel" style={{ marginBottom: "20px" }}>
            <h3 className="panel-title">
              {editingLocationId
                ? "Ubah Data Lokasi Rak"
                : "+ Tambah Lokasi Rak Baru"}
            </h3>
            <form onSubmit={handleSaveLocation}>
              <div className="form-row-2">
                <div className="form-group">
                  <label>Kode Rak *</label>
                  <input
                    type="text"
                    className="input-lg"
                    placeholder="Contoh: RAK-A01"
                    value={kodeRak}
                    onChange={(e) => setKodeRak(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Keterangan Area / Zona (Opsional)</label>
                  <input
                    type="text"
                    className="input-lg"
                    placeholder="Contoh: Lorong Depan Sebelah Kiri"
                    value={keteranganZona}
                    onChange={(e) => setKeteranganZona(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: "flex", gap: "12px" }}>
                <button type="submit" className="btn-primary-lg">
                  {editingLocationId
                    ? "Simpan Perubahan Rak"
                    : "+ Simpan Rak Baru"}
                </button>
                {editingLocationId && (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={resetForms}
                  >
                    Batal Ubah
                  </button>
                )}
              </div>
            </form>
          </div>

          <div className="panel">
            {loading ? (
              <p style={{ color: "#64748B" }}>Memuat daftar rak...</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Kode Rak</th>
                    <th>Keterangan Zona / Area</th>
                    <th>Jumlah Jenis Barang</th>
                    <th style={{ width: "190px" }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {locations.map((loc) => (
                    <tr key={loc.id}>
                      <td>
                        <strong>{loc.kode_rak}</strong>
                      </td>
                      <td>{loc.keterangan_zona || "-"}</td>
                      <td>{loc.total_barang} Item</td>
                      <td>
                        <div style={{ display: "flex", gap: "8px" }}>
                          <button
                            type="button"
                            className="btn-sm"
                            onClick={() => handleEditLocation(loc)}
                          >
                            Ubah
                          </button>
                          {loc.id !== 1 && (
                            <button
                              type="button"
                              className="btn-sm"
                              style={{ backgroundColor: "#DC2626" }}
                              onClick={() => handleDeleteLocation(loc)}
                            >
                              Hapus
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {/* TAB 2: KATEGORI BARANG */}
      {activeTab === "categories" && (
        <>
          <div className="panel" style={{ marginBottom: "20px" }}>
            <h3 className="panel-title">
              {editingCategoryId
                ? "Ubah Data Kategori"
                : "+ Tambah Kategori Barang Baru"}
            </h3>
            <form onSubmit={handleSaveCategory}>
              <div className="form-row-2">
                <div className="form-group">
                  <label>Nama Kategori *</label>
                  <input
                    type="text"
                    className="input-lg"
                    placeholder="Contoh: Alat Listrik / Baut & Mur"
                    value={namaKategori}
                    onChange={(e) => setNamaKategori(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Deskripsi Singkat (Opsional)</label>
                  <input
                    type="text"
                    className="input-lg"
                    placeholder="Contoh: Kabel, saklar, MCB, dan perlengkapan instalasi"
                    value={deskripsiKategori}
                    onChange={(e) => setDeskripsiKategori(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: "flex", gap: "12px" }}>
                <button type="submit" className="btn-primary-lg">
                  {editingCategoryId
                    ? "Simpan Perubahan Kategori"
                    : "+ Simpan Kategori Baru"}
                </button>
                {editingCategoryId && (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={resetForms}
                  >
                    Batal Ubah
                  </button>
                )}
              </div>
            </form>
          </div>

          <div className="panel">
            {loading ? (
              <p style={{ color: "#64748B" }}>Memuat daftar kategori...</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Nama Kategori</th>
                    <th>Deskripsi</th>
                    <th>Jumlah Jenis Barang</th>
                    <th style={{ width: "190px" }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((cat) => (
                    <tr key={cat.id}>
                      <td>
                        <strong>{cat.nama_kategori}</strong>
                      </td>
                      <td>{cat.deskripsi || "-"}</td>
                      <td>{cat.total_barang} Item</td>
                      <td>
                        <div style={{ display: "flex", gap: "8px" }}>
                          <button
                            type="button"
                            className="btn-sm"
                            onClick={() => handleEditCategory(cat)}
                          >
                            Ubah
                          </button>
                          {cat.id !== 1 && (
                            <button
                              type="button"
                              className="btn-sm"
                              style={{ backgroundColor: "#DC2626" }}
                              onClick={() => handleDeleteCategory(cat)}
                            >
                              Hapus
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}
