const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db');

const DIU_EMAIL = /^\d{3}-\d{2}-\d{3}@diu\.edu\.bd$/;
const ANY_EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// Very small limit on repeated failed logins (per email + IP)
const fails = new Map();
function blocked(key) {
  const f = fails.get(key);
  return f && f.count >= 5 && Date.now() - f.time < 10 * 60 * 1000;
}

// Only students can register themselves, and only with a DIU email
router.post('/register', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (!name) return res.status(400).json({ error: 'Enter your full name.' });
    if (!DIU_EMAIL.test(email)) {
      return res.status(400).json({ error: 'Use your DIU email, like 251-35-058@diu.edu.bd.' });
    }
    if (password.length < 6) return res.status(400).json({ error: 'Password needs 6 or more characters.' });
    const [found] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
    if (found.length) return res.status(409).json({ error: 'This email already has an account.' });
    const hash = await bcrypt.hash(password, 10);
    await db.query('INSERT INTO users (name, email, password_hash, role) VALUES (?,?,?,?)', [name, email, hash, 'student']);
    res.status(201).json({ message: 'Account created. You can sign in now.' });
  } catch (e) { next(e); }
});

router.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const role = String(req.body.role || '');
    const key = email + '|' + req.ip;
    if (blocked(key)) return res.status(429).json({ error: 'Too many wrong attempts. Try again in 10 minutes.' });
    if (role === 'student' && !DIU_EMAIL.test(email)) {
      return res.status(400).json({ error: 'Students sign in with their DIU email.' });
    }
    if (role !== 'student' && !ANY_EMAIL.test(email)) {
      return res.status(400).json({ error: 'Enter a valid email address.' });
    }
    const [rows] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
    const user = rows[0];
    const ok = user && (await bcrypt.compare(password, user.password_hash));
    if (!ok) {
      const f = fails.get(key) || { count: 0, time: 0 };
      fails.set(key, { count: f.count + 1, time: Date.now() });
      return res.status(401).json({ error: 'Wrong email or password.' });
    }
    // The real role comes from the database, not from what the person picked
    if (user.role !== role) {
      return res.status(403).json({ error: 'This account is not a ' + role + '. Pick your own role.' });
    }
    fails.delete(key);
    const token = jwt.sign({ id: user.id, role: user.role, name: user.name }, process.env.JWT_SECRET, { expiresIn: '8h' });
    res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (e) { next(e); }
});

module.exports = router;
