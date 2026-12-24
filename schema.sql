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
                CHECK (status IN ('active','suspended')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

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
  id     SERIAL PRIMARY KEY,
  slug   TEXT NOT NULL UNIQUE,
  name   TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS pricing (
  id                SERIAL PRIMARY KEY,
  service           TEXT NOT NULL UNIQUE,
  official_fee_note TEXT NOT NULL DEFAULT 'आधिकारिक पोर्टल पर वर्तमान फीस देखें',
  service_charge    INTEGER NOT NULL DEFAULT 0
);

-- Default services + pricing (service_charge super admin panel se badla ja sakta hai)
INSERT INTO services (slug, name) VALUES
  ('new-pan','नया PAN आवेदन'),
  ('correction','PAN Correction / सुधार'),
  ('reprint','PAN Reprint'),
  ('epan','e-PAN सहायता'),
  ('status','PAN Status सहायता'),
  ('pan-aadhaar','PAN-Aadhaar Link सहायता')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO pricing (service, official_fee_note, service_charge) VALUES
  ('new-pan','आधिकारिक पोर्टल (Protean/UTIITSL) पर वर्तमान फीस देखें',0),
  ('correction','आधिकारिक पोर्टल पर वर्तमान फीस देखें',0),
  ('reprint','आधिकारिक पोर्टल पर वर्तमान फीस देखें',0),
  ('epan','Instant e-PAN e-Filing पोर्टल पर मुफ़्त है',0),
  ('status','Status देखना मुफ़्त है',0),
  ('pan-aadhaar','Linking की वर्तमान फीस/नियम e-Filing पोर्टल पर देखें',0)
ON CONFLICT (service) DO NOTHING;

INSERT INTO settings (key, value) VALUES
  ('maintenance_mode','off'),
  ('site_notice','')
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
