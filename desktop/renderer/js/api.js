// Change this if the backend runs somewhere else (the CSP in index.html must match)
const API = 'http://localhost:3000/api';

async function api(path, options = {}) {
  const token = localStorage.getItem('token');
  const res = await fetch(API + path, {
    method: options.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {})
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token) { localStorage.clear(); location.reload(); }
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}
