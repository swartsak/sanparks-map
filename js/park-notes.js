// Park page: status and notes for the logged-in members. Needs planner.js.
(() => {
  const P = window.Planner, e = P.esc;
  const place = document.body.dataset.place;
  const box = document.getElementById('plan');
  let notes = [];

  async function loadNotes() {
    const { data, error } = await P.db.from('notes').select('*').eq('place', place).order('created_at');
    notes = error ? [] : data;
  }

  function render() {
    const st = P.state;
    if (!st.user) {
      box.innerHTML = `<h2>Our plans</h2><p class="muted">Log in to see and add notes and trip status.
        <button class="pl-btn small" id="pl-login">Log in</button></p>`;
      box.querySelector('#pl-login').onclick = P.login;
      return;
    }
    const items = notes.map(n => {
      const edited = n.updated_at && n.updated_at !== n.created_at ? ` · edited ${P.when(n.updated_at)}` : '';
      const mine = n.created_by === st.user.id;
      return `<li data-id="${n.id}"><div class="nb">${e(n.body).replace(/\n/g, '<br>')}</div>
        <div class="pl-by">${e(n.created_by_name)}, ${P.when(n.created_at)}${edited}
        ${mine ? ' · <a href="#" class="ed">Edit</a> · <a href="#" class="rm">Delete</a>' : ''}</div></li>`;
    }).join('');
    box.innerHTML = `<h2>Our plans</h2>
      <p class="muted">Logged in as <b>${e(st.name)}</b> · <a href="#" id="pl-out">Log out</a></p>
      ${P.statusHTML(place)}
      <h3>Notes</h3>
      <ul class="notes">${items}</ul>
      <form id="note-form"><textarea id="note-body" rows="3" aria-label="New note" required></textarea>
        <button class="pl-btn">Add note</button></form>`;
    P.bindStatus(box);
    box.querySelector('#pl-out').onclick = ev => { ev.preventDefault(); P.logout(); };
    box.querySelector('#note-form').onsubmit = async ev => {
      ev.preventDefault();
      const body = box.querySelector('#note-body').value.trim();
      if (!body) return;
      const { error } = await P.db.from('notes').insert({ place, body });
      if (error) return alert('Could not save: ' + error.message);
      await refresh();
    };
    box.querySelectorAll('.notes li').forEach(li => {
      const n = notes.find(x => String(x.id) === li.dataset.id);
      const ed = li.querySelector('.ed'), rm = li.querySelector('.rm');
      if (rm) rm.onclick = async ev => {
        ev.preventDefault();
        if (!confirm('Delete this note?')) return;
        const { error } = await P.db.from('notes').delete().eq('id', n.id);
        if (error) return alert('Could not delete: ' + error.message);
        await refresh();
      };
      if (ed) ed.onclick = ev => {
        ev.preventDefault();
        li.innerHTML = `<form><textarea rows="3" aria-label="Edit note">${e(n.body)}</textarea>
          <button class="pl-btn small">Save</button> <button type="button" class="pl-btn ghost small">Cancel</button></form>`;
        const f = li.querySelector('form');
        f.querySelector('.ghost').onclick = render;
        f.onsubmit = async ev2 => {
          ev2.preventDefault();
          const { error } = await P.db.from('notes').update({ body: f.querySelector('textarea').value.trim() }).eq('id', n.id);
          if (error) return alert('Could not save: ' + error.message);
          await refresh();
        };
      };
    });
  }

  async function refresh() { await loadNotes(); render(); }
  P.onChange(async st => { if (st.user) await loadNotes(); else notes = []; render(); });
  window.addEventListener('focus', () => { if (P.state.user && !box.querySelector('textarea:focus')) refresh(); });
})();
