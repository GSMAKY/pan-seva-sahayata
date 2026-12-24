# PAN Seva Sahayata — Real Working Portal (Free Stack)

Independent PAN assistance portal. **Not a government website.** No government logo, no claim of issuing PAN.
PAN number / Aadhaar number / OTP kabhi nahi manga jata, database me store bhi nahi hota.

Live: https://panseva.vercel.app • Repo: GSMAKY/pan-seva-sahayata

## Stack (sab free)
- Frontend: static HTML/CSS/JS (Navy/Sky, Hindi+English, mobile first, PWA)
- Backend: Vercel Serverless Function `api/index.js` (+ `api/_lib.js`)
- Database: Neon Postgres (`@neondatabase/serverless`, `package.json`)
- Auth: scrypt password hash + HMAC token (7 din), login lockout 5 galat = 5 minute
- API Keys: Super Admin panel se add/change/delete, AES-256-GCM encrypted store, sirf masked (****last4) dikhta hai

## Setup (parent/admin ke liye — ek baar)
1. **Neon** (console.neon.tech) me project kholo → **SQL Editor** me `schema.sql` ki poori file paste karke **Run** karo.
   (Tables: users, applications, application_events, support_tickets, notifications, audit_logs, settings, api_keys, services, pricing + default services/pricing.)
2. Neon project se **connection string** copy karo (Connect button) — ye `DATABASE_URL` hai. Kisi ko chat me mat bhejo.
3. **Vercel** project `panseva` → Settings → Environment Variables me do vars lagao:
   - `DATABASE_URL` = Neon connection string
   - `AUTH_SECRET` = lambi random string (kam se kam 32 akshar; password/token/API-key encryption isi se hota hai — badla to purane token aur saved API keys kaam nahi karengi)
4. Vercel me **Redeploy** karo.
5. Website kholo → **Login / My Account** me "पहला Super Admin बनाएँ" form aayega → apna naam, mobile, majboot password (8+ akshar) daalo.
   Super Admin bante hi setup apne-आप band ho jayega.
6. Super Admin panel se: Operators banao, Pricing (service charge) set karo, Services on/off karo,
   API Keys module me provider keys (razorpay / whatsapp / sms / email / pan-provider) jodo.

## Kya asal me chalta hai
- Multi-step (3) assistance form → asal DB, duplicate check (same mobile+service 24h), unique ID `PAN-XXXXXX`
- Tracking ID + mobile se asal timeline
- Customer register/login, my applications, notifications, support tickets
- Operator dashboard: assigned + unassigned kaam, status update (customer ko notification)
- Super Admin 18 modules: Overview, Customers, Operators, Applications (filter/search/assign/status/payment),
  Service Manager, Pricing Manager, Document Center, Payment Manager, Refund Manager, Support Center,
  Notifications, CMS (homepage notice), SEO Manager, Reports (masked CSV), Analytics,
  API Keys (encrypted, masked), Security/Audit Log, System Settings (maintenance mode)
- Fee Calculator: official fee note + service charge = total (invented sarkari fee nahi)

## Abhi bhi chahiye (saaf baat)
- **Payment gateway**: Razorpay jaisi key API Keys me jodne + server-side verification code lagne par online payment chalega.
  Abhi payment status admin haath se दर्ज karta hai.
- **SMS/WhatsApp/Email**: provider API key + integration code chahiye. Abhi notifications website ke andar hi aati hain.
- **Document upload**: abhi sirf file ka naam rakha jata hai. Asal file ke liye secure private storage + sahmati + retention policy chahiye.
- **Authorized PAN provider**: asal PAN application submit sirf Protean/UTIITSL agent/API arrangement se hoga.
  Website sahayata/tracking deti hai, PAN jaari nahi karti.
- Legal review (DPDP), refund policy, asal contact details.

## Free limits
- Vercel Hobby: serverless functions free tier me (mahine ki limit ke andar).
- Neon Free: 100 projects, 1 GB database/project, compute idle par so jata hai aur query par jaag jata hai.
- Traffic bahut badhe to dono ke paid plan lag sakte hain.

## Files
- `index.html`, `styles.css`, `app.js` — frontend
- `api/index.js` — saare API actions (POST /api {action}); `api/_lib.js` — auth/crypto/validation
- `schema.sql` — Neon database schema + default data
- `package.json` — @neondatabase/serverless
- `logo.svg`, `manifest.webmanifest`, `sw.js` — PWA; `robots.txt`, `sitemap.xml`, `vercel.json` — SEO + security headers

## Official links (verified 2026-12-24)
- Income Tax e-Filing: https://www.incometax.gov.in (Instant e-PAN free)
- Protean (formerly NSDL): https://tinpan.proteantech.in
- UTIITSL: https://www.pan.utiitsl.com (Form 93/94/95/96, CR-01/CR-02 — 1 April 2026 se)
