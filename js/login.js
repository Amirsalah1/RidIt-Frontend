// Login and sign up page (plain DOM manipulation)

const loginTab = document.getElementById('loginTab');
const signupTab = document.getElementById('signupTab');
const loginForm = document.getElementById('loginForm');
const signupForm = document.getElementById('signupForm');

// If the user is already logged in, skip this page.
// If the backend is not running, say so straight away.
api('/auth/me').then(result => {
  if (result.status === 0) showServerDown();
  else if (result.ok) window.location.href = 'index.html';
});

// ---------- Switching between "Log in" and "Sign up" ----------

function showForm(name) {
  const isLogin = name === 'login';

  loginForm.classList.toggle('d-none', !isLogin);
  signupForm.classList.toggle('d-none', isLogin);

  loginTab.classList.toggle('active', isLogin);
  signupTab.classList.toggle('active', !isLogin);
  loginTab.setAttribute('aria-selected', String(isLogin));
  signupTab.setAttribute('aria-selected', String(!isLogin));
}

loginTab.addEventListener('click', () => showForm('login'));
signupTab.addEventListener('click', () => showForm('signup'));
document.getElementById('toSignup').addEventListener('click', e => { e.preventDefault(); showForm('signup'); });
document.getElementById('toLogin').addEventListener('click', e => { e.preventDefault(); showForm('login'); });

// ---------- Field error helpers ----------

function setFieldError(inputId, message) {
  const input = document.getElementById(inputId);
  const error = document.getElementById(inputId + 'Err');
  input.classList.toggle('is-invalid', Boolean(message));
  error.textContent = message || '';
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ---------- Log in ----------

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const message = document.getElementById('loginMessage');
  hideMessage(message);

  const email = document.getElementById('loginEmail').value.trim().toLowerCase();
  const password = document.getElementById('loginPassword').value; // never trim passwords

  let valid = true;
  if (!emailPattern.test(email)) { setFieldError('loginEmail', 'Enter a valid email address.'); valid = false; }
  else setFieldError('loginEmail', '');

  if (!password) { setFieldError('loginPassword', 'Enter your password.'); valid = false; }
  else setFieldError('loginPassword', '');

  if (!valid) return;

  const button = loginForm.querySelector('button[type="submit"]');
  button.disabled = true;
  button.textContent = 'Logging in…';

  const result = await api('/auth/login', { method: 'POST', body: { email, password } });

  button.disabled = false;
  button.textContent = 'Log in';

  if (result.ok) {
    window.location.href = 'index.html';
  } else {
    // 401 wrong details, 403 deactivated account, 429 too many attempts
    showMessage(message, 'danger', result.data.message || 'Login failed. Try again.');
  }
});

// ---------- Sign up ----------

// Live password strength bar
const passwordInput = document.getElementById('signupPassword');
const passwordBar = document.getElementById('passwordBar');
const passwordHint = document.getElementById('passwordHint');

passwordInput.addEventListener('input', () => {
  const p = passwordInput.value;
  let score = 0;
  if (p.length >= 8) score++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) score++;
  if (/\d/.test(p)) score++;
  if (/[\W_]/.test(p)) score++;

  passwordBar.style.width = (score * 25) + '%';
  passwordBar.className = 'progress-bar ' + (score === 4 ? 'bg-success' : score >= 2 ? 'bg-warning' : 'bg-danger');

  if (isStrongPassword(p)) {
    passwordHint.textContent = 'Strong password';
    passwordHint.className = 'form-text text-success';
  } else {
    passwordHint.textContent = '8+ characters with upper and lower case, a number and a symbol.';
    passwordHint.className = 'form-text';
  }
});

signupForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const message = document.getElementById('signupMessage');
  hideMessage(message);

  const username = document.getElementById('signupUsername').value.trim();
  const email = document.getElementById('signupEmail').value.trim().toLowerCase();
  const password = passwordInput.value;
  const role = signupForm.querySelector('input[name="role"]:checked').value;

  let valid = true;
  if (username.length < 2) { setFieldError('signupUsername', 'Username needs at least 2 characters.'); valid = false; }
  else setFieldError('signupUsername', '');

  if (!emailPattern.test(email)) { setFieldError('signupEmail', 'Enter a valid email address.'); valid = false; }
  else setFieldError('signupEmail', '');

  if (!isStrongPassword(password)) { setFieldError('signupPassword', 'Use 8+ characters with upper and lower case, a number and a symbol.'); valid = false; }
  else setFieldError('signupPassword', '');

  if (!valid) return;

  const button = signupForm.querySelector('button[type="submit"]');
  button.disabled = true;
  button.textContent = 'Creating account…';

  const result = await api('/auth/register', { method: 'POST', body: { username, email, password, role } });

  button.disabled = false;
  button.textContent = 'Create account';

  if (result.ok) {
    // The backend already set the login cookie
    window.location.href = 'index.html';
  } else {
    // 409 means the email is already used
    showMessage(message, 'danger', result.data.message || 'Sign up failed. Try again.');
  }
});
