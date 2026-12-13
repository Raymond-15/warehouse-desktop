const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("warehouseAPI", {
  // Informasi dasar aplikasi & versi
  getAppInfo: () => ipcRenderer.invoke("system:getAppInfo"),

  // Operasi Dashboard & Master Barang
  getDashboardSummary: () => ipcRenderer.invoke("dashboard:getSummary"),
  getItems: (keyword) => ipcRenderer.invoke("items:getAll", keyword),
  createItem: (payload) => ipcRenderer.invoke("items:create", payload),
  getMasterReferences: () => ipcRenderer.invoke("master:getReferences"),

  // Transaksi & Riwayat Stok
  recordStockMovement: (payload) =>
    ipcRenderer.invoke("movements:create", payload),
  getMovements: (filter) => ipcRenderer.invoke("movements:getHistory", filter),

  // Backup Database & Pembaruan Fitur (Online/Offline)
  backupDatabase: (chooseFolder = true) =>
    ipcRenderer.invoke("system:backup", chooseFolder),
  checkForUpdates: () => ipcRenderer.invoke("updater:check"),
  downloadUpdate: () => ipcRenderer.invoke("updater:download"),
  installUpdate: () => ipcRenderer.invoke("updater:install"),

  // Listener status pembaruan real-time untuk ditampilkan di UI
  onUpdateStatus: (callback) => {
    const subscription = (_event, payload) => callback(payload);
    ipcRenderer.on("updater:status", subscription);
    return () => ipcRenderer.removeListener("updater:status", subscription);
  },

  // Manajemen Kategori & Lokasi Rak
  getCategories: () => ipcRenderer.invoke("categories:getAll"),
  createCategory: (payload) => ipcRenderer.invoke("categories:create", payload),
  updateCategory: (payload) => ipcRenderer.invoke("categories:update", payload),
  deleteCategory: (id) => ipcRenderer.invoke("categories:delete", id),

  getLocations: () => ipcRenderer.invoke("locations:getAll"),
  createLocation: (payload) => ipcRenderer.invoke("locations:create", payload),
  updateLocation: (payload) => ipcRenderer.invoke("locations:update", payload),
  deleteLocation: (id) => ipcRenderer.invoke("locations:delete", id),

  quitApp: () => ipcRenderer.invoke("system:quit"),
});
