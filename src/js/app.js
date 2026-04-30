/* ============================================================
   QUICKCART — Main Application (app.js)
   State · Router · Products · Cart · Validation · WhatsApp
   ============================================================ */

'use strict';

/* ── Constants ─────────────────────────────────────────────── */
const MAX_CART  = 30;
const RATE_LIMIT = 30_000; // ms

/* ── State ──────────────────────────────────────────────────── */
const S = {
  store:    null,
  products: [],
  cart:     [],
  view:     'home',
  category: 'all',
  get count() { return S.cart.reduce((t,i)=>t+i.qty,0); },
  get total() { return S.cart.reduce((t,i)=>t+(i.price*i.qty),0); }
};

/* ── Storage ─────────────────────────────────────────────────── */
const Store = {
  K: { CART:'qc_cart', CUSTOMER:'qc_customer', ORDER:'qc_order', ORDER_T:'qc_order_t', ADMIN_P:'qc_admin_p_' },
  getCart()    { try{ return JSON.parse(localStorage.getItem(this.K.CART)||'[]'); }catch{ return []; } },
  setCart(c)   { localStorage.setItem(this.K.CART, JSON.stringify(c)); },
  getCustomer(){ try{ return JSON.parse(localStorage.getItem(this.K.CUSTOMER)||'{}'); }catch{ return {}; } },
  setCustomer(d){ localStorage.setItem(this.K.CUSTOMER, JSON.stringify(d)); },
  saveOrder(o) { localStorage.setItem(this.K.ORDER, JSON.stringify(o)); localStorage.setItem(this.K.ORDER_T, Date.now()); },
  lastOrderAt(){ return parseInt(localStorage.getItem(this.K.ORDER_T)||'0'); },
  getAdminProducts(sid){ try{ return JSON.parse(localStorage.getItem(this.K.ADMIN_P+sid)||'null'); }catch{ return null; } }
};

/* ── DOM helpers ─────────────────────────────────────────────── */
const $  = id => document.getElementById(id);
const el = (tag,cls='',html='') => { const e=document.createElement(tag); if(cls)e.className=cls; if(html)e.innerHTML=html; return e; };

/* ── Toast ───────────────────────────────────────────────────── */
function toast(msg, type='success', ms=2600) {
  const t = el('div','toast '+type, msg);
  $('toast-container').appendChild(t);
  setTimeout(()=>{ t.classList.add('out'); setTimeout(()=>t.remove(), 300); }, ms);
}

/* ── Loading ─────────────────────────────────────────────────── */
const showLoading = ()=>$('loading').classList.add('show');
const hideLoading = ()=>$('loading').classList.remove('show');

/* ── View Router ─────────────────────────────────────────────── */
function navigate(view) {
  document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b=>b.classList.toggle('active', b.dataset.view===view));

  const backViews = ['products','cart','confirmation'];
  $('topbar-back').classList.toggle('hidden', !backViews.includes(view));

  S.view = view;
  const titles = { home: S.store?.name||'QuickCart', products:'Shop', cart:'My Cart', confirmation:'Order Sent', error:'Error' };
  $('topbar-title').textContent = titles[view] || 'QuickCart';

  const viewEl = $('view-'+view);
  if (viewEl) viewEl.classList.add('active');

  if (view === 'home')         renderHome();
  if (view === 'products')     renderProducts();
  if (view === 'cart')         renderCart();

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ── Category helpers ──────────────────────────────────────── */
function getCategories() {
  return ['all', ...new Set(S.products.map(p=>p.category))];
}
function filteredProducts() {
  return S.category === 'all' ? S.products : S.products.filter(p=>p.category===S.category);
}

/* ── Cart helpers ────────────────────────────────────────────── */
function cartItem(id) { return S.cart.find(i=>i.id===id); }

function addToCart(product) {
  if (!product.available) return;
  if (S.count >= MAX_CART) { toast('Cart is full (max 30 items)', 'error'); return; }
  const existing = cartItem(product.id);
  if (existing) { existing.qty++; }
  else { S.cart.push({ id:product.id, name:product.name, emoji:product.emoji, price:product.price, unit:product.unit, qty:1 }); }
  Store.setCart(S.cart);
  updateCartBadge(true);
  toast(`${product.emoji} Added to cart`);
}

function removeFromCart(id) {
  S.cart = S.cart.filter(i=>i.id!==id);
  Store.setCart(S.cart);
  updateCartBadge();
  renderCart();
}

function updateQty(id, delta) {
  const item = cartItem(id);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) { removeFromCart(id); return; }
  if (S.count > MAX_CART) { item.qty -= delta; toast('Cart limit (30 items) reached', 'error'); return; }
  Store.setCart(S.cart);
  updateCartBadge();
  renderCart();
}

function updateCartBadge(pop=false) {
  const badge = $('cart-badge');
  const cnt = S.count;
  badge.textContent = cnt;
  badge.parentElement.style.display = 'flex';
  if (pop && cnt > 0) { badge.classList.remove('pop'); void badge.offsetWidth; badge.classList.add('pop'); }
}

/* ── Render: Home ────────────────────────────────────────────── */
function renderHome() {
  const store = S.store;
  const cats  = getCategories();
  const featured = S.products.filter(p=>p.available).slice(0,4);

  $('view-home').innerHTML = `
    <div id="hero">
      <div class="hero-badge">🟢 Open Now</div>
      <h1>${store.name}</h1>
      <p>${store.tagline}</p>
      <div class="hero-meta">
        <span>🕐 ${store.timing}</span>
        <span>📍 ${store.address.split(',')[0]}</span>
      </div>
      <div class="delivery-strip">🚚 ${store.delivery_note}</div>
    </div>

    <div class="container">
      <div class="section">
        <div class="section-title">🗂️ Categories</div>
      </div>
    </div>

    <div class="category-scroll" id="home-cats">
      ${cats.map(c=>`<button class="chip ${c==='all'?'active':''}" data-cat="${c}">
        ${c==='all'?'🛒 All':c}
      </button>`).join('')}
    </div>

    <div class="container">
      <div class="section">
        <div class="section-title">⭐ Featured <span class="count">${featured.length}</span></div>
      </div>
    </div>
    <div class="product-grid" id="home-products"></div>

    <div class="container" style="padding-bottom:8px">
      <button class="btn btn-secondary" id="view-all-btn">View All ${S.products.length} Products →</button>
    </div>
  `;

  renderProductCards($('home-products'), featured);

  $('home-cats').addEventListener('click', e=>{
    const chip = e.target.closest('.chip');
    if (!chip) return;
    S.category = chip.dataset.cat;
    navigate('products');
  });
  $('view-all-btn').addEventListener('click', ()=>{ S.category='all'; navigate('products'); });
}

/* ── Render: Products ─────────────────────────────────────────── */
function renderProducts() {
  const cats = getCategories();
  const el_ = $('view-products');
  el_.innerHTML = `
    <div class="category-scroll" id="cat-chips" style="padding-top:12px">
      ${cats.map(c=>`<button class="chip ${c===S.category?'active':''}" data-cat="${c}">
        ${c==='all'?'🛒 All':c}
      </button>`).join('')}
    </div>
    <div class="product-grid" id="product-grid"></div>
  `;

  $('cat-chips').addEventListener('click', e=>{
    const chip = e.target.closest('.chip');
    if (!chip) return;
    S.category = chip.dataset.cat;
    $('cat-chips').querySelectorAll('.chip').forEach(c=>c.classList.toggle('active', c.dataset.cat===S.category));
    renderProductCards($('product-grid'), filteredProducts());
  });

  renderProductCards($('product-grid'), filteredProducts());
}

function renderProductCards(container, products) {
  if (!container) return;
  if (!products.length) {
    container.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:40px 16px;color:var(--text-2)">No products found</div>`;
    return;
  }
  container.innerHTML = '';
  products.forEach(p=>{
    const inCart = cartItem(p.id);
    const card = el('div', `product-card${!p.available?' out-of-stock':''}`);
    card.innerHTML = `
      <div class="product-emoji">${p.emoji}</div>
      ${!p.available ? '<span class="oos-badge">Out of Stock</span>' : ''}
      <div class="product-name">${sanitize(p.name)}</div>
      <div class="product-unit">${sanitize(p.unit)}</div>
      <div class="product-price">${S.store.currency}${p.price}</div>
      <div class="qty-row">
        ${inCart
          ? `<div class="qty-controls">
               <button class="qty-btn qty-dec" data-id="${p.id}">−</button>
               <span class="qty-num">${inCart.qty}</span>
               <button class="qty-btn qty-inc" data-id="${p.id}">+</button>
             </div>`
          : `<button class="btn-add-to-cart ${!p.available?'disabled':''}" data-id="${p.id}" ${!p.available?'disabled':''}>
               ${p.available ? '+ Add' : 'Unavailable'}
             </button>`
        }
      </div>
    `;

    card.querySelector('.btn-add-to-cart')?.addEventListener('click', function() {
      if (this.disabled) return;
      this.disabled = true;
      addToCart(p);
      renderProductCards(container, filteredProducts());
      setTimeout(()=>{ if(this)this.disabled=false; }, 800);
    });
    card.querySelector('.qty-inc')?.addEventListener('click', ()=>{ updateQty(p.id,1); renderProductCards(container,filteredProducts()); });
    card.querySelector('.qty-dec')?.addEventListener('click', ()=>{ updateQty(p.id,-1); renderProductCards(container,filteredProducts()); });

    container.appendChild(card);
  });
}

/* ── Render: Cart ─────────────────────────────────────────────── */
function renderCart() {
  const container = $('view-cart');
  if (!S.cart.length) {
    container.innerHTML = `
      <div class="container">
        <div class="cart-empty">
          <div class="cart-empty-icon">🛒</div>
          <h2>Cart is empty</h2>
          <p>Add some items from the shop to get started</p>
          <button class="btn btn-primary mt-16" id="go-shop-btn">Browse Products</button>
        </div>
      </div>`;
    $('go-shop-btn').addEventListener('click',()=>navigate('products'));
    return;
  }

  // Recalculate total fresh from products (price integrity)
  const liveTotal = S.cart.reduce((sum,item)=>{
    const p = S.products.find(x=>x.id===item.id);
    return sum + (p?p.price:item.price) * item.qty;
  }, 0);

  const customer = Store.getCustomer();

  container.innerHTML = `
    <div class="container">
      <div class="cart-list" id="cart-list"></div>

      <div class="order-summary">
        <div class="summary-row"><span>Items</span><span>${S.count}</span></div>
        <div class="summary-row"><span>Subtotal</span><span>${S.store.currency}${liveTotal}</span></div>
        <div class="summary-row total">
          <span class="sum-label">Total</span>
          <span class="sum-value">${S.store.currency}${liveTotal}</span>
        </div>
        <div class="price-notice">⚠️ Prices shown are indicative. Final amount confirmed by store after order is received.</div>
      </div>

      <div class="form-section">
        <h3>📋 Your Details</h3>
        <div class="form-group">
          <label class="form-label">Full Name *</label>
          <input class="form-input" id="f-name" type="text" placeholder="Min 3 characters" maxlength="60" value="${sanitize(customer.name||'')}">
          <div class="form-error" id="e-name">Please enter your full name (min 3 chars)</div>
        </div>
        <div class="form-group">
          <label class="form-label">Delivery Address *</label>
          <textarea class="form-textarea" id="f-address" placeholder="House no., street, area, city (min 10 chars)" maxlength="200">${sanitize(customer.address||'')}</textarea>
          <div class="form-error" id="e-address">Please enter your full address (min 10 chars)</div>
        </div>
        <div class="form-group">
          <label class="form-label">Notes (optional)</label>
          <input class="form-input" id="f-notes" type="text" placeholder="e.g. Leave at door, no onions…" maxlength="100" value="${sanitize(customer.notes||'')}">
        </div>
      </div>

      <div class="order-btn-wrap">
        <button class="btn btn-primary" id="order-btn">
          <span>💬</span> Place Order on WhatsApp
        </button>
        <div class="fallback-text">
          If WhatsApp doesn't open, call the store directly:<br>
          <a href="tel:+${S.store.phone}">${S.store.fallback_phone}</a>
        </div>
      </div>
    </div>
  `;

  // Cart list
  const list = $('cart-list');
  S.cart.forEach(item=>{
    const row = el('div','cart-item');
    row.innerHTML = `
      <div class="cart-item-emoji">${item.emoji}</div>
      <div class="cart-item-info">
        <div class="cart-item-name">${sanitize(item.name)}</div>
        <div class="cart-item-unit">${sanitize(item.unit)}</div>
        <div class="cart-item-price">${S.store.currency}${item.price} × ${item.qty} = ${S.store.currency}${item.price*item.qty}</div>
      </div>
      <div class="cart-item-controls">
        <div class="qty-controls">
          <button class="qty-btn" data-action="dec" data-id="${item.id}">−</button>
          <span class="qty-num">${item.qty}</span>
          <button class="qty-btn" data-action="inc" data-id="${item.id}">+</button>
        </div>
        <button class="btn-remove" data-id="${item.id}" title="Remove">✕</button>
      </div>`;
    list.appendChild(row);
  });

  list.addEventListener('click', e=>{
    const id   = e.target.dataset.id;
    const act  = e.target.dataset.action;
    if (e.target.classList.contains('btn-remove')) removeFromCart(id);
    else if (act==='inc') updateQty(id,1);
    else if (act==='dec') updateQty(id,-1);
  });

  $('order-btn').addEventListener('click', handleOrder);
}

/* ── Order Handler ────────────────────────────────────────────── */
function handleOrder() {
  // Collect form values
  const name    = ($('f-name').value||'').trim();
  const address = ($('f-address').value||'').trim();
  const notes   = ($('f-notes').value||'').trim();

  // Validation
  let valid = true;
  const setErr = (id, errId, cond) => {
    $(id).classList.toggle('error', !cond);
    $(errId).classList.toggle('show', !cond);
    if (!cond) valid = false;
  };
  setErr('f-name','e-name', name.length >= 3);
  setErr('f-address','e-address', address.length >= 10);
  if (!valid) { toast('Please fix the errors above', 'error'); return; }

  // Rate limit
  const elapsed = Date.now() - Store.lastOrderAt();
  if (elapsed < RATE_LIMIT) {
    const wait = Math.ceil((RATE_LIMIT - elapsed) / 1000);
    toast(`Please wait ${wait}s before placing another order`, 'error', 3000);
    return;
  }

  // Persist customer
  Store.setCustomer({ name, address, notes });

  // Build order snapshot
  const order = {
    id: 'ORD-' + Date.now(),
    store_id: S.store.store_id,
    store_name: S.store.name,
    items: S.cart.map(i=>({...i})),
    total: S.total,
    customer: { name, address, notes },
    created_at: new Date().toISOString(),
    source: 'whatsapp'
  };

  // Save to localStorage BEFORE redirect (reliability layer)
  Store.saveOrder(order);

  // Build WhatsApp message
  const msg = buildWhatsAppMessage(order);
  const url = `https://wa.me/${S.store.phone}?text=${encodeURIComponent(msg)}`;

  // Disable button, prevent double-click
  const btn = $('order-btn');
  btn.disabled = true;
  btn.textContent = '⏳ Opening WhatsApp…';

  // Show confirmation view
  showConfirmation(order);

  // Redirect
  setTimeout(()=>{ window.open(url, '_blank'); }, 600);
}

/* ── WhatsApp Message Builder ─────────────────────────────────── */
function buildWhatsAppMessage(order) {
  const cur = S.store.currency;
  let lines = [];
  lines.push(`🛒 *New Order — ${order.store_name}*`);
  lines.push(`Order ID: ${order.id}`);
  lines.push(`─────────────────`);
  order.items.forEach(item=>{
    lines.push(`${item.emoji} *${item.name}* (${item.unit})`);
    lines.push(`   Qty: ${item.qty}  ×  ${cur}${item.price}  =  ${cur}${item.price*item.qty}`);
  });
  lines.push(`─────────────────`);
  lines.push(`💰 *Total: ${cur}${order.total}*`);
  lines.push(`─────────────────`);
  lines.push(`👤 *Customer Details*`);
  lines.push(`Name: ${order.customer.name}`);
  lines.push(`Address: ${order.customer.address}`);
  if (order.customer.notes) lines.push(`Notes: ${order.customer.notes}`);
  lines.push(`─────────────────`);
  lines.push(`_Prices may vary based on availability. Please confirm before delivery._`);

  const full = lines.join('\n');
  // Truncate if > 4000 chars (WhatsApp URL limit safety)
  return full.length > 4000 ? full.substring(0,3950) + '\n… (message truncated)' : full;
}

/* ── Confirmation View ────────────────────────────────────────── */
function showConfirmation(order) {
  navigate('confirmation');
  $('view-confirmation').innerHTML = `
    <div class="container">
      <div class="confirm-icon">✅</div>
      <div class="confirm-title">Order Ready!</div>
      <div class="confirm-subtitle">Your order has been saved. WhatsApp should open automatically — if not, use the button below.</div>

      <div class="order-id-box">
        Order Reference<br><strong>${order.id}</strong>
      </div>

      <div class="confirm-steps">
        <h3>WHAT HAPPENS NEXT</h3>
        <div class="step"><span class="step-num">1</span><span>Send the pre-filled WhatsApp message to the store</span></div>
        <div class="step"><span class="step-num">2</span><span>Store owner confirms your order via WhatsApp</span></div>
        <div class="step"><span class="step-num">3</span><span>Delivery arranged — typically within 1–2 hours</span></div>
      </div>

      <button class="btn btn-primary" id="retry-wa-btn" style="margin-bottom:12px">
        💬 Open WhatsApp Again
      </button>
      <button class="btn btn-secondary" id="new-order-btn">🛒 Start New Order</button>
      <div class="fallback-text mt-8">
        Can't open WhatsApp? Call the store:<br>
        <a href="tel:+${S.store.phone}">${S.store.fallback_phone}</a>
      </div>
    </div>`;

  // Re-open WhatsApp
  $('retry-wa-btn').addEventListener('click', ()=>{
    const msg = buildWhatsAppMessage(order);
    window.open(`https://wa.me/${S.store.phone}?text=${encodeURIComponent(msg)}`, '_blank');
  });

  // New order — clear cart
  $('new-order-btn').addEventListener('click', ()=>{
    S.cart = [];
    Store.setCart([]);
    updateCartBadge();
    S.category = 'all';
    navigate('home');
  });
}

/* ── Error View ───────────────────────────────────────────────── */
function showError(msg) {
  hideLoading();
  document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));
  const v = $('view-error');
  v.innerHTML = `
    <div class="error-icon">⚠️</div>
    <h2>Something went wrong</h2>
    <p>${sanitize(msg)}</p>
    <button class="btn btn-secondary mt-16" onclick="location.reload()">Try Again</button>`;
  v.classList.add('active');
  $('bottom-nav').classList.add('hidden');
}

/* ── Security: sanitize ───────────────────────────────────────── */
function sanitize(str) {
  const d = document.createElement('div');
  d.textContent = String(str||'');
  return d.innerHTML;
}

/* ── Nav wiring ───────────────────────────────────────────────── */
function setupNav() {
  $('bottom-nav').addEventListener('click', e=>{
    const btn = e.target.closest('.nav-btn');
    if (btn) navigate(btn.dataset.view);
  });
  $('topbar-cart').addEventListener('click', ()=>navigate('cart'));
  $('topbar-back').addEventListener('click', ()=>{
    const prev = { products:'home', cart:'products', confirmation:'cart' };
    navigate(prev[S.view] || 'home');
  });
}

/* ── Init ─────────────────────────────────────────────────────── */
async function init() {
  showLoading();
  const storeId = new URLSearchParams(window.location.search).get('store') || 's1';
  try {
    const [storesRes, productsRes] = await Promise.all([
      fetch('data/stores.json'),
      fetch('data/products.json')
    ]);
    const stores   = await storesRes.json();
    const allProds = await productsRes.json();

    S.store = stores.find(s=>s.store_id===storeId);
    if (!S.store || !S.store.active) { showError('Store not found or not active. Check the URL.'); return; }

    // Check admin overrides in localStorage
    const adminProds = Store.getAdminProducts(storeId);
    S.products = (adminProds || allProds).filter(p=>p.store_id===storeId);

    // Restore cart
    S.cart = Store.getCart().filter(ci => S.products.find(p=>p.id===ci.id));
    Store.setCart(S.cart);

    // Update meta
    document.title = `${S.store.name} — Order on WhatsApp`;
    $('topbar-title').textContent = S.store.name;

    setupNav();
    updateCartBadge();
    navigate('home');

    // Register service worker
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(()=>{});
    }
  } catch(err) {
    console.error(err);
    showError('Could not load store data. Are you running from a local server?');
  } finally {
    hideLoading();
  }
}

document.addEventListener('DOMContentLoaded', init);
