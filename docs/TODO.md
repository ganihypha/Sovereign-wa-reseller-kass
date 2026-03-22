# SOVEREIGN WA RESELLER — TODO & Roadmap
**Date**: 22 Maret 2026 | **Status**: ACTIVE

---

## COMPLETED (v1.0 MVP)

### Core Features
- [x] Auth: Login/Register (No WA + PIN)
- [x] Dashboard: Rekap harian realtime
- [x] Product Management: CRUD + stok cepat (+/-)
- [x] Order Management: Create, update status, filter
- [x] Customer Management: Auto-upsert, total tracking
- [x] Daily Reports: Omzet, pending, stok rendah
- [x] WA Templates: Invoice, Stok, Resi, Follow-Up (auto-copy)
- [x] WA Send: Single message via Fonnte
- [x] WA Broadcast: Bulk send ke semua pelanggan
- [x] WA Bot Webhook: Auto-reply (order, rekap, stok, help)

### Infrastructure
- [x] Cloudflare Pages deployment
- [x] Supabase PostgreSQL schema
- [x] Fonnte API integration
- [x] GitHub repository
- [x] Environment secrets configured
- [x] Documentation (README, Architecture, Design)

---

## TODO — Short Term (Minggu 1-2)

### Priority 0 (Critical)
- [ ] **Fonnte Webhook Setup**: Point Fonnte device webhook ke `https://sovereign-wa-reseller.pages.dev/api/wa/webhook`
- [ ] **Test WA Bot End-to-End**: Kirim "help" ke nomor Fonnte, pastikan bot reply
- [ ] **Security Audit**: Rotate semua token yang pernah terexpose di chat logs

### Priority 1 (High)
- [ ] **PWA Manifest**: Update manifest.json dengan icon dan splash screen
- [ ] **Katalog Publik**: Halaman `/catalog/:reseller_slug` shareable via WA
- [ ] **Image Upload**: Foto produk via Cloudflare R2
- [ ] **Order Edit**: Bisa edit detail order yang sudah dibuat
- [ ] **Product Categories**: Filter produk by kategori
- [ ] **Search Order**: Cari order by nama pembeli / kode

### Priority 2 (Medium)
- [ ] **Customer Edit**: Edit data pelanggan
- [ ] **Inventory Log**: Riwayat perubahan stok
- [ ] **Multi-item Order**: Support multiple produk per order
- [ ] **Ongkir Calculator**: Integrasi RajaOngkir atau manual per kota
- [ ] **Export Data**: Download laporan CSV/PDF
- [ ] **WA Typing Indicator**: Show typing sebelum bot reply

---

## TODO — Medium Term (Bulan 1-2)

### Fitur Lanjutan
- [ ] **Reminder Follow-Up**: Auto WA setelah 7 hari tidak order
- [ ] **Reorder Alert**: WA ketika stok rendah
- [ ] **Daily Summary WA**: Auto kirim rekap harian ke reseller setiap jam 22.00
- [ ] **Customer Segmentation**: Tag pelanggan (loyal, new, dormant)
- [ ] **Discount System**: Diskon per produk atau per order
- [ ] **Multi-Admin**: Invite staff/partner ke toko

### Business
- [ ] **Subscription System**: Free → Basic → Pro
- [ ] **Payment Gateway**: Integrasi Midtrans/Xendit
- [ ] **Referral System**: Kode referral dengan reward
- [ ] **Landing Page**: Marketing page terpisah

---

## TODO — Long Term (Bulan 3-6)

### AI-Powered Features
- [ ] **Scout AI**: Analisis lead potential dari riwayat chat
- [ ] **Closer AI**: Generate template closing personalized
- [ ] **Smart Reorder**: Prediksi kebutuhan restock berdasarkan pattern
- [ ] **Sentiment Analysis**: Analisis mood pelanggan dari chat

### Scale
- [ ] **WA Business API Migration**: Dari Fonnte ke Meta resmi
- [ ] **Multi-Category Engine**: Bukan hanya fashion (FnB, Kosmetik, dll)
- [ ] **Native Mobile App**: PWA → React Native / Flutter
- [ ] **Analytics Dashboard**: Chart trend, conversion rate
- [ ] **API Marketplace**: Integrasi Shopee/Tokopedia/Bukalapak

---

## KNOWN ISSUES
1. Manifest.json loading error (500) — perlu fix static serving
2. CDN Tailwind warning di production — migrate ke build-time Tailwind
3. No PIN hashing yet — implement bcrypt/SHA-256

---

## KPI TARGETS
| Metric | D+30 | D+90 |
|--------|------|------|
| Registered Users | 50 | 500 |
| Weekly Active Users | 30 | 300 |
| Paid Conversion | - | 20% |
| MRR | - | Rp 5.000.000 |
| User Retention D+7 | 40% | 65% |
| NPS | +20 | +50 |

---
*TODO Document v1.0 | 22 Maret 2026*
*"Build. Measure. Learn. Repeat."*
