// Account page (plain DOM manipulation): change username or password, log out.

const accountForm = document.getElementById('accountForm');
const accountMessage = document.getElementById('accountMessage');
let currentUser = null;

function fillProfile(user) {
  document.getElementById('accountAvatar').textContent = firstLetter(user.USERNAME);
  document.getElementById('accountName').textContent = user.USERNAME;
  document.getElementById('accountEmail').textContent = user.EMAIL;
  document.getElementById('accountRole').textContent = roleLabel(user.ROLE);
  document.getElementById('username').value = user.USERNAME;
}

function setFieldError(inputId, message) {
  document.getElementById(inputId).classList.toggle('is-invalid', Boolean(message));
  document.getElementById(inputId + 'Err').textContent = message || '';
}

accountForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  hideMessage(accountMessage);

  const username = document.getElementById('username').value.trim();
  const newPassword = document.getElementById('newPassword').value;
  const confirmPassword = document.getElementById('confirmPassword').value;

  // ----- Check the fields -----
  let valid = true;

  if (username.length < 2) { setFieldError('username', 'Username needs at least 2 characters.'); valid = false; }
  else setFieldError('username', '');

  if (newPassword && !isStrongPassword(newPassword)) {
    setFieldError('newPassword', 'Use 8+ characters with upper and lower case, a number and a symbol.');
    valid = false;
  } else setFieldError('newPassword', '');

  if (newPassword && newPassword !== confirmPassword) {
    setFieldError('confirmPassword', 'The passwords do not match.');
    valid = false;
  } else setFieldError('confirmPassword', '');

  if (!valid) return;

  // ----- Send only what changed -----
  const body = {};
  if (username !== currentUser.USERNAME) body.username = username;
  if (newPassword) body.password = newPassword;

  if (Object.keys(body).length === 0) {
    showMessage(accountMessage, 'secondary', 'Nothing to save.');
    return;
  }

  const result = await api('/auth/me', { method: 'PUT', body });

  if (result.ok) {
    showMessage(accountMessage, 'success', 'Your account has been updated.');
    document.getElementById('newPassword').value = '';
    document.getElementById('confirmPassword').value = '';

    // Reload the user so the page and the navbar show the new name
    currentUser = await getCurrentUser();
    fillProfile(currentUser);
    renderHeader(currentUser);
  } else {
    showMessage(accountMessage, 'danger', result.data.message || 'Could not update your account.');
  }
});

document.getElementById('accountLogout').addEventListener('click', logout);

requireLogin().then(user => {
  if (!user) return;
  currentUser = user;
  fillProfile(user);
});
