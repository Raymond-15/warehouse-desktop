const path = require("path");
const fs = require("fs");
const { DatabaseSync } = require("node:sqlite");

let db = null;
let currentDbPath = "";
let defaultBackupDir = "";

/**
 * Helper transaksi atomik (pengganti db.transaction di better-sqlite3)
 */
function runTransaction(database, fn) {
  database.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    database.exec("COMMIT");
    return result;
  } catch (err) {
    database.exec("ROLLBACK");
    throw err;
  }
}

const migrations = [
  // Versi 1: Skema awal dari schema.sql
  (database) => {
    const schemaPath = path.join(__dirname, "schema.sql");
    const schemaSql = fs.readFileSync(schemaPath, "utf8");
    database.exec(schemaSql);
  },
];

function runMigrations(database, dbFilePath, backupDirectory) {
  const versionRow = database.prepare("PRAGMA user_version").get();
  const currentVersion = versionRow ? versionRow.user_version : 0;
  const targetVersion = migrations.length;

  if (currentVersion >= targetVersion) {
    return;
  }

  if (currentVersion > 0 && fs.existsSync(dbFilePath)) {
    database.exec("PRAGMA wal_checkpoint(TRUNCATE)");
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const emergencyBackup = path.join(
      backupDirectory,
      `pre_migration_v${currentVersion}_${timestamp}.db`,
    );
    fs.copyFileSync(dbFilePath, emergencyBackup);
  }

  for (let i = currentVersion; i < targetVersion; i++) {
    const nextVersion = i + 1;
    runTransaction(database, () => {
      migrations[i](database);
      database.exec(`PRAGMA user_version = ${nextVersion}`);
    });
  }
}

function initDatabase(userDataPath) {
  if (db) return db;

  if (!fs.existsSync(userDataPath)) {
    fs.mkdirSync(userDataPath, { recursive: true });
  }

  defaultBackupDir = path.join(userDataPath, "backups");
  if (!fs.existsSync(defaultBackupDir)) {
    fs.mkdirSync(defaultBackupDir, { recursive: true });
  }

  currentDbPath = path.join(userDataPath, "warehouse.db");

  db = new DatabaseSync(currentDbPath);
  db.exec("PRAGMA journal_mode = WAL");
  db.exec("PRAGMA foreign_keys = ON");

  runMigrations(db, currentDbPath, defaultBackupDir);

  return db;
}

function getDashboardSummary() {
  const totalJenis = db
    .prepare("SELECT COUNT(*) AS count FROM items WHERE is_active = 1")
    .get().count;

  const totalStok = db
    .prepare(
      "SELECT COALESCE(SUM(stok_saat_ini), 0) AS total FROM items WHERE is_active = 1",
    )
    .get().total;

  const lowStockItems = db
    .prepare(
      `
      SELECT i.id, i.sku, i.nama_barang, i.stok_saat_ini, i.stok_minimum, i.satuan,
             l.kode_rak
      FROM items i
      LEFT JOIN locations l ON i.location_id = l.id
      WHERE i.is_active = 1 AND i.stok_saat_ini <= i.stok_minimum
      ORDER BY i.stok_saat_ini ASC
      LIMIT 10
    `,
    )
    .all();

  const todayStats = db
    .prepare(
      `
      SELECT
        COALESCE(SUM(CASE WHEN tipe = 'IN' THEN 1 ELSE 0 END), 0) AS masuk_hari_ini,
        COALESCE(SUM(CASE WHEN tipe = 'OUT' THEN 1 ELSE 0 END), 0) AS keluar_hari_ini
      FROM stock_movements
      WHERE DATE(created_at, 'localtime') = DATE('now', 'localtime')
    `,
    )
    .get();

  return {
    totalJenis,
    totalStok,
    jumlahStokMenipis: lowStockItems.length,
    lowStockItems,
    masukHariIni: todayStats.masuk_hari_ini,
    keluarHariIni: todayStats.keluar_hari_ini,
  };
}

function getItems(keyword = "") {
  const cleanKeyword = `%${keyword.trim()}%`;
  return db
    .prepare(
      `
      SELECT i.*, c.nama_kategori, l.kode_rak
      FROM items i
      LEFT JOIN categories c ON i.category_id = c.id
      LEFT JOIN locations l ON i.location_id = l.id
      WHERE i.is_active = 1
        AND (i.nama_barang LIKE ? OR i.sku LIKE ? OR l.kode_rak LIKE ?)
      ORDER BY i.nama_barang ASC
    `,
    )
    .all(cleanKeyword, cleanKeyword, cleanKeyword);
}

function createItem(payload) {
  const {
    sku,
    nama_barang,
    category_id = 1,
    location_id = 1,
    satuan = "pcs",
    stok_awal = 0,
    stok_minimum = 5,
    user_id = 1,
  } = payload;

  return runTransaction(db, () => {
    const insertItem = db.prepare(`
      INSERT INTO items (sku, nama_barang, category_id, location_id, satuan, stok_saat_ini, stok_minimum)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const info = insertItem.run(
      sku.trim().toUpperCase(),
      nama_barang.trim(),
      category_id,
      location_id,
      satuan.trim(),
      Number(stok_awal),
      Number(stok_minimum),
    );

    const newItemId = Number(info.lastInsertRowid);

    if (Number(stok_awal) > 0) {
      db.prepare(
        `
        INSERT INTO stock_movements (item_id, user_id, tipe, jumlah, stok_sebelum, stok_sesudah, referensi, catatan)
        VALUES (?, ?, 'IN', ?, 0, ?, 'SALDO-AWAL', 'Inisialisasi barang baru')
      `,
      ).run(newItemId, user_id, Number(stok_awal), Number(stok_awal));
    }

    return { id: newItemId };
  });
}

function recordStockMovement(payload) {
  const {
    item_id,
    user_id = 1,
    tipe,
    jumlah,
    referensi = "",
    catatan = "",
  } = payload;

  const qty = Number(jumlah);
  if (!["IN", "OUT", "ADJUSTMENT"].includes(tipe)) {
    throw new Error("Tipe transaksi tidak valid.");
  }
  if (isNaN(qty) || qty <= 0) {
    throw new Error("Jumlah barang harus lebih dari 0.");
  }

  return runTransaction(db, () => {
    const item = db
      .prepare(
        "SELECT id, nama_barang, satuan, stok_saat_ini FROM items WHERE id = ? AND is_active = 1",
      )
      .get(item_id);

    if (!item) {
      throw new Error("Barang tidak ditemukan di database.");
    }

    const stokSebelum = item.stok_saat_ini;
    let stokSesudah = stokSebelum;

    if (tipe === "IN") {
      stokSesudah = stokSebelum + qty;
    } else if (tipe === "OUT") {
      if (stokSebelum < qty) {
        throw new Error(
          `Stok "${item.nama_barang}" tidak mencukupi. Sisa stok saat ini: ${stokSebelum} ${item.satuan}.`,
        );
      }
      stokSesudah = stokSebelum - qty;
    } else if (tipe === "ADJUSTMENT") {
      stokSesudah = qty;
    }

    db.prepare(
      `
      INSERT INTO stock_movements (item_id, user_id, tipe, jumlah, stok_sebelum, stok_sesudah, referensi, catatan)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `,
    ).run(
      item_id,
      user_id,
      tipe,
      qty,
      stokSebelum,
      stokSesudah,
      referensi.trim(),
      catatan.trim(),
    );

    db.prepare(
      `
      UPDATE items
      SET stok_saat_ini = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `,
    ).run(stokSesudah, item_id);

    return {
      item_id,
      nama_barang: item.nama_barang,
      satuan: item.satuan,
      stok_sebelum: stokSebelum,
      stok_sesudah: stokSesudah,
    };
  });
}

function getMovements({ limit = 100, tipe = "" } = {}) {
  if (tipe && ["IN", "OUT", "ADJUSTMENT"].includes(tipe)) {
    return db
      .prepare(
        `
        SELECT m.*, i.sku, i.nama_barang, i.satuan, u.nama_lengkap AS petugas
        FROM stock_movements m
        JOIN items i ON m.item_id = i.id
        JOIN users u ON m.user_id = u.id
        WHERE m.tipe = ?
        ORDER BY m.created_at DESC, m.id DESC
        LIMIT ?
      `,
      )
      .all(tipe, limit);
  }

  return db
    .prepare(
      `
      SELECT m.*, i.sku, i.nama_barang, i.satuan, u.nama_lengkap AS petugas
      FROM stock_movements m
      JOIN items i ON m.item_id = i.id
      JOIN users u ON m.user_id = u.id
      ORDER BY m.created_at DESC, m.id DESC
      LIMIT ?
    `,
    )
    .all(limit);
}

function getMasterReferences() {
  const categories = db
    .prepare("SELECT * FROM categories ORDER BY nama_kategori ASC")
    .all();
  const locations = db
    .prepare("SELECT * FROM locations ORDER BY kode_rak ASC")
    .all();
  return { categories, locations };
}

async function backupDatabase(customTargetDir = null) {
  const targetDir = customTargetDir || defaultBackupDir;
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10);
  const timeStr = now.toTimeString().slice(0, 8).replace(/:/g, "-");
  const destPath = path.join(
    targetDir,
    `backup_gudang_${dateStr}_${timeStr}.db`,
  );

  // VACUUM INTO menghasilkan salinan file .db utuh secara atomik meskipun mode WAL aktif
  const safeDestPath = destPath.replace(/'/g, "''");
  db.exec(`VACUUM INTO '${safeDestPath}'`);

  db.prepare(
    `
    UPDATE app_settings
    SET setting_value = ?, updated_at = CURRENT_TIMESTAMP
    WHERE setting_key = 'last_backup_at'
  `,
  ).run(now.toLocaleString("id-ID"));

  return destPath;
}

/**
 * Mengambil seluruh kategori beserta jumlah barang aktif di dalamnya
 */
function getCategories() {
  return db
    .prepare(
      `
      SELECT c.*, COUNT(i.id) AS total_barang
      FROM categories c
      LEFT JOIN items i ON i.category_id = c.id AND i.is_active = 1
      GROUP BY c.id
      ORDER BY c.nama_kategori ASC
    `,
    )
    .all();
}

function createCategory({ nama_kategori, deskripsi = "" }) {
  const cleanName = (nama_kategori || "").trim();
  if (!cleanName) {
    throw new Error("Nama kategori wajib diisi.");
  }

  const info = db
    .prepare("INSERT INTO categories (nama_kategori, deskripsi) VALUES (?, ?)")
    .run(cleanName, (deskripsi || "").trim());

  return { id: Number(info.lastInsertRowid) };
}

function updateCategory({ id, nama_kategori, deskripsi = "" }) {
  const cleanName = (nama_kategori || "").trim();
  if (!cleanName) {
    throw new Error("Nama kategori wajib diisi.");
  }

  db.prepare(
    "UPDATE categories SET nama_kategori = ?, deskripsi = ? WHERE id = ?",
  ).run(cleanName, (deskripsi || "").trim(), Number(id));

  return { id: Number(id) };
}

function deleteCategory(id) {
  const targetId = Number(id);
  if (targetId === 1) {
    throw new Error('Kategori bawaan "Umum" tidak dapat dihapus.');
  }

  const usage = db
    .prepare(
      "SELECT COUNT(*) AS count FROM items WHERE is_active = 1 AND category_id = ?",
    )
    .get(targetId);

  if (usage && usage.count > 0) {
    throw new Error(
      `Kategori tidak dapat dihapus karena masih digunakan oleh ${usage.count} barang.`,
    );
  }

  db.prepare("DELETE FROM categories WHERE id = ?").run(targetId);
  return { deleted: true };
}

/**
 * Mengambil seluruh lokasi rak beserta jumlah barang aktif di dalamnya
 */
function getLocations() {
  return db
    .prepare(
      `
      SELECT l.*, COUNT(i.id) AS total_barang
      FROM locations l
      LEFT JOIN items i ON i.location_id = l.id AND i.is_active = 1
      GROUP BY l.id
      ORDER BY l.kode_rak ASC
    `,
    )
    .all();
}

function createLocation({ kode_rak, keterangan_zona = "" }) {
  const cleanCode = (kode_rak || "").trim().toUpperCase();
  if (!cleanCode) {
    throw new Error("Kode rak wajib diisi.");
  }

  const info = db
    .prepare("INSERT INTO locations (kode_rak, keterangan_zona) VALUES (?, ?)")
    .run(cleanCode, (keterangan_zona || "").trim());

  return { id: Number(info.lastInsertRowid) };
}

function updateLocation({ id, kode_rak, keterangan_zona = "" }) {
  const cleanCode = (kode_rak || "").trim().toUpperCase();
  if (!cleanCode) {
    throw new Error("Kode rak wajib diisi.");
  }

  db.prepare(
    "UPDATE locations SET kode_rak = ?, keterangan_zona = ? WHERE id = ?",
  ).run(cleanCode, (keterangan_zona || "").trim(), Number(id));

  return { id: Number(id) };
}

function deleteLocation(id) {
  const targetId = Number(id);
  if (targetId === 1) {
    throw new Error('Lokasi rak bawaan "RAK-UTAMA" tidak dapat dihapus.');
  }

  const usage = db
    .prepare(
      "SELECT COUNT(*) AS count FROM items WHERE is_active = 1 AND location_id = ?",
    )
    .get(targetId);

  if (usage && usage.count > 0) {
    throw new Error(
      `Lokasi rak tidak dapat dihapus karena masih menyimpan ${usage.count} barang.`,
    );
  }

  db.prepare("DELETE FROM locations WHERE id = ?").run(targetId);
  return { deleted: true };
}

module.exports = {
  initDatabase,
  getDashboardSummary,
  getItems,
  createItem,
  recordStockMovement,
  getMovements,
  getMasterReferences,
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  getLocations,
  createLocation,
  updateLocation,
  deleteLocation,
  backupDatabase,
};
