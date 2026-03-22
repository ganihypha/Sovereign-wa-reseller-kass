-- ============================================
-- SOVEREIGN WA RESELLER — Supabase Schema v1
-- "Alat Operasional Wajib Reseller Fashion Indonesia"
-- ============================================

-- 1. RESELLERS (Pengguna sistem = reseller)
CREATE TABLE IF NOT EXISTS resellers (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  wa_number VARCHAR(20) UNIQUE NOT NULL,
  name VARCHAR(100),
  pin_hash VARCHAR(100),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- 2. CATEGORIES (Kategori produk)
CREATE TABLE IF NOT EXISTS categories (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  reseller_id UUID REFERENCES resellers(id) ON DELETE CASCADE,
  name VARCHAR(50) NOT NULL,
  emoji VARCHAR(10),
  created_at TIMESTAMP DEFAULT NOW()
);

-- 3. PRODUCTS (Katalog produk)
CREATE TABLE IF NOT EXISTS products (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  reseller_id UUID REFERENCES resellers(id) ON DELETE CASCADE,
  category_id UUID REFERENCES categories(id),
  name VARCHAR(100) NOT NULL,
  price_buy INTEGER DEFAULT 0,
  price_sell INTEGER NOT NULL,
  stock INTEGER DEFAULT 0,
  unit VARCHAR(20) DEFAULT 'pcs',
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- 4. CUSTOMERS (Pelanggan)
CREATE TABLE IF NOT EXISTS customers (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  reseller_id UUID REFERENCES resellers(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  wa_number VARCHAR(20),
  address TEXT,
  total_orders INTEGER DEFAULT 0,
  total_spent INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW()
);

-- 5. ORDERS (Pesanan)
CREATE TABLE IF NOT EXISTS orders (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  order_code VARCHAR(20) UNIQUE,
  reseller_id UUID REFERENCES resellers(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES customers(id),
  customer_name VARCHAR(100),
  status VARCHAR(20) DEFAULT 'pending',
  payment_method VARCHAR(20) DEFAULT 'cash',
  total_amount INTEGER DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- 6. ORDER ITEMS (Detail item)
CREATE TABLE IF NOT EXISTS order_items (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  order_id UUID REFERENCES orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id),
  product_name VARCHAR(100),
  qty INTEGER NOT NULL DEFAULT 1,
  price_sell INTEGER NOT NULL
);

-- 7. INVENTORY LOG
CREATE TABLE IF NOT EXISTS inventory_log (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  reseller_id UUID REFERENCES resellers(id),
  product_id UUID REFERENCES products(id),
  product_name VARCHAR(100),
  type VARCHAR(10) NOT NULL,
  qty INTEGER NOT NULL,
  notes TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

-- 8. DAILY SUMMARIES
CREATE TABLE IF NOT EXISTS daily_summaries (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  reseller_id UUID REFERENCES resellers(id),
  summary_date DATE NOT NULL,
  total_orders INTEGER DEFAULT 0,
  total_revenue INTEGER DEFAULT 0,
  total_profit INTEGER DEFAULT 0,
  orders_pending INTEGER DEFAULT 0,
  orders_lunas INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW()
);

-- ============================================
-- AUTO-GENERATE order_code
-- ============================================
CREATE SEQUENCE IF NOT EXISTS order_seq START 1;

CREATE OR REPLACE FUNCTION generate_order_code()
RETURNS TRIGGER AS $$
BEGIN
  NEW.order_code := 'ORD-' || LPAD(nextval('order_seq')::TEXT, 4, '0');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_order_code ON orders;
CREATE TRIGGER set_order_code
BEFORE INSERT ON orders
FOR EACH ROW
WHEN (NEW.order_code IS NULL)
EXECUTE FUNCTION generate_order_code();

-- ============================================
-- INDEXES
-- ============================================
CREATE INDEX IF NOT EXISTS idx_orders_reseller ON orders(reseller_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_products_reseller ON products(reseller_id);
CREATE INDEX IF NOT EXISTS idx_customers_reseller ON customers(reseller_id);
CREATE INDEX IF NOT EXISTS idx_resellers_wa ON resellers(wa_number);

-- ============================================
-- RLS DISABLED for service_role usage
-- (API uses service_role key, so RLS is bypassed)
-- ============================================
