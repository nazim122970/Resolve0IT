const router = require('express').Router();
const db = require('../db');
const { authRequired, requireRole } = require('../middleware/auth');

router.use(authRequired);

const BASE = `SELECT t.*, c.name AS creator_name, a.name AS tech_name
  FROM tickets t
  JOIN users c ON c.id = t.created_by
  LEFT JOIN users a ON a.id = t.assigned_to`;

function canView(user, t) {
  if (user.role === 'admin') return true;
  if (user.role === 'student') return t.created_by === user.id;
  return t.assigned_to === user.id; // technician
}

async function getTicket(id) {
  const [rows] = await db.query(BASE + ' WHERE t.id = ?', [id]);
  return rows[0];
}

async function note(ticketId, userId, message) {
  await db.query('INSERT INTO comments (ticket_id, user_id, message) VALUES (?,?,?)', [ticketId, userId, message]);
}

// List: each role only gets its own scope
router.get('/', async (req, res, next) => {
  try {
    const u = req.user;
    let sql = BASE, args = [];
    if (u.role === 'student') { sql += ' WHERE t.created_by = ?'; args = [u.id]; }
    if (u.role === 'technician') { sql += ' WHERE t.assigned_to = ?'; args = [u.id]; }
    const [rows] = await db.query(sql + ' ORDER BY t.id DESC', args);
    res.json(rows);
  } catch (e) { next(e); }
});

router.post('/', requireRole('student'), async (req, res, next) => {
  try {
    const { title, description, category, priority, location } = req.body;
    if (!title || !description || !location) return res.status(400).json({ error: 'Fill in the title, location and details.' });
    if (!['Hardware', 'Network', 'Software', 'Printer'].includes(category)) return res.status(400).json({ error: 'Choose a valid category.' });
    if (priority && !['Low', 'Medium', 'High'].includes(priority)) return res.status(400).json({ error: 'Choose a valid priority.' });
    const [r] = await db.query(
      'INSERT INTO tickets (title, description, category, priority, location, created_by) VALUES (?,?,?,?,?,?)',
      [String(title).trim(), String(description).trim(), category, priority || 'Medium', String(location).trim(), req.user.id]
    );
    await note(r.insertId, req.user.id, 'Ticket opened.');
    res.status(201).json({ id: r.insertId });
  } catch (e) { next(e); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const t = await getTicket(req.params.id);
    if (!t || !canView(req.user, t)) return res.status(404).json({ error: 'Ticket not found.' });
    const [comments] = await db.query(
      `SELECT c.id, c.message, c.created_at, u.name, u.role FROM comments c
       JOIN users u ON u.id = c.user_id WHERE c.ticket_id = ? ORDER BY c.id`, [t.id]);
    res.json({ ...t, comments });
  } catch (e) { next(e); }
});

router.post('/:id/comments', async (req, res, next) => {
  try {
    const t = await getTicket(req.params.id);
    if (!t || !canView(req.user, t)) return res.status(404).json({ error: 'Ticket not found.' });
    const msg = String(req.body.message || '').trim();
    if (!msg) return res.status(400).json({ error: 'Write a comment first.' });
    await note(t.id, req.user.id, msg);
    res.status(201).json({ ok: true });
  } catch (e) { next(e); }
});

// Technician: only their own ticket, one step at a time. Admin: any ticket.
router.patch('/:id/status', requireRole('technician', 'admin'), async (req, res, next) => {
  try {
    const t = await getTicket(req.params.id);
    if (!t || !canView(req.user, t)) return res.status(404).json({ error: 'Ticket not found.' });
    const status = req.body.status;
    if (!['Open', 'In Progress', 'Solved'].includes(status)) return res.status(400).json({ error: 'Invalid status.' });
    if (req.user.role === 'technician') {
      const next1 = { Open: 'In Progress', 'In Progress': 'Solved' };
      if (next1[t.status] !== status) return res.status(400).json({ error: 'That status change is not allowed.' });
    }
    await db.query('UPDATE tickets SET status = ? WHERE id = ?', [status, t.id]);
    await note(t.id, req.user.id, 'Status changed to ' + status + '.');
    res.json({ ok: true });
  } catch (e) { next(e); }
});

router.patch('/:id/assign', requireRole('admin'), async (req, res, next) => {
  try {
    const t = await getTicket(req.params.id);
    if (!t) return res.status(404).json({ error: 'Ticket not found.' });
    const techId = req.body.technician_id || null;
    let who = 'nobody';
    if (techId) {
      const [rows] = await db.query("SELECT name FROM users WHERE id = ? AND role = 'technician'", [techId]);
      if (!rows.length) return res.status(400).json({ error: 'That user is not a technician.' });
      who = rows[0].name;
    }
    await db.query('UPDATE tickets SET assigned_to = ? WHERE id = ?', [techId, t.id]);
    await note(t.id, req.user.id, 'Assigned to ' + who + '.');
    res.json({ ok: true });
  } catch (e) { next(e); }
});

module.exports = router;
