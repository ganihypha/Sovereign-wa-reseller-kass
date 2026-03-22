# Sovereign WA Reseller — Basic v1

> **"Alat Operasional Wajib Reseller Fashion Indonesia — Simpel, Aman, Praktis."**

## Project Overview
- **Name**: Sovereign WA Reseller (Basic Edition)
- **Version**: 1.0 (MVP)
- **Goal**: Mesin operasional berbasis web (PWA) untuk reseller fashion Indonesia yang beroperasi via WhatsApp
- **Tech Stack**: Hono.js + Cloudflare Pages + Supabase (PostgreSQL) + Fonnte WA API + TailwindCSS

## Features (v1 MVP)

### ✅ Dashboard
- Ringkasan harian: total order, pemasukan, belum lunas, stok rendah
- Aksi cepat: Order Baru, Cek Stok, Kirim WA, Laporan
- Alert stok rendah (< 3 pcs)
- Order terbaru hari ini

### ✅ Manajemen Produk & Stok
- CRUD produk (nama, harga modal, harga jual, stok, satuan)
- Tombol +/- cepat untuk update stok
- Peringatan stok rendah (animasi pulse)
- Search/filter produk
- Kalkulasi margin otomatis

### ✅ Manajemen Pesanan (WA-Style)
- Form input meniru alur chat: Siapa → Beli Apa → Kirim Kemana
- Status pesanan: Pending / Lunas / Proses / Selesai / Batal
- Filter order berdasarkan status
- Detail order + action buttons
- Auto-deduct stok saat order masuk
- Auto-upsert customer dari order

### ✅ Manajemen Pelanggan
- Database pelanggan otomatis dari order
- Tracking total order & total belanja per pelanggan
- Quick chat WA dan follow-up langsung dari app
- Search pelanggan

### ✅ WhatsApp Integration (Fonnte API)
- Template Chat otomatis: Invoice, Konfirmasi Stok, Resi, Follow-Up
- Copy-to-clipboard template
- Kirim pesan WA langsung via Fonnte
- Broadcast ke semua pelanggan (dengan delay anti-ban)
- Webhook untuk auto-reply bot WA

### ✅ Laporan & Rekap Keuangan
- Rekap harian: total order, pemasukan, pending, tagihan
- Pilih tanggal untuk laporan historis
- Kirim rekap ke WA sendiri
- Low stock report

### ✅ WhatsApp Bot Commands
Via chat WA ke nomor yang terhubung Fonnte:
- `help` / `menu` — Lihat menu
- `order [nama] [produk] [qty] [harga] [lunas/belum]` — Catat order
- `rekap` — Rekap hari ini
- `cek order` — Order pending
- `lunas ORD-XXXX` — Tandai lunas
- `stok semua` — Cek semua stok
- `tambah produk [nama] [harga] [stok]` — Tambah produk
- `daftar produk` — Lihat katalog

## URL & Endpoints

### Web Dashboard
- **Development**: http://localhost:3000
- **Production**: (akan di-deploy ke Cloudflare Pages)

### API Endpoints
| Method | Path | Deskripsi |
|--------|------|-----------|
| GET | `/api/health` | Health check |
| POST | `/api/auth/login` | Login (WA number) |
| POST | `/api/auth/register` | Daftar baru |
| GET | `/api/products?reseller_id=` | List produk |
| POST | `/api/products` | Tambah produk |
| PUT | `/api/products/:id` | Update produk |
| DELETE | `/api/products/:id` | Hapus produk |
| GET | `/api/categories?reseller_id=` | List kategori |
| POST | `/api/categories` | Tambah kategori |
| GET | `/api/orders?reseller_id=&status=&date_from=&date_to=` | List order |
| POST | `/api/orders` | Buat order baru |
| PUT | `/api/orders/:id` | Update order |
| GET | `/api/customers?reseller_id=` | List pelanggan |
| POST | `/api/customers` | Tambah pelanggan |
| PUT | `/api/customers/:id` | Update pelanggan |
| GET | `/api/reports/daily?reseller_id=&date=` | Rekap harian |
| GET | `/api/reports/summary?reseller_id=&days=` | Summary multi-hari |
| POST | `/api/wa/send` | Kirim WA via Fonnte |
| POST | `/api/wa/broadcast` | Broadcast WA |
| POST | `/api/wa/template` | Generate template WA |
| POST | `/api/wa/webhook` | Fonnte webhook |

## Data Architecture

### Database: Supabase (PostgreSQL)
| Table | Deskripsi |
|-------|-----------|
| `resellers` | Pengguna (reseller) — id, wa_number, name |
| `categories` | Kategori produk |
| `products` | Katalog produk — name, price_buy, price_sell, stock, unit |
| `customers` | Database pelanggan — name, wa_number, address, total_orders |
| `orders` | Pesanan — order_code, status, total_amount, payment_method |
| `order_items` | Detail item per order |
| `inventory_log` | Log keluar-masuk stok |
| `daily_summaries` | Cache rekap harian |

### WhatsApp: Fonnte API
- Send single message, broadcast, webhook receive
- Auto-reply bot commands

## User Guide

1. **Buka app** → Masukkan nomor WA → Login/Daftar
2. **Dashboard** → Lihat ringkasan bisnis hari ini
3. **Tambah Produk** → Tab Produk → klik + → isi nama, harga, stok
4. **Catat Order** → Tab Order → klik + → isi pembeli, produk, qty
5. **Kirim Invoice** → Detail order → "Kirim Invoice WA"
6. **Cek Laporan** → Tab Laporan → pilih tanggal
7. **Broadcast** → Tab WA → tulis pesan → kirim ke semua pelanggan

## Environment Variables
```
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_ANON_KEY=xxx
SUPABASE_SERVICE_KEY=xxx
FONNTE_TOKEN=xxx
```

## Deployment
- **Platform**: Cloudflare Pages
- **Status**: ✅ Active (Development)
- **Last Updated**: 22 Maret 2026
