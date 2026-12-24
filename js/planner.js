// Trip planner: login and shared data (Supabase). Used by the map and the park pages.
// The publishable key is meant to be public; access is enforced by the database rules.
(() => {
  const URL = 'https://lejissakwypqdftgrotn.supabase.co';
  const KEY = 'sb_publishable_z_uPKz3dFSXd3PK9WdS6CQ_3i5sVmKW';
  const db = supabase.createClient(URL, KEY);

  const STATUSES = {
    want:    { label: 'Want to go', color: '#d99a1e', fill: 'rgb(230,170,50)' },
    planned: { label: 'Planned',    color: '#1f5f8b', fill: 'rgb(60,130,190)' },
    visited: { label: 'Visited',    color: '#6b3d91', fill: 'rgb(140,90,180)' }
  };

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const when = t => t ? new Date(t).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const dateRange = (a, b) => {
    if (!a && !b) return '';
    const f = d => new Date(d + 'T00:00').toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' });
    return a && b ? (a === b ? f(a) : `${f(a)} – ${f(b)}`) : f(a || b);
  };

  const state = { user: null, name: null, status: {} };
  const listeners = [];
  const emit = () => listeners.forEach(fn => fn(state));

  async function loadMe(session) {
    state.user = session?.user || null;
    state.name = null;
    state.status = {};
    if (state.user) {
      const { data } = await db.from('members').select('name').ilike('email', state.user.email).maybeSingle();
      state.name = data?.name || state.user.email;
      await loadStatus();
    }
    emit();
  }

  async function loadStatus() {
    const { data, error } = await db.from('place_status').select('*');
    if (!error) state.status = Object.fromEntries(data.map(r => [r.place, r]));
  }

  async function setStatus(place, status) {
    const { error } = status
      ? await db.from('place_status').upsert({ place, status })
      : await db.from('place_status').delete().eq('place', place);
    if (error) return alert('Could not save: ' + error.message);
    await loadStatus();
    emit();
  }

  // ---- Login box (styles in theme.css) ----
  function login() {
    const m = document.createElement('div');
    m.className = 'pl-modal';
    m.innerHTML = `<form class="pl-box">
      <h2 class="plate">Log in</h2>
      <label for="pl-email">Email</label><input id="pl-email" type="email" autocomplete="username" required>
      <label for="pl-pass">Password</label><input id="pl-pass" type="password" autocomplete="current-password" required>
      <div class="err"></div>
      <div class="row"><button type="button" class="pl-btn ghost">Cancel</button><button class="pl-btn">Log in</button></div>
    </form>`;
    document.body.appendChild(m);
    const form = m.querySelector('form'), err = m.querySelector('.err');
    m.querySelector('.ghost').onclick = () => m.remove();
    m.addEventListener('click', e => { if (e.target === m) m.remove(); });
    form.onsubmit = async e => {
      e.preventDefault();
      err.textContent = '';
      const { error } = await db.auth.signInWithPassword({
        email: form.querySelector('#pl-email').value.trim(), password: form.querySelector('#pl-pass').value });
      if (error) err.textContent = error.message === 'Invalid login credentials' ? 'Wrong email or password.' : error.message;
      else m.remove();
    };
    form.querySelector('#pl-email').focus();
  }
  const logout = () => db.auth.signOut();

  // Status buttons for one place, as HTML; wire up with bindStatus()
  function statusHTML(place) {
    if (!state.user) return '';
    const cur = state.status[place];
    const btns = Object.entries(STATUSES).map(([k, s]) =>
      `<button data-st="${k}" class="${cur?.status === k ? 'on' : ''}" style="${cur?.status === k ? `background:${s.color};border-color:${s.color}` : ''}">${s.label}</button>`).join('');
    const by = cur ? `<div class="pl-by">${esc(STATUSES[cur.status].label)} · set by ${esc(cur.updated_by_name)}, ${when(cur.updated_at)}</div>` : '';
    return `<div class="pl-status" data-place="${esc(place)}">${btns}</div>${by}`;
  }
  function bindStatus(root) {
    root.querySelectorAll('.pl-status').forEach(box => box.querySelectorAll('button').forEach(b => b.onclick = e => {
      e.stopPropagation();
      const place = box.dataset.place, st = b.dataset.st;
      setStatus(place, state.status[place]?.status === st ? null : st);
    }));
  }

  db.auth.onAuthStateChange((_e, session) => { setTimeout(() => loadMe(session), 0); });
  window.addEventListener('focus', async () => { if (state.user) { await loadStatus(); emit(); } });

  window.Planner = { db, state, STATUSES, esc, when, dateRange, login, logout, setStatus, statusHTML, bindStatus,
    onChange: fn => { listeners.push(fn); fn(state); } };
})();
