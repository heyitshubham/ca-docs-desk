# Docs Desk: CA firm WhatsApp document demo

A static demo website (no backend, no build step). Open `index.html` through any static host.

- `#/` landing page with a three.js 3D hero
- `#/demo` working demo: simulated days, WhatsApp client phone, staff dashboard, folders, inbox, owner and super-admin views

All demo data stays in the visitor's browser (localStorage). "Reset" restarts it.

## Run locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```
(Opening the file directly with file:// will not work, because ES modules need a server.)

## Deploy

**GitHub Pages:** push this folder to a repo → Settings → Pages → Deploy from branch → `main` / root.

**Cloudflare Pages:** Create project → connect the repo (or drag-and-drop the folder) → Framework preset: None → Build command: empty → Output directory: `/`.

**Vercel:** `npx vercel` in this folder, or import the repo → Framework: Other → no build command → output: `./`.

three.js loads from the jsDelivr CDN (see the importmap in `index.html`).

## Files

| File | What it does |
|---|---|
| `js/engine.js` | Data model, 10:00 scheduler (checklist on the 3rd, reminder every 3 days, call list after 3), simulated clients, filing, payments |
| `js/docs.js` | Draws sample invoices/statements on canvas; real blur check (variance of Laplacian) for uploaded photos |
| `js/app.js` | Router, dashboard, phone simulator, drawer, roles |
| `js/hero3d.js` | 3D landing scene |
| `css/app.css` | Styles, responsive down to 360px |
