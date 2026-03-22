# Sovereign WA Reseller v1.0

> "Alat Operasional Wajib Reseller Fashion Indonesia — Simpel, Aman, Praktis, PROFITABLE."

## Project Overview
- **Name**: Sovereign WA Reseller
- **Version**: 1.0 (MVP — Active & Deployed)
- **Goal**: Memberdayakan 5-8 juta reseller fashion Indonesia dengan tools digital berbasis WhatsApp
- **Target User**: Reseller fashion Indonesia yang operasionalnya 80%+ via WhatsApp
- **Business Model**: Freemium SaaS (Free trial 30 hari → Paid subscription Rp 29K-149K/bln)

## URLs
- **Production**: https://sovereign-wa-reseller.pages.dev
- **GitHub**: https://github.com/ganihypha/Sovereign-wa-reseller-kass
- **WA Bot Device**: 085643383832 (Fonnte — Connected)

## Current System Status
| Component | Status | Details |
|-----------|--------|---------|
| Web App | ACTIVE | sovereign-wa-reseller.pages.dev |
| WA Bot | CONNECTED | Device 085643383832 via Fonnte |
| Database | ACTIVE | Supabase PostgreSQL |
| Cloudflare | DEPLOYED | All secrets configured |

## Tech Stack
| Layer | Technology |
|-------|-----------|
| **Runtime** | Cloudflare Workers (Edge) |
| **Framework** | Hono.js (TypeScript) |
| **Frontend** | SPA in HTML + TailwindCSS CDN |
| **Database** | Supabase (PostgreSQL) |
| **WA Gateway** | Fonnte API (Device Token) |
| **Auth** | PIN-based (No WA + 6 digit PIN) |
| **Deployment** | Cloudflare Pages |

## Features (Completed v1.0)

### Core Operations
- [x] Auth: Login/Register dengan No WA + PIN
- [x] Dashboard: Ringkasan harian (order, revenue, pending, stok rendah)
- [x] Manajemen Produk: CRUD + update stok cepat (+/-)
- [x] Pencatatan Pesanan: Form order (Siapa, Beli Apa, Kirim Mana)
- [x] Status Order: Pending > Lunas > Proses > Selesai > Batal
- [x] Manajemen Pelanggan: Database pelanggan + total spent tracking
- [x] Laporan Harian: Omzet, pending, stok rendah
- [x] Template Chat WA: Invoice, Konfirmasi Stok, Resi, Follow-Up
- [x] Kirim WA: Single send + Broadcast via Fonnte API
- [x] WA Bot Webhook: Auto-reply (order, rekap, stok, help)

### WA Bot Commands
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
| GET | `/api/health` | Health check |
| POST | `/api/auth/login` | Login reseller |
| POST | `/api/auth/register` | Register reseller baru |
| GET | `/api/products?reseller_id=` | List produk |
| POST | `/api/products` | Tambah produk |
| PUT | `/api/products/:id` | Update produk/stok |
| DELETE | `/api/products/:id` | Soft delete produk |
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

## Data Architecture

### Database Schema (Supabase PostgreSQL)
```
resellers (id, wa_number, name, pin_hash, is_active)
    |
    +-- categories (id, reseller_id, name, emoji)
    +-- products (id, reseller_id, category_id, name, price_buy, price_sell, stock, unit)
    +-- customers (id, reseller_id, name, wa_number, address, total_orders, total_spent)
    +-- orders (id, order_code, reseller_id, customer_name, status, total_amount, notes)
    |   +-- order_items (id, order_id, product_id, product_name, qty, price_sell)
    +-- inventory_log (id, reseller_id, product_id, type, qty, notes)
    +-- daily_summaries (id, reseller_id, summary_date, total_orders, total_revenue)
```

## Features NOT YET Implemented (Next Steps)
- [ ] Katalog digital publik (shareable link per toko)
- [ ] Landing page marketing
- [ ] Freemium paywall system (Free/Starter/Business/Enterprise)
- [ ] Payment gateway (Midtrans/Xendit/manual)
- [ ] Referral system
- [ ] Image upload produk (Cloudflare R2)
- [ ] Auto follow-up engine
- [ ] Enhanced WA Bot commands
- [ ] Multi-admin per toko
- [ ] Analytics dashboard pro
- [ ] AI Smart Reply
- [ ] Export data CSV/PDF

## Monetization Roadmap
See: [ROADMAP-MONEY-MACHINE.md](docs/ROADMAP-MONEY-MACHINE.md)

### Pricing Model
| Tier | Harga | Fitur |
|------|-------|-------|
| **GRATIS** | Rp 0 (30 hari) | 20 produk, 50 order/bln, 10 WA/hari |
| **STARTER** | Rp 29.000/bln | 100 produk, 300 order/bln, katalog basic |
| **BUSINESS** | Rp 79.000/bln | Unlimited, broadcast, WA bot pro |
| **ENTERPRISE** | Rp 149.000/bln | Multi-admin, AI assistant, priority |

## Setup & Development

### Quick Start
```bash
git clone https://github.com/ganihypha/Sovereign-wa-reseller-kass.git
cd Sovereign-wa-reseller-kass
npm install

# Setup .dev.vars with your credentials
# SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_KEY, FONNTE_TOKEN

npm run build
npx wrangler pages dev dist --ip 0.0.0.0 --port 3000
```

### Deploy to Production
```bash
npm run build
npx wrangler pages deploy dist --project-name sovereign-wa-reseller
```

### Fonnte Webhook Setup
1. Buka https://md.fonnte.com
2. Pilih device > Edit
3. Webhook URL: `https://sovereign-wa-reseller.pages.dev/api/wa/webhook`
4. Autoread: ON

## Deployment Status
- **Platform**: Cloudflare Pages
- **Status**: ACTIVE
- **Last Updated**: 22 Maret 2026
- **Secrets**: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_KEY, FONNTE_TOKEN

---
*Sovereign WA Reseller v1.0 | 22 Maret 2026*
*"WhatsApp is where the money talks. Automate it."*
