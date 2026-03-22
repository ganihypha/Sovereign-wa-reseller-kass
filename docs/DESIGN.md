# SOVEREIGN WA RESELLER — Design Document v1.0
**Date**: 22 Maret 2026 | **Status**: ACTIVE | **Author**: Sovereign Design Team

---

## 1. Design Philosophy
- **WA-First**: Semua fitur harus bisa diakses via WhatsApp
- **Mobile-First**: UI optimized untuk HP reseller (320-428px)
- **Dark Mode**: Premium feel, reduce eye strain untuk penggunaan malam
- **Speed**: Load time <3 detik, response API <500ms
- **Simplicity**: Reseller non-tech harus bisa pakai dalam 5 menit

## 2. UI/UX Design

### 2.1 Color System
```
Primary Gradient:  #4facfe → #00f2fe (Cyan Blue)
Success Gradient:  #11998e → #38ef7d (Green)
Danger Gradient:   #f5576c → #ff6b6b (Red)
Warning Gradient:  #fc4a1a → #f7b733 (Orange)
WhatsApp:          #25D366 → #128C7E (WA Green)
Background:        #0f0f1a (Deep Dark)
Card:              rgba(255,255,255,0.05) with blur
Text Primary:      #e0e0e0
Text Secondary:    #a0a0a0
```

### 2.2 Typography
- **Font**: Inter (Google Fonts)
- **Weights**: 300 (Light), 400 (Regular), 500 (Medium), 600 (SemiBold), 700 (Bold), 800 (ExtraBold)

### 2.3 Component Library
- **Cards**: Glassmorphism effect with blur
- **Buttons**: Gradient backgrounds with scale animation
- **Inputs**: Dark transparent with cyan focus glow
- **Modals**: Bottom sheet style (slide up from bottom)
- **Navigation**: Fixed bottom bar with icon + label
- **Badges**: Colored status badges (pending/lunas/proses/selesai/batal)
- **Toast**: Top-right notification with slide-in animation

### 2.4 Screen Flow
```
Login/Register
    ↓
Dashboard (Home)
├── Order Count, Revenue, Pending, Low Stock
├── Quick Actions (Order, Stok, WA, Laporan)
├── Low Stock Alert
└── Recent Orders

Products (Stok)
├── Search bar
├── Product cards with +/- stock buttons
└── Add/Edit modal

Orders (Pesanan)
├── Filter tabs (All, Pending, Lunas, Proses, Selesai, Batal)
├── Order cards with quick action buttons
└── Order detail modal with WA invoice

Customers (Pelanggan)
├── Search bar
├── Customer cards with total spent
└── Quick WA chat + follow-up buttons

WhatsApp
├── Template generator (Invoice, Stok, Resi, Follow-Up)
├── Copy to clipboard
├── Single send via Fonnte
└── Broadcast to all customers

Reports (Laporan)
├── Date picker
├── Daily summary grid
└── Send report to own WA
```

## 3. WA Bot Design

### 3.1 Conversation Flow
```
User sends any message → Fonnte Webhook
    ↓
Parse message text (case-insensitive)
    ↓
Match command?
├── YES → Execute command → Format reply → Send via Fonnte
└── NO  → Send "help" menu
```

### 3.2 Message Template Design
- Menggunakan WhatsApp formatting: *bold*, _italic_, ~strikethrough~
- Separator: ━━━━━━━━━━━━━━━━━━━━
- Emoji untuk visual hierarchy
- Clear CTA di setiap pesan

### 3.3 Anti-Ban Strategy
- Delay 5-30 detik antar pesan broadcast
- Max 30 pesan/menit
- Typing indicator sebelum reply (future)
- Variasi pesan untuk broadcast

## 4. Data Design

### 4.1 Order Status Machine
```
BARU (pending)
├── → LUNAS (pembayaran diterima)
│   ├── → PROSES (sedang dikemas/dikirim)
│   │   └── → SELESAI (delivered)
│   └── → SELESAI (langsung, jika cash/COD)
└── → BATAL (dibatalkan)
```

### 4.2 Auto-Generated Order Code
- Format: `ORD-XXXX` (4 digit sequence)
- Generated via PostgreSQL trigger
- Unique per database

### 4.3 Customer Auto-Upsert
- Saat order dibuat, customer otomatis dicreate/update
- `total_orders` dan `total_spent` auto-increment

## 5. Performance Design
- **Frontend**: Single HTML file, no build needed, CDN for libs
- **Backend**: Cloudflare Workers edge (< 50ms response)
- **Database**: Supabase with indexes on hot columns
- **Caching**: LocalStorage for user session

## 6. Responsive Breakpoints
| Device | Width | Notes |
|--------|-------|-------|
| Small Phone | 320px | Minimum supported |
| Regular Phone | 375-414px | Primary target |
| Large Phone | 428px | Max optimized |
| Tablet | 768px+ | Works but not optimized |

---
*Design Document v1.0 | 22 Maret 2026*
