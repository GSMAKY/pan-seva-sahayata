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

## Architecture — system ka naksha

```
                          ┌─────────────────────────────────────────────┐
                          │              ADMIN DASHBOARD                │
                          │  Service/Pricing/Payment/Refund Manager,    │
                          │  API / Integration (provider + architecture │
                          │  status), Operators, Support, Audit Log     │
                          └──────────────────▲──────────────────────────┘
                                             │ Super Admin login
┌──────────┐    ┌──────────────────┐    ┌────┴───────────────────────────────┐
│ CUSTOMER │───▶│ SERVICES         │───▶│ INTERNAL BACKEND                   │
│ (mobile/ │    │ DASHBOARD        │    │ api/index.js (Vercel Serverless)   │
│  desktop)│    │                  │    │ auth, validation, audit, notify    │
└──────────┘    │ • Native PAN     │    └──┬──────────┬──────────┬───────────┘
                │   Tools          │       │          │          │
                │ • Application    │       ▼          ▼          ▼
                │   Wizard         │  ┌─────────┐ ┌────────┐ ┌──────────────────┐
                │ • Tracking       │  │PostgreSQL│ │PAN Seva│ │ AUTHORIZED       │
                │ • PAN Seva Pay   │  │ (Neon)   │ │  Pay   │ │ PROVIDER ADAPTER │
                │   checkout       │  │ users,   │ │ UPI QR/│ │ integrations/    │
                └──────────────────┘  │ applica- │ │ deep-  │ │ pan-providers/   │
                                      │ tions,   │ │ link + │ │ UTIITSL/Protean  │
                                      │ payments,│ │ UTR +  │ │ (Pending: autho- │
                                      │ refunds, │ │ admin  │ │ rized key + offi-│
                                      │ tickets, │ │ verify │ │ cial docs chahiye│
                                      │ api_keys │ └────────┘ └──────────────────┘
                                      └─────────┘      │
                                                       ▼ (optional adapter)
                                                  YouPI gateway
                                                  (gateway_url set ho
                                                   to checkout me option)
```

Hissa-dar-hissa sthiti (Admin panel → **API / Integration** module me live dikhti hai,
action `admin_provider_status`):

| Hissa | Sthiti | Note |
|---|---|---|
| Native PAN Tools | **Active** | Fee calculator, document checker, eligibility, form assistant, PAN format, AO code, centers — browser me chalte hain |
| Application Wizard | **Active** | 3-step assistance request + tracking ID |
| Internal Backend | **Active** | `api/index.js` Vercel Serverless Function |
| PostgreSQL (Neon) | **Active** | Database jawab de raha hai tabhi status aata hai |
| Application Tracking | **Active** | Tracking ID + mobile se timeline |
| PAN Seva Pay (UPI checkout) | **Active** (UPI ID set ho to) | QR + app deep-link + UTR + admin verify; UPI ID na ho to Pending |
| Authorized Provider Adapter (UTIITSL/Protean) | **Pending** | `integrations/pan-providers/` taiyaar hai; authorized API key/permission + official documentation baaki |
| YouPI Gateway | **Optional / Pending** | `gateway_url` set ho to checkout me option; Paid phir bhi admin verify se |

## PAN Seva Pay — apna UPI checkout (`/pay`)

Customer website chhode bina service charge deta hai:

- **Branding + amount auto**: PAN Seva Pay checkout, rakam service ke set
  service_charge se apne-aap (badli nahi ja sakti).
- **UPI QR code**: khud ka likha QR encoder JS (`app.js` me, byte mode, EC level M,
  version 1–10) — koi bahari library/CDN nahi, CSP `self` ke andar. QR wahi UPI
  string encode karta hai: `upi://pay?pa=<UPI ID>&pn=<naam>&am=<rakam>&cu=INR&tn=PAN Seva <ref>`.
- **UPI app buttons**: Google Pay (`tez://upi/pay?...`), PhonePe (`phonepe://pay?...`),
  Paytm (`paytmmp://pay?...`) aur generic UPI (`upi://pay?...`, NPCI standard —
  sab app). Koi app na khule to generic button/QR fallback hai.
- **15 minute timer**: countdown khatm ho to QR/app button band aur
  "Samay khatm ho gaya — naya payment shuru karein" + fresh payment button.
  Payment ho gaya ho to UTR phir bhi diya ja sakta hai.
- **Status steps**: Payment karein → UTR dein → Verification pending → Paid.
  Pehle se Paid/pending ho to checkout wahi sthiti dikhata hai.
- **UTR submit**: maujuda `payment_submit` (ref+mobile match, amount = service
  charge, duplicate UTR band). Paid sirf Super Admin verify se.
- **Receipt/Invoice**: `/receipt` par invoice number `PSP-YYYYMMDD-<payment id>`
  ke saath Print/PDF (sirf Paid par).
- **Payment history + refund**: customer dashboard (My Account) me `my_payments`
  history, invoice number, Paid payment par **Refund maangein** button
  (`refund_request_create` → `refund_requests` table), apni refund requests ki
  sthiti; Admin panel **Refund Manager** me list + Approve/Reject/Refunded
  (`admin_refund_requests` / `admin_refund_decide`). Refunded mark karne par
  application `payment_status='refunded'` + timeline event + customer suchna.
  Paisa wapas admin haath se UPI par bhejta hai.
- **Saaf note (checkout par bhi likha hai)**: paisa seedha admin ki UPI ID par
  jata hai, verification admin haath se karta hai — PAN Seva Pay koi bank/NPCI
  approved payment gateway nahi hai, aur ye sarkari fees nahi hai.
- **YouPI optional adapter hi hai**: Payment Manager me `gateway_url` +
  gateway on ho tabhi checkout me YouPI option dikhta hai; uski key `api_keys`
  me provider `youpi` se encrypted rehti hai.

Refund ke liye Neon SQL (site pehle se setup hai to sirf ye hissa ek baar chalao;
nayi site par `schema.sql` me ye pehle se hai):

```sql
-- PAN Seva Pay refund requests (idempotent)
CREATE TABLE IF NOT EXISTS refund_requests (
  id             SERIAL PRIMARY KEY,
  payment_id     INTEGER REFERENCES payments(id) ON DELETE SET NULL,
  application_id INTEGER REFERENCES applications(id) ON DELETE SET NULL,
  ref            TEXT NOT NULL,
  customer_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  name           TEXT NOT NULL DEFAULT '',
  mobile         TEXT NOT NULL,
  amount         INTEGER NOT NULL CHECK (amount > 0),
  reason         TEXT NOT NULL DEFAULT '',
  status         TEXT NOT NULL DEFAULT 'requested'
                 CHECK (status IN ('requested','approved','rejected','refunded')),
  admin_note     TEXT NOT NULL DEFAULT '',
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  decided_by     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  decided_at     TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_refund_requests_status ON refund_requests(status);
CREATE INDEX IF NOT EXISTS idx_refund_requests_customer ON refund_requests(customer_id);
CREATE INDEX IF NOT EXISTS idx_refund_requests_payment ON refund_requests(payment_id);
```

Jab tak ye SQL nahi chalta, refund request par saaf 503 setup message aata hai
aur customer dashboard bina toote chalta rehta hai.

## Provider Admin Wiring (UTIITSL / Protean)

- `api/index.js` me `integrations/pan-providers` ka **static require** hai
  (`providerStatus`), taaki Vercel file tracing modules ko bundle me le.
- Action **`admin_provider_status`** (sirf Super Admin): `api_keys` table me
  provider `utiitsl` / `protean` / `youpi` ki key hai ya nahi dekhta hai aur
  har provider ka status **Pending / Configured** + poori architecture sthiti
  deta hai. **Key kabhi frontend ko nahi jaati** — decrypted key sirf server
  memory me `providerStatus()` ko jaati hai, jawab me sirf status aata hai.
- Admin panel **API / Integration** module: UTIITSL/Protean/YouPI status card,
  architecture table (har hissa Active/Pending), aur key daalne ka rasta —
  maujuda API Keys system hi hai, provider dropdown me `utiitsl`, `protean`,
  `youpi` pakke options hain. Key encrypted store hoti hai, sirf masked dikhti hai.
- Key daalne se status **Configured** ho jata hai, lekin asal PAN submit/track/
  verify tab bhi nahi hoga jab tak authorized permission + official API
  documentation se `integrations/pan-providers/` me implementation na ho —
  jhootha success kabhi nahi (detail `integrations/README.md` me).

## Setup (parent/admin ke liye — ek baar)
1. **Neon** (console.neon.tech) me project kholo → **SQL Editor** me `schema.sql` ki poori file paste karke **Run** karo.
   (Tables: users, applications, application_events, support_tickets, notifications, audit_logs, settings, api_keys, services, pricing, news, payments + default services/pricing/news.)
2. Neon project se **connection string** copy karo (Connect button) — ye `DATABASE_URL` hai. Kisi ko chat me mat bhejo.
3. **Vercel** project `panseva` → Settings → Environment Variables me do vars lagao:
   - `DATABASE_URL` = Neon connection string
   - `AUTH_SECRET` = lambi random string (kam se kam 32 akshar; password/token/API-key encryption isi se hota hai — badla to purane token aur saved API keys kaam nahi karengi)
4. Vercel me **Redeploy** karo.
5. Website kholo → **Login / My Account** me "पहला Super Admin बनाएँ" form aayega → apna naam, mobile, majboot password (8+ akshar) daalo.
   Super Admin bante hi setup apne-आप band ho jayega.
6. Super Admin panel se: Operators banao ya operator register requests approve/reject karo,
   Pricing (service charge) set karo, Service Control me category/provider/maintenance badlo,
   Payment settings me apni UPI ID (+ chaaho to YouPI gateway URL) lagao,
   API / Integration module me provider keys (utiitsl / protean / youpi / whatsapp / sms / email) jodo.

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

## Operator approval + Payment + Service Control (backend)
Site pehle se setup hai to neeche wala migration SQL ek baar Neon SQL Editor me chalao
(idempotent hai; dobara chalane par sirf purani 'pan' category naye naam
application/verification par migrate hoti hai — admin ki badli category/provider/
active/maintenance/pricing nahi badalte). Migration se pehle bhi homepage/status
chalta rahega (purane columns par fallback hai), lekin operator register, payment aur
service update ke liye migration zaroori hai.

**Operator approval**
- `register {name, mobile, password, role}` — role `customer` (default, status `active`, token milta hai)
  ya `operator` (status `pending`, token **nahi** milta, jawab me `pending: true` + message;
  Super Admin ko notification). `role: 'super_admin'` bhejne par 400 error.
- `login` — pending operator ko 403 `Operator approval pending hai, Super Admin approve karega`
  (token nahi); rejected/suspended bhi band.
- `admin_pending_operators` (Super Admin) → `{operators}` purane pehle.
- `admin_operator_decide {id, decision: 'approve'|'reject'}` → status `active`/`rejected`, audit + notification.
  Pending na ho to 409.

**Payment (apna UPI system; card detail kabhi nahi)**
- `payment_config` (public) → `{upi_id, upi_name, gateway_url, gateway_enabled}` (bool).
  UPI ID payment ke liye public dikhti hai; YouPI API key yahan kabhi nahi aati —
  wo `api_keys` me provider `youpi` se encrypted rehti hai.
- `admin_payment_settings {upi_id, upi_name, gateway_url, gateway_enabled}` (Super Admin) —
  settings me save + audit. UPI ID me `@` zaroori (halka format check), gateway_url sirf `https`,
  gateway on karne se pehle URL zaroori.
- `payment_submit {ref, mobile, amount, utr, name?, note?}` — login ho ya na ho chalega,
  lekin application ref + wahi mobile match zaroori. Amount rupees me poora number (1–100000)
  aur us seva ke set service_charge ke barabar hona chahiye (charge 0 ho to payment ruka),
  UTR 6–30 alphanumeric (uppercase store), duplicate UTR par 409 (DB me bhi UNIQUE).
  Status `submitted` banta hai, application `payment_status` **`pending` hi rehta hai** —
  Paid sirf Super Admin verify se hota hai. Pehle se Paid application par naya payment 409.
- `admin_payments {status?}` (Super Admin) → `{payments, counts}`; status filter
  `submitted|paid|rejected`, har row me application ki service/status bhi.
- `admin_payment_verify {id, decision: 'paid'|'rejected'}` (Super Admin) — paid par application
  `payment_status='paid'` + timeline event `payment_paid` + customer notification;
  rejected par application pending hi rehta hai (sahi UTR se dobara submit ho sake) +
  event `payment_rejected` + notification. Dono par audit. Dobara verify 409.
- `my_payments` (login) → apni payments (customer_id ya mobile match).

**Service Control**
- `status` aur `services` (public) → har service me `slug, name, active, category, provider, maintenance`.
  Provider: `native` | `official_link` | `api_pending`.
- `admin_service_update {slug, active?, category?, provider?, maintenance?, service_charge?, official_fee_note?}`
  (Super Admin) — jo field bheja, wahi badalta hai; pricing upsert hota hai; audit log;
  jawab me poori `services` + `pricing` list. Purane `admin_service_toggle` / `admin_pricing_update` bhi chalte hain.
- Maintenance wali service par naya assistance अनुरोध 503 se rukta hai.
- Seed: 4 PAN sevayein (category `application`: new-pan, correction, reprint, epan) +
  2 (category `verification`: status, pan-aadhaar) + 7 tools — `fee-calculator`, `document-checker`,
  `eligibility`, `form-assistant`, `pan-format`, `ao-code`, `centers` (category `tools`), sab provider `native`.
- `admin_overview` me `pending_operators` aur `submitted_payments` counts bhi aate hain.

```sql
-- ===== PAN Seva migration: operator approval + payments + service control =====
-- Neon Console > SQL Editor me ek baar chalao. Idempotent hai.

-- 1) Operator approval: users.status me pending/rejected
DO $$
DECLARE c record;
BEGIN
  FOR c IN SELECT conname FROM pg_constraint
    WHERE conrelid = 'users'::regclass AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%status%'
      AND pg_get_constraintdef(oid) LIKE '%suspended%'
      AND pg_get_constraintdef(oid) NOT LIKE '%pending%'
  LOOP
    EXECUTE format('ALTER TABLE users DROP CONSTRAINT %I', c.conname);
  END LOOP;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                 WHERE conrelid = 'users'::regclass AND conname = 'users_status_check') THEN
    ALTER TABLE users ADD CONSTRAINT users_status_check
      CHECK (status IN ('active','suspended','pending','rejected'));
  END IF;
END $$;

-- 2) Payments table (amount rupees me integer; card detail kabhi nahi)
CREATE TABLE IF NOT EXISTS payments (
  id             SERIAL PRIMARY KEY,
  application_id INTEGER REFERENCES applications(id) ON DELETE SET NULL,
  ref            TEXT NOT NULL,
  customer_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  name           TEXT NOT NULL DEFAULT '',
  mobile         TEXT NOT NULL,
  amount         INTEGER NOT NULL CHECK (amount > 0),
  utr            TEXT NOT NULL UNIQUE,
  status         TEXT NOT NULL DEFAULT 'submitted'
                 CHECK (status IN ('submitted','paid','rejected')),
  note           TEXT NOT NULL DEFAULT '',
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  verified_by    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  verified_at    TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);
CREATE INDEX IF NOT EXISTS idx_payments_customer ON payments(customer_id);
CREATE INDEX IF NOT EXISTS idx_payments_ref_mobile ON payments(ref, mobile);

-- 3) Service Control ke naye column
ALTER TABLE services ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'application';
ALTER TABLE services ALTER COLUMN category SET DEFAULT 'application';
ALTER TABLE services ADD COLUMN IF NOT EXISTS provider TEXT NOT NULL DEFAULT 'native';
ALTER TABLE services ADD COLUMN IF NOT EXISTS maintenance BOOLEAN NOT NULL DEFAULT false;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                 WHERE conrelid = 'services'::regclass AND conname = 'services_provider_check') THEN
    ALTER TABLE services ADD CONSTRAINT services_provider_check
      CHECK (provider IN ('native','official_link','api_pending'));
  END IF;
END $$;

-- 4) Payment settings ke default (Super Admin panel se badle jayenge)
INSERT INTO settings (key, value) VALUES
  ('upi_id',''), ('upi_name',''), ('gateway_url',''), ('gateway_enabled','off')
ON CONFLICT (key) DO NOTHING;

-- 5) Services seed/update: 4 application + 2 verification PAN sevayein + 7 tools
INSERT INTO services (slug, name, category, provider) VALUES
  ('new-pan','नया PAN आवेदन','application','native'),
  ('correction','PAN Correction / सुधार','application','native'),
  ('reprint','PAN Reprint','application','native'),
  ('epan','e-PAN सहायता','application','native'),
  ('status','PAN Status सहायता','verification','native'),
  ('pan-aadhaar','PAN-Aadhaar Link सहायता','verification','native'),
  ('fee-calculator','Fee Calculator / फीस कैलकुलेटर','tools','native'),
  ('document-checker','Document Checker / दस्तावेज़ जाँच','tools','native'),
  ('eligibility','Eligibility Checker / पात्रता जाँच','tools','native'),
  ('form-assistant','Form Assistant / फॉर्म सहायक','tools','native'),
  ('pan-format','PAN Format Jaanch','tools','native'),
  ('ao-code','AO Code Finder / AO कोड खोजें','tools','native'),
  ('centers','PAN Seva Centers / सेवा केंद्र','tools','native')
ON CONFLICT (slug) DO UPDATE SET category = EXCLUDED.category
  WHERE services.category = 'pan';

-- 6) Tools ki pricing rows (charge Super Admin badal sakta hai)
INSERT INTO pricing (service, official_fee_note, service_charge) VALUES
  ('fee-calculator','Muft tool hai',0),
  ('document-checker','Muft tool hai',0),
  ('eligibility','Muft tool hai',0),
  ('form-assistant','Muft tool hai',0),
  ('pan-format','Muft tool hai — format jaanch browser me hoti hai, PAN number store nahi hota',0),
  ('ao-code','Muft tool hai',0),
  ('centers','Muft tool hai',0)
ON CONFLICT (service) DO NOTHING;
```

## Kya asal me chalta hai
- Multi-step (3) assistance form → asal DB, duplicate check (same mobile+service 24h), unique ID `PAN-XXXXXX`
- Tracking ID + mobile se asal timeline
- Customer register/login, my applications, notifications, support tickets
- Operator register → Super Admin approval (pending/rejected login band), phir operator dashboard:
  assigned + unassigned kaam, status update (customer ko notification)
- PAN Seva Pay apna UPI checkout (/pay): khud ka QR encoder (koi library nahi), GPay/PhonePe/
  Paytm/generic deep-link, 15-min timer, status steps, UTR submit (ref+mobile match, duplicate
  UTR band), Super Admin verify par hi Paid + timeline + notification; invoice number ke saath
  receipt Print/PDF, customer payment history + refund request, Admin Refund Manager
- Provider wiring: admin_provider_status (UTIITSL/Protean Pending/Configured, key frontend ko
  kabhi nahi) + API / Integration module me architecture sthiti
- Service Control: category/provider (native/official_link/api_pending)/maintenance/pricing
  ek action se; 6 PAN sevayein + 7 tools seed
- Super Admin 18 modules: Overview, Customers, Operators, Applications (filter/search/assign/status/payment),
  Service Manager, Pricing Manager, Document Center, Payment Manager, Refund Manager, Support Center,
  Notifications, CMS (homepage notice), SEO Manager, Reports (masked CSV), Analytics,
  API Keys (encrypted, masked), Security/Audit Log, System Settings (maintenance mode)
- Fee Calculator: official fee note + service charge = total (invented sarkari fee nahi)
- News & Updates backend: public `news_list` (published, latest pehle, limit 20) + Super Admin
  `admin_news_list/save/delete` (source_url sirf http/https, audit log); 4 shuruaati official-source updates seed hote hain

## Abhi bhi chahiye (saaf baat)
- **Payment gateway auto-verify**: PAN Seva Pay UPI checkout + UTR manual verify chal raha hai
  (upar dekho) — ye bank/NPCI approved gateway nahi hai, paisa seedha admin ki UPI ID par jata hai.
  YouPI gateway ka URL config me lag sakta hai aur uski API key `api_keys` me provider `youpi` se
  encrypted rehti hai, lekin gateway ka server-side callback/signature verification code abhi nahi laga —
  isliye Paid abhi bhi sirf Super Admin ke verify se hota hai, gateway se apne-आप nahi.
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
- `index.html`, `styles.css`, `app.js` — frontend (PAN Seva Pay checkout + khud ka QR encoder app.js me)
- `integrations/` — authorized PAN provider adapter shell (UTIITSL/Protean) + uska README
- `api/index.js` — saare API actions (POST /api {action}); `api/_lib.js` — auth/crypto/validation
- `schema.sql` — Neon database schema + default data
- `package.json` — @neondatabase/serverless
- `logo.svg`, `manifest.webmanifest`, `sw.js` — PWA; `robots.txt`, `sitemap.xml`, `vercel.json` — SEO + security headers

## Official links (verified 2026-12-24)
- Income Tax e-Filing: https://www.incometax.gov.in (Instant e-PAN free)
- Protean (formerly NSDL): https://tinpan.proteantech.in
- UTIITSL: https://www.pan.utiitsl.com (Form 93/94/95/96, CR-01/CR-02 — 1 April 2026 se)
