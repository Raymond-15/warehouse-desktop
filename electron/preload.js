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

  quitApp: () => ipcRenderer.invoke("system:quit"),
});
