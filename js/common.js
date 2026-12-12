// ---------- Talking to the backend ----------

// Send a request to the backend and always return { ok, status, data }.
// objects passed as body are turned into JSON.
async function api(path, options = {}) {
  const request = {
    method: options.method || 'GET',
    credentials: 'include',
    headers: {}
  };

  if (options.body !== undefined) {
    request.headers['Content-Type'] = 'application/json';
    request.body = JSON.stringify(options.body);
  }

  let response;
  try {
    response = await fetch(API + path, request);
  } catch (error) {
    return { ok: false, status: 0, data: { message: 'Cannot reach the server. Is the backend running?' } };
  }

  const data = await response.json().catch(() => ({}));

  // Session expired or logged out: go back to the login page
  const onLoginPage = window.location.pathname.endsWith('login.html');
  if (response.status === 401 && !onLoginPage && path !== '/auth/me') {
    window.location.href = 'login.html';
  }

  return { ok: response.ok, status: response.status, data };
}

// Ask the backend who is logged in. Returns the user object or null.
async function getCurrentUser() {
  const result = await api('/auth/me');
  return result.ok ? result.data.user : null;
}

// Shows a clear message at the top of the page when the backend is not running
function showServerDown() {
  if (document.getElementById('serverDown')) return;
  const box = document.createElement('div');
  box.id = 'serverDown';
  box.className = 'alert alert-danger container mt-3';
  box.setAttribute('role', 'alert');
  box.innerHTML = `<strong>Cannot reach the backend at ${esc(API)}.</strong>
    Start it with <code>node server.js</code> in the backend folder, check that it says
    "Server is running at http://localhost:5000", then reload this page.`;
  const main = document.getElementById('main') || document.body;
  main.prepend(box);
}

// Call this at the top of every protected page.
async function requireLogin(allowedRoles) {
  const result = await api('/auth/me');

  // Status 0 = the server did not answer at all. Don't pretend the user is logged out.
  if (result.status === 0) {
    showServerDown();
    return null;
  }

  const user = result.ok ? result.data.user : null;

  if (!user) {
    window.location.href = 'login.html';
    return null;
  }

  if (allowedRoles && !allowedRoles.includes(user.ROLE)) {
    window.location.href = 'index.html';
    return null;
  }

  renderHeader(user);
  renderFooter();
  return user;
}

// ---------- Small formatting helpers ----------

// The backend calls a seller "user", so we show a friendlier name.
const ROLE_LABELS = { user: 'Seller', bidder: 'Bidder', admin: 'Admin' };

function roleLabel(role) {
  return ROLE_LABELS[role] || role;
}

// 150 -> "$150", 99.5 -> "$99.50"
function money(value) {
  const n = Number(value);
  const hasCents = Math.round(n * 100) % 100 !== 0;
  return '$' + n.toLocaleString('en-US', {
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: 2
  });
}

// MySQL gives dates as "2026-12-14 18:00:00"
function toDate(text) {
  return new Date(String(text).replace(' ', 'T'));
}

// "Mon 14 Dec, 18:00"
function formatDate(text) {
  return toDate(text).toLocaleString('en-GB', {
    weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
  });
}

// Time between now and the end: "2d 4h", "3h 12m", "8m" or "Ended"
function timeLeft(endsAt) {
  let ms = toDate(endsAt) - new Date();
  if (ms <= 0) return 'Ended';

  const days = Math.floor(ms / 86400000);
  ms -= days * 86400000;
  const hours = Math.floor(ms / 3600000);
  ms -= hours * 3600000;
  const minutes = Math.max(1, Math.floor(ms / 60000));

  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

// Less than 24 hours left 
function endsSoon(endsAt) {
  const ms = toDate(endsAt) - new Date();
  return ms > 0 && ms < 86400000;
}

// Items have no photos, so each one gets a coloured tile with its first letter
function tileClass(id) {
  return 'tile-' + (Number(id) % 6);
}

function firstLetter(text) {
  return (String(text || '?').trim()[0] || '?').toUpperCase();
}

// Show a Bootstrap alert inside an element 
function showMessage(element, type, text) {
  element.className = `alert alert-${type} py-2 small`;
  element.textContent = text;
  element.classList.remove('d-none');
}

function hideMessage(element) {
  element.classList.add('d-none');
}

// Escape text before putting it inside innerHTML (prevents XSS)
function esc(value) {
  const div = document.createElement('div');
  div.textContent = value ?? '';
  return div.innerHTML;
}

// Same password rule as the backend: 8+ chars, upper, lower, number, special
function isStrongPassword(password) {
  return /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/.test(password);
}

// ---------- Header and footer ----------

// Builds the navbar. The links depend on the user's role.
function renderHeader(user) {
  const links = [{ href: 'index.html', text: 'Auctions' }];
  if (user.ROLE === 'bidder') links.push({ href: 'my-bids.html', text: 'My bids' });
  if (user.ROLE === 'user') links.push({ href: 'sell.html', text: 'Sell' });
  if (user.ROLE === 'admin') links.push({ href: 'admin.html', text: 'Admin' });
  links.push({ href: 'account.html', text: 'Account' });

  const currentPage = window.location.pathname.split('/').pop() || 'index.html';

  const linkItems = links.map(link => {
    const active = link.href === currentPage;
    return `<li class="nav-item">
      <a class="nav-link${active ? ' active' : ''}" href="${link.href}"${active ? ' aria-current="page"' : ''}>${link.text}</a>
    </li>`;
  }).join('');

  const header = document.getElementById('site-header');
  header.innerHTML = `
    <a class="visually-hidden-focusable skip-link" href="#main">Skip to main content</a>
    <nav class="navbar navbar-expand-lg bg-body-tertiary" aria-label="Main navigation">
      <div class="container">
        <a class="navbar-brand d-flex align-items-center gap-2" href="index.html">
          <span class="brand-logo" aria-hidden="true"><i class="bi bi-hammer"></i></span>
          <span class="brand-name">RidIt</span>
        </a>
        <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#mainNav"
                aria-controls="mainNav" aria-expanded="false" aria-label="Toggle navigation">
          <span class="navbar-toggler-icon"></span>
        </button>
        <div class="collapse navbar-collapse" id="mainNav">
          <ul class="navbar-nav ms-auto mb-2 mb-lg-0">${linkItems}</ul>
          <form class="d-flex ms-lg-3 my-2 my-lg-0" role="search" action="index.html" method="get">
            <label for="site-search" class="visually-hidden">Search items</label>
            <input class="form-control form-control-sm me-2" id="site-search" type="search" name="q" placeholder="Search items">
            <button class="btn btn-brand btn-sm" type="submit">Search</button>
          </form>
          <div class="d-flex align-items-center gap-2 ms-lg-3">
            <span class="user-chip" title="${esc(roleLabel(user.ROLE))}">
              <span class="avatar">${esc(firstLetter(user.USERNAME))}</span>${esc(user.USERNAME)}
            </span>
            <button class="btn btn-outline-secondary btn-sm" id="logoutBtn" type="button">
              <i class="bi bi-box-arrow-right" aria-hidden="true"></i> Log out
            </button>
          </div>
        </div>
      </div>
    </nav>`;

  document.getElementById('logoutBtn').addEventListener('click', logout);
}

function renderFooter() {
  const footer = document.getElementById('site-footer');
  if (!footer) return;
  footer.className = 'py-4 mt-5 border-top';
  footer.innerHTML = `
    <div class="container text-center small text-body-secondary">
      <p class="mb-1">&copy; 2026 RidIt &middot; Online auctions</p>
      <p class="mb-0"><a href="account.html#help">Help and FAQ</a></p>
    </div>`;
}

async function logout() {
  await api('/auth/logout', { method: 'POST' });
  window.location.href = 'login.html';
}
