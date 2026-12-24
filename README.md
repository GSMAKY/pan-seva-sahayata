# PAN Seva Sahayata — Free MVP (Demo)

Independent PAN assistance portal. **Not a government website.** No government logo, no claim of issuing PAN.

## Files
- `index.html` — Home, services, document guide, fees, apply form, track, 3 demo dashboards, FAQ, contact, about, privacy, terms
- `styles.css` — Navy/Sky professional design, mobile first
- `app.js` — Services data, localStorage demo applications, customer/operator/admin dashboards, masked CSV export, receipt print, Hindi/English toggle
- `logo.svg`, `manifest.webmanifest`, `sw.js` — PWA
- `robots.txt`, `sitemap.xml`, `vercel.json` — SEO + security headers

## Demo limits (saaf baat)
- Dashboards are DEMO: data stays in browser localStorage only, no server, no real login.
- Document upload keeps only the file name; the file never leaves the browser.
- PAN number / Aadhaar number / OTP are never asked.
- Fees: no invented amounts. Official fee = check current fee on official portal; service charge to be decided at launch. Instant e-PAN is free on e-Filing.

## Official links (verified 2026-12-24)
- Income Tax e-Filing: https://www.incometax.gov.in (Instant e-PAN free)
- Protean (formerly NSDL): https://tinpan.proteantech.in
- UTIITSL: https://www.pan.utiitsl.com (its official guidelines page lists Form 93/94/95/96 and CR-01/CR-02 from 1 April 2026)

## Real launch ke liye chahiye
1. Authorized PAN provider / partner arrangement (Protean/UTIITSL agent or API) — bina iske asal application submit nahi hoga.
2. Secure backend (database, role-based login, RLS, private document storage, audit logs, backups).
3. Payment gateway (Razorpay etc.) with server-side verification + webhooks; official fee vs service charge alag.
4. Real contact details (WhatsApp number, email), domain, legal review (DPDP/consumer rules), refund policy.
5. Update canonical/sitemap/robots domain if final domain differs from pan-seva-sahayata.vercel.app.
