// Creates the first Admin and a Technician so you can sign in.
// Run once:  npm run seed     (change these passwords afterwards)
require('dotenv').config();
const bcrypt = require('bcryptjs');
const db = require('./db');

const accounts = [
  { name: 'IT Admin', email: 'admin@resolveit.com', password: 'Admin@123', role: 'admin' },
  { name: 'Karim', email: 'karim@resolveit.com', password: 'Tech@123', role: 'technician' }
];

(async () => {
  for (const a of accounts) {
    const [found] = await db.query('SELECT id FROM users WHERE email = ?', [a.email]);
    if (found.length) { console.log('Already exists:', a.email); continue; }
    await db.query('INSERT INTO users (name, email, password_hash, role) VALUES (?,?,?,?)',
      [a.name, a.email, await bcrypt.hash(a.password, 10), a.role]);
    console.log('Created', a.role, a.email, '/', a.password);
  }
  process.exit(0);
})().catch(e => { console.error(e.message); process.exit(1); });
