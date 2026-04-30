/* ============================================================
   QUICKCART — Admin Panel (admin.js)
   Auth · Product CRUD · CSV Upload · QR Code
   ============================================================ */
'use strict';

const ADMIN_PASS_KEY = 'qc_admin_auth';
const DEMO_PASSWORD  = 'admin123';

/* ── Storage keys ── */
const prodKey = sid => `qc_admin_p_${sid}`;

/* ── DOM ── */
const $ = id => document.getElementById(id);
const show = id => $(id).classList.remove('hidden');
const hide = id => $(id).classList.add('hidden');

/* ── State ── */
let STATE = { storeId:'s1', products:[], stores:[] };

/* ── Auth ── */
function isAuthed() { return sessionStorage.getItem(ADMIN_PASS_KEY) === '1'; }
function login() {
  const pw = $('pw-input').value;
  if (pw === DEMO_PASSWORD) {
    sessionStorage.setItem(ADMIN_PASS_KEY, '1');
    $('login-err').textContent = '';
    showDashboard();
  } else {
    $('login-err').textContent = '❌ Incorrect password. Try: admin123';
    $('pw-input').classList.add('err');
    setTimeout(()=>$('pw-input').classList.remove('err'), 800);
  }
}
function logout() {
  sessionStorage.removeItem(ADMIN_PASS_KEY);
  location.reload();
}

/* ── Toast ── */
function toast(msg, type='ok') {
  const t = document.createElement('div');
  t.className = `a-toast ${type}`;
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(()=>t.remove(), 3000);
}

/* ── Load data ── */
async function loadData() {
  const [sr, pr] = await Promise.all([
    fetch('../data/stores.json'),
    fetch('../data/products.json')
  ]);
  STATE.stores   = await sr.json();
  const allProds = await pr.json();

  // Populate store selector
  const sel = $('store-select');
  sel.innerHTML = STATE.stores.map(s=>`<option value="${s.store_id}">${s.name}</option>`).join('');
  STATE.storeId = sel.value;

  loadStoreProducts(allProds);
}

function loadStoreProducts(allProds) {
  const saved = localStorage.getItem(prodKey(STATE.storeId));
  if (saved) {
    try { STATE.products = JSON.parse(saved); } catch { STATE.products = []; }
  } else {
    STATE.products = (allProds||[]).filter(p=>p.store_id===STATE.storeId);
  }
  renderTable();
}

/* ── Save products to localStorage ── */
function saveProducts() {
  localStorage.setItem(prodKey(STATE.storeId), JSON.stringify(STATE.products));
}

/* ── Render table ── */
function renderTable(filter='') {
  const list = filter
    ? STATE.products.filter(p=>p.name.toLowerCase().includes(filter.toLowerCase()) || p.category.toLowerCase().includes(filter.toLowerCase()))
    : STATE.products;

  $('prod-count').textContent = `${list.length} product${list.length!==1?'s':''}`;

  const body = $('prod-tbody');
  body.innerHTML = '';
  if (!list.length) {
    body.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:32px;color:var(--muted)">No products found</td></tr>`;
    return;
  }
  list.forEach((p,idx)=>{
    const realIdx = STATE.products.indexOf(p);
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${p.emoji||'📦'}</td>
      <td><strong>${esc(p.name)}</strong><br><small style="color:var(--muted)">${esc(p.unit)}</small></td>
      <td>${esc(p.category)}</td>
      <td>₹${p.price}</td>
      <td>
        <label class="toggle">
          <input type="checkbox" ${p.available?'checked':''} data-idx="${realIdx}" class="avail-toggle">
          <span class="slider"></span>
        </label>
      </td>
      <td><span class="badge ${p.available?'ok':'off'}">${p.available?'Available':'Out of Stock'}</span></td>
      <td>
        <button class="a-btn sm" data-edit="${realIdx}">✏️</button>
        <button class="a-btn sm danger" data-del="${realIdx}">🗑️</button>
      </td>`;
    body.appendChild(tr);
  });

  // Toggle availability
  body.querySelectorAll('.avail-toggle').forEach(cb=>{
    cb.addEventListener('change', ()=>{
      STATE.products[parseInt(cb.dataset.idx)].available = cb.checked;
      saveProducts();
      renderTable(filter);
      toast(cb.checked ? '✅ Marked available' : '⛔ Marked out of stock');
    });
  });
  // Edit
  body.querySelectorAll('[data-edit]').forEach(btn=>{
    btn.addEventListener('click',()=>openModal(parseInt(btn.dataset.edit)));
  });
  // Delete
  body.querySelectorAll('[data-del]').forEach(btn=>{
    btn.addEventListener('click',()=>{
      if (!confirm('Delete this product?')) return;
      STATE.products.splice(parseInt(btn.dataset.del),1);
      saveProducts();
      renderTable(filter);
      toast('🗑️ Product deleted');
    });
  });
}

/* ── Modal ── */
function openModal(idx=-1) {
  const p = idx>=0 ? STATE.products[idx] : { id:'p'+Date.now(), store_id:STATE.storeId, name:'', price:0, unit:'', category:'', emoji:'📦', available:true };
  $('modal-title').textContent = idx>=0 ? 'Edit Product' : 'Add Product';
  $('m-name').value     = p.name;
  $('m-price').value    = p.price;
  $('m-unit').value     = p.unit;
  $('m-category').value = p.category;
  $('m-emoji').value    = p.emoji||'📦';
  $('m-avail').checked  = p.available;
  $('m-id').value       = idx;
  show('modal-overlay');
  $('m-name').focus();
}
function closeModal() { hide('modal-overlay'); }

function saveModal() {
  const name     = $('m-name').value.trim();
  const price    = parseFloat($('m-price').value);
  const unit     = $('m-unit').value.trim();
  const category = $('m-category').value.trim();
  const emoji    = $('m-emoji').value.trim()||'📦';
  const avail    = $('m-avail').checked;
  const idx      = parseInt($('m-id').value);

  if (!name || !unit || !category || isNaN(price) || price<0) {
    toast('❌ Fill all fields correctly','err'); return;
  }

  if (idx>=0) {
    Object.assign(STATE.products[idx], { name, price, unit, category, emoji, available:avail });
    toast('✅ Product updated');
  } else {
    STATE.products.push({ id:'p'+Date.now(), store_id:STATE.storeId, name, price, unit, category, emoji, available:avail });
    toast('✅ Product added');
  }
  saveProducts();
  closeModal();
  renderTable();
}

/* ── CSV Upload ── */
function parseCSV(text) {
  const lines = text.trim().split('\n');
  const headers = lines[0].split(',').map(h=>h.trim().toLowerCase());
  const results = [];
  for (let i=1; i<lines.length; i++) {
    const vals = lines[i].split(',').map(v=>v.trim().replace(/^"|"$/g,''));
    if (vals.length < 4) continue;
    const obj = {};
    headers.forEach((h,j)=>obj[h]=vals[j]||'');
    results.push({
      id:      'p'+Date.now()+i,
      store_id: STATE.storeId,
      name:     obj.name||'',
      price:    parseFloat(obj.price)||0,
      unit:     obj.unit||'',
      category: obj.category||'General',
      emoji:    obj.emoji||'📦',
      available: (obj.available||'').toLowerCase()!=='false'
    });
  }
  return results.filter(p=>p.name && p.price>0);
}

function handleCSV(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e=>{
    const parsed = parseCSV(e.target.result);
    if (!parsed.length) { toast('❌ No valid rows found. Check format.','err'); return; }
    if (!confirm(`Import ${parsed.length} products? This will ADD to existing list.`)) return;
    STATE.products.push(...parsed);
    saveProducts();
    renderTable();
    toast(`✅ Imported ${parsed.length} products`);
  };
  reader.readAsText(file);
}

/* ── QR Code ── */
function generateQR() {
  const storeId = STATE.storeId;
  const url = `${window.location.origin.replace('/admin','')}/index.html?store=${storeId}`;
  $('qr-url-display').textContent = url;
  $('qr-container').innerHTML = '';

  // Use QRCode.js from CDN
  const script = document.querySelector('script[src*="qrcode"]');
  if (window.QRCode) {
    new window.QRCode($('qr-container'), { text:url, width:220, height:220, colorDark:'#25d366', colorLight:'#1a1a1a', correctLevel:window.QRCode.CorrectLevel.M });
  } else {
    $('qr-container').innerHTML = `<p style="color:var(--muted);font-size:13px">QR library not loaded. Open page with internet connection.</p>`;
  }
}

/* ── Export JSON ── */
function exportJSON() {
  const blob = new Blob([JSON.stringify(STATE.products, null, 2)], { type:'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `products_${STATE.storeId}.json`;
  a.click();
  toast('📥 JSON exported');
}

/* ── Download CSV template ── */
function downloadTemplate() {
  const csv = `name,price,unit,category,emoji,available\nMilk,30,500ml,Dairy,🥛,true\nRice,120,1kg,Grains,🍚,true`;
  const blob = new Blob([csv], { type:'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'products_template.csv';
  a.click();
}

/* ── Reset products ── */
function resetProducts() {
  if (!confirm('Reset to default products.json? Admin changes will be lost.')) return;
  localStorage.removeItem(prodKey(STATE.storeId));
  location.reload();
}

/* ── Escape HTML ── */
function esc(s) {
  const d=document.createElement('div'); d.textContent=String(s||''); return d.innerHTML;
}

/* ── Dashboard ── */
async function showDashboard() {
  hide('login-screen');
  show('dashboard');
  try { await loadData(); } catch(e) { toast('❌ Failed to load data: '+e.message,'err'); }
  bindEvents();
}

function bindEvents() {
  // Store switch
  $('store-select').addEventListener('change', async ()=>{
    STATE.storeId = $('store-select').value;
    const r = await fetch('../data/products.json');
    loadStoreProducts(await r.json());
  });

  // Search
  $('search-input').addEventListener('input', ()=>renderTable($('search-input').value));

  // Add product
  $('add-prod-btn').addEventListener('click',()=>openModal());

  // Modal events
  $('modal-save').addEventListener('click',saveModal);
  $('modal-cancel').addEventListener('click',closeModal);
  $('modal-overlay').addEventListener('click',e=>{ if(e.target===$('modal-overlay'))closeModal(); });

  // CSV
  $('csv-input').addEventListener('change',e=>handleCSV(e.target.files[0]));
  $('csv-template-btn').addEventListener('click',downloadTemplate);

  // QR
  $('qr-btn').addEventListener('click',generateQR);

  // Export / Reset
  $('export-btn').addEventListener('click',exportJSON);
  $('reset-btn').addEventListener('click',resetProducts);

  // Logout
  $('logout-btn').addEventListener('click',logout);

  // Tab switching
  document.querySelectorAll('.tab-btn').forEach(btn=>{
    btn.addEventListener('click',()=>{
      document.querySelectorAll('.tab-btn').forEach(b=>b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(p=>p.classList.remove('active'));
      btn.classList.add('active');
      $(btn.dataset.tab).classList.add('active');
    });
  });
}

/* ── Boot ── */
document.addEventListener('DOMContentLoaded', ()=>{
  if (isAuthed()) showDashboard();
  else {
    show('login-screen');
    $('login-btn').addEventListener('click', login);
    $('pw-input').addEventListener('keydown', e=>{ if(e.key==='Enter') login(); });
  }
});
