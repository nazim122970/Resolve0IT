const fs = require('fs');
const path = require('path');

const dbDir = path.join(__dirname, '..', 'database');
const dbFile = path.join(dbDir, 'data.json');

const defaultData = {
  users: [],
  tickets: [],
  comments: [],
  assets: [],
  _seq: { users: 0, tickets: 0, comments: 0, assets: 0 }
};

function load() {
  if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true });
  if (!fs.existsSync(dbFile)) {
    fs.writeFileSync(dbFile, JSON.stringify(defaultData, null, 2));
    return JSON.parse(JSON.stringify(defaultData));
  }
  return JSON.parse(fs.readFileSync(dbFile, 'utf8'));
}

function save(data) {
  fs.writeFileSync(dbFile, JSON.stringify(data, null, 2));
}

function nowStr() {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

async function query(sql, params = []) {
  const data = load();
  const q = sql.replace(/\s+/g, ' ').trim();

  // ---- USERS QUERIES ----
  if (q === 'SELECT id FROM users WHERE email = ?') {
    return [data.users.filter(u => u.email === params[0]).map(u => ({ id: u.id }))];
  }
  if (q === 'SELECT * FROM users WHERE email = ?') {
    return [data.users.filter(u => u.email === params[0])];
  }
  if (q === 'INSERT INTO users (name, email, password_hash, role) VALUES (?,?,?,?)') {
    const id = ++data._seq.users;
    data.users.push({
      id, name: params[0], email: params[1], password_hash: params[2], role: params[3], created_at: nowStr()
    });
    save(data);
    return [{ insertId: id }];
  }
  if (q === 'SELECT id, name, email, role, created_at FROM users ORDER BY id') {
    return [[...data.users].sort((a, b) => a.id - b.id).map(({ password_hash, ...u }) => u)];
  }
  if (q === "SELECT id, name FROM users WHERE role = 'technician' ORDER BY name") {
    return [data.users.filter(u => u.role === 'technician').sort((a, b) => a.name.localeCompare(b.name)).map(u => ({ id: u.id, name: u.name }))];
  }
  if (q === "SELECT name FROM users WHERE id = ? AND role = 'technician'") {
    return [data.users.filter(u => u.id === Number(params[0]) && u.role === 'technician').map(u => ({ name: u.name }))];
  }

  // ---- ASSETS QUERIES ----
  if (q === 'SELECT * FROM assets ORDER BY id DESC') {
    return [[...data.assets].sort((a, b) => b.id - a.id)];
  }
  if (q === 'INSERT INTO assets (name, type, location, status) VALUES (?,?,?,?)') {
    const id = ++data._seq.assets;
    data.assets.push({ id, name: params[0], type: params[1], location: params[2], status: params[3], created_at: nowStr() });
    save(data);
    return [{ insertId: id }];
  }

  // ---- TICKETS QUERIES ----
  const mapTicket = (t) => {
    const creator = data.users.find(u => u.id === t.created_by);
    const tech = data.users.find(u => u.id === t.assigned_to);
    return { ...t, creator_name: creator ? creator.name : 'Unknown', tech_name: tech ? tech.name : null };
  };

  if (q.startsWith('SELECT t.*, c.name AS creator_name, a.name AS tech_name FROM tickets t')) {
    let list = data.tickets.map(mapTicket);
    if (q.includes('WHERE t.id = ?')) {
      return [list.filter(t => t.id === Number(params[0]))];
    }
    if (q.includes('WHERE t.created_by = ?')) {
      list = list.filter(t => t.created_by === Number(params[0]));
    } else if (q.includes('WHERE t.assigned_to = ?')) {
      list = list.filter(t => t.assigned_to === Number(params[0]));
    }
    if (q.includes('ORDER BY t.id DESC')) {
      list.sort((a, b) => b.id - a.id);
    }
    return [list];
  }

  if (q === 'INSERT INTO tickets (title, description, category, priority, location, created_by) VALUES (?,?,?,?,?,?)') {
    const id = ++data._seq.tickets;
    data.tickets.push({
      id, title: params[0], description: params[1], category: params[2],
      priority: params[3], status: 'Open', location: params[4],
      created_by: Number(params[5]), assigned_to: null, created_at: nowStr(), updated_at: nowStr()
    });
    save(data);
    return [{ insertId: id }];
  }

  if (q === 'UPDATE tickets SET status = ? WHERE id = ?') {
    const t = data.tickets.find(x => x.id === Number(params[1]));
    if (t) { t.status = params[0]; t.updated_at = nowStr(); save(data); }
    return [{ affectedRows: t ? 1 : 0 }];
  }

  if (q === 'UPDATE tickets SET assigned_to = ? WHERE id = ?') {
    const t = data.tickets.find(x => x.id === Number(params[1]));
    if (t) { t.assigned_to = params[0] ? Number(params[0]) : null; t.updated_at = nowStr(); save(data); }
    return [{ affectedRows: t ? 1 : 0 }];
  }

  // ---- COMMENTS QUERIES ----
  if (q === 'INSERT INTO comments (ticket_id, user_id, message) VALUES (?,?,?)') {
    const id = ++data._seq.comments;
    data.comments.push({ id, ticket_id: Number(params[0]), user_id: Number(params[1]), message: params[2], created_at: nowStr() });
    save(data);
    return [{ insertId: id }];
  }

  if (q.includes('FROM comments c JOIN users u ON u.id = c.user_id WHERE c.ticket_id = ?')) {
    const list = data.comments
      .filter(c => c.ticket_id === Number(params[0]))
      .sort((a, b) => a.id - b.id)
      .map(c => {
        const u = data.users.find(x => x.id === c.user_id) || {};
        return { id: c.id, message: c.message, created_at: c.created_at, name: u.name, role: u.role };
      });
    return [list];
  }

  // ---- REPORTS QUERIES ----
  if (q === 'SELECT category AS label, COUNT(*) AS total FROM tickets GROUP BY category') {
    const counts = {};
    data.tickets.forEach(t => { counts[t.category] = (counts[t.category] || 0) + 1; });
    return [Object.entries(counts).map(([label, total]) => ({ label, total }))];
  }

  if (q === 'SELECT status AS label, COUNT(*) AS total FROM tickets GROUP BY status') {
    const counts = {};
    data.tickets.forEach(t => { counts[t.status] = (counts[t.status] || 0) + 1; });
    return [Object.entries(counts).map(([label, total]) => ({ label, total }))];
  }

  if (q.includes("WHERE t.status = 'Solved' GROUP BY u.name")) {
    const counts = {};
    data.tickets.filter(t => t.status === 'Solved' && t.assigned_to).forEach(t => {
      const u = data.users.find(x => x.id === t.assigned_to);
      if (u) counts[u.name] = (counts[u.name] || 0) + 1;
    });
    return [Object.entries(counts).map(([label, total]) => ({ label, total }))];
  }

  if (q.includes('AS tickets') && q.includes('AS unassigned') && q.includes('AS assets')) {
    return [[{
      tickets: data.tickets.length,
      unassigned: data.tickets.filter(t => !t.assigned_to).length,
      assets: data.assets.length
    }]];
  }

  throw new Error('Unsupported query in JSON DB: ' + q);
}

module.exports = { query };