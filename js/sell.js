// Sell page (plain DOM manipulation). Sellers only (role "user" in the backend).
// - Create a new auction
// - Edit an item that has no bids yet
// - A live preview card updates while you type

const form = document.getElementById('itemForm');
const titleInput = document.getElementById('title');
const descriptionInput = document.getElementById('description');
const priceInput = document.getElementById('startPrice');
const daysSelect = document.getElementById('days');
const formMessage = document.getElementById('formMessage');
const submitBtn = document.getElementById('submitBtn');
const cancelEditBtn = document.getElementById('cancelEditBtn');

let currentUser = null;
let myItems = [];
let editingId = null; // null = creating a new item
const photoInput = document.getElementById('photo');
let photoData = null; // the photo as text, or null = no photo

// Shrink the picture (max 600px) and turn it into a JPEG text
function shrinkPhoto(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 600 / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.75));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// Show (or hide) the chosen photo in the form and in the preview card
function showPhoto() {
  const hasPhoto = Boolean(photoData);
  document.getElementById('photoBox').classList.toggle('d-none', !hasPhoto);
  document.getElementById('previewPhoto').classList.toggle('d-none', !hasPhoto);
  document.getElementById('previewTile').classList.toggle('d-none', hasPhoto);
  if (hasPhoto) {
    document.getElementById('photoPreview').src = photoData;
    document.getElementById('previewPhoto').src = photoData;
  } else {
    photoInput.value = '';
  }
}

photoInput.addEventListener('change', async () => {
  const file = photoInput.files[0];
  if (!file) return;
  try {
    photoData = await shrinkPhoto(file);
    showPhoto();
    setFieldError('photo', '');
  } catch (error) {
    photoInput.value = '';
    showMessage(formMessage, 'danger', 'Could not read that picture. Try another one.');
  }
});


// ---------- Live preview ----------

function updatePreview() {
  const title = titleInput.value.trim();
  document.getElementById('previewTitle').textContent = title || 'Your item title';
  document.getElementById('previewTile').textContent = title ? firstLetter(title) : '?';

  const price = Number(priceInput.value);
  document.getElementById('previewPrice').textContent = price > 0 ? money(price) : '$0';

  document.getElementById('previewDays').textContent = `${daysSelect.value}d 0h`;
  document.getElementById('descCount').textContent = descriptionInput.value.length;
}

[titleInput, descriptionInput, priceInput, daysSelect].forEach(input => {
  input.addEventListener('input', updatePreview);
});

// ---------- Field errors ----------

function setFieldError(inputId, message) {
  document.getElementById(inputId).classList.toggle('is-invalid', Boolean(message));
  document.getElementById(inputId + 'Err').textContent = message || '';
}

function validateForm() {
  let valid = true;

  if (!titleInput.value.trim()) { setFieldError('title', 'Enter a title.'); valid = false; }
  else setFieldError('title', '');

  const price = Number(priceInput.value);
  if (!priceInput.value || !Number.isFinite(price) || price <= 0) { setFieldError('startPrice', 'Enter a price greater than 0.'); valid = false; }
  else setFieldError('startPrice', '');

  if (!photoData) { setFieldError('photo', 'Add a photo of your item.'); valid = false; }
  else setFieldError('photo', '');

  return valid;
}

// ---------- Switching between "create" and "edit" ----------

function startEditing(item) {
  editingId = item.ID;
  titleInput.value = item.TITLE;
  descriptionInput.value = item.DESCRIPTION || '';
  priceInput.value = Number(item.START_PRICE);
  photoData = item.IMAGE || null;
  showPhoto();

  document.getElementById('sellTitle').textContent = 'Edit item';
  document.getElementById('sellIntro').textContent = 'You can change the details until someone places a bid. The end time stays the same.';
  document.getElementById('daysGroup').classList.add('d-none');
  submitBtn.textContent = 'Save changes';
  cancelEditBtn.classList.remove('d-none');

  hideMessage(formMessage);
  updatePreview();
  form.scrollIntoView({ behavior: 'smooth' });
}

function stopEditing() {
  editingId = null;
  form.reset();
  photoData = null;
  showPhoto();
  setFieldError('title', '');
  setFieldError('startPrice', '');
  setFieldError('photo', '');

  document.getElementById('sellTitle').textContent = 'Start an auction';
  document.getElementById('sellIntro').textContent = "Tell bidders what you're selling and the lowest price you'll accept.";
  document.getElementById('daysGroup').classList.remove('d-none');
  submitBtn.textContent = 'Start auction';
  cancelEditBtn.classList.add('d-none');

  updatePreview();
}

cancelEditBtn.addEventListener('click', () => {
  stopEditing();
  hideMessage(formMessage);
});

// ---------- Submit (create or update) ----------

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  hideMessage(formMessage);
  if (!validateForm()) return;

  const body = {
    title: titleInput.value.trim(),
    description: descriptionInput.value.trim(),
    startPrice: Number(priceInput.value),
    image: photoData
  };

  submitBtn.disabled = true;
  let result;

  if (editingId) {
    result = await api(`/items/${editingId}`, { method: 'PUT', body });
  } else {
    body.days = Number(daysSelect.value);
    result = await api('/items', { method: 'POST', body });
  }

  submitBtn.disabled = false;

  if (result.ok) {
    const wasEditing = Boolean(editingId);
    stopEditing();
    showMessage(formMessage, 'success', wasEditing ? 'Item updated.' : 'Your auction is live.');
    loadMyItems();
  } else {
    // e.g. 409 "This item already has bids"
    showMessage(formMessage, 'danger', result.data.message || 'Something went wrong. Try again.');
  }
});

// ---------- "Your items" table ----------

async function loadMyItems() {
  const result = await api('/items');
  const body = document.getElementById('myItemsBody');
  body.innerHTML = '';

  if (!result.ok) {
    body.innerHTML = '<tr><td colspan="5" class="text-danger">Could not load your items.</td></tr>';
    return;
  }

  // The backend has no "my items" route, so we keep only the items I sell
  myItems = result.data.data
    .filter(item => item.SELLER_ID === currentUser.ID)
    .sort((a, b) => b.ID - a.ID);

  if (myItems.length === 0) {
    body.innerHTML = '<tr><td colspan="5" class="text-body-secondary text-center p-4">You have no items yet. Use the form above to start your first auction.</td></tr>';
    return;
  }

  for (const item of myItems) {
    const row = document.createElement('tr');

    const nameCell = document.createElement('td');
    const avatar = document.createElement('span');
    avatar.className = `avatar me-2 ${tileClass(item.ID)}`;
    avatar.textContent = firstLetter(item.TITLE);
    const link = document.createElement('a');
    link.href = `item.html?id=${item.ID}`;
    link.className = 'fw-semibold';
    link.textContent = item.TITLE;
    nameCell.append(avatar, link);

    const priceCell = document.createElement('td');
    priceCell.textContent = money(item.CURRENT_PRICE);

    const bidsCell = document.createElement('td');
    bidsCell.textContent = item.BID_COUNT;

    const statusCell = document.createElement('td');
    const badge = document.createElement('span');
    badge.className = `status-badge ${item.ENDED ? 'status-muted' : 'status-success'}`;
    badge.textContent = item.ENDED ? 'Ended' : `Live · ${timeLeft(item.ENDS_AT)} left`;
    statusCell.appendChild(badge);

    // Only open items with no bids can be edited (the backend enforces this too)
    const actionCell = document.createElement('td');
    actionCell.className = 'text-end';
    if (!item.ENDED && item.BID_COUNT === 0) {
      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn-brand-outline btn-sm';
      editBtn.innerHTML = '<i class="bi bi-pencil" aria-hidden="true"></i> Edit';
      editBtn.addEventListener('click', () => startEditing(item));
      actionCell.appendChild(editBtn);
    } else {
      const locked = document.createElement('span');
      locked.className = 'small text-body-secondary';
      locked.innerHTML = '<i class="bi bi-lock" aria-hidden="true"></i> Locked';
      actionCell.appendChild(locked);
    }

    row.append(nameCell, priceCell, bidsCell, statusCell, actionCell);
    body.appendChild(row);
  }
}

// ---------- Start ----------

requireLogin(['user']).then(async user => {
  if (!user) return;
  currentUser = user;
  document.getElementById('previewSeller').textContent = user.USERNAME;
  updatePreview();
  await loadMyItems();

  // Opened from the item page with ?edit=ID
  const editId = Number(new URLSearchParams(window.location.search).get('edit'));
  const item = myItems.find(i => i.ID === editId);
  if (item && !item.ENDED && item.BID_COUNT === 0) startEditing(item);
});
