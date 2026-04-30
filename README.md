# 🛒 QuickCart — WhatsApp Grocery Ordering PWA

A mobile-first Progressive Web App that lets customers browse a store and place orders directly via WhatsApp. No backend required — runs entirely on static hosting.

## Live Demo

| Page | URL |
|---|---|
| Customer Store (Sharma Supermarket) | `/?store=s1` |
| Customer Store (Green Basket) | `/?store=s2` |
| Admin Panel | `/admin/` |

## Features

### Customer App
- Multi-store routing via `?store=<id>`
- Browse products by category
- Cart with localStorage persistence (max 30 items)
- Form validation (name min 3 chars, address min 10 chars)
- Pre-filled WhatsApp message with full order details
- Order saved locally before redirect (reliability layer)
- 30-second rate limit between orders
- Offline support via Service Worker (PWA)

### Admin Panel
- Password-protected login (demo: `admin123`)
- Add / Edit / Delete products
- Toggle availability (in-stock / out-of-stock)
- CSV bulk upload
- QR code generator per store
- Export products as JSON

## Run Locally

```bash
npx serve . --listen 3030
```

Then open:
- http://localhost:3030/?store=s1 — Customer app
- http://localhost:3030/admin/ — Admin panel

## Tech Stack

- Plain HTML + CSS + JavaScript (no frameworks)
- Static JSON for data (`data/stores.json`, `data/products.json`)
- localStorage for cart & admin overrides
- WhatsApp `wa.me` deep link for order delivery
- Service Worker for offline caching

## Deploy to GitHub Pages

1. Push this repo to GitHub
2. Go to **Settings → Pages → Source: main branch / root**
3. Your store URL will be: `https://<username>.github.io/demo/?store=s1`

## File Structure

```
├── index.html          # Customer PWA shell
├── manifest.json       # PWA manifest
├── sw.js               # Service Worker
├── data/
│   ├── stores.json     # Store configs + phone numbers
│   └── products.json   # Product catalog
├── src/
│   ├── css/styles.css  # Full design system
│   └── js/app.js       # SPA logic
├── admin/
│   ├── index.html      # Admin panel
│   └── js/admin.js
└── assets/icons/
```

## Customise Your Store

Edit `data/stores.json` — change `phone` to your WhatsApp number (country code, no `+`):
```json
{
  "phone": "919342320611"
}
```

## License
MIT
