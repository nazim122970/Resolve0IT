// ResolveIT app: one login page with three role buttons, and a different interface for each role.
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SC = { Open: 's0', 'In Progress': 's1', Solved: 's2' };
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const DIU = /^\d{3}-\d{2}-\d{3}@diu\.edu\.bd$/;
const ROLES = {
  student: { title: 'Student sign in', ph: '251-35-058@diu.edu.bd', hint: 'Use your DIU email. New student? Create an account below.' },
  technician: { title: 'Technician sign in', ph: 'you@example.com', hint: 'Any email works. Your account is created by the admin.' },
  admin: { title: 'Admin sign in', ph: 'you@example.com', hint: 'Any email works. Admin accounts are created by the system owner.' }
};
const NAV = {
  student: [['dash', 'Dashboard'], ['tickets', 'My tickets'], ['new', 'New ticket']],
  technician: [['dash', 'Overview'], ['tickets', 'My tasks']],
  admin: [['dash', 'Overview'], ['tickets', 'All tickets'], ['assets', 'Assets'], ['users', 'Users'], ['rep', 'Reports']]
};

let me = JSON.parse(localStorage.getItem('user') || 'null');
let role = 'student', view = 'dash', detId = null;

function toast(m) {
  const t = $('toast'); t.textContent = m; t.classList.remove('hide');
  clearTimeout(t.k); t.k = setTimeout(() => t.classList.add('hide'), 2400);
}
const chip = s => `<span class="ch ${SC[s]}">${s}</span>`;
const stat = (label, n) => `<div class="st"><b data-n="${n}">0</b><span>${label}</span></div>`;

function table(rows) {
  if (!rows.length) return '<div class="em">Nothing here yet.</div>';
  return `<table><thead><tr><th>ID</th><th>Title</th><th>Category</th><th>Priority</th><th>Status</th><th>Assigned</th></tr></thead><tbody>${
    rows.map((x, i) => `<tr class="c" data-id="${x.id}" style="animation-delay:${i * 50}ms"><td>#${x.id}</td><td>${esc(x.title)}<br><small style="color:var(--mu)">${esc(x.location)} - ${esc(x.creator_name)}</small></td><td>${x.category}</td><td>${x.priority}</td><td>${chip(x.status)}</td><td>${x.tech_name ? esc(x.tech_name) : '-'}</td></tr>`).join('')
  }</tbody></table>`;
}
function plain(head, rows) {
  return `<div class="tw" style="margin-top:14px"><table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${
    rows.map((r, i) => `<tr style="animation-delay:${i * 50}ms">${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')
  }</tbody></table></div>`;
}
const bars = (list, max) => list.length
  ? list.map(x => `<div class="br"><span>${esc(x.label)}</span><div class="tk"><div class="fl" data-w="${(x.total / max) * 100}"></div></div><b>${x.total}</b></div>`).join('')
  : '<div class="em">No data yet.</div>';

function go(v, id) {
  if (!NAV[me.role].some(n => n[0] === v) && v !== 'det') return toast('Access denied for your role');
  view = v; detId = id || null; draw();
}

async function draw() {
  const r = me.role;
  $('app').dataset.r = r;
  $('app').dataset.v = view === 'tickets' ? 'list' : view;
  const on = n => (view === n || (view === 'det' && n === 'tickets')) ? 'on' : '';
  $('side').innerHTML = `<div class="lg">ResolveIT</div><span class="rt">${r}</span><nav>${NAV[r].map(n => `<button data-v="${n[0]}" class="${on(n[0])}">${n[1]}</button>`).join('')}</nav>
    <div class="me"><div><b>${esc(me.name)}</b>${r}</div><button class="b circ" id="out" type="button" aria-label="Sign out">&#x23FB;</button></div>`;
  document.querySelectorAll('aside nav button').forEach(b => b.onclick = () => go(b.dataset.v));
  $('out').onclick = logout;
  const m = $('main');
  m.innerHTML = '<div class="view"><p style="color:var(--mu)">Loading...</p></div>';
  try {
    m.innerHTML = `<div class="view">${await page(r)}</div>`;
    bind();
  } catch (e) { m.innerHTML = `<div class="view"><p class="er">${esc(e.message)}</p></div>`; }
}

async function page(r) {
  if (view === 'dash') {
    const t = await api('/tickets');
    const c = s => t.filter(x => x.status === s).length;
    if (r === 'student') {
      return `<h2>Your dashboard</h2><div class="stats">${stat('My tickets', t.length)}${stat('Open', c('Open'))}${stat('In Progress', c('In Progress'))}${stat('Solved', c('Solved'))}</div><h3>Recent</h3><div class="tw" style="margin-top:12px">${table(t.slice(0, 5))}</div>`;
    }
    if (r === 'technician') {
      return `<h2>Your workload</h2><div class="stats">${stat('Assigned to me', t.length)}${stat('Open', c('Open'))}${stat('In Progress', c('In Progress'))}${stat('Solved', c('Solved'))}</div><h3>Recent tasks</h3><div class="tw" style="margin-top:12px">${table(t.slice(0, 5))}</div>`;
    }
    const rep = await api('/admin/reports');
    return `<h2>System overview</h2><div class="stats">${stat('All tickets', t.length)}${stat('Open', c('Open'))}${stat('In Progress', c('In Progress'))}${stat('Solved', c('Solved'))}${stat('Unassigned', rep.counts.unassigned)}${stat('Assets', rep.counts.assets)}</div><h3>Needs attention</h3><div class="tw" style="margin-top:12px">${table(t.filter(x => !x.assigned_to).slice(0, 5))}</div>`;
  }
  if (view === 'tickets') {
    return `<h2>${r === 'admin' ? 'All tickets' : r === 'student' ? 'My tickets' : 'My tasks'}</h2><div class="bar"><input id="q" type="search" placeholder="Search title, location or student"><select id="f"><option value="">All statuses</option><option>Open</option><option>In Progress</option><option>Solved</option></select></div><div class="tw" id="tb"></div>`;
  }
  if (view === 'new') {
    return `<h2>New ticket</h2><form class="cd" id="nf" novalidate><label>Title<input id="t"></label><div class="row2"><label>Category<select id="c"><option>Hardware</option><option>Network</option><option>Software</option><option>Printer</option></select></label><label>Priority<select id="p"><option>Low</option><option selected>Medium</option><option>High</option></select></label></div><label>Location<input id="l"></label><label>Details<textarea id="d" rows="3"></textarea></label><p class="er" id="nm" role="alert"></p><div class="acts"><button class="b pill g" type="submit">Submit ticket</button></div></form>`;
  }
  if (view === 'det') {
    const x = await api('/tickets/' + detId);
    let acts = '';
    if (r === 'technician' && x.status === 'Open') acts = '<button class="b rd tl" data-a="In Progress">Start work</button>';
    if (r === 'technician' && x.status === 'In Progress') acts = '<button class="b sq gr" data-a="Solved">Mark solved</button>';
    if (r === 'admin' && x.status !== 'Solved') acts += '<button class="b o pill" data-a="Solved">Close ticket</button>';
    let assign = '';
    if (r === 'admin') {
      const techs = await api('/admin/technicians');
      assign = `<label>Assign to<select id="as"><option value="">Unassigned</option>${techs.map(t => `<option value="${t.id}"${t.id === x.assigned_to ? ' selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label>`;
    }
    return `<button class="lk" id="bk" type="button">Back</button><div class="cd"><h2>#${x.id} ${esc(x.title)}</h2><dl class="meta"><dt>Status</dt><dd>${chip(x.status)}</dd><dt>Category</dt><dd>${x.category}</dd><dt>Priority</dt><dd>${x.priority}</dd><dt>Location</dt><dd>${esc(x.location)}</dd><dt>Reported by</dt><dd>${esc(x.creator_name)}</dd><dt>Assigned to</dt><dd>${x.tech_name ? esc(x.tech_name) : 'Not assigned'}</dd></dl><p>${esc(x.description)}</p>${assign}<div class="acts">${acts}</div><h3>Comments</h3>${
      x.comments.map(c => `<div class="cm"><small>${esc(c.name)} (${c.role})</small><br>${esc(c.message)}</div>`).join('') || '<div class="cm"><small>No comments yet.</small></div>'
    }<label>Add comment<textarea id="cmt" rows="2"></textarea></label><div class="acts"><button class="b pill vi" id="cb" type="button">Post comment</button></div></div>`;
  }
  if (view === 'assets') {
    const a = await api('/admin/assets');
    return `<h2>Assets</h2>${plain(['ID', 'Name', 'Type', 'Location', 'Status'], a.map(x => ['#' + x.id, x.name, x.type, x.location, x.status]))}<form class="cd" id="af" novalidate><h3>Add asset</h3><div class="row2"><label>Name<input id="an"></label><label>Type<input id="at"></label></div><div class="row2"><label>Location<input id="al"></label><label>Status<select id="as2"><option>Active</option><option>Under repair</option><option>Faulty</option><option>Retired</option></select></label></div><p class="er" id="am" role="alert"></p><div class="acts"><button class="b rd ro" type="submit">Add asset</button></div></form>`;
  }
  if (view === 'users') {
    const u = await api('/admin/users');
    return `<h2>Users</h2>${plain(['Name', 'Email', 'Role'], u.map(x => [x.name, x.email, x.role]))}<form class="cd" id="uf" novalidate><h3>Create technician account</h3><div class="row2"><label>Name<input id="un"></label><label>Email<input id="ue" placeholder="any email, like name@gmail.com"></label></div><label>Temporary password<input id="up" type="password"></label><p class="er" id="um" role="alert"></p><div class="acts"><button class="b sq tl" type="submit">Create account</button></div></form>`;
  }
  if (view === 'rep') {
    const d = await api('/admin/reports');
    const mx = a => Math.max(1, ...a.map(x => x.total));
    return `<h2>Reports</h2><h3 style="margin-top:18px">Tickets by category</h3><div class="bars">${bars(d.byCategory, mx(d.byCategory))}</div><h3 style="margin-top:26px">Tickets by status</h3><div class="bars">${bars(d.byStatus, mx(d.byStatus))}</div><h3 style="margin-top:26px">Solved by technician</h3><div class="bars">${bars(d.byTech, mx(d.byTech))}</div>`;
  }
  return '';
}

async function bind() {
  document.querySelectorAll('[data-n]').forEach(e => {
    const n = +e.dataset.n; let s = null;
    const f = t => { s = s || t; const p = Math.min((t - s) / 700, 1); e.textContent = Math.round(n * p); if (p < 1) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  });
  setTimeout(() => document.querySelectorAll('[data-w]').forEach(e => { e.style.width = e.dataset.w + '%'; }), 60);
  const rows = () => document.querySelectorAll('tr[data-id]').forEach(r => r.onclick = () => go('det', +r.dataset.id));
  rows();
  if ($('tb')) {
    const all = await api('/tickets');
    const show = () => {
      const q = $('q').value.toLowerCase(), f = $('f').value;
      $('tb').innerHTML = table(all.filter(x => (!f || x.status === f) && (!q || (x.title + ' ' + x.location + ' ' + x.creator_name).toLowerCase().includes(q))));
      rows();
    };
    $('q').oninput = show; $('f').onchange = show; show();
  }
  if ($('bk')) $('bk').onclick = () => go('tickets');
  if ($('cb')) $('cb').onclick = async () => {
    const v = $('cmt').value.trim();
    if (!v) return toast('Write a comment first');
    try { await api(`/tickets/${detId}/comments`, { method: 'POST', body: { message: v } }); toast('Comment posted'); draw(); }
    catch (e) { toast(e.message); }
  };
  document.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => {
    try { await api(`/tickets/${detId}/status`, { method: 'PATCH', body: { status: b.dataset.a } }); toast('Status: ' + b.dataset.a); draw(); }
    catch (e) { toast(e.message); }
  });
  if ($('as')) $('as').onchange = async () => {
    try { await api(`/tickets/${detId}/assign`, { method: 'PATCH', body: { technician_id: $('as').value || null } }); toast('Ticket assigned'); draw(); }
    catch (e) { toast(e.message); }
  };
  if ($('nf')) $('nf').onsubmit = async e => {
    e.preventDefault();
    try {
      await api('/tickets', { method: 'POST', body: { title: $('t').value, category: $('c').value, priority: $('p').value, location: $('l').value, description: $('d').value } });
      toast('Ticket submitted'); go('tickets');
    } catch (err) { $('nm').textContent = err.message; }
  };
  if ($('af')) $('af').onsubmit = async e => {
    e.preventDefault();
    try {
      await api('/admin/assets', { method: 'POST', body: { name: $('an').value, type: $('at').value, location: $('al').value, status: $('as2').value } });
      toast('Asset added'); draw();
    } catch (err) { $('am').textContent = err.message; }
  };
  if ($('uf')) $('uf').onsubmit = async e => {
    e.preventDefault();
    try {
      await api('/admin/users', { method: 'POST', body: { name: $('un').value, email: $('ue').value, password: $('up').value } });
      toast('Technician account created'); draw();
    } catch (err) { $('um').textContent = err.message; }
  };
}

function logout() { localStorage.clear(); me = null; $('app').classList.add('hide'); $('login').classList.remove('hide'); $('login').dataset.r = 'student'; showOnly('choose'); }
function enter() { $('login').classList.add('hide'); $('app').classList.remove('hide'); view = 'dash'; draw(); }

// ---- login page: role buttons, role form, student account creation ----
function showOnly(id) { ['choose', 'lf', 'rf'].forEach(x => $(x).classList.toggle('hide', x !== id)); }
function pick(r) {
  role = r; const c = ROLES[r];
  $('login').dataset.r = r; $('lt').textContent = c.title; $('em').placeholder = c.ph; $('hint').textContent = c.hint;
  $('toReg').classList.toggle('hide', r !== 'student'); $('msg').textContent = ''; $('em').value = ''; $('pw').value = '';
  setTabs(r); showOnly('lf'); $('em').focus();
}
function setTabs(r) {
  const i = ['student', 'technician', 'admin'].indexOf(r);
  document.querySelectorAll('.tabs').forEach(t => {
    t.style.setProperty('--i', i);
    t.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.r === r));
  });
}
document.querySelectorAll('#choose [data-r], .tabs [data-r]').forEach(b => b.onclick = () => pick(b.dataset.r));
document.querySelectorAll('.backlink').forEach(b => b.onclick = () => { $('login').dataset.r = 'student'; setTabs('student'); showOnly('choose'); });
$('toReg').onclick = () => { $('rmsg').textContent = ''; showOnly('rf'); };
$('toLog').onclick = () => showOnly('lf');

$('lf').onsubmit = async e => {
  e.preventDefault();
  const email = $('em').value.trim().toLowerCase();
  if (role === 'student' && !DIU.test(email)) return ($('msg').textContent = 'Students sign in with their DIU email, like 251-35-058@diu.edu.bd.');
  if (role !== 'student' && !EMAIL.test(email)) return ($('msg').textContent = 'Enter a valid email address.');
  try {
    const r = await api('/auth/login', { method: 'POST', body: { email, password: $('pw').value, role } });
    localStorage.setItem('token', r.token); localStorage.setItem('user', JSON.stringify(r.user));
    me = r.user; $('pw').value = ''; $('msg').textContent = ''; enter();
  } catch (err) { $('msg').textContent = err.message; }
};

$('rf').onsubmit = async e => {
  e.preventDefault();
  const m = $('rmsg');
  if ($('rp').value !== $('rc').value) return (m.textContent = 'The two passwords do not match.');
  try {
    await api('/auth/register', { method: 'POST', body: { name: $('rn').value, email: $('re').value, password: $('rp').value } });
    const email = $('re').value.trim().toLowerCase();
    m.textContent = ''; $('rf').reset(); pick('student'); $('em').value = email; toast('Account created. Sign in now.');
  } catch (err) { m.textContent = err.message; }
};

if (me && localStorage.getItem('token')) enter();
