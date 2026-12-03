/* Body Scent — shared script (product.html, order.html, admin.html) */

const ORDER_ENDPOINT =
  'https://script.google.com/macros/s/AKfycbx6gUgGlJfKUZS_RWvByk7o9cXYfHSzTn4XFIbr47JMDO3a6yHvr450fCaBiylneCQF/exec';

const ORDERS_CSV_URL =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vSxGvWeu88cyHnxie6r90nt32w3npXdlnWySbdhNDahsaVz-a3XKTYV1l6RBQbcsD-yOSzS65lgvz51/pub?gid=0&single=true&output=csv';

const MOODS = [
  { key: 'all', label: 'ทั้งหมด' },
  { key: 'fresh', label: 'Fresh' },
  { key: 'sweet', label: 'Sweet' },
  { key: 'confident', label: 'Confident' },
  { key: 'romance', label: 'Romance' }
];

document.addEventListener('DOMContentLoaded', () => {
  if (document.getElementById('product-list')) initProductPage();
  if (document.getElementById('orderForm')) initOrderPage();
  if (document.querySelector('#ordersTable tbody')) initAdminPage();
});

/* ---------- product.html ---------- */

function initProductPage() {
  const filterBar = document.getElementById('filter-bar');
  const list = document.getElementById('product-list');
  let products = [];
  let currentMood = 'all';

  function formatPrice(n) {
    return Number(n).toLocaleString('th-TH') + ' บาท';
  }

  function productLabel(p) {
    return p.size ? p.name + ' ' + p.size : p.name;
  }

  function renderFilters() {
    if (!filterBar) return;
    filterBar.innerHTML = '';
    MOODS.forEach(m => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip' + (m.key === currentMood ? ' is-active' : '');
      btn.dataset.mood = m.key;
      btn.textContent = m.label;
      btn.setAttribute('aria-pressed', String(m.key === currentMood));
      btn.addEventListener('click', () => {
        currentMood = m.key;
        renderFilters();
        renderProducts();
      });
      filterBar.appendChild(btn);
    });
  }

  function createCard(p) {
    const card = document.createElement('article');
    card.className = 'card';
    card.dataset.mood = p.mood;

    const media = document.createElement('div');
    media.className = 'card__media';
    const img = document.createElement('img');
    img.src = p.image;
    img.alt = p.name;
    img.loading = 'lazy';
    media.appendChild(img);

    const body = document.createElement('div');
    body.className = 'card__body';

    const meta = document.createElement('span');
    meta.className = 'card__meta';
    const dot = document.createElement('span');
    dot.className = 'mood-dot';
    meta.appendChild(dot);
    meta.appendChild(document.createTextNode(
      p.mood.charAt(0).toUpperCase() + p.mood.slice(1) +
      (p.size ? ' · ' + p.size : (p.type === 'rollon' ? ' · โรลออน' : ''))
    ));

    const title = document.createElement('h3');
    title.className = 'card__title';
    title.textContent = p.name;

    const price = document.createElement('div');
    price.className = 'card__price';
    price.textContent = formatPrice(p.price);

    const order = document.createElement('a');
    order.className = 'btn btn--bronze';
    order.textContent = 'สั่งซื้อ';
    order.href = 'order.html?item=' + encodeURIComponent(productLabel(p)) +
                 '&price=' + encodeURIComponent(p.price);

    body.append(meta, title, price, order);
    card.append(media, body);
    return card;
  }

  function renderProducts() {
    list.innerHTML = '';
    const shown = currentMood === 'all'
      ? products
      : products.filter(p => p.mood === currentMood);

    if (shown.length === 0) {
      list.innerHTML = '<p>ไม่พบสินค้าในหมวดนี้</p>';
      return;
    }
    shown.forEach(p => list.appendChild(createCard(p)));
  }

  const wanted = new URLSearchParams(window.location.search).get('mood');
  if (wanted && MOODS.some(m => m.key === wanted.toLowerCase())) {
    currentMood = wanted.toLowerCase();
  }
  renderFilters();

  fetch('products.json')
    .then(res => {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    })
    .then(data => {
      products = data;
      renderProducts();
    })
    .catch(err => {
      console.error(err);
      list.innerHTML = '<p>โหลดข้อมูลสินค้าไม่สำเร็จ กรุณาลองใหม่อีกครั้ง</p>';
    });
}

/* ---------- order.html ---------- */

function initOrderPage() {
  const form = document.getElementById('orderForm');
  const params = new URLSearchParams(window.location.search);

  const item = params.get('item');
  const price = params.get('price');

  // Fill both fields on load: #items and #total
  if (item !== null) document.getElementById('items').value = item;
  if (price !== null) document.getElementById('total').value = price;

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const payload = {
      customerName: document.getElementById('customerName').value.trim(),
      contact: document.getElementById('contact').value.trim(),
      items: document.getElementById('items').value.trim(),
      total: document.getElementById('total').value.trim(),
      note: document.getElementById('note').value.trim()
    };

    const submitBtn = form.querySelector('[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    fetch(ORDER_ENDPOINT, {
      method: 'POST',
      body: JSON.stringify(payload)
    })
    .then(() => { window.location.href = 'thankyou.html'; })
    .catch(error => {
      console.error(error);
      alert('เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง');
      if (submitBtn) submitBtn.disabled = false;
    });
  });
}

/* ---------- admin.html ---------- */

// Minimal CSV parser: quoted fields, escaped quotes (""), commas and newlines inside quotes.
function parseCSV(text) {
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ',') {
      row.push(field); field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      rows.push(row); row = [];
    } else {
      field += c;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function initAdminPage() {
  const tbody = document.querySelector('#ordersTable tbody');
  const COLS = 6;

  function message(text) {
    tbody.innerHTML = '';
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = COLS;
    td.textContent = text;
    tr.appendChild(td);
    tbody.appendChild(tr);
  }

  message('กำลังโหลดข้อมูล...');

  fetch(ORDERS_CSV_URL + '&t=' + Date.now())
    .then(res => {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.text();
    })
    .then(text => {
      const rows = parseCSV(text)
        .slice(1) // skip header row
        .filter(r => r.some(cell => cell.trim() !== ''));

      if (rows.length === 0) {
        message('ยังไม่มีรายการสั่งซื้อ');
        return;
      }

      // Newest first: the sheet appends new orders at the bottom
      rows.reverse();

      tbody.innerHTML = '';
      rows.forEach(r => {
        const tr = document.createElement('tr');
        for (let i = 0; i < COLS; i++) {
          const td = document.createElement('td');
          td.textContent = (r[i] || '').trim();
          tr.appendChild(td);
        }
        tbody.appendChild(tr);
      });
    })
    .catch(err => {
      console.error(err);
      message('โหลดข้อมูลไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
    });
}
