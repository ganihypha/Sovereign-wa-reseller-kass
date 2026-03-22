# SOVEREIGN WA RESELLER — Architecture Document v1.0
**Date**: 22 Maret 2026 | **Status**: ACTIVE | **Author**: Sovereign Architect

---

## 1. Executive Summary
Sovereign WA Reseller Engine adalah platform micro-SaaS berbasis WhatsApp yang dirancang untuk memberdayakan reseller fashion di Indonesia. Menggunakan arsitektur modern serverless (Cloudflare Workers), database real-time (Supabase), dan WhatsApp Gateway API (Fonnte).

## 2. System Architecture

### 2.1 Layer Model
```
Layer 3 — Presentation Layer
├── WA Interface (Chat Bot)         → Fonnte Webhook
├── Web Dashboard (Reseller SPA)    → Cloudflare Pages
└── Katalog Publik (Future)         → Cloudflare Pages

Layer 2 — Business Logic Layer
├── Order Engine                    → Hono.js Routes
├── Inventory Engine                → Hono.js Routes
├── Payment Tracker                 → Hono.js Routes
├── WA Template Engine              → Hono.js Routes
└── AI Agent Engine (Future)        → Claude API

Layer 1 — Data Layer
├── Supabase (PostgreSQL)           → Relational data
├── Cloudflare R2 (Future)          → Image/file storage
└── Cloudflare KV (Future)          → Cache/session

Layer 0 — Infrastructure
├── Cloudflare Workers              → Serverless compute
├── Cloudflare Pages                → Static hosting + Edge functions
└── Fonnte WA API                   → WhatsApp gateway
```

### 2.2 Request Flow
```
┌─────────────┐     ┌──────────┐     ┌───────────────┐     ┌──────────┐
│  Customer    │────▶│  Fonnte  │────▶│  CF Worker     │────▶│ Supabase │
│  (WhatsApp)  │◀────│  API     │◀────│  (Hono.js)     │◀────│ (PostgreSQL)
└─────────────┘     └──────────┘     └───────────────┘     └──────────┘

┌─────────────┐                      ┌───────────────┐     ┌──────────┐
│  Reseller   │─────────────────────▶│  CF Worker     │────▶│ Supabase │
│  (Web SPA)  │◀─────────────────────│  (Hono.js)     │◀────│ (PostgreSQL)
└─────────────┘                      └───────────────┘     └──────────┘
```

## 3. Tech Stack Detail

| Component | Technology | Why |
|-----------|-----------|-----|
| Runtime | Cloudflare Workers | Global edge, <50ms latency, free tier generous |
| Framework | Hono.js | Ultra-lightweight (14KB), built for Workers |
| Database | Supabase PostgreSQL | Free tier, realtime, RLS, auto-REST API |
| WA Gateway | Fonnte API | Murah (Rp25K/bln), 5 menit setup, no approval |
| Frontend | SPA HTML + Tailwind CDN | Zero build, fast load, mobile-first |
| Auth | Custom PIN-based | Sesuai UX reseller (No WA + PIN sederhana) |
| Deployment | Cloudflare Pages | Auto SSL, global CDN, free tier |

## 4. Database Schema

### 4.1 Entity Relationship
```
resellers 1──N products
resellers 1──N categories
resellers 1──N customers
resellers 1──N orders
resellers 1──N inventory_log
resellers 1──N daily_summaries

orders    1──N order_items
products  1──N order_items
categories 1──N products
customers 1──N orders (via customer_id)
```

### 4.2 Tables
- **resellers**: Pengguna utama (reseller)
- **products**: Katalog produk per reseller
- **categories**: Kategori produk
- **customers**: Database pelanggan per reseller
- **orders**: Pesanan dengan auto-generated order_code (ORD-XXXX)
- **order_items**: Detail item per order
- **inventory_log**: Log perubahan stok
- **daily_summaries**: Cache rekap harian

## 5. Security Design

| Aspect | Implementation |
|--------|---------------|
| Auth | PIN-based login (No WA + PIN) |
| API Keys | Stored in Cloudflare Secrets (never in code) |
| Database | Supabase service_role via server-side only |
| Transport | HTTPS/TLS 1.3 everywhere |
| Webhook | Fonnte signature validation |
| CORS | Enabled on /api/* routes |
| Data Isolation | reseller_id filter on all queries |

## 6. Deployment Architecture

### 6.1 Environments
| Env | Platform | Database |
|-----|----------|----------|
| DEV | Local (wrangler pages dev) | Supabase (same project) |
| PROD | Cloudflare Pages | Supabase (same project) |

### 6.2 CI/CD
```
Developer → git push → manual `npm run deploy` → Cloudflare Pages
```

### 6.3 Environment Variables
- `SUPABASE_URL` — Supabase project URL
- `SUPABASE_ANON_KEY` — Public anon key
- `SUPABASE_SERVICE_KEY` — Server-side service role key
- `FONNTE_TOKEN` — Fonnte device token

## 7. Scalability Considerations

| Metric | Current (Free) | Paid Plan |
|--------|---------------|-----------|
| Workers requests | 100K/day | 10M/month |
| CPU time | 10ms/request | 30ms/request |
| Supabase rows | 500MB | 8GB+ |
| Supabase API | 500 req/sec | 1000+ req/sec |
| Fonnte messages | 10/day (free) | 3000/month |

## 8. Future Architecture (V2+)

```
Phase 2: Multi-Category Engine
├── Generic category system (bukan hanya fashion)
├── Katalog publik per toko (shareable URL)
├── Image upload via R2
└── Referral engine

Phase 3: AI-Powered
├── Scout AI (lead scoring via Claude API)
├── Closer AI (auto-generate closing templates)
├── Smart reorder alerts
└── Customer segmentation

Phase 4: Scale
├── Multi-admin per toko
├── Subscription/payment integration
├── WA Business API migration (from Fonnte)
├── Mobile app (PWA → native)
└── Analytics dashboard
```

---
*Architecture Document v1.0 | 22 Maret 2026*
