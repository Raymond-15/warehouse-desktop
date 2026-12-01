PRAGMA foreign_keys = ON;

-- 1. Tabel Pengguna (Petugas Lapangan & Admin)
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nama_lengkap TEXT NOT NULL,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('admin', 'staff')) DEFAULT 'staff',
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 2. Tabel Kategori Barang
CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nama_kategori TEXT UNIQUE NOT NULL,
  deskripsi TEXT
);

-- 3. Tabel Lokasi Rak Penyimpanan
CREATE TABLE IF NOT EXISTS locations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kode_rak TEXT UNIQUE NOT NULL,
  keterangan_zona TEXT
);

-- 4. Tabel Master Barang
CREATE TABLE IF NOT EXISTS items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sku TEXT UNIQUE NOT NULL,
  nama_barang TEXT NOT NULL,
  category_id INTEGER,
  location_id INTEGER,
  satuan TEXT NOT NULL DEFAULT 'pcs',
  stok_saat_ini INTEGER NOT NULL DEFAULT 0 CHECK(stok_saat_ini >= 0),
  stok_minimum INTEGER NOT NULL DEFAULT 5,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
  FOREIGN KEY (location_id) REFERENCES locations(id) ON DELETE SET NULL
);

-- 5. Tabel Buku Besar Riwayat Keluar-Masuk Stok
CREATE TABLE IF NOT EXISTS stock_movements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  tipe TEXT NOT NULL CHECK(tipe IN ('IN', 'OUT', 'ADJUSTMENT')),
  jumlah INTEGER NOT NULL CHECK(jumlah > 0),
  stok_sebelum INTEGER NOT NULL,
  stok_sesudah INTEGER NOT NULL,
  referensi TEXT,
  catatan TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE RESTRICT,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT
);

-- 6. Tabel Pengaturan Lokal & Status Aplikasi
CREATE TABLE IF NOT EXISTS app_settings (
  setting_key TEXT PRIMARY KEY,
  setting_value TEXT NOT NULL,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Indeks untuk menjaga pencarian ribuan barang tetap instan
CREATE INDEX IF NOT EXISTS idx_items_sku ON items(sku);
CREATE INDEX IF NOT EXISTS idx_items_nama ON items(nama_barang);
CREATE INDEX IF NOT EXISTS idx_items_active ON items(is_active);
CREATE INDEX IF NOT EXISTS idx_movements_date ON stock_movements(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_movements_item ON stock_movements(item_id);

-- Data Bawaan Awal (Seed Data)
INSERT OR IGNORE INTO users (id, nama_lengkap, username, password_hash, role)
VALUES (1, 'Administrator Gudang', 'admin', 'admin123', 'admin');

INSERT OR IGNORE INTO categories (id, nama_kategori, deskripsi)
VALUES (1, 'Umum', 'Kategori barang umum');

INSERT OR IGNORE INTO locations (id, kode_rak, keterangan_zona)
VALUES (1, 'RAK-UTAMA', 'Area penyimpanan utama');

INSERT OR IGNORE INTO app_settings (setting_key, setting_value) VALUES
  ('nama_gudang', 'Gudang Utama'),
  ('auto_check_update', '1'),
  ('last_backup_at', '-');