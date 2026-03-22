// ============================================
// SOVEREIGN WA RESELLER — Basic v1
// Stack: Hono + Cloudflare Pages + Supabase + Fonnte
// "Alat Operasional Wajib Reseller Fashion Indonesia"
// ============================================
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { createClient, SupabaseClient } from '@supabase/supabase-js'

type Bindings = {
  SUPABASE_URL: string
  SUPABASE_ANON_KEY: string
  SUPABASE_SERVICE_KEY: string
  FONNTE_TOKEN: string
}

const app = new Hono<{ Bindings: Bindings }>()

// Middleware
app.use('/api/*', cors())

// Helper: create Supabase client
function getSupabase(c: any): SupabaseClient {
  return createClient(c.env.SUPABASE_URL, c.env.SUPABASE_SERVICE_KEY)
}

// ══════════════════════════════════════════════
// API ROUTES — PRODUCTS
// ══════════════════════════════════════════════
app.get('/api/products', async (c) => {
  const sb = getSupabase(c)
  const resellerId = c.req.query('reseller_id')
  if (!resellerId) return c.json({ error: 'reseller_id required' }, 400)

  const { data, error } = await sb.from('products')
    .select('*')
    .eq('reseller_id', resellerId)
    .eq('is_active', true)
    .order('name')
  if (error) return c.json({ error: error.message }, 500)
  return c.json(data)
})

app.post('/api/products', async (c) => {
  const sb = getSupabase(c)
  const body = await c.req.json()
  const { data, error } = await sb.from('products')
    .insert(body).select().single()
  if (error) return c.json({ error: error.message }, 500)
  return c.json(data)
})

app.put('/api/products/:id', async (c) => {
  const sb = getSupabase(c)
  const id = c.req.param('id')
  const body = await c.req.json()
  body.updated_at = new Date().toISOString()
  const { data, error } = await sb.from('products')
    .update(body).eq('id', id).select().single()
  if (error) return c.json({ error: error.message }, 500)
  return c.json(data)
})

app.delete('/api/products/:id', async (c) => {
  const sb = getSupabase(c)
  const id = c.req.param('id')
  const { error } = await sb.from('products')
    .update({ is_active: false }).eq('id', id)
  if (error) return c.json({ error: error.message }, 500)
  return c.json({ success: true })
})

// ══════════════════════════════════════════════
// API ROUTES — CATEGORIES
// ══════════════════════════════════════════════
app.get('/api/categories', async (c) => {
  const sb = getSupabase(c)
  const resellerId = c.req.query('reseller_id')
  if (!resellerId) return c.json({ error: 'reseller_id required' }, 400)
  const { data, error } = await sb.from('categories')
    .select('*').eq('reseller_id', resellerId).order('name')
  if (error) return c.json({ error: error.message }, 500)
  return c.json(data)
})

app.post('/api/categories', async (c) => {
  const sb = getSupabase(c)
  const body = await c.req.json()
  const { data, error } = await sb.from('categories')
    .insert(body).select().single()
  if (error) return c.json({ error: error.message }, 500)
  return c.json(data)
})

// ══════════════════════════════════════════════
// API ROUTES — ORDERS
// ══════════════════════════════════════════════
app.get('/api/orders', async (c) => {
  const sb = getSupabase(c)
  const resellerId = c.req.query('reseller_id')
  const status = c.req.query('status')
  const dateFrom = c.req.query('date_from')
  const dateTo = c.req.query('date_to')
  if (!resellerId) return c.json({ error: 'reseller_id required' }, 400)

  let query = sb.from('orders')
    .select('*, order_items(*, products(name))')
    .eq('reseller_id', resellerId)
    .order('created_at', { ascending: false })

  if (status && status !== 'all') query = query.eq('status', status)
  if (dateFrom) query = query.gte('created_at', `${dateFrom}T00:00:00`)
  if (dateTo) query = query.lte('created_at', `${dateTo}T23:59:59`)

  const { data, error } = await query.limit(100)
  if (error) return c.json({ error: error.message }, 500)
  return c.json(data)
})

app.post('/api/orders', async (c) => {
  const sb = getSupabase(c)
  const body = await c.req.json()
  const { items, ...orderData } = body

  // Insert order
  const { data: order, error: orderErr } = await sb.from('orders')
    .insert(orderData).select().single()
  if (orderErr) return c.json({ error: orderErr.message }, 500)

  // Insert order items and update stock
  if (items && items.length > 0) {
    const orderItems = items.map((item: any) => ({
      order_id: order.id,
      product_id: item.product_id,
      product_name: item.product_name,
      qty: item.qty,
      price_sell: item.price_sell
    }))
    await sb.from('order_items').insert(orderItems)

    // Deduct stock
    for (const item of items) {
      if (item.product_id) {
        const { data: prod } = await sb.from('products')
          .select('stock').eq('id', item.product_id).single()
        if (prod) {
          await sb.from('products')
            .update({ stock: Math.max(0, prod.stock - item.qty) })
            .eq('id', item.product_id)
        }
      }
    }
  }

  // Upsert customer
  if (body.customer_name) {
    const { data: existing } = await sb.from('customers')
      .select('*')
      .eq('reseller_id', body.reseller_id)
      .ilike('name', body.customer_name)
      .single()

    if (existing) {
      await sb.from('customers').update({
        total_orders: existing.total_orders + 1,
        total_spent: existing.total_spent + (body.total_amount || 0)
      }).eq('id', existing.id)
    } else {
      await sb.from('customers').insert({
        reseller_id: body.reseller_id,
        name: body.customer_name,
        wa_number: body.customer_wa || null,
        address: body.customer_address || null,
        total_orders: 1,
        total_spent: body.total_amount || 0
      })
    }
  }

  return c.json(order)
})

app.put('/api/orders/:id', async (c) => {
  const sb = getSupabase(c)
  const id = c.req.param('id')
  const body = await c.req.json()
  body.updated_at = new Date().toISOString()
  const { data, error } = await sb.from('orders')
    .update(body).eq('id', id).select().single()
  if (error) return c.json({ error: error.message }, 500)
  return c.json(data)
})

// ══════════════════════════════════════════════
// API ROUTES — CUSTOMERS
// ══════════════════════════════════════════════
app.get('/api/customers', async (c) => {
  const sb = getSupabase(c)
  const resellerId = c.req.query('reseller_id')
  if (!resellerId) return c.json({ error: 'reseller_id required' }, 400)
  const { data, error } = await sb.from('customers')
    .select('*').eq('reseller_id', resellerId)
    .order('total_spent', { ascending: false })
  if (error) return c.json({ error: error.message }, 500)
  return c.json(data)
})

app.post('/api/customers', async (c) => {
  const sb = getSupabase(c)
  const body = await c.req.json()
  const { data, error } = await sb.from('customers')
    .insert(body).select().single()
  if (error) return c.json({ error: error.message }, 500)
  return c.json(data)
})

app.put('/api/customers/:id', async (c) => {
  const sb = getSupabase(c)
  const id = c.req.param('id')
  const body = await c.req.json()
  const { data, error } = await sb.from('customers')
    .update(body).eq('id', id).select().single()
  if (error) return c.json({ error: error.message }, 500)
  return c.json(data)
})

// ══════════════════════════════════════════════
// API ROUTES — REPORTS / REKAP
// ══════════════════════════════════════════════
app.get('/api/reports/daily', async (c) => {
  const sb = getSupabase(c)
  const resellerId = c.req.query('reseller_id')
  const date = c.req.query('date') || new Date().toISOString().split('T')[0]
  if (!resellerId) return c.json({ error: 'reseller_id required' }, 400)

  const { data: orders } = await sb.from('orders')
    .select('status, total_amount, customer_name, notes, created_at')
    .eq('reseller_id', resellerId)
    .gte('created_at', `${date}T00:00:00`)
    .lte('created_at', `${date}T23:59:59`)

  const totalOrders = orders?.length || 0
  const lunas = orders?.filter(o => o.status === 'lunas') || []
  const pending = orders?.filter(o => o.status === 'pending') || []
  const totalRevenue = lunas.reduce((s, o) => s + o.total_amount, 0)
  const totalAll = orders?.reduce((s, o) => s + (o.total_amount || 0), 0) || 0

  // Get low stock products
  const { data: lowStock } = await sb.from('products')
    .select('name, stock, unit')
    .eq('reseller_id', resellerId)
    .eq('is_active', true)
    .lte('stock', 3)

  return c.json({
    date,
    total_orders: totalOrders,
    orders_lunas: lunas.length,
    orders_pending: pending.length,
    total_revenue: totalRevenue,
    total_tagihan: totalAll,
    low_stock_products: lowStock || [],
    recent_orders: orders?.slice(0, 10) || []
  })
})

app.get('/api/reports/summary', async (c) => {
  const sb = getSupabase(c)
  const resellerId = c.req.query('reseller_id')
  const days = parseInt(c.req.query('days') || '7')
  if (!resellerId) return c.json({ error: 'reseller_id required' }, 400)

  const fromDate = new Date()
  fromDate.setDate(fromDate.getDate() - days)

  const { data: orders } = await sb.from('orders')
    .select('status, total_amount, created_at')
    .eq('reseller_id', resellerId)
    .gte('created_at', fromDate.toISOString())

  // Group by date
  const dailyData: Record<string, { revenue: number; orders: number }> = {}
  orders?.forEach(o => {
    const d = o.created_at.split('T')[0]
    if (!dailyData[d]) dailyData[d] = { revenue: 0, orders: 0 }
    dailyData[d].orders++
    if (o.status === 'lunas') dailyData[d].revenue += o.total_amount
  })

  const { data: totalProducts } = await sb.from('products')
    .select('id', { count: 'exact' })
    .eq('reseller_id', resellerId).eq('is_active', true)

  const { data: totalCustomers } = await sb.from('customers')
    .select('id', { count: 'exact' })
    .eq('reseller_id', resellerId)

  return c.json({
    period_days: days,
    daily_data: dailyData,
    total_products: totalProducts?.length || 0,
    total_customers: totalCustomers?.length || 0
  })
})

// ══════════════════════════════════════════════
// API ROUTES — WHATSAPP (FONNTE)
// ══════════════════════════════════════════════
app.post('/api/wa/send', async (c) => {
  const { target, message } = await c.req.json()
  const token = c.env.FONNTE_TOKEN

  const formData = new URLSearchParams()
  formData.append('target', target)
  formData.append('message', message)
  formData.append('countryCode', '62')

  const res = await fetch('https://api.fonnte.com/send', {
    method: 'POST',
    headers: { 'Authorization': token },
    body: formData
  })
  return c.json(await res.json())
})

app.post('/api/wa/broadcast', async (c) => {
  const { message, targets } = await c.req.json()
  const token = c.env.FONNTE_TOKEN

  const formData = new URLSearchParams()
  formData.append('target', targets.join(','))
  formData.append('message', message)
  formData.append('countryCode', '62')
  formData.append('delay', '10-30')

  const res = await fetch('https://api.fonnte.com/send', {
    method: 'POST',
    headers: { 'Authorization': token },
    body: formData
  })
  return c.json(await res.json())
})

// WA Template generator
app.post('/api/wa/template', async (c) => {
  const body = await c.req.json()
  const { type, data } = body

  let template = ''
  if (type === 'invoice') {
    template = `📋 *INVOICE*
━━━━━━━━━━━━━━━━━━━━
🆔 *${data.order_code || '-'}*
👤 Pembeli: ${data.customer_name}
📦 Item: ${data.items || '-'}
💰 Total: *Rp ${Number(data.total).toLocaleString('id-ID')}*
💳 Status: ${data.status === 'lunas' ? '✅ Lunas' : '⏳ Belum Lunas'}
${data.ongkir ? `🚚 Ongkir: Rp ${Number(data.ongkir).toLocaleString('id-ID')}` : ''}
━━━━━━━━━━━━━━━━━━━━
_Terima kasih sudah belanja! 🙏_`
  } else if (type === 'stock_confirm') {
    template = `📦 *KONFIRMASI STOK*
━━━━━━━━━━━━━━━━━━━━
${data.products?.map((p: any) => `✅ ${p.name}: *${p.stock} ${p.unit || 'pcs'}* — Rp ${Number(p.price).toLocaleString('id-ID')}`).join('\n') || 'Kosong'}
━━━━━━━━━━━━━━━━━━━━
_Mau order? Langsung chat aja ya! 😊_`
  } else if (type === 'resi') {
    template = `🚚 *NOTIFIKASI PENGIRIMAN*
━━━━━━━━━━━━━━━━━━━━
🆔 Order: *${data.order_code || '-'}*
👤 Penerima: ${data.customer_name}
📦 Item: ${data.items || '-'}
🏷️ Resi: *${data.resi || '-'}*
🚚 Ekspedisi: ${data.ekspedisi || '-'}
━━━━━━━━━━━━━━━━━━━━
_Paket sedang dalam perjalanan! 📮_`
  } else if (type === 'follow_up') {
    template = `Hai ${data.customer_name}! 👋

Gimana barangnya, udah sampai dengan selamat? 😊

Kalau ada yang mau diorder lagi, langsung chat aja ya!
${data.promo ? `\n🔥 *PROMO:* ${data.promo}` : ''}

_Makasih udah jadi pelanggan setia! 🙏_`
  }

  return c.json({ template })
})

// Fonnte Webhook (incoming WA messages)
app.post('/api/wa/webhook', async (c) => {
  try {
    const body = await c.req.json()
    const { sender, message } = body
    if (!sender || !message) return c.json({ status: 'ignored' })
    if (body.isFromMe === true || body.isFromMe === 'true') return c.json({ status: 'ignored' })

    const sb = getSupabase(c)
    const token = c.env.FONNTE_TOKEN

    // Log incoming message
    // We handle WA bot logic here (simplified)
    const text = message.trim().toLowerCase()

    // Find or create reseller
    let { data: reseller } = await sb.from('resellers')
      .select('*').eq('wa_number', sender).single()

    if (!reseller) {
      const { data: newR } = await sb.from('resellers')
        .insert({ wa_number: sender, name: `Reseller ${sender.slice(-4)}` })
        .select().single()
      reseller = newR
    }

    if (!reseller) return c.json({ status: 'error' })

    let reply = ''

    if (['help', 'halo', 'hi', 'menu', 'mulai'].includes(text)) {
      reply = `👋 *Halo! Aku asisten bisnis WA kamu* 😊\n\n📦 *CATAT ORDER*\n_order [nama] [produk] [qty] [harga] [lunas/belum]_\n\n📊 *REKAP*\nKetik: _rekap_\n\n⏳ *ORDER PENDING*\nKetik: _cek order_\n\n✅ *TANDAI LUNAS*\n_lunas ORD-0001_\n\n📦 *STOK*\n_stok semua_ atau _stok [produk] [qty]_\n\n🛍️ *PRODUK*\n_daftar produk_ atau _tambah produk [nama] [harga] [stok]_`
    } else if (text.startsWith('order ')) {
      const parts = message.substring(6).trim().split(' ')
      if (parts.length >= 4) {
        const customerName = parts[0]
        const statusRaw = parts[parts.length - 1].toLowerCase()
        const harga = parseInt(parts[parts.length - 2]) || 0
        const qty = parseInt(parts[parts.length - 3]) || 1
        const productName = parts.slice(1, parts.length - 3).join(' ') || parts[1]
        const status = statusRaw === 'lunas' ? 'lunas' : 'pending'
        const total = qty * harga

        const { data: order } = await sb.from('orders').insert({
          reseller_id: reseller.id, customer_name: customerName,
          status, total_amount: total, notes: `${productName} x${qty}`
        }).select().single()

        reply = `📋 *ORDER DICATAT!*\n━━━━━━━━━━━━━━━━━━━━\n🆔 *${order?.order_code || 'NEW'}*\n👤 ${customerName}\n📦 ${productName} ×${qty}\n💰 Rp ${total.toLocaleString('id-ID')}\n${status === 'lunas' ? '✅' : '⏳'} ${status === 'lunas' ? 'Lunas' : 'Belum Lunas'}\n━━━━━━━━━━━━━━━━━━━━`
      } else {
        reply = `⚠️ Format: _order [nama] [produk] [qty] [harga] [lunas/belum]_`
      }
    } else if (['rekap', 'laporan', 'summary'].includes(text)) {
      const today = new Date().toISOString().split('T')[0]
      const { data: orders } = await sb.from('orders').select('status, total_amount')
        .eq('reseller_id', reseller.id)
        .gte('created_at', `${today}T00:00:00`).lte('created_at', `${today}T23:59:59`)

      const revenue = orders?.filter(o => o.status === 'lunas').reduce((s, o) => s + o.total_amount, 0) || 0
      const pendingCount = orders?.filter(o => o.status === 'pending').length || 0
      reply = `📊 *REKAP HARI INI*\n━━━━━━━━━━━━━━━━━━━━\n🛍️ Total Order: ${orders?.length || 0}\n✅ Lunas: ${(orders?.length || 0) - pendingCount} | ⏳ Pending: ${pendingCount}\n💰 Masuk: *Rp ${revenue.toLocaleString('id-ID')}*\n━━━━━━━━━━━━━━━━━━━━`
    } else if (text === 'cek order' || text === 'belum lunas') {
      const { data: orders } = await sb.from('orders')
        .select('order_code, customer_name, total_amount, created_at')
        .eq('reseller_id', reseller.id).eq('status', 'pending')
        .order('created_at', { ascending: false }).limit(10)

      if (!orders?.length) {
        reply = `✅ Tidak ada order pending. Semua sudah lunas! 🎉`
      } else {
        reply = `⏳ *ORDER BELUM LUNAS*\n━━━━━━━━━━━━━━━━━━━━\n`
        orders.forEach(o => {
          reply += `🔸 *${o.order_code}* — ${o.customer_name} | Rp ${o.total_amount.toLocaleString('id-ID')}\n`
        })
        reply += `\n_Tandai lunas: "lunas [kode]"_`
      }
    } else if (text.startsWith('lunas ')) {
      const code = message.substring(6).trim().toUpperCase()
      const { data: order } = await sb.from('orders')
        .update({ status: 'lunas', updated_at: new Date().toISOString() })
        .eq('reseller_id', reseller.id).eq('order_code', code)
        .select().single()

      reply = order
        ? `✅ *${code}* — LUNAS! 💰 Rp ${order.total_amount.toLocaleString('id-ID')} masuk 🙏`
        : `❌ Order *${code}* tidak ditemukan.`
    } else if (text === 'stok semua' || text === 'cek stok') {
      const { data: products } = await sb.from('products')
        .select('name, stock, unit, price_sell')
        .eq('reseller_id', reseller.id).eq('is_active', true).order('name')

      if (!products?.length) {
        reply = `📦 Belum ada produk. Tambah: _tambah produk [nama] [harga] [stok]_`
      } else {
        reply = `📦 *STOK KAMU*\n━━━━━━━━━━━━━━━━━━━━\n`
        products.forEach(p => {
          const icon = p.stock <= 3 ? '⚠️' : '✅'
          reply += `${icon} ${p.name}: *${p.stock} ${p.unit}* — Rp ${p.price_sell.toLocaleString('id-ID')}\n`
        })
      }
    } else if (text === 'daftar produk' || text === 'katalog') {
      const { data: products } = await sb.from('products')
        .select('name, price_sell, stock, unit')
        .eq('reseller_id', reseller.id).eq('is_active', true).order('name')

      if (!products?.length) {
        reply = `📋 Belum ada produk. _tambah produk [nama] [harga] [stok]_`
      } else {
        reply = `🛍️ *KATALOG PRODUK*\n━━━━━━━━━━━━━━━━━━━━\n`
        products.forEach((p, i) => {
          reply += `${i + 1}. *${p.name}* — Rp ${p.price_sell.toLocaleString('id-ID')} | Stok: ${p.stock} ${p.unit}\n`
        })
      }
    } else if (text.startsWith('tambah produk ')) {
      const parts = message.substring(14).trim().split(' ')
      if (parts.length >= 2) {
        const stok = parseInt(parts[parts.length - 1]) || 0
        const harga = parseInt(parts[parts.length - 2]) || 0
        const nama = parts.slice(0, parts.length - 2).join(' ')
        await sb.from('products').insert({
          reseller_id: reseller.id, name: nama,
          price_sell: harga, stock: stok, unit: 'pcs'
        })
        reply = `✅ Produk *${nama}* ditambahkan!\n💰 Rp ${harga.toLocaleString('id-ID')} | 📦 Stok: ${stok}`
      }
    } else {
      reply = `🤔 Belum ngerti. Ketik _help_ untuk lihat menu 😊`
    }

    // Send reply
    if (reply) {
      const formData = new URLSearchParams()
      formData.append('target', sender)
      formData.append('message', reply)
      formData.append('countryCode', '62')
      await fetch('https://api.fonnte.com/send', {
        method: 'POST',
        headers: { 'Authorization': token },
        body: formData
      })
    }

    return c.json({ status: 'processed' })
  } catch (err) {
    console.error('[WEBHOOK]', err)
    return c.json({ error: 'Internal error' }, 500)
  }
})

// ══════════════════════════════════════════════
// API ROUTES — AUTH (Simple PIN-based)
// ══════════════════════════════════════════════
app.post('/api/auth/login', async (c) => {
  const sb = getSupabase(c)
  const { wa_number, pin } = await c.req.json()

  let { data: reseller } = await sb.from('resellers')
    .select('*').eq('wa_number', wa_number).single()

  if (!reseller) {
    // Auto-create reseller if not found (MVP convenience)
    const { data: newR } = await sb.from('resellers')
      .insert({ wa_number, name: `Reseller ${wa_number.slice(-4)}` })
      .select().single()
    reseller = newR
    if (!reseller) return c.json({ error: 'Gagal membuat akun' }, 500)
  }

  return c.json({
    id: reseller.id,
    name: reseller.name,
    wa_number: reseller.wa_number
  })
})

app.post('/api/auth/register', async (c) => {
  const sb = getSupabase(c)
  const { wa_number, name, pin } = await c.req.json()

  // Check existing
  const { data: existing } = await sb.from('resellers')
    .select('id').eq('wa_number', wa_number).single()

  if (existing) return c.json({ error: 'Nomor WA sudah terdaftar' }, 409)

  const { data: reseller, error } = await sb.from('resellers')
    .insert({ wa_number, name })
    .select().single()

  if (error) return c.json({ error: error.message }, 500)
  return c.json(reseller)
})

// ══════════════════════════════════════════════
// FRONTEND — Main HTML Page (SPA)
// ══════════════════════════════════════════════
app.get('/', (c) => {
  return c.html(getMainHTML())
})

// Health check
app.get('/api/health', (c) => c.json({
  status: 'ok',
  service: 'Sovereign WA Reseller v1',
  timestamp: new Date().toISOString()
}))

export default app

// ══════════════════════════════════════════════
// MAIN HTML — Complete SPA
// ══════════════════════════════════════════════
function getMainHTML(): string {
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <meta name="theme-color" content="#1a1a2e">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <title>Sovereign WA Reseller</title>
  <link rel="manifest" href="/static/manifest.json">
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" rel="stylesheet">
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap');
    * { font-family: 'Inter', sans-serif; -webkit-tap-highlight-color: transparent; }
    body { background: #0f0f1a; color: #e0e0e0; overscroll-behavior: none; }
    .gradient-bg { background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%); }
    .card { background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.08); border-radius: 16px; backdrop-filter: blur(10px); }
    .card-glow { box-shadow: 0 0 20px rgba(79, 172, 254, 0.1); }
    .btn-primary { background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%); color: #000; font-weight: 600; border-radius: 12px; padding: 12px 24px; transition: all 0.2s; }
    .btn-primary:hover { transform: scale(1.02); box-shadow: 0 4px 15px rgba(79,172,254,0.4); }
    .btn-primary:active { transform: scale(0.98); }
    .btn-danger { background: linear-gradient(135deg, #f5576c 0%, #ff6b6b 100%); color: #fff; font-weight: 600; border-radius: 12px; padding: 12px 24px; }
    .btn-success { background: linear-gradient(135deg, #11998e 0%, #38ef7d 100%); color: #000; font-weight: 600; border-radius: 12px; padding: 12px 24px; }
    .btn-warning { background: linear-gradient(135deg, #fc4a1a 0%, #f7b733 100%); color: #000; font-weight: 600; border-radius: 12px; padding: 12px 24px; }
    .btn-wa { background: linear-gradient(135deg, #25D366 0%, #128C7E 100%); color: #fff; font-weight: 600; border-radius: 12px; padding: 12px 24px; }
    .input-dark { background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.12); border-radius: 12px; color: #fff; padding: 12px 16px; width: 100%; transition: border 0.2s; }
    .input-dark:focus { outline: none; border-color: #4facfe; box-shadow: 0 0 0 3px rgba(79,172,254,0.15); }
    .input-dark::placeholder { color: rgba(255,255,255,0.3); }
    .nav-item { cursor: pointer; padding: 8px 0; text-align: center; transition: all 0.2s; flex: 1; border-radius: 12px; }
    .nav-item.active { background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%); color: #000; }
    .nav-item:not(.active) { color: rgba(255,255,255,0.5); }
    .status-badge { display: inline-block; padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: 600; }
    .status-pending { background: rgba(247,183,51,0.2); color: #f7b733; }
    .status-lunas { background: rgba(56,239,125,0.2); color: #38ef7d; }
    .status-proses { background: rgba(79,172,254,0.2); color: #4facfe; }
    .status-selesai { background: rgba(17,153,142,0.2); color: #11998e; }
    .status-batal { background: rgba(245,87,108,0.2); color: #f5576c; }
    .tab-content { display: none; }
    .tab-content.active { display: block; }
    .animate-in { animation: slideUp 0.3s ease-out; }
    @keyframes slideUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
    .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.7); z-index: 50; display: none; align-items: flex-end; justify-content: center; }
    .modal-overlay.active { display: flex; }
    .modal-content { background: #1a1a2e; border-radius: 24px 24px 0 0; padding: 24px; width: 100%; max-width: 500px; max-height: 90vh; overflow-y: auto; animation: slideUp 0.3s ease-out; }
    .stock-warning { animation: pulse 2s infinite; }
    @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }
    select.input-dark { appearance: none; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%23fff' d='M6 8L1 3h10z'/%3E%3C/svg%3E"); background-repeat: no-repeat; background-position: right 12px center; }
    .toast { position: fixed; top: 20px; right: 20px; z-index: 100; padding: 16px 24px; border-radius: 12px; color: #fff; font-weight: 500; animation: slideIn 0.3s ease-out; }
    @keyframes slideIn { from { opacity: 0; transform: translateX(100px); } to { opacity: 1; transform: translateX(0); } }
    ::-webkit-scrollbar { width: 4px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 4px; }
  </style>
  <script>
    tailwind.config = { theme: { extend: { colors: { dark: { 100: '#e0e0e0', 200: '#a0a0a0', 300: '#606060', 400: '#303040', 500: '#1a1a2e', 600: '#16213e', 700: '#0f3460' } } } } }
  </script>
</head>
<body class="min-h-screen">
  <!-- ═══════ LOGIN SCREEN ═══════ -->
  <div id="loginScreen" class="min-h-screen flex items-center justify-center p-4">
    <div class="card card-glow p-8 w-full max-w-sm text-center animate-in">
      <div class="text-5xl mb-4">👑</div>
      <h1 class="text-2xl font-bold mb-1 bg-clip-text text-transparent" style="background-image: linear-gradient(135deg, #4facfe, #00f2fe);">Sovereign WA Reseller</h1>
      <p class="text-sm text-dark-200 mb-8">Alat Operasional Wajib Reseller</p>
      
      <div class="space-y-4 text-left">
        <div>
          <label class="text-xs text-dark-200 mb-1 block">Nomor WhatsApp</label>
          <input type="tel" id="loginWA" class="input-dark" placeholder="628xxxxxxxxxx">
        </div>
        <div>
          <label class="text-xs text-dark-200 mb-1 block">PIN (6 digit)</label>
          <input type="password" id="loginPIN" class="input-dark" placeholder="••••••" maxlength="6">
        </div>
        <button onclick="doLogin()" class="btn-primary w-full mt-4">
          <i class="fas fa-sign-in-alt mr-2"></i>Masuk
        </button>
        <button onclick="showRegister()" class="w-full text-center text-sm text-dark-200 py-2 hover:text-white transition">
          Belum punya akun? <span class="text-cyan-400">Daftar</span>
        </button>
      </div>
    </div>
  </div>

  <!-- ═══════ REGISTER SCREEN ═══════ -->
  <div id="registerScreen" class="min-h-screen flex items-center justify-center p-4 hidden">
    <div class="card card-glow p-8 w-full max-w-sm text-center animate-in">
      <div class="text-5xl mb-4">🚀</div>
      <h1 class="text-xl font-bold mb-1">Daftar Baru</h1>
      <p class="text-sm text-dark-200 mb-6">Mulai kelola bisnismu sekarang</p>
      
      <div class="space-y-4 text-left">
        <div>
          <label class="text-xs text-dark-200 mb-1 block">Nama Toko / Nama Kamu</label>
          <input type="text" id="regName" class="input-dark" placeholder="Contoh: Butik Nurul">
        </div>
        <div>
          <label class="text-xs text-dark-200 mb-1 block">Nomor WhatsApp</label>
          <input type="tel" id="regWA" class="input-dark" placeholder="628xxxxxxxxxx">
        </div>
        <div>
          <label class="text-xs text-dark-200 mb-1 block">Buat PIN (6 digit)</label>
          <input type="password" id="regPIN" class="input-dark" placeholder="••••••" maxlength="6">
        </div>
        <button onclick="doRegister()" class="btn-primary w-full mt-4">
          <i class="fas fa-user-plus mr-2"></i>Daftar & Mulai
        </button>
        <button onclick="showLogin()" class="w-full text-center text-sm text-dark-200 py-2">
          Sudah punya akun? <span class="text-cyan-400">Masuk</span>
        </button>
      </div>
    </div>
  </div>

  <!-- ═══════ MAIN APP ═══════ -->
  <div id="mainApp" class="hidden min-h-screen pb-24">
    <!-- HEADER -->
    <div class="gradient-bg sticky top-0 z-40 px-4 py-3 flex items-center justify-between">
      <div>
        <h1 class="font-bold text-lg">👑 <span id="storeName">Sovereign</span></h1>
        <p class="text-xs text-dark-200" id="headerDate"></p>
      </div>
      <div class="flex gap-2">
        <button onclick="refreshData()" class="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center">
          <i class="fas fa-sync-alt text-sm"></i>
        </button>
        <button onclick="doLogout()" class="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center">
          <i class="fas fa-sign-out-alt text-sm"></i>
        </button>
      </div>
    </div>

    <!-- TAB CONTENT -->
    <div class="p-4">
      <!-- ═══ DASHBOARD ═══ -->
      <div id="tabDashboard" class="tab-content active animate-in">
        <div class="grid grid-cols-2 gap-3 mb-4">
          <div class="card p-4 text-center">
            <div class="text-2xl font-bold text-cyan-400" id="dashOrderCount">0</div>
            <div class="text-xs text-dark-200 mt-1">Order Hari Ini</div>
          </div>
          <div class="card p-4 text-center">
            <div class="text-2xl font-bold text-green-400" id="dashRevenue">Rp 0</div>
            <div class="text-xs text-dark-200 mt-1">Pemasukan</div>
          </div>
          <div class="card p-4 text-center">
            <div class="text-2xl font-bold text-yellow-400" id="dashPending">0</div>
            <div class="text-xs text-dark-200 mt-1">Belum Lunas</div>
          </div>
          <div class="card p-4 text-center">
            <div class="text-2xl font-bold text-red-400" id="dashLowStock">0</div>
            <div class="text-xs text-dark-200 mt-1">Stok Rendah</div>
          </div>
        </div>

        <!-- Quick Actions -->
        <div class="card p-4 mb-4">
          <h3 class="font-semibold text-sm mb-3"><i class="fas fa-bolt text-yellow-400 mr-2"></i>Aksi Cepat</h3>
          <div class="grid grid-cols-2 gap-2">
            <button onclick="switchTab('orders'); showOrderModal()" class="btn-primary text-sm py-3">
              <i class="fas fa-plus mr-1"></i> Order Baru
            </button>
            <button onclick="switchTab('products')" class="btn-success text-sm py-3">
              <i class="fas fa-box mr-1"></i> Cek Stok
            </button>
            <button onclick="switchTab('wa')" class="btn-wa text-sm py-3">
              <i class="fab fa-whatsapp mr-1"></i> Kirim WA
            </button>
            <button onclick="switchTab('reports')" class="btn-warning text-sm py-3">
              <i class="fas fa-chart-bar mr-1"></i> Laporan
            </button>
          </div>
        </div>

        <!-- Low Stock Alert -->
        <div id="lowStockAlert" class="card p-4 mb-4 hidden" style="border-color: rgba(245,87,108,0.3);">
          <h3 class="font-semibold text-sm mb-2 text-red-400"><i class="fas fa-exclamation-triangle mr-2"></i>Stok Rendah!</h3>
          <div id="lowStockList" class="space-y-1 text-sm"></div>
        </div>

        <!-- Recent Orders -->
        <div class="card p-4">
          <h3 class="font-semibold text-sm mb-3"><i class="fas fa-clock text-cyan-400 mr-2"></i>Order Terbaru</h3>
          <div id="recentOrdersList" class="space-y-2 text-sm">
            <p class="text-dark-300 text-center py-4">Belum ada order hari ini</p>
          </div>
        </div>
      </div>

      <!-- ═══ PRODUCTS / STOK ═══ -->
      <div id="tabProducts" class="tab-content animate-in">
        <div class="flex justify-between items-center mb-4">
          <h2 class="font-bold text-lg">📦 Produk & Stok</h2>
          <button onclick="showProductModal()" class="btn-primary text-sm py-2 px-4">
            <i class="fas fa-plus mr-1"></i> Tambah
          </button>
        </div>
        <input type="text" id="productSearch" class="input-dark mb-4" placeholder="🔍 Cari produk..." oninput="filterProducts()">
        <div id="productList" class="space-y-3"></div>
      </div>

      <!-- ═══ ORDERS / PESANAN ═══ -->
      <div id="tabOrders" class="tab-content animate-in">
        <div class="flex justify-between items-center mb-4">
          <h2 class="font-bold text-lg">📋 Pesanan</h2>
          <button onclick="showOrderModal()" class="btn-primary text-sm py-2 px-4">
            <i class="fas fa-plus mr-1"></i> Order Baru
          </button>
        </div>
        <div class="flex gap-2 mb-4 overflow-x-auto pb-2">
          <button onclick="filterOrders('all')" class="status-badge bg-white/10 text-white whitespace-nowrap filter-btn active" data-filter="all">Semua</button>
          <button onclick="filterOrders('pending')" class="status-badge status-pending whitespace-nowrap filter-btn" data-filter="pending">⏳ Pending</button>
          <button onclick="filterOrders('lunas')" class="status-badge status-lunas whitespace-nowrap filter-btn" data-filter="lunas">✅ Lunas</button>
          <button onclick="filterOrders('proses')" class="status-badge status-proses whitespace-nowrap filter-btn" data-filter="proses">📦 Proses</button>
          <button onclick="filterOrders('selesai')" class="status-badge status-selesai whitespace-nowrap filter-btn" data-filter="selesai">🎉 Selesai</button>
          <button onclick="filterOrders('batal')" class="status-badge status-batal whitespace-nowrap filter-btn" data-filter="batal">❌ Batal</button>
        </div>
        <div id="orderList" class="space-y-3"></div>
      </div>

      <!-- ═══ CUSTOMERS ═══ -->
      <div id="tabCustomers" class="tab-content animate-in">
        <div class="flex justify-between items-center mb-4">
          <h2 class="font-bold text-lg">👥 Pelanggan</h2>
          <button onclick="showCustomerModal()" class="btn-primary text-sm py-2 px-4">
            <i class="fas fa-plus mr-1"></i> Tambah
          </button>
        </div>
        <input type="text" id="customerSearch" class="input-dark mb-4" placeholder="🔍 Cari pelanggan..." oninput="filterCustomers()">
        <div id="customerList" class="space-y-3"></div>
      </div>

      <!-- ═══ WHATSAPP ═══ -->
      <div id="tabWA" class="tab-content animate-in">
        <h2 class="font-bold text-lg mb-4"><i class="fab fa-whatsapp text-green-400 mr-2"></i>WhatsApp Tools</h2>
        
        <!-- Template Generator -->
        <div class="card p-4 mb-4">
          <h3 class="font-semibold text-sm mb-3">📝 Template Chat</h3>
          <div class="grid grid-cols-2 gap-2 mb-3">
            <button onclick="generateTemplate('invoice')" class="btn-primary text-xs py-2">Invoice</button>
            <button onclick="generateTemplate('stock_confirm')" class="btn-success text-xs py-2">Konfirmasi Stok</button>
            <button onclick="generateTemplate('resi')" class="btn-warning text-xs py-2">Resi / Kirim</button>
            <button onclick="generateTemplate('follow_up')" class="btn-wa text-xs py-2">Follow-Up</button>
          </div>
          <textarea id="waTemplateResult" class="input-dark h-40 text-sm" readonly placeholder="Template akan muncul di sini..."></textarea>
          <button onclick="copyTemplate()" class="btn-wa w-full mt-2 text-sm py-2">
            <i class="fas fa-copy mr-1"></i> Copy ke Clipboard
          </button>
        </div>

        <!-- Quick Send -->
        <div class="card p-4 mb-4">
          <h3 class="font-semibold text-sm mb-3">📤 Kirim Pesan WA</h3>
          <input type="tel" id="waSendTarget" class="input-dark mb-2" placeholder="Nomor tujuan (628xxx)">
          <textarea id="waSendMessage" class="input-dark h-24 text-sm mb-2" placeholder="Tulis pesan..."></textarea>
          <button onclick="sendWA()" class="btn-wa w-full text-sm py-2">
            <i class="fab fa-whatsapp mr-1"></i> Kirim via Fonnte
          </button>
        </div>

        <!-- Broadcast -->
        <div class="card p-4">
          <h3 class="font-semibold text-sm mb-3">📢 Broadcast ke Semua Pelanggan</h3>
          <textarea id="broadcastMsg" class="input-dark h-24 text-sm mb-2" placeholder="Tulis pesan broadcast..."></textarea>
          <button onclick="sendBroadcast()" class="btn-danger w-full text-sm py-2">
            <i class="fas fa-bullhorn mr-1"></i> Broadcast Sekarang
          </button>
          <p class="text-xs text-dark-300 mt-2">⚠️ Pesan akan dikirim ke semua pelanggan dengan delay anti-ban</p>
        </div>
      </div>

      <!-- ═══ REPORTS / LAPORAN ═══ -->
      <div id="tabReports" class="tab-content animate-in">
        <h2 class="font-bold text-lg mb-4">📊 Laporan & Rekap</h2>
        
        <!-- Date Picker -->
        <div class="card p-4 mb-4">
          <label class="text-xs text-dark-200 block mb-2">Tanggal</label>
          <input type="date" id="reportDate" class="input-dark" onchange="loadDailyReport()">
        </div>

        <!-- Daily Summary -->
        <div class="card p-4 mb-4">
          <h3 class="font-semibold text-sm mb-3">📅 Rekap Harian</h3>
          <div class="grid grid-cols-2 gap-3">
            <div class="text-center p-3 rounded-lg bg-white/5">
              <div class="text-xl font-bold text-cyan-400" id="rptOrders">0</div>
              <div class="text-xs text-dark-200">Total Order</div>
            </div>
            <div class="text-center p-3 rounded-lg bg-white/5">
              <div class="text-xl font-bold text-green-400" id="rptRevenue">Rp 0</div>
              <div class="text-xs text-dark-200">Pemasukan</div>
            </div>
            <div class="text-center p-3 rounded-lg bg-white/5">
              <div class="text-xl font-bold text-yellow-400" id="rptPending">0</div>
              <div class="text-xs text-dark-200">Pending</div>
            </div>
            <div class="text-center p-3 rounded-lg bg-white/5">
              <div class="text-xl font-bold" id="rptTagihan">Rp 0</div>
              <div class="text-xs text-dark-200">Total Tagihan</div>
            </div>
          </div>
        </div>

        <!-- Share Report -->
        <button onclick="shareReport()" class="btn-wa w-full text-sm py-3 mb-4">
          <i class="fab fa-whatsapp mr-2"></i> Kirim Rekap ke WA Sendiri
        </button>
      </div>
    </div>

    <!-- BOTTOM NAV -->
    <div class="fixed bottom-0 left-0 right-0 z-40 px-2 pb-2">
      <div class="gradient-bg rounded-2xl p-2 flex gap-1 max-w-lg mx-auto" style="box-shadow: 0 -4px 20px rgba(0,0,0,0.5);">
        <div class="nav-item active" onclick="switchTab('dashboard')" data-tab="dashboard">
          <i class="fas fa-home text-lg"></i>
          <div class="text-[10px] mt-1">Home</div>
        </div>
        <div class="nav-item" onclick="switchTab('products')" data-tab="products">
          <i class="fas fa-box text-lg"></i>
          <div class="text-[10px] mt-1">Produk</div>
        </div>
        <div class="nav-item" onclick="switchTab('orders')" data-tab="orders">
          <i class="fas fa-receipt text-lg"></i>
          <div class="text-[10px] mt-1">Order</div>
        </div>
        <div class="nav-item" onclick="switchTab('customers')" data-tab="customers">
          <i class="fas fa-users text-lg"></i>
          <div class="text-[10px] mt-1">Pelanggan</div>
        </div>
        <div class="nav-item" onclick="switchTab('wa')" data-tab="wa">
          <i class="fab fa-whatsapp text-lg"></i>
          <div class="text-[10px] mt-1">WA</div>
        </div>
        <div class="nav-item" onclick="switchTab('reports')" data-tab="reports">
          <i class="fas fa-chart-bar text-lg"></i>
          <div class="text-[10px] mt-1">Laporan</div>
        </div>
      </div>
    </div>
  </div>

  <!-- ═══════ MODALS ═══════ -->
  <!-- Product Modal -->
  <div id="productModal" class="modal-overlay">
    <div class="modal-content">
      <div class="flex justify-between items-center mb-4">
        <h3 class="font-bold text-lg" id="productModalTitle">Tambah Produk</h3>
        <button onclick="closeModal('productModal')" class="text-dark-200"><i class="fas fa-times text-xl"></i></button>
      </div>
      <input type="hidden" id="editProductId">
      <div class="space-y-3">
        <div>
          <label class="text-xs text-dark-200 block mb-1">Nama Produk</label>
          <input type="text" id="prodName" class="input-dark" placeholder="Contoh: Daster Bunga Merah">
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="text-xs text-dark-200 block mb-1">Harga Modal</label>
            <input type="number" id="prodBuyPrice" class="input-dark" placeholder="50000">
          </div>
          <div>
            <label class="text-xs text-dark-200 block mb-1">Harga Jual</label>
            <input type="number" id="prodSellPrice" class="input-dark" placeholder="75000">
          </div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="text-xs text-dark-200 block mb-1">Stok</label>
            <input type="number" id="prodStock" class="input-dark" placeholder="10">
          </div>
          <div>
            <label class="text-xs text-dark-200 block mb-1">Satuan</label>
            <select id="prodUnit" class="input-dark">
              <option value="pcs">pcs</option>
              <option value="kg">kg</option>
              <option value="lusin">lusin</option>
              <option value="kodi">kodi</option>
              <option value="meter">meter</option>
            </select>
          </div>
        </div>
        <button onclick="saveProduct()" class="btn-primary w-full mt-2">
          <i class="fas fa-save mr-2"></i>Simpan Produk
        </button>
      </div>
    </div>
  </div>

  <!-- Order Modal -->
  <div id="orderModal" class="modal-overlay">
    <div class="modal-content">
      <div class="flex justify-between items-center mb-4">
        <h3 class="font-bold text-lg">📋 Order Baru</h3>
        <button onclick="closeModal('orderModal')" class="text-dark-200"><i class="fas fa-times text-xl"></i></button>
      </div>
      <div class="space-y-3">
        <div>
          <label class="text-xs text-dark-200 block mb-1">👤 Nama Pembeli</label>
          <input type="text" id="orderCustomer" class="input-dark" placeholder="Nama pembeli" list="customerSuggestions">
          <datalist id="customerSuggestions"></datalist>
        </div>
        <div>
          <label class="text-xs text-dark-200 block mb-1">📱 No. WA Pembeli (opsional)</label>
          <input type="tel" id="orderCustomerWA" class="input-dark" placeholder="628xxx">
        </div>
        <div>
          <label class="text-xs text-dark-200 block mb-1">📦 Pilih Produk</label>
          <select id="orderProduct" class="input-dark" onchange="onProductSelect()">
            <option value="">-- Pilih produk --</option>
          </select>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="text-xs text-dark-200 block mb-1">Qty</label>
            <input type="number" id="orderQty" class="input-dark" value="1" min="1" onchange="calcOrderTotal()">
          </div>
          <div>
            <label class="text-xs text-dark-200 block mb-1">Harga</label>
            <input type="number" id="orderPrice" class="input-dark" placeholder="0" onchange="calcOrderTotal()">
          </div>
        </div>
        <div>
          <label class="text-xs text-dark-200 block mb-1">🚚 Ongkir</label>
          <input type="number" id="orderOngkir" class="input-dark" value="0" onchange="calcOrderTotal()">
        </div>
        <div class="card p-3 text-center">
          <div class="text-xs text-dark-200">Total</div>
          <div class="text-2xl font-bold text-cyan-400" id="orderTotal">Rp 0</div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="text-xs text-dark-200 block mb-1">Status</label>
            <select id="orderStatus" class="input-dark">
              <option value="pending">⏳ Belum Bayar</option>
              <option value="lunas">✅ Lunas</option>
            </select>
          </div>
          <div>
            <label class="text-xs text-dark-200 block mb-1">Pembayaran</label>
            <select id="orderPayment" class="input-dark">
              <option value="transfer">Transfer</option>
              <option value="cash">Cash</option>
              <option value="cod">COD</option>
            </select>
          </div>
        </div>
        <div>
          <label class="text-xs text-dark-200 block mb-1">📝 Catatan</label>
          <input type="text" id="orderNotes" class="input-dark" placeholder="Catatan tambahan...">
        </div>
        <button onclick="saveOrder()" class="btn-primary w-full mt-2">
          <i class="fas fa-check mr-2"></i>Simpan Order
        </button>
      </div>
    </div>
  </div>

  <!-- Customer Modal -->
  <div id="customerModal" class="modal-overlay">
    <div class="modal-content">
      <div class="flex justify-between items-center mb-4">
        <h3 class="font-bold text-lg">👤 Tambah Pelanggan</h3>
        <button onclick="closeModal('customerModal')" class="text-dark-200"><i class="fas fa-times text-xl"></i></button>
      </div>
      <div class="space-y-3">
        <div>
          <label class="text-xs text-dark-200 block mb-1">Nama</label>
          <input type="text" id="custName" class="input-dark" placeholder="Nama pelanggan">
        </div>
        <div>
          <label class="text-xs text-dark-200 block mb-1">No. WhatsApp</label>
          <input type="tel" id="custWA" class="input-dark" placeholder="628xxx">
        </div>
        <div>
          <label class="text-xs text-dark-200 block mb-1">Alamat</label>
          <textarea id="custAddress" class="input-dark h-20" placeholder="Alamat pengiriman"></textarea>
        </div>
        <button onclick="saveCustomer()" class="btn-primary w-full mt-2">
          <i class="fas fa-save mr-2"></i>Simpan Pelanggan
        </button>
      </div>
    </div>
  </div>

  <!-- Order Detail Modal -->
  <div id="orderDetailModal" class="modal-overlay">
    <div class="modal-content">
      <div class="flex justify-between items-center mb-4">
        <h3 class="font-bold text-lg" id="orderDetailTitle">Detail Order</h3>
        <button onclick="closeModal('orderDetailModal')" class="text-dark-200"><i class="fas fa-times text-xl"></i></button>
      </div>
      <div id="orderDetailContent" class="space-y-3"></div>
    </div>
  </div>

  <!-- Toast -->
  <div id="toast" class="toast hidden"></div>

<script>
// ══════════════════════════════════════════════
// STATE
// ══════════════════════════════════════════════
let currentUser = null;
let products = [];
let orders = [];
let customers = [];
let currentOrderFilter = 'all';

const API = '';

// ══════════════════════════════════════════════
// AUTH
// ══════════════════════════════════════════════
function showLogin() {
  document.getElementById('loginScreen').classList.remove('hidden');
  document.getElementById('registerScreen').classList.add('hidden');
}
function showRegister() {
  document.getElementById('loginScreen').classList.add('hidden');
  document.getElementById('registerScreen').classList.remove('hidden');
}

async function doLogin() {
  const wa = document.getElementById('loginWA').value.trim();
  const pin = document.getElementById('loginPIN').value.trim();
  if (!wa) return showToast('Masukkan nomor WA', 'error');

  try {
    const res = await fetch(API + '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ wa_number: wa, pin })
    });
    const data = await res.json();
    if (!res.ok) return showToast(data.error || 'Login gagal', 'error');
    
    currentUser = data;
    localStorage.setItem('sovereign_user', JSON.stringify(data));
    enterApp();
  } catch (e) {
    showToast('Koneksi gagal', 'error');
  }
}

async function doRegister() {
  const name = document.getElementById('regName').value.trim();
  const wa = document.getElementById('regWA').value.trim();
  const pin = document.getElementById('regPIN').value.trim();
  if (!name || !wa || !pin) return showToast('Lengkapi semua data', 'error');
  if (pin.length < 4) return showToast('PIN minimal 4 digit', 'error');

  try {
    const res = await fetch(API + '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ wa_number: wa, name, pin })
    });
    const data = await res.json();
    if (!res.ok) return showToast(data.error || 'Gagal daftar', 'error');

    currentUser = data;
    localStorage.setItem('sovereign_user', JSON.stringify(data));
    enterApp();
    showToast('Akun berhasil dibuat! 🎉', 'success');
  } catch (e) {
    showToast('Koneksi gagal', 'error');
  }
}

function doLogout() {
  currentUser = null;
  localStorage.removeItem('sovereign_user');
  document.getElementById('mainApp').classList.add('hidden');
  document.getElementById('loginScreen').classList.remove('hidden');
}

// ══════════════════════════════════════════════
// APP INIT
// ══════════════════════════════════════════════
function enterApp() {
  document.getElementById('loginScreen').classList.add('hidden');
  document.getElementById('registerScreen').classList.add('hidden');
  document.getElementById('mainApp').classList.remove('hidden');
  document.getElementById('storeName').textContent = currentUser.name || 'Sovereign';
  document.getElementById('headerDate').textContent = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  document.getElementById('reportDate').value = new Date().toISOString().split('T')[0];
  refreshData();
}

async function refreshData() {
  if (!currentUser) return;
  showToast('Memuat data...', 'info');
  await Promise.all([loadProducts(), loadOrders(), loadCustomers(), loadDailyReport(), loadDashboard()]);
  showToast('Data dimuat! ✅', 'success');
}

// ══════════════════════════════════════════════
// PRODUCTS
// ══════════════════════════════════════════════
async function loadProducts() {
  try {
    const res = await fetch(API + '/api/products?reseller_id=' + currentUser.id);
    products = await res.json();
    renderProducts();
    updateProductDropdown();
  } catch (e) { console.error(e); }
}

function renderProducts() {
  const el = document.getElementById('productList');
  const search = document.getElementById('productSearch')?.value?.toLowerCase() || '';
  const filtered = products.filter(p => p.name.toLowerCase().includes(search));

  if (!filtered.length) {
    el.innerHTML = '<p class="text-center text-dark-300 py-8">Belum ada produk. Tap + untuk tambah.</p>';
    return;
  }

  el.innerHTML = filtered.map(p => {
    const isLow = p.stock <= 3;
    const margin = p.price_buy ? (p.price_sell - p.price_buy) : null;
    return \`<div class="card p-4 \${isLow ? 'stock-warning' : ''}" style="\${isLow ? 'border-color: rgba(245,87,108,0.4);' : ''}">
      <div class="flex justify-between items-start">
        <div class="flex-1">
          <h4 class="font-semibold">\${p.name}</h4>
          <div class="text-sm text-dark-200 mt-1">
            💰 Rp \${Number(p.price_sell).toLocaleString('id-ID')}
            \${p.price_buy ? '<span class="text-xs">(modal: Rp ' + Number(p.price_buy).toLocaleString('id-ID') + ')</span>' : ''}
          </div>
          \${margin ? '<div class="text-xs text-green-400">Margin: Rp ' + margin.toLocaleString('id-ID') + '/pcs</div>' : ''}
        </div>
        <div class="text-right">
          <div class="text-lg font-bold \${isLow ? 'text-red-400' : 'text-cyan-400'}">\${p.stock}</div>
          <div class="text-xs text-dark-300">\${p.unit || 'pcs'}</div>
        </div>
      </div>
      <div class="flex gap-2 mt-3">
        <button onclick="adjustStock('\${p.id}', -1)" class="flex-1 text-sm py-2 rounded-lg bg-white/10 active:bg-white/20">
          <i class="fas fa-minus"></i>
        </button>
        <button onclick="adjustStock('\${p.id}', 1)" class="flex-1 text-sm py-2 rounded-lg bg-white/10 active:bg-white/20">
          <i class="fas fa-plus"></i>
        </button>
        <button onclick="editProduct('\${p.id}')" class="flex-1 text-sm py-2 rounded-lg bg-white/10 active:bg-white/20">
          <i class="fas fa-pen"></i>
        </button>
        <button onclick="deleteProduct('\${p.id}')" class="flex-1 text-sm py-2 rounded-lg bg-red-500/20 text-red-400 active:bg-red-500/30">
          <i class="fas fa-trash"></i>
        </button>
      </div>
    </div>\`;
  }).join('');
}

function filterProducts() { renderProducts(); }

function showProductModal(product = null) {
  document.getElementById('editProductId').value = product?.id || '';
  document.getElementById('prodName').value = product?.name || '';
  document.getElementById('prodBuyPrice').value = product?.price_buy || '';
  document.getElementById('prodSellPrice').value = product?.price_sell || '';
  document.getElementById('prodStock').value = product?.stock ?? '';
  document.getElementById('prodUnit').value = product?.unit || 'pcs';
  document.getElementById('productModalTitle').textContent = product ? 'Edit Produk' : 'Tambah Produk';
  openModal('productModal');
}

function editProduct(id) {
  const p = products.find(x => x.id === id);
  if (p) showProductModal(p);
}

async function saveProduct() {
  const id = document.getElementById('editProductId').value;
  const body = {
    reseller_id: currentUser.id,
    name: document.getElementById('prodName').value.trim(),
    price_buy: parseInt(document.getElementById('prodBuyPrice').value) || 0,
    price_sell: parseInt(document.getElementById('prodSellPrice').value) || 0,
    stock: parseInt(document.getElementById('prodStock').value) || 0,
    unit: document.getElementById('prodUnit').value
  };
  if (!body.name) return showToast('Nama produk wajib diisi', 'error');
  if (!body.price_sell) return showToast('Harga jual wajib diisi', 'error');

  try {
    const url = id ? API + '/api/products/' + id : API + '/api/products';
    const method = id ? 'PUT' : 'POST';
    const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!res.ok) throw new Error('Failed');
    closeModal('productModal');
    showToast(id ? 'Produk diupdate! ✅' : 'Produk ditambahkan! ✅', 'success');
    await loadProducts();
    await loadDashboard();
  } catch (e) {
    showToast('Gagal simpan produk', 'error');
  }
}

async function adjustStock(id, delta) {
  const p = products.find(x => x.id === id);
  if (!p) return;
  const newStock = Math.max(0, p.stock + delta);
  try {
    await fetch(API + '/api/products/' + id, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stock: newStock })
    });
    p.stock = newStock;
    renderProducts();
    loadDashboard();
  } catch (e) {}
}

async function deleteProduct(id) {
  if (!confirm('Hapus produk ini?')) return;
  await fetch(API + '/api/products/' + id, { method: 'DELETE' });
  showToast('Produk dihapus', 'success');
  await loadProducts();
}

// ══════════════════════════════════════════════
// ORDERS
// ══════════════════════════════════════════════
async function loadOrders() {
  try {
    const res = await fetch(API + '/api/orders?reseller_id=' + currentUser.id);
    orders = await res.json();
    renderOrders();
  } catch (e) { console.error(e); }
}

function renderOrders() {
  const el = document.getElementById('orderList');
  const filtered = currentOrderFilter === 'all' ? orders : orders.filter(o => o.status === currentOrderFilter);

  if (!filtered.length) {
    el.innerHTML = '<p class="text-center text-dark-300 py-8">Tidak ada order.</p>';
    return;
  }

  el.innerHTML = filtered.map(o => {
    const date = new Date(o.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    return \`<div class="card p-4 cursor-pointer active:bg-white/10" onclick="showOrderDetail('\${o.id}')">
      <div class="flex justify-between items-start">
        <div>
          <div class="font-semibold">\${o.order_code || 'NEW'} <span class="status-badge status-\${o.status}">\${o.status}</span></div>
          <div class="text-sm text-dark-200 mt-1">👤 \${o.customer_name || '-'}</div>
          <div class="text-xs text-dark-300 mt-1">\${o.notes || ''} • \${date}</div>
        </div>
        <div class="text-right">
          <div class="font-bold text-cyan-400">Rp \${Number(o.total_amount || 0).toLocaleString('id-ID')}</div>
          <div class="text-xs text-dark-300">\${o.payment_method || ''}</div>
        </div>
      </div>
      \${o.status === 'pending' ? \`<div class="flex gap-2 mt-3">
        <button onclick="event.stopPropagation(); updateOrderStatus('\${o.id}', 'lunas')" class="flex-1 btn-success text-xs py-2">✅ Lunas</button>
        <button onclick="event.stopPropagation(); updateOrderStatus('\${o.id}', 'proses')" class="flex-1 btn-primary text-xs py-2">📦 Proses</button>
        <button onclick="event.stopPropagation(); updateOrderStatus('\${o.id}', 'batal')" class="flex-1 btn-danger text-xs py-2">❌ Batal</button>
      </div>\` : ''}
    </div>\`;
  }).join('');
}

function filterOrders(status) {
  currentOrderFilter = status;
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active', 'bg-white/20'));
  document.querySelector(\`.filter-btn[data-filter="\${status}"]\`)?.classList.add('active', 'bg-white/20');
  renderOrders();
}

function showOrderModal() {
  document.getElementById('orderCustomer').value = '';
  document.getElementById('orderCustomerWA').value = '';
  document.getElementById('orderProduct').value = '';
  document.getElementById('orderQty').value = '1';
  document.getElementById('orderPrice').value = '';
  document.getElementById('orderOngkir').value = '0';
  document.getElementById('orderStatus').value = 'pending';
  document.getElementById('orderPayment').value = 'transfer';
  document.getElementById('orderNotes').value = '';
  document.getElementById('orderTotal').textContent = 'Rp 0';
  
  // Populate customer suggestions
  const dl = document.getElementById('customerSuggestions');
  dl.innerHTML = customers.map(c => \`<option value="\${c.name}">\`).join('');
  
  openModal('orderModal');
}

function updateProductDropdown() {
  const sel = document.getElementById('orderProduct');
  if (!sel) return;
  sel.innerHTML = '<option value="">-- Pilih produk --</option>' + products.map(p => 
    \`<option value="\${p.id}" data-price="\${p.price_sell}" data-name="\${p.name}">\${p.name} (Stok: \${p.stock}) — Rp \${Number(p.price_sell).toLocaleString('id-ID')}</option>\`
  ).join('');
}

function onProductSelect() {
  const sel = document.getElementById('orderProduct');
  const opt = sel.selectedOptions[0];
  if (opt && opt.dataset.price) {
    document.getElementById('orderPrice').value = opt.dataset.price;
    calcOrderTotal();
  }
}

function calcOrderTotal() {
  const qty = parseInt(document.getElementById('orderQty').value) || 0;
  const price = parseInt(document.getElementById('orderPrice').value) || 0;
  const ongkir = parseInt(document.getElementById('orderOngkir').value) || 0;
  const total = (qty * price) + ongkir;
  document.getElementById('orderTotal').textContent = 'Rp ' + total.toLocaleString('id-ID');
}

async function saveOrder() {
  const productSel = document.getElementById('orderProduct');
  const productOpt = productSel.selectedOptions[0];
  const qty = parseInt(document.getElementById('orderQty').value) || 1;
  const price = parseInt(document.getElementById('orderPrice').value) || 0;
  const ongkir = parseInt(document.getElementById('orderOngkir').value) || 0;
  const customerName = document.getElementById('orderCustomer').value.trim();

  if (!customerName) return showToast('Nama pembeli wajib diisi', 'error');
  if (!price) return showToast('Harga wajib diisi', 'error');

  const total = (qty * price) + ongkir;
  const productName = productOpt?.dataset?.name || 'Manual';
  const productId = productSel.value || null;

  const body = {
    reseller_id: currentUser.id,
    customer_name: customerName,
    customer_wa: document.getElementById('orderCustomerWA').value.trim(),
    status: document.getElementById('orderStatus').value,
    payment_method: document.getElementById('orderPayment').value,
    total_amount: total,
    notes: \`\${productName} x\${qty}\${ongkir ? ' +ongkir ' + ongkir : ''}\${document.getElementById('orderNotes').value ? ' | ' + document.getElementById('orderNotes').value : ''}\`,
    items: productId ? [{ product_id: productId, product_name: productName, qty, price_sell: price }] : []
  };

  try {
    const res = await fetch(API + '/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (!res.ok) throw new Error('Failed');
    closeModal('orderModal');
    showToast('Order dicatat! 📋✅', 'success');
    await Promise.all([loadOrders(), loadProducts(), loadDashboard()]);
  } catch (e) {
    showToast('Gagal simpan order', 'error');
  }
}

async function updateOrderStatus(id, status) {
  try {
    await fetch(API + '/api/orders/' + id, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    });
    showToast(\`Order \${status}! ✅\`, 'success');
    await Promise.all([loadOrders(), loadDashboard()]);
  } catch (e) {
    showToast('Gagal update status', 'error');
  }
}

function showOrderDetail(id) {
  const o = orders.find(x => x.id === id);
  if (!o) return;
  const date = new Date(o.created_at).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  document.getElementById('orderDetailTitle').textContent = o.order_code || 'Detail Order';
  document.getElementById('orderDetailContent').innerHTML = \`
    <div class="text-center mb-4">
      <span class="status-badge status-\${o.status} text-lg">\${o.status.toUpperCase()}</span>
    </div>
    <div class="space-y-2 text-sm">
      <div class="flex justify-between"><span class="text-dark-200">Pembeli</span><span class="font-semibold">\${o.customer_name || '-'}</span></div>
      <div class="flex justify-between"><span class="text-dark-200">Item</span><span>\${o.notes || '-'}</span></div>
      <div class="flex justify-between"><span class="text-dark-200">Total</span><span class="font-bold text-cyan-400">Rp \${Number(o.total_amount || 0).toLocaleString('id-ID')}</span></div>
      <div class="flex justify-between"><span class="text-dark-200">Pembayaran</span><span>\${o.payment_method || '-'}</span></div>
      <div class="flex justify-between"><span class="text-dark-200">Tanggal</span><span>\${date}</span></div>
    </div>
    <div class="flex gap-2 mt-4">
      <button onclick="sendInvoiceWA('\${o.id}')" class="flex-1 btn-wa text-sm py-2"><i class="fab fa-whatsapp mr-1"></i> Kirim Invoice</button>
      \${o.status === 'pending' ? \`<button onclick="updateOrderStatus('\${o.id}', 'lunas'); closeModal('orderDetailModal')" class="flex-1 btn-success text-sm py-2">✅ Lunas</button>\` : ''}
    </div>
  \`;
  openModal('orderDetailModal');
}

async function sendInvoiceWA(orderId) {
  const o = orders.find(x => x.id === orderId);
  if (!o) return;
  const template = \`📋 *INVOICE*
━━━━━━━━━━━━━━━━━━━━
🆔 *\${o.order_code || '-'}*
👤 Pembeli: \${o.customer_name}
📦 Item: \${o.notes || '-'}
💰 Total: *Rp \${Number(o.total_amount).toLocaleString('id-ID')}*
💳 Status: \${o.status === 'lunas' ? '✅ Lunas' : '⏳ Belum Lunas'}
━━━━━━━━━━━━━━━━━━━━
_Terima kasih sudah belanja! 🙏_\`;

  document.getElementById('waTemplateResult').value = template;
  switchTab('wa');
  closeModal('orderDetailModal');
  showToast('Invoice siap dikirim!', 'success');
}

// ══════════════════════════════════════════════
// CUSTOMERS
// ══════════════════════════════════════════════
async function loadCustomers() {
  try {
    const res = await fetch(API + '/api/customers?reseller_id=' + currentUser.id);
    customers = await res.json();
    renderCustomers();
  } catch (e) { console.error(e); }
}

function renderCustomers() {
  const el = document.getElementById('customerList');
  const search = document.getElementById('customerSearch')?.value?.toLowerCase() || '';
  const filtered = customers.filter(c => c.name.toLowerCase().includes(search));

  if (!filtered.length) {
    el.innerHTML = '<p class="text-center text-dark-300 py-8">Belum ada pelanggan.</p>';
    return;
  }

  el.innerHTML = filtered.map(c => \`
    <div class="card p-4">
      <div class="flex justify-between items-center">
        <div>
          <h4 class="font-semibold">\${c.name}</h4>
          <div class="text-xs text-dark-200 mt-1">\${c.wa_number || 'No WA'} \${c.address ? '• ' + c.address.substring(0, 30) : ''}</div>
        </div>
        <div class="text-right">
          <div class="text-sm font-bold text-cyan-400">Rp \${Number(c.total_spent || 0).toLocaleString('id-ID')}</div>
          <div class="text-xs text-dark-300">\${c.total_orders || 0} order</div>
        </div>
      </div>
      \${c.wa_number ? \`<div class="flex gap-2 mt-3">
        <button onclick="quickWA('\${c.wa_number}', '\${c.name}')" class="flex-1 btn-wa text-xs py-2"><i class="fab fa-whatsapp mr-1"></i> Chat</button>
        <button onclick="quickFollowUp('\${c.wa_number}', '\${c.name}')" class="flex-1 btn-success text-xs py-2"><i class="fas fa-heart mr-1"></i> Follow-Up</button>
      </div>\` : ''}
    </div>
  \`).join('');
}

function filterCustomers() { renderCustomers(); }

function showCustomerModal() {
  document.getElementById('custName').value = '';
  document.getElementById('custWA').value = '';
  document.getElementById('custAddress').value = '';
  openModal('customerModal');
}

async function saveCustomer() {
  const body = {
    reseller_id: currentUser.id,
    name: document.getElementById('custName').value.trim(),
    wa_number: document.getElementById('custWA').value.trim(),
    address: document.getElementById('custAddress').value.trim()
  };
  if (!body.name) return showToast('Nama wajib diisi', 'error');

  try {
    await fetch(API + '/api/customers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    closeModal('customerModal');
    showToast('Pelanggan ditambahkan! ✅', 'success');
    await loadCustomers();
  } catch (e) {
    showToast('Gagal simpan', 'error');
  }
}

function quickWA(number, name) {
  document.getElementById('waSendTarget').value = number;
  document.getElementById('waSendMessage').value = \`Hai \${name}! 👋\\n\\n\`;
  switchTab('wa');
}

function quickFollowUp(number, name) {
  const template = \`Hai \${name}! 👋\\n\\nGimana barangnya, udah sampai dengan selamat? 😊\\n\\nKalau ada yang mau diorder lagi, langsung chat aja ya!\\n\\n_Makasih udah jadi pelanggan setia! 🙏_\`;
  document.getElementById('waSendTarget').value = number;
  document.getElementById('waSendMessage').value = template;
  switchTab('wa');
}

// ══════════════════════════════════════════════
// WHATSAPP
// ══════════════════════════════════════════════
async function generateTemplate(type) {
  let data = {};
  if (type === 'invoice') {
    const lastOrder = orders[0];
    data = lastOrder ? {
      order_code: lastOrder.order_code, customer_name: lastOrder.customer_name,
      items: lastOrder.notes, total: lastOrder.total_amount, status: lastOrder.status
    } : { order_code: 'ORD-XXXX', customer_name: '[Nama]', items: '[Produk]', total: 0, status: 'pending' };
  } else if (type === 'stock_confirm') {
    data = { products: products.slice(0, 10).map(p => ({ name: p.name, stock: p.stock, unit: p.unit, price: p.price_sell })) };
  } else if (type === 'resi') {
    data = { order_code: 'ORD-XXXX', customer_name: '[Nama]', items: '[Produk]', resi: '[No Resi]', ekspedisi: '[JNE/J&T/dll]' };
  } else if (type === 'follow_up') {
    data = { customer_name: '[Nama]' };
  }

  try {
    const res = await fetch(API + '/api/wa/template', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, data })
    });
    const result = await res.json();
    document.getElementById('waTemplateResult').value = result.template;
  } catch (e) {
    showToast('Gagal generate template', 'error');
  }
}

function copyTemplate() {
  const text = document.getElementById('waTemplateResult').value;
  if (!text) return showToast('Template kosong', 'error');
  navigator.clipboard.writeText(text).then(() => showToast('Copied! 📋', 'success'));
}

async function sendWA() {
  const target = document.getElementById('waSendTarget').value.trim();
  const message = document.getElementById('waSendMessage').value.trim();
  if (!target || !message) return showToast('Isi nomor dan pesan', 'error');

  try {
    const res = await fetch(API + '/api/wa/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target, message })
    });
    const data = await res.json();
    if (data.status) {
      showToast('Pesan terkirim! ✅', 'success');
      document.getElementById('waSendMessage').value = '';
    } else {
      showToast('Gagal kirim: ' + (data.reason || 'Unknown'), 'error');
    }
  } catch (e) {
    showToast('Gagal kirim pesan', 'error');
  }
}

async function sendBroadcast() {
  const message = document.getElementById('broadcastMsg').value.trim();
  if (!message) return showToast('Tulis pesan broadcast', 'error');
  
  const targets = customers.filter(c => c.wa_number).map(c => c.wa_number);
  if (!targets.length) return showToast('Tidak ada pelanggan dengan nomor WA', 'error');

  if (!confirm(\`Kirim broadcast ke \${targets.length} pelanggan?\`)) return;

  try {
    const res = await fetch(API + '/api/wa/broadcast', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, targets })
    });
    const data = await res.json();
    showToast(\`Broadcast dikirim ke \${targets.length} nomor! 📢\`, 'success');
    document.getElementById('broadcastMsg').value = '';
  } catch (e) {
    showToast('Gagal broadcast', 'error');
  }
}

// ══════════════════════════════════════════════
// REPORTS
// ══════════════════════════════════════════════
async function loadDailyReport() {
  if (!currentUser) return;
  const date = document.getElementById('reportDate')?.value || new Date().toISOString().split('T')[0];
  try {
    const res = await fetch(API + '/api/reports/daily?reseller_id=' + currentUser.id + '&date=' + date);
    const data = await res.json();
    document.getElementById('rptOrders').textContent = data.total_orders || 0;
    document.getElementById('rptRevenue').textContent = 'Rp ' + Number(data.total_revenue || 0).toLocaleString('id-ID');
    document.getElementById('rptPending').textContent = data.orders_pending || 0;
    document.getElementById('rptTagihan').textContent = 'Rp ' + Number(data.total_tagihan || 0).toLocaleString('id-ID');
  } catch (e) { console.error(e); }
}

async function loadDashboard() {
  if (!currentUser) return;
  try {
    const res = await fetch(API + '/api/reports/daily?reseller_id=' + currentUser.id);
    const data = await res.json();
    document.getElementById('dashOrderCount').textContent = data.total_orders || 0;
    document.getElementById('dashRevenue').textContent = 'Rp ' + Number(data.total_revenue || 0).toLocaleString('id-ID');
    document.getElementById('dashPending').textContent = data.orders_pending || 0;
    document.getElementById('dashLowStock').textContent = (data.low_stock_products || []).length;

    // Low stock alert
    const lowStockEl = document.getElementById('lowStockAlert');
    const lowStockListEl = document.getElementById('lowStockList');
    if (data.low_stock_products?.length) {
      lowStockEl.classList.remove('hidden');
      lowStockListEl.innerHTML = data.low_stock_products.map(p => 
        \`<div class="text-red-300">⚠️ \${p.name}: <strong>\${p.stock} \${p.unit || 'pcs'}</strong></div>\`
      ).join('');
    } else {
      lowStockEl.classList.add('hidden');
    }

    // Recent orders
    const recentEl = document.getElementById('recentOrdersList');
    if (data.recent_orders?.length) {
      recentEl.innerHTML = data.recent_orders.map(o => \`
        <div class="flex justify-between items-center py-2 border-b border-white/5">
          <div>
            <span class="text-sm">\${o.customer_name || '-'}</span>
            <span class="text-xs text-dark-300 ml-2">\${o.notes || ''}</span>
          </div>
          <div class="text-sm font-semibold \${o.status === 'lunas' ? 'text-green-400' : 'text-yellow-400'}">
            Rp \${Number(o.total_amount || 0).toLocaleString('id-ID')}
          </div>
        </div>
      \`).join('');
    } else {
      recentEl.innerHTML = '<p class="text-dark-300 text-center py-4">Belum ada order hari ini</p>';
    }
  } catch (e) { console.error(e); }
}

async function shareReport() {
  const date = document.getElementById('reportDate')?.value || new Date().toISOString().split('T')[0];
  try {
    const res = await fetch(API + '/api/reports/daily?reseller_id=' + currentUser.id + '&date=' + date);
    const data = await res.json();
    const dateStr = new Date(date).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    
    const report = \`📊 *REKAP HARIAN*
━━━━━━━━━━━━━━━━━━━━
📅 \${dateStr}
🛍️ Total Order: \${data.total_orders}
✅ Lunas: \${data.orders_lunas} | ⏳ Pending: \${data.orders_pending}
💰 Masuk: *Rp \${Number(data.total_revenue).toLocaleString('id-ID')}*
📦 Total Tagihan: Rp \${Number(data.total_tagihan).toLocaleString('id-ID')}
\${data.low_stock_products?.length ? '\\n⚠️ *Stok Rendah:*\\n' + data.low_stock_products.map(p => '• ' + p.name + ': ' + p.stock).join('\\n') : ''}
━━━━━━━━━━━━━━━━━━━━
_Powered by Sovereign WA Reseller_\`;

    await fetch(API + '/api/wa/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target: currentUser.wa_number, message: report })
    });
    showToast('Rekap dikirim ke WA kamu! 📊', 'success');
  } catch (e) {
    showToast('Gagal kirim rekap', 'error');
  }
}

// ══════════════════════════════════════════════
// UI UTILS
// ══════════════════════════════════════════════
function switchTab(tabName) {
  document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById('tab' + tabName.charAt(0).toUpperCase() + tabName.slice(1))?.classList.add('active');
  document.querySelector(\`.nav-item[data-tab="\${tabName}"]\`)?.classList.add('active');
}

function openModal(id) { document.getElementById(id).classList.add('active'); }
function closeModal(id) { document.getElementById(id).classList.remove('active'); }

function showToast(msg, type = 'info') {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = 'toast';
  const colors = { success: 'bg-green-600', error: 'bg-red-600', info: 'bg-cyan-600', warning: 'bg-yellow-600' };
  toast.classList.add(colors[type] || colors.info);
  toast.classList.remove('hidden');
  setTimeout(() => toast.classList.add('hidden'), 3000);
}

// Close modals on overlay click
document.querySelectorAll('.modal-overlay').forEach(m => {
  m.addEventListener('click', (e) => { if (e.target === m) m.classList.remove('active'); });
});

// ══════════════════════════════════════════════
// INIT
// ══════════════════════════════════════════════
(function init() {
  const saved = localStorage.getItem('sovereign_user');
  if (saved) {
    try {
      currentUser = JSON.parse(saved);
      enterApp();
    } catch (e) { localStorage.removeItem('sovereign_user'); }
  }
})();
</script>
</body>
</html>`
}
