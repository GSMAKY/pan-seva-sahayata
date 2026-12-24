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
   (Tables: users, applications, application_events, support_tickets, notifications, audit_logs, settings, api_keys, services, pricing, news + default services/pricing/news.)
2. Neon project se **connection string** copy karo (Connect button) — ye `DATABASE_URL` hai. Kisi ko chat me mat bhejo.
3. **Vercel** project `panseva` → Settings → Environment Variables me do vars lagao:
   - `DATABASE_URL` = Neon connection string
   - `AUTH_SECRET` = lambi random string (kam se kam 32 akshar; password/token/API-key encryption isi se hota hai — badla to purane token aur saved API keys kaam nahi karengi)
4. Vercel me **Redeploy** karo.
5. Website kholo → **Login / My Account** me "पहला Super Admin बनाएँ" form aayega → apna naam, mobile, majboot password (8+ akshar) daalo.
   Super Admin bante hi setup apne-आप band ho jayega.
6. Super Admin panel se: Operators banao, Pricing (service charge) set karo, Services on/off karo,
   API Keys module me provider keys (razorpay / whatsapp / sms / email / pan-provider) jodo.

## News & Updates setup (site pehle se setup hai to)
Poori `schema.sql` dobara chalane ki zaroorat nahi — Neon Console → SQL Editor me sirf neeche wala
news hissa paste karke Run karo (dobara chalane par duplicate nahi banta, `ON CONFLICT DO NOTHING` hai).
API actions: `news_list` (public, sirf published, latest pehle, limit 20),
`admin_news_list` / `admin_news_save` / `admin_news_delete` (sirf Super Admin, audit log ke saath).
Jab tak ye SQL nahi chalta, public `news_list` khaali list deta hai taaki homepage toote nahi.

```sql
-- News & Updates (site pehle se setup hai to sirf ye hissa Neon SQL Editor me chalao)
CREATE TABLE IF NOT EXISTS news (
  id         SERIAL PRIMARY KEY,
  title      TEXT NOT NULL UNIQUE,
  body       TEXT NOT NULL DEFAULT '',
  source_url TEXT NOT NULL DEFAULT '',
  published  BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_news_published_created ON news(published, created_at DESC);

INSERT INTO news (title, body, source_url, published, created_at, updated_at) VALUES
  ('नए PAN आवेदन के लिए Form 93/94/95/96 — 1 अप्रैल 2026 से',
   '1 अप्रैल 2026 से नए PAN आवेदन के लिए नए form 93, 94, 95 और 96 लागू हैं। आवेदन से पहले UTIITSL की आधिकारिक guidelines में अपने case के हिसाब से सही form और दस्तावेज़ जरूर देख लें।',
   'https://www.pan.utiitsl.com', true, now(), now()),
  ('PAN Correction के लिए Form CR-01 / CR-02',
   'PAN में सुधार / बदलाव के लिए correction form CR-01 और CR-02 हैं। सही form कौन-सा लगेगा, यह UTIITSL की आधिकारिक guidelines से अपने case के हिसाब से confirm करके ही आवेदन करें।',
   'https://www.pan.utiitsl.com', true, now() - interval '1 minute', now() - interval '1 minute'),
  ('Instant e-PAN e-Filing Portal पर मुफ़्त',
   'Income Tax e-Filing portal पर Instant e-PAN की सुविधा मुफ़्त उपलब्ध है। पात्रता और प्रक्रिया की ताज़ा जानकारी आधिकारिक e-Filing portal पर ही देखें।',
   'https://www.incometax.gov.in', true, now() - interval '2 minutes', now() - interval '2 minutes'),
  ('PAN-Aadhaar Linking की जानकारी e-Filing Portal पर',
   'PAN-Aadhaar linking से जुड़े वर्तमान नियम और प्रक्रिया की जानकारी Income Tax e-Filing portal पर देखें। कोई भी कदम उठाने से पहले आधिकारिक portal पर ताज़ा स्थिति confirm करें।',
   'https://www.incometax.gov.in', true, now() - interval '3 minutes', now() - interval '3 minutes')
ON CONFLICT (title) DO NOTHING;
```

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
- News & Updates backend: public `news_list` (published, latest pehle, limit 20) + Super Admin
  `admin_news_list/save/delete` (source_url sirf http/https, audit log); 4 shuruaati official-source updates seed hote hain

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
