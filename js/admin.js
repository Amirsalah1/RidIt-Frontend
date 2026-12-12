// Admin page (plain DOM manipulation). Admins only.
// - See all users, deactivate (soft delete) or restore them
// - See every bid in the system

const adminMessage = document.getElementById('adminMessage');
let adminUser = null;

// ---------- Tabs ----------

function showTab(name) {
  const isUsers = name === 'users';
  document.getElementById('usersPanel').classList.toggle('d-none', !isUsers);
  document.getElementById('bidsPanel').classList.toggle('d-none', isUsers);

  const usersTab = document.getElementById('usersTab');
  const bidsTab = document.getElementById('bidsTab');
  usersTab.classList.toggle('active', isUsers);
  bidsTab.classList.toggle('active', !isUsers);
  usersTab.setAttribute('aria-selected', String(isUsers));
  bidsTab.setAttribute('aria-selected', String(!isUsers));
}

document.getElementById('usersTab').addEventListener('click', () => showTab('users'));
document.getElementById('bidsTab').addEventListener('click', () => showTab('bids'));

// ---------- Users ----------

async function loadUsers() {
  const result = await api('/users');
  const body = document.getElementById('usersBody');
  body.innerHTML = '';

  if (!result.ok) {
    body.innerHTML = '<tr><td colspan="5" class="text-danger">Could not load users.</td></tr>';
    return;
  }

  const users = result.data.data;
  document.getElementById('statUsers').textContent = users.length;
  document.getElementById('statInactive').textContent = users.filter(u => u.IS_ACTIVE === 0).length;

  for (const user of users) {
    const active = user.IS_ACTIVE === 1;
    const row = document.createElement('tr');
    if (!active) row.classList.add('text-body-secondary');

    row.innerHTML = `
      <td><span class="avatar me-2">${esc(firstLetter(user.USERNAME))}</span><span class="fw-semibold">${esc(user.USERNAME)}</span></td>
      <td class="small">${esc(user.EMAIL)}</td>
      <td>${esc(roleLabel(user.ROLE))}</td>
      <td><span class="status-badge ${active ? 'status-success' : 'status-muted'}">${active ? 'Active' : 'Deactivated'}</span></td>
      <td class="text-end"></td>`;

    const actionCell = row.lastElementChild;

    if (user.ID === adminUser.ID) {
      actionCell.innerHTML = '<span class="small text-body-secondary">You</span>';
    } else if (active) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn btn-outline-danger btn-sm';
      button.innerHTML = '<i class="bi bi-person-x" aria-hidden="true"></i> Deactivate';
      button.addEventListener('click', () => changeUser(user, 'deactivate'));
      actionCell.appendChild(button);
    } else {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn btn-outline-success btn-sm';
      button.innerHTML = '<i class="bi bi-arrow-counterclockwise" aria-hidden="true"></i> Restore';
      button.addEventListener('click', () => changeUser(user, 'restore'));
      actionCell.appendChild(button);
    }

    body.appendChild(row);
  }
}

async function changeUser(user, action) {
  if (action === 'deactivate' && !confirm(`Deactivate ${user.USERNAME}? They won't be able to log in. Their items and bids are kept.`)) {
    return;
  }

  const result = action === 'deactivate'
    ? await api(`/users/${user.ID}`, { method: 'DELETE' })
    : await api(`/users/${user.ID}/restore`, { method: 'PUT' });

  if (result.ok) {
    showMessage(adminMessage, 'success', action === 'deactivate' ? `${user.USERNAME} was deactivated.` : `${user.USERNAME} was restored.`);
    loadUsers();
  } else {
    showMessage(adminMessage, 'danger', result.data.message || 'Something went wrong.');
  }
}

// ---------- All bids ----------

async function loadBids() {
  const result = await api('/bids/details');
  const body = document.getElementById('bidsBody');
  body.innerHTML = '';

  if (!result.ok) {
    body.innerHTML = '<tr><td colspan="4" class="text-danger">Could not load bids.</td></tr>';
    return;
  }

  const bids = result.data.data.sort((a, b) => b.ID - a.ID); // newest first
  document.getElementById('statBids').textContent = bids.length;

  if (bids.length === 0) {
    body.innerHTML = '<tr><td colspan="4" class="text-body-secondary text-center p-4">No bids yet.</td></tr>';
    return;
  }

  for (const bid of bids) {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td class="fw-semibold">${esc(bid.ITEM)}</td>
      <td>${esc(bid.BIDDER)}${bid.USER_ACTIVE === 0 ? ' <span class="status-badge status-muted ms-1">Deactivated</span>' : ''}</td>
      <td>${esc(money(bid.AMOUNT))}</td>
      <td class="small text-body-secondary">${esc(formatDate(bid.CREATED_AT))}</td>`;
    body.appendChild(row);
  }
}

async function loadLiveCount() {
  const result = await api('/items/current');
  if (result.ok) document.getElementById('statLive').textContent = result.data.results;
}

// ---------- Start ----------

requireLogin(['admin']).then(user => {
  if (!user) return;
  adminUser = user;
  loadUsers();
  loadBids();
  loadLiveCount();
});
