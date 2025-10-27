import { Router } from 'express';
import { poolSweets } from '../db.js';

const router = Router();

// All sweets (with optional search ?q=)
router.get('/', async (req, res) => {
  try {
    const { q } = req.query;
    let sql = 'SELECT id, name, slug, category, description, price, img_url, is_available FROM sweets WHERE is_available=1';
    let params = [];
    if (q) {
      sql += ' AND (name LIKE ? OR description LIKE ? OR category LIKE ?)';
      const like = `%${q}%`;
      params = [like, like, like];
    }
    sql += ' ORDER BY name ASC';
    const [rows] = await poolSweets.query(sql, params);
    res.json(rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const [rows] = await poolSweets.query('SELECT * FROM sweets WHERE id=?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ message: 'Not found' });
    res.json(rows[0]);
  } catch (e) {
    res.status(500).json({ message: 'Server error' });
  }
});

export default router;