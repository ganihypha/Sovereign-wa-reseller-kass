# Sovereign WA Reseller — Basic v1

> "Alat Operasional Wajib Reseller Fashion Indonesia — Simpel, Aman, Praktis."

## Project Overview
- **Name**: Sovereign WA Reseller (Basic Edition)
- **Version**: 1.0 (MVP)
- **Goal**: Memberdayakan 5-8 juta reseller fashion Indonesia yang masih pakai pencatatan manual dengan tools digital berbasis WhatsApp
- **Target User**: Reseller fashion Indonesia yang operasionalnya 80%+ via WhatsApp

## URLs
- **Production**: https://sovereign-wa-reseller.pages.dev
- **GitHub**: https://github.com/ganihypha/Sovereign-wa-reseller-kass
- **Sandbox**: https://3000-{sandbox-id}.sandbox.novita.ai

## Tech Stack
| Layer | Technology |
|-------|-----------|
| **Runtime** | Cloudflare Workers (Edge) |
| **Framework** | Hono.js (TypeScript) |
| **Frontend** | SPA in HTML + TailwindCSS CDN |
| **Database** | Supabase (PostgreSQL) |
| **WA Gateway** | Fonnte API |
| **Auth** | PIN-based (No WA + 6 digit PIN) |
| **Deployment** | Cloudflare Pages |
| **CI/CD** | Manual deploy via Wrangler |

## Features (Completed)

### Layer 1 — Core Operations (MVP)
- [x] **Auth**: Login/Register dengan No WA + PIN
- [x] **Dashboard**: Ringkasan harian (order, revenue, pending, stok rendah)
- [x] **Manajemen Produk**: CRUD produk + update stok cepat (+/-)
- [x] **Pencatatan Pesanan**: Form order WA-style (Siapa, Beli Apa, Kirim Mana)
- [x] **Status Order**: Pending > Lunas > Proses > Selesai > Batal
- [x] **Kasir & Rekap**: Catat pembayaran, kalkulasi total + ongkir
- [x] **Manajemen Pelanggan**: Database pelanggan + total spent tracking
- [x] **Laporan Harian**: Omzet, keuntungan, stok habis dalam 1 layar
- [x] **Template Chat WA**: Auto-copy Invoice, Konfirmasi Stok, Resi, Follow-Up
- [x] **Kirim WA**: Single send + Broadcast via Fonnte API
- [x] **WA Bot Webhook**: Auto-reply untuk order, rekap, stok, help via WA

### Layer 2 — WhatsApp Bot Commands
| Command | Fungsi |
|---------|--------|
| `help` / `halo` / `menu` | Tampilkan menu |
| `order [nama] [produk] [qty] [harga] [lunas/belum]` | Catat order |
| `rekap` / `laporan` | Rekap hari ini |
| `cek order` / `belum lunas` | Lihat order pending |
| `lunas ORD-0001` | Tandai lunas |
| `stok semua` / `cek stok` | Cek semua stok |
| `daftar produk` / `katalog` | Lihat katalog |
| `tambah produk [nama] [harga] [stok]` | Tambah produk baru |

## API Endpoints
| Method | Path | Fungsi |
|--------|------|--------|
| POST | `/api/auth/login` | Login reseller |
| POST | `/api/auth/register` | Register reseller baru |
| GET | `/api/products?reseller_id=` | List produk |
| POST | `/api/products` | Tambah produk |
| PUT | `/api/products/:id` | Update produk/stok |
| DELETE | `/api/products/:id` | Soft delete produk |
| GET | `/api/categories?reseller_id=` | List kategori |
| POST | `/api/categories` | Tambah kategori |
| GET | `/api/orders?reseller_id=&status=&date_from=&date_to=` | List order |
| POST | `/api/orders` | Buat order baru |
| PUT | `/api/orders/:id` | Update status order |
| GET | `/api/customers?reseller_id=` | List pelanggan |
| POST | `/api/customers` | Tambah pelanggan |
| PUT | `/api/customers/:id` | Update pelanggan |
| GET | `/api/reports/daily?reseller_id=&date=` | Laporan harian |
| GET | `/api/reports/summary?reseller_id=&days=` | Summary multi-hari |
| POST | `/api/wa/send` | Kirim WA single |
| POST | `/api/wa/broadcast` | Broadcast WA |
| POST | `/api/wa/template` | Generate template WA |
| POST | `/api/wa/webhook` | Webhook dari Fonnte |
| GET | `/api/health` | Health check |

## Data Architecture

### Database Schema (Supabase PostgreSQL)
```
resellers (id, wa_number, name, pin_hash, is_active)
    |
    ├── categories (id, reseller_id, name, emoji)
    |
    ├── products (id, reseller_id, category_id, name, price_buy, price_sell, stock, unit, is_active)
    |
    ├── customers (id, reseller_id, name, wa_number, address, total_orders, total_spent)
    |
    ├── orders (id, order_code, reseller_id, customer_id, customer_name, status, payment_method, total_amount, notes)
    |   └── order_items (id, order_id, product_id, product_name, qty, price_sell)
    |
    ├── inventory_log (id, reseller_id, product_id, product_name, type, qty, notes)
    |
    └── daily_summaries (id, reseller_id, summary_date, total_orders, total_revenue, total_profit)
```

### Data Flow
```
Customer WA → Fonnte Webhook → CF Worker → Parse Command → Supabase CRUD → Fonnte Reply → Customer WA
Reseller Web → API Call → CF Worker → Supabase CRUD → JSON Response → Update UI
```

## User Guide

### Untuk Reseller (Pengguna)
1. **Buka** https://sovereign-wa-reseller.pages.dev
2. **Daftar** dengan Nomor WA dan Nama Toko
3. **Tambah Produk** di tab Produk (nama, harga modal, harga jual, stok)
4. **Catat Order** di tab Order → isi nama pembeli, pilih produk, qty, status bayar
5. **Kirim Invoice** langsung ke WA pembeli via tab WhatsApp
6. **Cek Laporan** di tab Laporan untuk rekap harian

### Untuk Developer
```bash
# Clone & install
git clone https://github.com/ganihypha/Sovereign-wa-reseller-kass.git
cd Sovereign-wa-reseller-kass
npm install

# Setup env
cp .dev.vars.example .dev.vars  # Edit with your keys

# Development
npm run build
npm run dev:sandbox  # or: npx wrangler pages dev dist --ip 0.0.0.0 --port 3000

# Deploy
npm run deploy
```

## Features NOT YET Implemented
- [ ] Katalog digital shareable (link publik per toko)
- [ ] Image upload produk (Cloudflare R2)
- [ ] Reminder follow-up otomatis
- [ ] Multi-admin per toko
- [ ] Scout AI (analisis potensi lead)
- [ ] Closer AI (generate template closing)
- [ ] Referral system
- [ ] Pricing/subscription management
- [ ] PWA offline support
- [ ] Data export (CSV/PDF)

## Recommended Next Steps
1. **Setup Fonnte Webhook**: Pointing ke `https://sovereign-wa-reseller.pages.dev/api/wa/webhook`
2. **Katalog Publik**: Buat halaman `/catalog/:slug` yang shareable via WA
3. **Image Upload**: Integrate Cloudflare R2 untuk foto produk
4. **Scout AI**: Implement lead scoring berbasis order history
5. **Referral System**: Kode referral untuk akuisisi reseller baru

## Deployment
- **Platform**: Cloudflare Pages
- **Status**: ACTIVE
- **Last Updated**: 22 Maret 2026
- **Secrets**: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_KEY, FONNTE_TOKEN

## Pricing Model (Planned)
| Tier | Harga | Fitur |
|------|-------|-------|
| **Gratis** | Rp 0 (30 hari) | Max 50 produk, 100 order/bulan |
| **Basic** | Rp 49.000/bln | Unlimited produk/order, laporan lengkap |
| **Pro** | Rp 99.000/bln | WA Bot, katalog online, multi-admin |

---
*Sovereign WA Reseller Basic v1 | 22 Maret 2026*
*"WhatsApp is where the money talks. Automate it."*
