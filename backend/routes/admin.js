const router = require('express').Router();
const bcrypt = require('bcryptjs');
const db = require('../db');
const { authRequired, requireRole } = require('../middleware/auth');

router.use(authRequired, requireRole('admin'));

const ANY_EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// ---- assets ----
router.get('/assets', async (req, res, next) => {
  try { res.json((await db.query('SELECT * FROM assets ORDER BY id DESC'))[0]); } catch (e) { next(e); }
});
router.post('/assets', async (req, res, next) => {
  try {
    const { name, type, location, status } = req.body;
    if (!name || !type || !location) return res.status(400).json({ error: 'Fill in name, type and location.' });
    const st = ['Active', 'Under repair', 'Faulty', 'Retired'].includes(status) ? status : 'Active';
    await db.query('INSERT INTO assets (name, type, location, status) VALUES (?,?,?,?)', [String(name).trim(), String(type).trim(), String(location).trim(), st]);
    res.status(201).json({ ok: true });
  } catch (e) { next(e); }
});

// ---- users ----
router.get('/users', async (req, res, next) => {
  try { res.json((await db.query('SELECT id, name, email, role, created_at FROM users ORDER BY id'))[0]); } catch (e) { next(e); }
});
router.get('/technicians', async (req, res, next) => {
  try { res.json((await db.query("SELECT id, name FROM users WHERE role = 'technician' ORDER BY name"))[0]); } catch (e) { next(e); }
});
// Admin creates technician accounts (any email is fine)
router.post('/users', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (!name || !ANY_EMAIL.test(email)) return res.status(400).json({ error: 'Enter a name and a valid email.' });
    if (password.length < 6) return res.status(400).json({ error: 'Password needs 6 or more characters.' });
    const [found] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
    if (found.length) return res.status(409).json({ error: 'That email already exists.' });
    await db.query('INSERT INTO users (name, email, password_hash, role) VALUES (?,?,?,?)', [name, email, await bcrypt.hash(password, 10), 'technician']);
    res.status(201).json({ ok: true });
  } catch (e) { next(e); }
});

// ---- reports ----
router.get('/reports', async (req, res, next) => {
  try {
    const [byCategory] = await db.query('SELECT category AS label, COUNT(*) AS total FROM tickets GROUP BY category');
    const [byStatus] = await db.query('SELECT status AS label, COUNT(*) AS total FROM tickets GROUP BY status');
    const [byTech] = await db.query(
      `SELECT u.name AS label, COUNT(*) AS total FROM tickets t JOIN users u ON u.id = t.assigned_to
       WHERE t.status = 'Solved' GROUP BY u.name`);
    const [[counts]] = await db.query(
      `SELECT (SELECT COUNT(*) FROM tickets) AS tickets,
              (SELECT COUNT(*) FROM tickets WHERE assigned_to IS NULL) AS unassigned,
              (SELECT COUNT(*) FROM assets) AS assets`);
    res.json({ byCategory, byStatus, byTech, counts });
  } catch (e) { next(e); }
});

module.exports = router;
