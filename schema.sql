-- PAN Seva Sahayata — Neon Postgres schema
-- Chalane ka tarika: Neon Console > SQL Editor me poori file paste karke Run karo.
-- Suraksha niyam: PAN number, Aadhaar number ya OTP is database me KABHI store nahi hota.

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  mobile        TEXT NOT NULL UNIQUE,
  email         TEXT,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'customer'
                CHECK (role IN ('super_admin','operator','customer')),
  status        TEXT NOT NULL DEFAULT 'active'
                CHECK (status IN ('active','suspended','pending','rejected')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Migration (purani site): operator approval ke liye status me pending/rejected jodo.
-- Purana check constraint (bina pending wala) surakshit tareeke se drop karke naya lagta hai.
-- Dobara chalane par kuch nahi bigadta (idempotent).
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

CREATE TABLE IF NOT EXISTS applications (
  id                SERIAL PRIMARY KEY,
  ref               TEXT NOT NULL UNIQUE,
  customer_id       INTEGER REFERENCES users(id) ON DELETE SET NULL,
  name              TEXT NOT NULL,
  mobile            TEXT NOT NULL,
  service           TEXT NOT NULL,
  note              TEXT DEFAULT '',
  doc_name          TEXT DEFAULT '',
  status            TEXT NOT NULL DEFAULT 'received'
                    CHECK (status IN ('received','documents_pending','under_review',
                                      'submitted','completed','rejected','cancelled')),
  assigned_operator INTEGER REFERENCES users(id) ON DELETE SET NULL,
  payment_status    TEXT NOT NULL DEFAULT 'pending'
                    CHECK (payment_status IN ('pending','paid','failed','refunded')),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_applications_mobile ON applications(mobile);
CREATE INDEX IF NOT EXISTS idx_applications_status ON applications(status);
CREATE INDEX IF NOT EXISTS idx_applications_operator ON applications(assigned_operator);

-- Payment (apna UPI system): customer UTR submit karta hai, Super Admin verify karta hai.
-- amount rupees me integer hai. Card detail kabhi store nahi hoti.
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

CREATE TABLE IF NOT EXISTS application_events (
  id             SERIAL PRIMARY KEY,
  application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  event          TEXT NOT NULL,
  detail         TEXT DEFAULT '',
  actor_id       INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS support_tickets (
  id          SERIAL PRIMARY KEY,
  customer_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  name        TEXT NOT NULL,
  mobile      TEXT NOT NULL,
  subject     TEXT NOT NULL,
  message     TEXT NOT NULL,
  reply       TEXT DEFAULT '',
  status      TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','replied','closed')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notifications (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER REFERENCES users(id) ON DELETE CASCADE,
  title      TEXT NOT NULL,
  body       TEXT DEFAULT '',
  is_read    BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id         SERIAL PRIMARY KEY,
  actor_id   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  action     TEXT NOT NULL,
  detail     TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS api_keys (
  id            SERIAL PRIMARY KEY,
  provider      TEXT NOT NULL UNIQUE,
  key_encrypted TEXT NOT NULL,
  updated_by    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS services (
  id          SERIAL PRIMARY KEY,
  slug        TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  active      BOOLEAN NOT NULL DEFAULT true,
  category    TEXT NOT NULL DEFAULT 'application',
  provider    TEXT NOT NULL DEFAULT 'native'
              CHECK (provider IN ('native','official_link','api_pending')),
  maintenance BOOLEAN NOT NULL DEFAULT false
);

-- Migration (purani site): Service Control ke naye column, idempotent.
ALTER TABLE services ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'application';
-- Category ke naam frontend se ek jaise: application / verification / tools.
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

CREATE TABLE IF NOT EXISTS pricing (
  id                SERIAL PRIMARY KEY,
  service           TEXT NOT NULL UNIQUE,
  official_fee_note TEXT NOT NULL DEFAULT 'आधिकारिक पोर्टल पर वर्तमान फीस देखें',
  service_charge    INTEGER NOT NULL DEFAULT 0
);

-- Default services + pricing (service_charge super admin panel se badla ja sakta hai)
-- 4 application + 2 verification PAN sevayein + 7 tools, sab provider 'native'.
-- Category naam frontend (Services Center) se ek jaise: application/verification/tools.
-- Dobara chalane par sirf purani 'pan' category naye naam par migrate hoti hai;
-- admin ki badli category/provider/active/maintenance setting nahi chhedi jati.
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

INSERT INTO pricing (service, official_fee_note, service_charge) VALUES
  ('new-pan','आधिकारिक पोर्टल (Protean/UTIITSL) पर वर्तमान फीस देखें',0),
  ('correction','आधिकारिक पोर्टल पर वर्तमान फीस देखें',0),
  ('reprint','आधिकारिक पोर्टल पर वर्तमान फीस देखें',0),
  ('epan','Instant e-PAN e-Filing पोर्टल पर मुफ़्त है',0),
  ('status','Status देखना मुफ़्त है',0),
  ('pan-aadhaar','Linking की वर्तमान फीस/नियम e-Filing पोर्टल पर देखें',0),
  ('fee-calculator','Muft tool hai',0),
  ('document-checker','Muft tool hai',0),
  ('eligibility','Muft tool hai',0),
  ('form-assistant','Muft tool hai',0),
  ('pan-format','Muft tool hai — format jaanch browser me hoti hai, PAN number store nahi hota',0),
  ('ao-code','Muft tool hai',0),
  ('centers','Muft tool hai',0)
ON CONFLICT (service) DO NOTHING;

INSERT INTO settings (key, value) VALUES
  ('maintenance_mode','off'),
  ('site_notice',''),
  ('upi_id',''),
  ('upi_name',''),
  ('gateway_url',''),
  ('gateway_enabled','off')
ON CONFLICT (key) DO NOTHING;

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

-- PAN Seva Pay: refund requests (customer Paid payment par request karta hai,
-- Super Admin approve/reject/refunded karta hai; paisa admin haath se UPI par bhejta hai)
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

-- PAN Recovery assisted requests (blueprint 28 Dec 2026). PAN/Aadhaar/OTP kabhi nahi.
-- API pehli request par ye table khud bhi bana deta hai (IF NOT EXISTS).
CREATE TABLE IF NOT EXISTS pan_recovery_requests (
  id            SERIAL PRIMARY KEY,
  ref           TEXT NOT NULL UNIQUE,
  customer_id   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  name          TEXT NOT NULL,
  mobile        TEXT NOT NULL,
  service_type  TEXT NOT NULL CHECK (service_type IN ('number_recovery','duplicate_card','correction','status_help')),
  message       TEXT NOT NULL DEFAULT '',
  status        TEXT NOT NULL DEFAULT 'submitted'
                CHECK (status IN ('submitted','processing','manual_assistance','awaiting_customer','completed','rejected')),
  admin_note    TEXT NOT NULL DEFAULT '',
  consent_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  ip_hash       TEXT NOT NULL DEFAULT '',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_pan_recovery_mobile ON pan_recovery_requests(mobile);
CREATE INDEX IF NOT EXISTS idx_pan_recovery_status ON pan_recovery_requests(status);
