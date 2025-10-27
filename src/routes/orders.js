import { Router } from 'express';
import { poolSweets } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// Place order
router.post('/', requireAuth, async (req, res) => {
  const { items, customer } = req.body; // items: [{sweet_id, qty}], customer: { name, phone, address, city, pincode }
  if (!Array.isArray(items) || !items.length) return res.status(400).json({ message: 'No items' });
  if (!customer?.name || !customer?.phone || !customer?.address || !customer?.city || !customer?.pincode) {
    return res.status(400).json({ message: 'Missing customer fields' });
  }

  const conn = await poolSweets.getConnection();
  try {
    await conn.beginTransaction();

    // Fetch prices
    const ids = items.map(i => i.sweet_id);
    const [sweets] = await conn.query(`SELECT id, price FROM sweets WHERE id IN (${ids.map(()=>'?').join(',')})`, ids);

    // Map prices and compute total
    const priceMap = new Map(sweets.map(s => [s.id, Number(s.price)]));
    let total = 0;
    for (const it of items) {
      const p = priceMap.get(it.sweet_id);
      if (p == null) throw new Error('Invalid item in cart');
      total += p * Number(it.qty || 1);
    }

    const [orderRes] = await conn.query(
      `INSERT INTO orders (user_id, name, phone, address, city, pincode, total_amount, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'PLACED')`,
      [req.user.id, customer.name, customer.phone, customer.address, customer.city, customer.pincode, total.toFixed(2)]
    );
    const orderId = orderRes.insertId;

    const orderItemsValues = items.map(it => {
      const unit = priceMap.get(it.sweet_id);
      const qty = Number(it.qty || 1);
      return [orderId, it.sweet_id, qty, unit, (unit * qty).toFixed(2)];
    });

    await conn.query(
      `INSERT INTO order_items (order_id, sweet_id, qty, unit_price, line_total) VALUES ?`,
      [orderItemsValues]
    );

    await conn.commit();
    res.json({ orderId, total });
  } catch (e) {
    console.error(e);
    await conn.rollback();
    res.status(400).json({ message: e.message || 'Order failed' });
  } finally {
    conn.release();
  }
});

// My orders
router.get('/my', requireAuth, async (req, res) => {
  try {
    const [orders] = await poolSweets.query(
      'SELECT id, total_amount, status, created_at FROM orders WHERE user_id=? ORDER BY created_at DESC',
      [req.user.id]
    );

    // Optionally fetch items per order
    const ids = orders.map(o => o.id);
    let itemsByOrder = {};
    if (ids.length) {
      const [items] = await poolSweets.query(
        `SELECT oi.order_id, s.name, oi.qty, oi.unit_price, oi.line_total
         FROM order_items oi JOIN sweets s ON s.id=oi.sweet_id
         WHERE oi.order_id IN (${ids.map(()=>'?').join(',')})`,
        ids
      );
      for (const it of items) {
        itemsByOrder[it.order_id] = itemsByOrder[it.order_id] || [];
        itemsByOrder[it.order_id].push(it);
      }
    }

    const enriched = orders.map(o => ({ ...o, items: itemsByOrder[o.id] || [] }));
    res.json(enriched);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
});

export default router;