(function () {
  const $ = (s) => document.querySelector(s);
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '-');
  const rs = (n) => 'Rs. ' + Number(n || 0).toLocaleString('en-IN');
  let token = sessionStorage.getItem('token');
  let me = JSON.parse(sessionStorage.getItem('me') || 'null');

  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 2800); }

  async function api(path, method, body) {
    const res = await fetch('/api' + path, {
      method: method || 'GET',
      headers: Object.assign({ 'Content-Type': 'application/json' }, token ? { Authorization: 'Bearer ' + token } : {}),
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && token) { logout(); throw new Error(data.message || 'Please log in.'); }
    if (!res.ok) throw new Error(data.message || 'Something went wrong.');
    return data;
  }
  // Runs an action, shows its message, then refreshes the current view.
  async function act(fn, ok) {
    try { const r = await fn(); toast(ok || (r && r.message) || 'Done'); await go(current); } catch (e) { toast(e.message); }
  }

  // ---------- login ----------
  async function login() {
    $('#err').textContent = '';
    try {
      const r = await api('/auth/login', 'POST', { email: $('#email').value, password: $('#password').value });
      token = r.token; me = r.user;
      sessionStorage.setItem('token', token); sessionStorage.setItem('me', JSON.stringify(me));
      start();
    } catch (e) { $('#err').textContent = e.message; }
  }
  function logout() {
    token = null; me = null; sessionStorage.clear();
    $('#app').classList.add('hide'); $('#login').classList.remove('hide'); $('#password').value = '';
  }
  $('#go').onclick = login;
  $('#password').onkeydown = (e) => { if (e.key === 'Enter') login(); };

  const TABS = {
    warden: [['home', 'Overview'], ['rooms', 'Rooms'], ['students', 'Students'], ['fees', 'Fees'], ['complaints', 'Complaints']],
    student: [['myroom', 'My Room'], ['myfees', 'My Fees'], ['complaints', 'Complaints']],
  };
  let current = '';
  function start() {
    $('#login').classList.add('hide'); $('#app').classList.remove('hide');
    $('#who').textContent = me.role === 'warden' ? 'Warden' : me.name;
    const tabs = TABS[me.role];
    $('#nav').innerHTML = tabs.map((t) => `<button data-v="${t[0]}">${t[1]}</button>`).join('') + '<span class="sp"></span><button class="ghost" id="out">Sign out</button>';
    document.querySelectorAll('#nav [data-v]').forEach((b) => (b.onclick = () => go(b.dataset.v)));
    $('#out').onclick = logout;
    go(tabs[0][0]);
  }

  // ---------- views ----------
  const V = {};
  async function go(v) {
    current = v;
    document.querySelectorAll('#nav [data-v]').forEach((b) => b.classList.toggle('a', b.dataset.v === v));
    const tab = TABS[me.role].filter((t) => t[0] === v)[0];
    $('#title').textContent = tab ? tab[1] : '';
    try { $('#view').innerHTML = await V[v](); if (B[v]) B[v](); } catch (e) { $('#view').innerHTML = '<div class="card">' + esc(e.message) + '</div>'; }
  }
  const B = {};

  function roomMap(rooms) {
    return ['Boys', 'Girls'].map((h) => {
      const l = rooms.filter((r) => r.hostel === h);
      const beds = l.reduce((s, r) => s + r.totalBeds, 0), free = l.reduce((s, r) => s + r.availableBeds, 0);
      return `<h4 class="gh">${h} hostel<span>${l.length} rooms, ${free} beds free of ${beds}</span></h4><div class="rooms">` +
        l.map((r) => {
          const c = r.availableBeds === 0 ? 'full' : r.availableBeds === 1 ? 'part' : '';
          return `<div class="room ${c}"><b>${esc(r.roomNo)}</b><small>${r.totalBeds - r.availableBeds} of ${r.totalBeds} beds</small></div>`;
        }).join('') + '</div>';
    }).join('');
  }

  V.home = async () => {
    const [r, rooms] = await Promise.all([api('/reports'), api('/rooms')]);
    const stat = (b, s) => `<div class="card stat"><b>${b}</b><span>${s}</span></div>`;
    return '<div class="stats">' +
      stat(r.students.total, `Residents (${r.students.boys} boys, ${r.students.girls} girls)`) +
      stat(r.occupancy.Boys.free + r.occupancy.Girls.free, 'Beds free') +
      stat(r.pendingFees.count, `Fees pending (${rs(r.pendingFees.amount)})`) +
      stat(rs(r.fines.collected + r.fines.accruing), 'Late fines') +
      stat(r.openComplaints, 'Open complaints') + '</div><div class="card"><h3>Room map</h3>' + roomMap(rooms) + '</div>';
  };

  V.rooms = async () => {
    const rooms = await api('/rooms');
    return `<div class="card"><h3>Add room</h3><div class="row">
      <div><label>Room no</label><input id="rn"></div><div><label>Block</label><input id="rb"></div>
      <div><label>Hostel</label><select id="rh"><option>Boys</option><option>Girls</option></select></div>
      <div><label>Type</label><select id="rt"><option>Single</option><option selected>Double</option><option>Triple</option></select></div>
      <div><label>Monthly fee</label><input id="rf" type="number" value="45000"></div>
      <div><label>Beds</label><input id="rbd" type="number" value="2" min="1"></div>
      <button id="radd">Add room</button></div></div>
      <div class="card"><div class="row" style="margin-bottom:10px"><div><label>Search</label><input id="rs" placeholder="Room, block or type"></div>
      <div><label>Hostel</label><select id="rhf"><option value="">All</option><option>Boys</option><option>Girls</option></select></div></div>
      <div class="tw" id="rt-list">${roomTable(rooms)}</div></div>`;
  };
  function roomTable(rooms) {
    return '<table><tr><th>Room</th><th>Hostel</th><th>Block</th><th>Type</th><th>Fee</th><th>Beds free</th><th></th></tr>' +
      (rooms.map((r) => `<tr><td>${esc(r.roomNo)}</td><td>${r.hostel}</td><td>${esc(r.block)}</td><td>${esc(r.roomType)}</td><td>${rs(r.monthlyFee)}</td><td>${r.availableBeds} of ${r.totalBeds}</td><td><button class="del" data-del="${r._id}">Delete</button></td></tr>`).join('') || '<tr><td colspan="7">No rooms match.</td></tr>') + '</table>';
  }
  B.rooms = () => {
    $('#radd').onclick = () => act(() => api('/rooms', 'POST', { roomNo: $('#rn').value, block: $('#rb').value, hostel: $('#rh').value, roomType: $('#rt').value, monthlyFee: $('#rf').value, totalBeds: $('#rbd').value }), 'Room added');
    const bindDel = () => document.querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => confirm('Delete this room?') && act(() => api('/rooms/' + b.dataset.del, 'DELETE'))));
    const reload = async () => { try { $('#rt-list').innerHTML = roomTable(await api('/rooms?search=' + encodeURIComponent($('#rs').value) + '&hostel=' + $('#rhf').value)); bindDel(); } catch (e) { toast(e.message); } };
    $('#rs').oninput = reload; $('#rhf').onchange = reload; bindDel();
  };

  V.students = async () => {
    const [students, rooms] = await Promise.all([api('/users/students'), api('/rooms')]);
    window._rooms = rooms;
    const opts = (h) => rooms.filter((r) => r.hostel === h && r.availableBeds > 0).map((r) => `<option value="${r._id}">${esc(r.roomNo)} (${r.availableBeds} free)</option>`).join('');
    return `<div class="card"><h3>Add student</h3><div class="row">
      <div><label>Name</label><input id="sn"></div><div><label>E-mail</label><input id="se" type="email"></div>
      <div><label>Gender</label><select id="sg"><option value="">Select</option><option>Male</option><option>Female</option></select></div>
      <div><label>Course</label><input id="sc"></div><div><label>Year</label><select id="sy"><option>1</option><option>2</option><option>3</option><option>4</option></select></div>
      <div><label>Phone</label><input id="sp"></div><button id="sadd">Add student</button></div>
      <p class="mu small">Default login password: student123. Boys can only be allotted rooms in the Boys hostel and girls only in the Girls hostel.</p></div>
      <div class="card tw"><table><tr><th>Name</th><th>Hostel</th><th>Course</th><th>Room</th><th></th></tr>` +
      students.map((s) => `<tr><td>${esc(s.name)}</td><td>${s.hostel}</td><td>${esc(s.course || '-')} ${s.year || ''}</td>
        <td>${s.room ? esc(s.room.roomNo) : `<select data-room="${s._id}"><option value="">Choose room</option>${opts(s.hostel)}</select> <button class="sm" data-allot="${s._id}">Allot</button>`}</td>
        <td>${s.room ? `<button class="sm ghost" data-vac="${s._id}">Vacate</button>` : ''}<button class="del" data-rm="${s._id}">Remove</button></td></tr>`).join('') + '</table></div>';
  };
  B.students = () => {
    $('#sadd').onclick = () => act(() => api('/users/students', 'POST', { name: $('#sn').value, email: $('#se').value, gender: $('#sg').value, course: $('#sc').value, year: $('#sy').value, phone: $('#sp').value }), 'Student added');
    document.querySelectorAll('[data-allot]').forEach((b) => (b.onclick = () => {
      const roomId = document.querySelector(`[data-room="${b.dataset.allot}"]`).value;
      if (!roomId) return toast('Choose a room first');
      act(() => api('/allocations/allot', 'POST', { roomId, studentId: b.dataset.allot }), 'Room allotted');
    }));
    document.querySelectorAll('[data-vac]').forEach((b) => (b.onclick = () => act(() => api('/allocations/vacate', 'POST', { studentId: b.dataset.vac }))));
    document.querySelectorAll('[data-rm]').forEach((b) => (b.onclick = () => confirm('Remove this student and their records?') && act(() => api('/users/students/' + b.dataset.rm, 'DELETE'))));
  };

  const feeTag = (f) => `<span class="tag ${f.status === 'Paid' ? 'ok' : f.status === 'Overdue' ? 'er' : 'wn'}">${f.status}</span>`;
  V.fees = async () => {
    const fees = await api('/fees');
    const now = new Date(), m = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
    return `<div class="card"><div class="row"><div><label>Month</label><input id="fm" type="month" value="${m}"></div><button id="fgen">Generate monthly fees</button></div>
      <p class="mu small">Fee is due on the 10th. A late fine of Rs 5 per day is added after that.</p></div>
      <div class="card tw"><table><tr><th>Student</th><th>Month</th><th>Amount</th><th>Due</th><th>Status</th><th>Fine</th><th></th></tr>` +
      (fees.map((f) => `<tr><td>${esc(f.student ? f.student.name : '-')}</td><td>${f.month}</td><td>${rs(f.amount)}</td><td>${fmt(f.dueDate)}</td><td>${feeTag(f)}</td><td>${rs(f.fine)}</td><td>${f.paidDate ? '' : `<button class="sm" data-pay="${f._id}">Mark paid</button>`}</td></tr>`).join('') || '<tr><td colspan="7">No fees yet. Allot rooms, then generate fees.</td></tr>') + '</table></div>';
  };
  B.fees = () => {
    $('#fgen').onclick = () => act(() => api('/fees/generate', 'POST', { month: $('#fm').value }));
    document.querySelectorAll('[data-pay]').forEach((b) => (b.onclick = () => act(() => api('/fees/pay', 'POST', { feeId: b.dataset.pay }))));
  };

  V.complaints = async () => {
    const list = await api('/complaints');
    const warden = me.role === 'warden';
    const form = warden ? '' : '<div class="card"><label>Title</label><input id="ct" maxlength="100"><label>Details</label><input id="cd" maxlength="500"><button id="cadd" style="margin-top:12px">Raise complaint</button></div>';
    return form + '<div class="card tw"><table><tr>' + (warden ? '<th>Resident</th>' : '') + '<th>Room</th><th>Issue</th><th>Date</th><th>Status</th></tr>' +
      (list.map((c) => `<tr>${warden ? `<td>${esc(c.student ? c.student.name : '-')}</td>` : ''}<td>${esc(c.room ? c.room.roomNo : '-')}</td><td>${esc(c.title)}<br><span class="mu small">${esc(c.description || '')}</span></td><td>${fmt(c.createdAt)}</td>
        <td>${warden ? `<select data-cs="${c._id}">${['Open', 'In Progress', 'Resolved'].map((s) => `<option${s === c.status ? ' selected' : ''}>${s}</option>`).join('')}</select>` : `<span class="tag ${c.status === 'Resolved' ? 'ok' : 'wn'}">${c.status}</span>`}</td></tr>`).join('') || '<tr><td colspan="5">No complaints.</td></tr>') + '</table></div>';
  };
  B.complaints = () => {
    const add = $('#cadd');
    if (add) add.onclick = () => act(() => api('/complaints', 'POST', { title: $('#ct').value, description: $('#cd').value }), 'Complaint raised');
    document.querySelectorAll('[data-cs]').forEach((s) => (s.onchange = () => act(() => api('/complaints/' + s.dataset.cs + '/status', 'PATCH', { status: s.value }), 'Status updated')));
  };

  V.myroom = async () => {
    const a = await api('/allocations/my');
    if (!a) return '<div class="card">You have not been allotted a room yet. Please contact the warden.</div>';
    const r = a.room;
    return `<div class="card"><h3>Room ${esc(r.roomNo)}</h3><p>${r.hostel} hostel, Block ${esc(r.block)}, ${esc(r.roomType)} room</p><p>Monthly fee: ${rs(a.monthlyFee)}<br>Checked in: ${fmt(a.checkInDate)}</p></div>`;
  };
  V.myfees = async () => {
    const fees = await api('/fees/my');
    const soon = fees.filter((f) => f.dueSoon);
    return (soon.length ? `<div class="card"><span class="tag wn">Reminder</span> Fee for ${soon.map((f) => f.month).join(', ')} is due within two days.</div>` : '') +
      '<div class="card tw"><table><tr><th>Month</th><th>Amount</th><th>Due</th><th>Status</th><th>Late fine</th></tr>' +
      (fees.map((f) => `<tr><td>${f.month}</td><td>${rs(f.amount)}</td><td>${fmt(f.dueDate)}</td><td>${feeTag(f)}</td><td>${rs(f.fine)}</td></tr>`).join('') || '<tr><td colspan="5">No fees yet.</td></tr>') + '</table></div>';
  };

  if (token && me) start();
})();
