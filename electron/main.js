const { app, BrowserWindow, ipcMain, dialog, net } = require("electron");
const path = require("path");
const { autoUpdater } = require("electron-updater");
const dbService = require("../database/db");

// Memastikan bingkai jendela & tombol Close (X) tampil normal di desktop Ubuntu/Linux
if (process.platform === "linux") {
  app.commandLine.appendSwitch("ozone-platform-hint", "auto");
}

let mainWindow = null;
const isDev = !app.isPackaged;

// Konfigurasi Auto-Updater: unduh hanya setelah dikonfirmasi agar hemat kuota lapangan
autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = true;

// Mencegah aplikasi dibuka ganda di komputer gudang
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

function sendUpdateStatus(status, detail = {}) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("updater:status", { status, ...detail });
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 760,
    minWidth: 960,
    minHeight: 640,
    frame: true,
    titleBarStyle: "default",
    resizable: true,
    maximizable: true,
    minimizable: true,
    closable: true,
    title: "Warehouse App",
    autoHideMenuBar: true,
    backgroundColor: "#F8FAFC",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (isDev) {
    mainWindow.loadURL("http://localhost:5173");
  } else {
    mainWindow.loadFile(path.join(__dirname, "../dist/index.html"));
  }

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

/**
 * Pembungkus IPC aman agar error database diterjemahkan menjadi pesan ramah pengguna
 */
function registerIpcHandler(channel, handler) {
  ipcMain.handle(channel, async (event, ...args) => {
    try {
      const data = await handler(event, ...args);
      return { success: true, data };
    } catch (err) {
      let friendlyMessage = err.message || "Terjadi kesalahan pada sistem.";
      if (friendlyMessage.includes("UNIQUE constraint failed: items.sku")) {
        friendlyMessage = "Kode SKU barang sudah terdaftar. Gunakan kode lain.";
      } else if (
        friendlyMessage.includes(
          "UNIQUE constraint failed: categories.nama_kategori",
        )
      ) {
        friendlyMessage = "Nama kategori tersebut sudah ada.";
      } else if (
        friendlyMessage.includes("UNIQUE constraint failed: locations.kode_rak")
      ) {
        friendlyMessage = "Kode rak tersebut sudah terdaftar.";
      }
      return { success: false, error: friendlyMessage };
    }
  });
}

function setupIpcHandlers() {
  // Manajemen Kategori & Lokasi Rak (v1.1.0)
  registerIpcHandler("categories:getAll", () => dbService.getCategories());
  registerIpcHandler("categories:create", (_event, payload) =>
    dbService.createCategory(payload),
  );
  registerIpcHandler("categories:update", (_event, payload) =>
    dbService.updateCategory(payload),
  );
  registerIpcHandler("categories:delete", (_event, id) =>
    dbService.deleteCategory(id),
  );

  registerIpcHandler("locations:getAll", () => dbService.getLocations());
  registerIpcHandler("locations:create", (_event, payload) =>
    dbService.createLocation(payload),
  );
  registerIpcHandler("locations:update", (_event, payload) =>
    dbService.updateLocation(payload),
  );
  registerIpcHandler("locations:delete", (_event, id) =>
    dbService.deleteLocation(id),
  );
  registerIpcHandler("system:getAppInfo", () => ({
    version: app.getVersion(),
    platform: process.platform,
    isDev,
    userDataPath: app.getPath("userData"),
  }));

  registerIpcHandler("dashboard:getSummary", () => {
    return dbService.getDashboardSummary();
  });

  registerIpcHandler("items:getAll", (_event, keyword) => {
    return dbService.getItems(keyword);
  });

  registerIpcHandler("items:create", (_event, payload) => {
    return dbService.createItem(payload);
  });

  registerIpcHandler("master:getReferences", () => {
    return dbService.getMasterReferences();
  });

  registerIpcHandler("movements:create", (_event, payload) => {
    return dbService.recordStockMovement(payload);
  });

  registerIpcHandler("movements:getHistory", (_event, filter) => {
    return dbService.getMovements(filter);
  });

  // Backup database ke folder pilihan user (misal flashdisk) atau folder default
  registerIpcHandler("system:backup", async (_event, chooseFolder) => {
    let targetDir = null;
    if (chooseFolder && mainWindow) {
      const result = await dialog.showOpenDialog(mainWindow, {
        title: "Pilih Folder Tujuan Backup Database Gudang",
        properties: ["openDirectory", "createDirectory"],
      });
      if (result.canceled || result.filePaths.length === 0) {
        return { canceled: true };
      }
      targetDir = result.filePaths[0];
    }

    const savedPath = await dbService.backupDatabase(targetDir);
    return { canceled: false, savedPath };
  });

  // Kontrol pembaruan fitur online
  registerIpcHandler("updater:check", async () => {
    if (!net.isOnline()) {
      return { status: "offline", message: "Perangkat sedang offline." };
    }
    if (isDev) {
      return {
        status: "dev",
        message: "Pengecekan update dinonaktifkan pada mode development.",
      };
    }
    await autoUpdater.checkForUpdates();
    return { status: "checking" };
  });

  registerIpcHandler("updater:download", async () => {
    if (!isDev && net.isOnline()) {
      await autoUpdater.downloadUpdate();
    }
    return { status: "downloading" };
  });

  registerIpcHandler("updater:install", () => {
    if (!isDev) {
      autoUpdater.quitAndInstall(false, true);
    }
  });

  // Keluar aplikasi dengan dialog konfirmasi aman
  registerIpcHandler("system:quit", async () => {
    if (!mainWindow) {
      app.quit();
      return;
    }

    const { response } = await dialog.showMessageBox(mainWindow, {
      type: "question",
      buttons: ["Batal", "Ya, Keluar Aplikasi"],
      defaultId: 0,
      cancelId: 0,
      title: "Konfirmasi Keluar",
      message: "Apakah Anda yakin ingin menutup aplikasi gudang?",
      detail:
        "Pastikan semua pencatatan barang masuk atau keluar sudah disimpan.",
    });

    if (response === 1) {
      app.quit();
    }
  });
}

function setupAutoUpdaterEvents() {
  autoUpdater.on("checking-for-update", () => {
    sendUpdateStatus("checking");
  });

  autoUpdater.on("update-available", (info) => {
    sendUpdateStatus("available", {
      version: info.version,
      releaseNotes: info.releaseNotes || "",
    });
  });

  autoUpdater.on("update-not-available", () => {
    sendUpdateStatus("not-available");
  });

  autoUpdater.on("download-progress", (progress) => {
    sendUpdateStatus("downloading", {
      percent: Math.round(progress.percent),
    });
  });

  autoUpdater.on("update-downloaded", (info) => {
    sendUpdateStatus("downloaded", {
      version: info.version,
    });
  });

  autoUpdater.on("error", (err) => {
    sendUpdateStatus("error", {
      message: err?.message || "Gagal memeriksa pembaruan.",
    });
  });
}

app.whenReady().then(() => {
  // 1. Inisialisasi SQLite & jalankan migrasi otomatis di direktori aman userData
  dbService.initDatabase(app.getPath("userData"));

  // 2. Daftarkan seluruh jembatan IPC & event updater
  setupIpcHandlers();
  setupAutoUpdaterEvents();

  // 3. Buka jendela utama aplikasi
  createWindow();

  // 4. Cek pembaruan diam-diam 5 detik setelah aplikasi terbuka (hanya jika online & production)
  if (!isDev) {
    setTimeout(() => {
      if (net.isOnline()) {
        autoUpdater.checkForUpdates().catch(() => {});
      }
    }, 5000);
  }
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
