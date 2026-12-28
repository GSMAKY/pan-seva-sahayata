// PAN Seva Sahayata — ek hi serverless API endpoint: POST /api  { action, ... }
// Auth: Authorization: Bearer <token>. Secrets sirf env vars me (DATABASE_URL, AUTH_SECRET).
// Niyam: PAN/Aadhaar number ya OTP kabhi store nahi hota. Queries hamesha parameterized.
const L = require('./_lib');
// Authorized PAN provider adapter (UTIITSL/Protean) — static require taaki
// Vercel file tracing integrations/ ko function bundle me include kare.
// providerStatus sirf Pending/Configured batata hai, key kabhi return nahi karta.
const { providerStatus } = require('../integrations/pan-providers');

const STATUSES = ['received', 'documents_pending', 'under_review', 'submitted', 'completed', 'rejected', 'cancelled'];
const PAY_STATUSES = ['pending', 'paid', 'failed', 'refunded'];
const SERVICE_PROVIDERS = ['native', 'official_link', 'api_pending'];
const PAYMENT_RECORD_STATUSES = ['submitted', 'paid', 'rejected'];
const REFUND_STATUSES = ['requested', 'approved', 'rejected', 'refunded'];
// PAN Recovery (blueprint 28 Dec 2026): assisted request hi chalti hai.
// Automatic lookup API adhikrit anumati ke bina nahi — fake result kabhi nahi.
const RECOVERY_TYPES = ['number_recovery', 'duplicate_card', 'correction', 'status_help'];
const RECOVERY_STATUSES = ['submitted', 'processing', 'manual_assistance', 'awaiting_customer', 'completed', 'rejected'];

function send(res, code, obj) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
}
const ok = (res, data) => send(res, 200, Object.assign({ ok: true }, data || {}));
const fail = (res, code, msg) => send(res, code, { ok: false, error: msg });

async function audit(sql, actorId, action, detail) {
  try { await sql`INSERT INTO audit_logs (actor_id, action, detail) VALUES (${actorId || null}, ${action}, ${String(detail || '').slice(0, 300)})`; } catch (e) {}
}
async function notify(sql, userId, title, body) {
  if (!userId) return;
  try { await sql`INSERT INTO notifications (user_id, title, body) VALUES (${userId}, ${title}, ${body || ''})`; } catch (e) {}
}
async function getSetting(sql, key) {
  const rows = await sql`SELECT value FROM settings WHERE key = ${key}`;
  return rows.length ? rows[0].value : '';
}
async function setSetting(sql, key, value) {
  await sql`INSERT INTO settings (key, value) VALUES (${key}, ${value})
    ON CONFLICT (key) DO UPDATE SET value = ${value}`;
}
// true/false/'true'/'on'/1 sab samjho; samajh na aaye to undefined (field badla nahi gaya)
function parseBool(v) {
  if (v === true || v === 1 || v === 'true' || v === 'on' || v === 'yes') return true;
  if (v === false || v === 0 || v === 'false' || v === 'off' || v === 'no') return false;
  return undefined;
}
const settingOn = (v) => v === 'on' || v === 'true' || v === true;
// Public services list: category/provider/maintenance ke saath. Migration se pehle
// purane columns par fallback, taaki homepage toote nahi.
async function listServices(sql) {
  try {
    return await sql`SELECT slug, name, active, category, provider, maintenance FROM services ORDER BY id`;
  } catch (e) {
    const rows = await sql`SELECT slug, name, active FROM services ORDER BY id`;
    return rows.map(r => Object.assign({ category: 'application', provider: 'native', maintenance: false }, r));
  }
}
async function paymentConfig(sql) {
  return {
    upi_id: await getSetting(sql, 'upi_id'),
    upi_name: await getSetting(sql, 'upi_name'),
    gateway_url: await getSetting(sql, 'gateway_url'),
    gateway_enabled: settingOn(await getSetting(sql, 'gateway_enabled'))
  };
}
async function currentUser(sql, req) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const data = L.verifyToken(token);
  if (!data) return null;
  const rows = await sql`SELECT id, name, mobile, email, role, status FROM users WHERE id = ${data.uid}`;
  if (!rows.length || rows[0].status !== 'active') return null;
  return rows[0];
}
// Invoice number payment row se banta hai: PSP-YYYYMMDD-<id 6 ank>.
// Alag DB column nahi hai, isliye purani payments par bhi wahi number banta hai.
function invoiceNo(pay) {
  if (!pay || !pay.id) return '';
  const d = pay.created_at ? new Date(pay.created_at) : new Date();
  const ymd = isNaN(d) ? '00000000'
    : d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
  return 'PSP-' + ymd + '-' + String(pay.id).padStart(6, '0');
}
const withInvoice = (pay) => Object.assign({}, pay, { invoice_no: invoiceNo(pay) });
// Recovery table pehli baar surakshit tareeke se banti hai (IF NOT EXISTS),
// purana data touch nahi hota. PAN/Aadhaar/OTP is table me kabhi nahi aata.
let _recoveryReady = false;
async function ensureRecoveryTable(sql) {
  if (_recoveryReady) return;
  await sql`CREATE TABLE IF NOT EXISTS pan_recovery_requests (
    id SERIAL PRIMARY KEY,
    ref TEXT NOT NULL UNIQUE,
    customer_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    mobile TEXT NOT NULL,
    service_type TEXT NOT NULL CHECK (service_type IN ('number_recovery','duplicate_card','correction','status_help')),
    message TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'submitted'
      CHECK (status IN ('submitted','processing','manual_assistance','awaiting_customer','completed','rejected')),
    admin_note TEXT NOT NULL DEFAULT '',
    consent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    ip_hash TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`;
  await sql`CREATE INDEX IF NOT EXISTS idx_pan_recovery_mobile ON pan_recovery_requests(mobile)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_pan_recovery_status ON pan_recovery_requests(status)`;
  _recoveryReady = true;
}
function makeRecoveryRef() { return 'PR-' + L.makeRef().slice(4); }
function publicUser(u) {
  return { id: u.id, name: u.name, mobile: u.mobile, email: u.email || '', role: u.role, status: u.status };
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return fail(res, 405, 'Sirf POST chalega');
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  body = body || {};
  const action = L.cleanText(body.action, 50);

  const sql = L.db();
  if (!sql || !L.secret()) {
    return fail(res, 503, 'Backend abhi setup nahi hai. Admin: Vercel me DATABASE_URL aur AUTH_SECRET env vars lagao, Neon me schema.sql chalao.');
  }

  try {
    const maintenance = (await getSetting(sql, 'maintenance_mode')) === 'on';

    // ---------- PUBLIC ----------
    if (action === 'status') {
      const services = await listServices(sql);
      const pricing = await sql`SELECT service, official_fee_note, service_charge FROM pricing ORDER BY id`;
      const admins = await sql`SELECT COUNT(*)::int AS c FROM users WHERE role = 'super_admin'`;
      return ok(res, {
        maintenance, services, pricing,
        setup_needed: admins[0].c === 0,
        notice: await getSetting(sql, 'site_notice')
      });
    }

    if (action === 'services') {
      return ok(res, { services: await listServices(sql) });
    }

    // Payment config public hai: UPI ID payment lene ke liye dikhai hi jaati hai.
    // Gateway (YouPI) ki API key yahan kabhi nahi aati — wo api_keys me encrypted rehti hai.
    if (action === 'payment_config') {
      return ok(res, await paymentConfig(sql));
    }

    if (action === 'news_list') {
      // Public: sirf published, latest pehle. News table setup na ho to khaali list
      // (homepage toote nahi); admin ko admin_news_list par setup error dikhega.
      try {
        const rows = await sql`SELECT id, title, body, source_url, created_at, updated_at
          FROM news WHERE published = true ORDER BY created_at DESC, id DESC LIMIT 20`;
        return ok(res, { news: rows });
      } catch (e) {
        return ok(res, { news: [] });
      }
    }

    if (action === 'setup_admin') {
      const admins = await sql`SELECT COUNT(*)::int AS c FROM users WHERE role = 'super_admin'`;
      if (admins[0].c > 0) return fail(res, 403, 'Super Admin pehle se bana hai. Setup band hai.');
      const name = L.cleanText(body.name, 60), mobile = L.normalizeMobile(body.mobile);
      const email = L.cleanText(body.email, 120), pw = String(body.password || '');
      if (name.length < 2 || !L.validMobile(mobile)) return fail(res, 400, 'Sahi naam aur 10-digit mobile daalo');
      if (pw.length < 8) return fail(res, 400, 'Password kam se kam 8 akshar ka rakho');
      // Mobile pehle se register hai to wahi user Super Admin ban jaye
      const rows = await sql`INSERT INTO users (name, mobile, email, password_hash, role)
        VALUES (${name}, ${mobile}, ${email || null}, ${L.hashPassword(pw)}, 'super_admin')
        ON CONFLICT (mobile) DO UPDATE SET name = EXCLUDED.name,
          email = COALESCE(EXCLUDED.email, users.email),
          password_hash = EXCLUDED.password_hash,
          role = 'super_admin', status = 'active'
        RETURNING id, name, mobile, email, role, status`;
      await audit(sql, rows[0].id, 'setup_admin', 'Pehla Super Admin bana');
      return ok(res, { token: L.signToken(rows[0]), user: publicUser(rows[0]) });
    }

    if (action === 'register') {
      if (maintenance) return fail(res, 503, 'Website maintenance me hai, thodi der baad try karo');
      const name = L.cleanText(body.name, 60), mobile = L.normalizeMobile(body.mobile);
      const email = L.cleanText(body.email, 120), pw = String(body.password || '');
      // Role sirf customer (default) ya operator. Super Admin register se kabhi nahi banta.
      const roleRaw = L.cleanText(body.role, 30).toLowerCase();
      if (roleRaw === 'super_admin') return fail(res, 400, 'Super Admin register se nahi banta');
      const role = roleRaw === 'operator' ? 'operator' : 'customer';
      const status = role === 'operator' ? 'pending' : 'active';
      if (name.length < 2 || !L.validMobile(mobile)) return fail(res, 400, 'Sahi naam aur 10-digit mobile daalo');
      if (pw.length < 6) return fail(res, 400, 'Password kam se kam 6 akshar ka rakho');
      const exists = await sql`SELECT id FROM users WHERE mobile = ${mobile}`;
      if (exists.length) return fail(res, 409, 'Is mobile se account pehle se hai. Login karo.');
      const rows = await sql`INSERT INTO users (name, mobile, email, password_hash, role, status)
        VALUES (${name}, ${mobile}, ${email || null}, ${L.hashPassword(pw)}, ${role}, ${status})
        RETURNING id, name, mobile, email, role, status`;
      if (role === 'operator') {
        // Approval tak token nahi milta; Super Admin ko notification jata hai.
        await audit(sql, rows[0].id, 'operator_register', name + ' (' + mobile + ') approval pending');
        const admins = await sql`SELECT id FROM users WHERE role = 'super_admin' AND status = 'active'`;
        for (const a of admins) await notify(sql, a.id, 'Naya operator approval pending', name + ' • ' + mobile);
        return ok(res, {
          pending: true, user: publicUser(rows[0]),
          message: 'Operator approval pending hai, Super Admin approve karega'
        });
      }
      return ok(res, { token: L.signToken(rows[0]), user: publicUser(rows[0]) });
    }

    if (action === 'login') {
      const mobile = L.normalizeMobile(body.mobile), pw = String(body.password || '');
      const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
      const key = mobile + '|' + ip;
      if (L.loginBlocked(key)) return fail(res, 429, 'Bahut galat koshish. 5 minute baad try karo.');
      const rows = await sql`SELECT * FROM users WHERE mobile = ${mobile}`;
      if (!rows.length || !L.verifyPassword(pw, rows[0].password_hash)) {
        L.loginFailed(key);
        return fail(res, 401, 'Mobile ya password galat hai');
      }
      if (rows[0].status === 'pending')
        return fail(res, 403, 'Operator approval pending hai, Super Admin approve karega');
      if (rows[0].status === 'rejected')
        return fail(res, 403, 'Operator application reject ho gayi hai. Admin se sampark karo.');
      if (rows[0].status !== 'active') return fail(res, 403, 'Account band (suspended) hai. Admin se sampark karo.');
      if (maintenance && rows[0].role !== 'super_admin') return fail(res, 503, 'Website maintenance me hai');
      L.loginOk(key);
      return ok(res, { token: L.signToken(rows[0]), user: publicUser(rows[0]) });
    }

    if (action === 'assistance') {
      if (maintenance) return fail(res, 503, 'Website maintenance me hai, thodi der baad try karo');
      const name = L.cleanText(body.name, 60), mobile = L.normalizeMobile(body.mobile);
      const service = L.cleanText(body.service, 40), note = L.cleanText(body.note, 300);
      const docName = L.cleanText(body.doc_name, 120);
      if (name.length < 2 || !L.validMobile(mobile)) return fail(res, 400, 'Sahi naam aur 10-digit mobile daalo');
      if (L.containsSensitive(note)) return fail(res, 400, 'Note me PAN/Aadhaar number mat likho — hum ye kabhi nahi mangte');
      let svc;
      try {
        svc = await sql`SELECT slug, maintenance FROM services WHERE slug = ${service} AND active = true`;
      } catch (e) { // migration se pehle maintenance column nahi hota
        svc = await sql`SELECT slug FROM services WHERE slug = ${service} AND active = true`;
      }
      if (!svc.length) return fail(res, 400, 'Ye seva abhi uplabdh nahi hai');
      if (svc[0].maintenance) return fail(res, 503, 'Ye seva abhi maintenance me hai, thodi der baad try karo');
      const dup = await sql`SELECT ref FROM applications
        WHERE mobile = ${mobile} AND service = ${service}
          AND status NOT IN ('completed','rejected','cancelled')
          AND created_at > now() - interval '24 hours' LIMIT 1`;
      if (dup.length) return fail(res, 409, 'Isi mobile aur seva ka अनुरोध pehle se hai: ' + dup[0].ref + ' — use track karo.');
      const me = await currentUser(sql, req);
      let ref = L.makeRef();
      for (let i = 0; i < 5; i++) {
        const clash = await sql`SELECT id FROM applications WHERE ref = ${ref}`;
        if (!clash.length) break;
        ref = L.makeRef();
      }
      const rows = await sql`INSERT INTO applications (ref, customer_id, name, mobile, service, note, doc_name)
        VALUES (${ref}, ${me ? me.id : null}, ${name}, ${mobile}, ${service}, ${note}, ${docName})
        RETURNING id, ref, status, created_at`;
      await sql`INSERT INTO application_events (application_id, event, detail, actor_id)
        VALUES (${rows[0].id}, 'received', 'सहायता अनुरोध प्राप्त हुआ', ${me ? me.id : null})`;
      const admins = await sql`SELECT id FROM users WHERE role IN ('super_admin','operator') AND status = 'active'`;
      for (const a of admins) await notify(sql, a.id, 'Naya सहायता अनुरोध', ref + ' • ' + service);
      return ok(res, { ref: rows[0].ref, status: rows[0].status });
    }

    if (action === 'track') {
      const ref = L.cleanText(body.ref, 20).toUpperCase(), mobile = L.normalizeMobile(body.mobile);
      if (!ref || !L.validMobile(mobile)) return fail(res, 400, 'Application ID aur wahi mobile daalo jo अनुरोध me diya tha');
      const rows = await sql`SELECT id, ref, name, service, status, payment_status, created_at, updated_at
        FROM applications WHERE ref = ${ref} AND mobile = ${mobile}`;
      if (!rows.length) return fail(res, 404, 'Is ID aur mobile ka koi अनुरोध nahi mila');
      const events = await sql`SELECT event, detail, created_at FROM application_events
        WHERE application_id = ${rows[0].id} ORDER BY created_at`;
      return ok(res, { application: rows[0], events });
    }

    // Apna UPI system: customer UPI se payment karke UTR submit karta hai.
    // Login ho ya na ho chalega, lekin application ref + wahi mobile match zaroori hai.
    // Yahan application Paid NAHI hota — Super Admin verify kare tabhi Paid hoga.
    if (action === 'payment_submit') {
      const ref = L.cleanText(body.ref, 20).toUpperCase(), mobile = L.normalizeMobile(body.mobile);
      const amount = Number(body.amount);
      const utr = L.cleanText(body.utr, 40).toUpperCase().replace(/[\s-]/g, '');
      const note = L.cleanText(body.note, 200);
      if (!ref || !L.validMobile(mobile)) return fail(res, 400, 'Application ID aur wahi mobile daalo jo अनुरोध me diya tha');
      if (!Number.isInteger(amount) || amount <= 0 || amount > 100000)
        return fail(res, 400, 'Amount sahi rupees me daalo (1 se 100000 ke beech, poora number)');
      if (!/^[A-Z0-9]{6,30}$/.test(utr)) return fail(res, 400, 'UTR sahi daalo (6-30 akshar/ank, bina space)');
      if (L.containsSensitive(note)) return fail(res, 400, 'Note me PAN/Aadhaar number mat likho — hum ye kabhi nahi mangte');
      const apps = await sql`SELECT * FROM applications WHERE ref = ${ref} AND mobile = ${mobile}`;
      if (!apps.length) return fail(res, 404, 'Is ID aur mobile ka koi अनुरोध nahi mila — payment submit nahi hua');
      if (apps[0].payment_status === 'paid') return fail(res, 409, 'Is अनुरोध ka payment pehle se Paid hai');
      // Amount admin ke set service_charge se milna chahiye — kam/zyada rakam ka
      // UTR submit nahi hoga. Pricing row hi na ho (purana setup) to ye check chhod do.
      try {
        const price = await sql`SELECT service_charge FROM pricing WHERE service = ${apps[0].service}`;
        if (price.length) {
          const charge = Number(price[0].service_charge) || 0;
          if (charge <= 0) return fail(res, 400, 'Is seva ka koi service charge nahi hai — payment ki zaroorat nahi');
          if (amount !== charge)
            return fail(res, 400, 'Amount ₹' + charge + ' hona chahiye (is seva ka service charge). Sahi rakam ka UTR submit karo, ya madad ke liye ticket banao.');
        }
      } catch (e) { if (!/pricing|relation/i.test(String(e && e.message))) throw e; }
      const dup = await sql`SELECT id FROM payments WHERE utr = ${utr}`;
      if (dup.length) return fail(res, 409, 'Ye UTR pehle se submit hai. Dobara mat bhejo, verification ka intezaar karo.');
      const me = await currentUser(sql, req);
      let customerId = (me && (me.id === apps[0].customer_id || me.mobile === mobile)) ? me.id : apps[0].customer_id;
      if (!customerId) { // guest payment: usi mobile ka account ho to usse jod do (notification ke liye)
        const owner = await sql`SELECT id FROM users WHERE mobile = ${mobile}`;
        if (owner.length) customerId = owner[0].id;
      }
      const name = L.cleanText(body.name, 60) || apps[0].name;
      let rows;
      try {
        rows = await sql`INSERT INTO payments (application_id, ref, customer_id, name, mobile, amount, utr, status, note)
          VALUES (${apps[0].id}, ${ref}, ${customerId || null}, ${name}, ${mobile}, ${amount}, ${utr}, 'submitted', ${note})
          RETURNING id, ref, amount, utr, status, created_at`;
      } catch (e) {
        if (/duplicate|unique/i.test(String(e && e.message))) return fail(res, 409, 'Ye UTR pehle se submit hai.');
        throw e;
      }
      const admins = await sql`SELECT id FROM users WHERE role = 'super_admin' AND status = 'active'`;
      for (const a of admins) await notify(sql, a.id, 'Naya payment verification pending', ref + ' • ₹' + amount + ' • UTR ' + utr);
      return ok(res, {
        payment: withInvoice(rows[0]),
        message: 'Payment submit ho gaya. Super Admin verify karega, tabhi Paid dikhega.'
      });
    }


    // ---------- PAN RECOVERY (assisted; automatic lookup Integration Pending) ----------
    if (action === 'recovery_create') {
      if (maintenance) return fail(res, 503, 'Website maintenance me hai, thodi der baad try karo');
      const name = L.cleanText(body.name, 60), mobile = L.normalizeMobile(body.mobile);
      const type = L.cleanText(body.service_type, 30), message = L.cleanText(body.message, 500);
      if (name.length < 2 || !L.validMobile(mobile)) return fail(res, 400, 'Sahi naam aur 10-digit mobile daalo');
      if (!RECOVERY_TYPES.includes(type)) return fail(res, 400, 'Seva type chuno');
      if (body.consent !== true) return fail(res, 400, 'Consent tick karna zaroori hai — data sirf sahayata ke liye use hoga');
      if (L.containsSensitive(message)) return fail(res, 400, 'Sandesh me PAN/Aadhaar number mat likho — hum ye kabhi nahi mangte');
      await ensureRecoveryTable(sql);
      // Duplicate rok: same mobile + type pending ho to wahi purani ID batao
      const dup = await sql`SELECT ref, status FROM pan_recovery_requests
        WHERE mobile = ${mobile} AND service_type = ${type}
          AND status NOT IN ('completed','rejected') ORDER BY created_at DESC LIMIT 1`;
      if (dup.length) return ok(res, { ref: dup[0].ref, status: dup[0].status, duplicate: true,
        message: 'Isi mobile aur seva ki request pehle se hai: ' + dup[0].ref + ' — use track karo, nayi request nahi bani.' });
      // Rate limit: ek mobile 24 ghante me 5, ek IP 1 ghante me 10
      const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
      const ipHash = ip ? require('crypto').createHash('sha256').update(ip).digest('hex').slice(0, 32) : '';
      const byMobile = await sql`SELECT COUNT(*)::int AS c FROM pan_recovery_requests
        WHERE mobile = ${mobile} AND created_at > now() - interval '24 hours'`;
      if (byMobile[0].c >= 5) return fail(res, 429, 'Is mobile se bahut request ho gayi hain. Kal dobara try karo ya purani ID track karo.');
      if (ipHash) {
        const byIp = await sql`SELECT COUNT(*)::int AS c FROM pan_recovery_requests
          WHERE ip_hash = ${ipHash} AND created_at > now() - interval '1 hour'`;
        if (byIp[0].c >= 10) return fail(res, 429, 'Bahut zyada request. Thodi der baad try karo.');
      }
      const me = await currentUser(sql, req);
      let ref = makeRecoveryRef();
      for (let i = 0; i < 5; i++) {
        const clash = await sql`SELECT id FROM pan_recovery_requests WHERE ref = ${ref}`;
        if (!clash.length) break;
        ref = makeRecoveryRef();
      }
      const rows = await sql`INSERT INTO pan_recovery_requests
          (ref, customer_id, name, mobile, service_type, message, ip_hash)
        VALUES (${ref}, ${me ? me.id : null}, ${name}, ${mobile}, ${type}, ${message}, ${ipHash})
        RETURNING ref, status, created_at`;
      await audit(sql, me ? me.id : null, 'recovery_create', ref + ' • ' + type);
      const admins = await sql`SELECT id FROM users WHERE role = 'super_admin' AND status = 'active'`;
      for (const a of admins) await notify(sql, a.id, 'Nayi PAN Recovery request', ref + ' • ' + type);
      return ok(res, { ref: rows[0].ref, status: rows[0].status,
        message: 'Request mil gayi. Request ID sambhal kar rakho — isi ID aur mobile se status dikhega.' });
    }

    if (action === 'recovery_track') {
      const ref = L.cleanText(body.ref, 20).toUpperCase(), mobile = L.normalizeMobile(body.mobile);
      if (!ref || !L.validMobile(mobile)) return fail(res, 400, 'Request ID (PR-...) aur wahi mobile daalo jo request me diya tha');
      await ensureRecoveryTable(sql);
      const rows = await sql`SELECT ref, name, service_type, status, admin_note, created_at, updated_at
        FROM pan_recovery_requests WHERE ref = ${ref} AND mobile = ${mobile}`;
      if (!rows.length) return fail(res, 404, 'Is ID aur mobile ki koi recovery request nahi mili');
      return ok(res, { request: rows[0] });
    }

    if (action === 'ticket_create') {
      const name = L.cleanText(body.name, 60), mobile = L.normalizeMobile(body.mobile);
      const subject = L.cleanText(body.subject, 120), message = L.cleanText(body.message, 1000);
      if (name.length < 2 || !L.validMobile(mobile) || subject.length < 3 || message.length < 5)
        return fail(res, 400, 'Naam, mobile, vishay aur sandesh sahi se bharo');
      if (L.containsSensitive(message)) return fail(res, 400, 'Sandesh me PAN/Aadhaar number mat likho');
      const me = await currentUser(sql, req);
      const rows = await sql`INSERT INTO support_tickets (customer_id, name, mobile, subject, message)
        VALUES (${me ? me.id : null}, ${name}, ${mobile}, ${subject}, ${message}) RETURNING id`;
      return ok(res, { ticket_id: rows[0].id });
    }

    // ---------- LOGIN ZAROORI ----------
    const me = await currentUser(sql, req);
    if (!me) return fail(res, 401, 'Pehle login karo');

    if (action === 'me') return ok(res, { user: publicUser(me) });

    if (action === 'my_applications') {
      const rows = await sql`SELECT id, ref, service, status, payment_status, created_at, updated_at
        FROM applications WHERE customer_id = ${me.id} OR mobile = ${me.mobile} ORDER BY created_at DESC`;
      const notes = await sql`SELECT id, title, body, is_read, created_at FROM notifications
        WHERE user_id = ${me.id} ORDER BY created_at DESC LIMIT 30`;
      return ok(res, { applications: rows, notifications: notes });
    }

    if (action === 'my_tickets') {
      const rows = await sql`SELECT id, subject, message, reply, status, created_at FROM support_tickets
        WHERE customer_id = ${me.id} OR mobile = ${me.mobile} ORDER BY created_at DESC`;
      return ok(res, { tickets: rows });
    }

    if (action === 'my_payments') {
      const rows = await sql`SELECT id, application_id, ref, name, mobile, amount, utr, status, note, created_at, verified_at
        FROM payments WHERE customer_id = ${me.id} OR mobile = ${me.mobile}
        ORDER BY created_at DESC LIMIT 100`;
      return ok(res, { payments: rows.map(withInvoice) });
    }

    // Refund request: sirf apne Paid payment par, ek samay par ek khuli request.
    // Paisa wapas bhejna admin haath se karega (UPI par), yahan sirf request दर्ज hoti hai.
    if (action === 'refund_request_create') {
      const paymentId = parseInt(body.payment_id, 10);
      const ref = L.cleanText(body.ref, 20).toUpperCase();
      const reason = L.cleanText(body.reason, 500);
      if (reason.length < 5) return fail(res, 400, 'Refund ka kaaran likho (kam se kam 5 akshar)');
      if (L.containsSensitive(reason)) return fail(res, 400, 'Kaaran me PAN/Aadhaar number mat likho — hum ye kabhi nahi mangte');
      const pays = paymentId
        ? await sql`SELECT * FROM payments WHERE id = ${paymentId}
            AND (customer_id = ${me.id} OR mobile = ${me.mobile})`
        : await sql`SELECT * FROM payments WHERE ref = ${ref} AND status = 'paid'
            AND (customer_id = ${me.id} OR mobile = ${me.mobile})
            ORDER BY created_at DESC LIMIT 1`;
      if (!pays.length) return fail(res, 404, 'Aapka ye payment nahi mila');
      const pay = pays[0];
      if (pay.status !== 'paid')
        return fail(res, 409, 'Refund request sirf Paid (verified) payment par ho sakti hai');
      let rows;
      try {
        const open = await sql`SELECT id FROM refund_requests
          WHERE payment_id = ${pay.id} AND status IN ('requested','approved')`;
        if (open.length) return fail(res, 409, 'Is payment ki refund request pehle se khuli hai');
        rows = await sql`INSERT INTO refund_requests
            (payment_id, application_id, ref, customer_id, name, mobile, amount, reason)
          VALUES (${pay.id}, ${pay.application_id}, ${pay.ref}, ${me.id}, ${me.name},
            ${me.mobile}, ${pay.amount}, ${reason})
          RETURNING id, payment_id, ref, amount, reason, status, created_at`;
      } catch (e) {
        if (/refund_requests|relation/i.test(String(e && e.message)))
          return fail(res, 503, 'Refund setup abhi baaki hai. Admin: Neon me refund_requests wala SQL chalao (README dekho).');
        throw e;
      }
      const admins = await sql`SELECT id FROM users WHERE role = 'super_admin' AND status = 'active'`;
      for (const a of admins) await notify(sql, a.id, 'Nayi refund request', pay.ref + ' • ₹' + pay.amount);
      await audit(sql, me.id, 'refund_request', pay.ref + ' ₹' + pay.amount);
      return ok(res, { refund: rows[0], message: 'Refund request mil gayi. Super Admin jaanch karke jawab dega.' });
    }

    if (action === 'my_refund_requests') {
      try {
        const rows = await sql`SELECT id, payment_id, ref, amount, reason, status, admin_note,
            created_at, decided_at
          FROM refund_requests WHERE customer_id = ${me.id} OR mobile = ${me.mobile}
          ORDER BY created_at DESC LIMIT 50`;
        return ok(res, { refunds: rows });
      } catch (e) { // table setup se pehle dashboard toote nahi
        return ok(res, { refunds: [], setup_needed: true });
      }
    }

    // ---------- OPERATOR ----------
    if (action === 'op_list' || action === 'op_status') {
      if (me.role !== 'operator' && me.role !== 'super_admin') return fail(res, 403, 'Ye sirf operator ke liye hai');
      if (action === 'op_list') {
        const rows = me.role === 'super_admin'
          ? await sql`SELECT a.*, u.name AS operator_name FROM applications a
              LEFT JOIN users u ON u.id = a.assigned_operator ORDER BY a.created_at DESC LIMIT 200`
          : await sql`SELECT a.*, u.name AS operator_name FROM applications a
              LEFT JOIN users u ON u.id = a.assigned_operator
              WHERE a.assigned_operator = ${me.id} OR a.assigned_operator IS NULL
              ORDER BY a.created_at DESC LIMIT 200`;
        return ok(res, { applications: rows });
      }
      const id = parseInt(body.id, 10), status = L.cleanText(body.status, 30);
      if (!id || !STATUSES.includes(status)) return fail(res, 400, 'Sahi application aur status chuno');
      const app = await sql`SELECT * FROM applications WHERE id = ${id}`;
      if (!app.length) return fail(res, 404, 'Application nahi mila');
      if (me.role === 'operator' && app[0].assigned_operator && app[0].assigned_operator !== me.id)
        return fail(res, 403, 'Ye application dusre operator ko diya gaya hai');
      await sql`UPDATE applications SET status = ${status}, updated_at = now(),
        assigned_operator = COALESCE(assigned_operator, ${me.id}) WHERE id = ${id}`;
      await sql`INSERT INTO application_events (application_id, event, detail, actor_id)
        VALUES (${id}, ${status}, ${L.cleanText(body.detail, 200)}, ${me.id})`;
      await notify(sql, app[0].customer_id, 'Application status badla', app[0].ref + ' → ' + status);
      await audit(sql, me.id, 'op_status', app[0].ref + ' → ' + status);
      return ok(res, {});
    }

    // ---------- SUPER ADMIN ----------
    if (action.startsWith('admin_')) {
      if (me.role !== 'super_admin') return fail(res, 403, 'Ye sirf Super Admin ke liye hai');

      if (action === 'admin_overview') {
        const c = async (q) => (await q)[0].c;
        const data = {
          customers: await c(sql`SELECT COUNT(*)::int AS c FROM users WHERE role = 'customer'`),
          operators: await c(sql`SELECT COUNT(*)::int AS c FROM users WHERE role = 'operator'`),
          applications: await c(sql`SELECT COUNT(*)::int AS c FROM applications`),
          today: await c(sql`SELECT COUNT(*)::int AS c FROM applications WHERE created_at::date = CURRENT_DATE`),
          pending: await c(sql`SELECT COUNT(*)::int AS c FROM applications WHERE status IN ('received','documents_pending','under_review')`),
          completed: await c(sql`SELECT COUNT(*)::int AS c FROM applications WHERE status = 'completed'`),
          open_tickets: await c(sql`SELECT COUNT(*)::int AS c FROM support_tickets WHERE status = 'open'`),
          paid: await c(sql`SELECT COUNT(*)::int AS c FROM applications WHERE payment_status = 'paid'`),
          pending_operators: await c(sql`SELECT COUNT(*)::int AS c FROM users WHERE role = 'operator' AND status = 'pending'`),
          maintenance
        };
        try { // payments table migration se pehle na ho to overview toote nahi
          data.submitted_payments = await c(sql`SELECT COUNT(*)::int AS c FROM payments WHERE status = 'submitted'`);
        } catch (e) { data.submitted_payments = 0; }
        try { // recovery table pehli request par banti hai; na ho to overview toote nahi
          data.pending_recovery = await c(sql`SELECT COUNT(*)::int AS c FROM pan_recovery_requests WHERE status NOT IN ('completed','rejected')`);
        } catch (e) { data.pending_recovery = 0; }
        try { // refund_requests migration se pehle na ho to overview toote nahi
          data.pending_refunds = await c(sql`SELECT COUNT(*)::int AS c FROM refund_requests WHERE status = 'requested'`);
        } catch (e) { data.pending_refunds = 0; }
        const byService = await sql`SELECT service, COUNT(*)::int AS c FROM applications GROUP BY service ORDER BY c DESC`;
        const byStatus = await sql`SELECT status, COUNT(*)::int AS c FROM applications GROUP BY status`;
        return ok(res, { overview: data, by_service: byService, by_status: byStatus });
      }

      if (action === 'admin_customers' || action === 'admin_operators') {
        const role = action === 'admin_customers' ? 'customer' : 'operator';
        const rows = await sql`SELECT id, name, mobile, email, role, status, created_at FROM users
          WHERE role = ${role} ORDER BY created_at DESC LIMIT 300`;
        return ok(res, { users: rows });
      }

      if (action === 'admin_pending_operators') {
        const rows = await sql`SELECT id, name, mobile, email, role, status, created_at FROM users
          WHERE role = 'operator' AND status = 'pending' ORDER BY created_at ASC LIMIT 300`;
        return ok(res, { operators: rows });
      }

      if (action === 'admin_operator_decide') {
        const id = parseInt(body.id, 10), decision = L.cleanText(body.decision, 20).toLowerCase();
        if (!id || !['approve', 'reject'].includes(decision))
          return fail(res, 400, 'Operator chuno aur decision approve ya reject bhejo');
        const target = await sql`SELECT * FROM users WHERE id = ${id} AND role = 'operator'`;
        if (!target.length) return fail(res, 404, 'Operator nahi mila');
        if (target[0].status !== 'pending')
          return fail(res, 409, 'Ye operator pending nahi hai (status: ' + target[0].status + ')');
        const newStatus = decision === 'approve' ? 'active' : 'rejected';
        const rows = await sql`UPDATE users SET status = ${newStatus}
          WHERE id = ${id} AND role = 'operator' AND status = 'pending'
          RETURNING id, name, mobile, email, role, status`;
        if (!rows.length) return fail(res, 409, 'Ye operator pending nahi hai');
        await audit(sql, me.id, 'operator_decide',
          target[0].name + ' (' + target[0].mobile + ') → ' + decision + ' (' + newStatus + ')');
        await notify(sql, id, decision === 'approve' ? 'Operator account approve ho gaya' : 'Operator application reject ho gayi',
          decision === 'approve' ? 'Ab aap login kar sakte hain.' : 'Admin se sampark karo.');
        return ok(res, { user: publicUser(rows[0]) });
      }

      if (action === 'admin_user_status') {
        const id = parseInt(body.id, 10), status = body.status === 'suspended' ? 'suspended' : 'active';
        if (!id || id === me.id) return fail(res, 400, 'Apna account band nahi kar sakte');
        await sql`UPDATE users SET status = ${status} WHERE id = ${id} AND role != 'super_admin'`;
        await audit(sql, me.id, 'user_status', 'user ' + id + ' → ' + status);
        return ok(res, {});
      }

      if (action === 'admin_operator_create') {
        const name = L.cleanText(body.name, 60), mobile = L.normalizeMobile(body.mobile);
        const email = L.cleanText(body.email, 120), pw = String(body.password || '');
        if (name.length < 2 || !L.validMobile(mobile) || pw.length < 6)
          return fail(res, 400, 'Naam, 10-digit mobile aur 6+ akshar password daalo');
        const exists = await sql`SELECT id FROM users WHERE mobile = ${mobile}`;
        if (exists.length) return fail(res, 409, 'Is mobile se account pehle se hai');
        const rows = await sql`INSERT INTO users (name, mobile, email, password_hash, role)
          VALUES (${name}, ${mobile}, ${email || null}, ${L.hashPassword(pw)}, 'operator')
          RETURNING id, name, mobile, email, role, status`;
        await audit(sql, me.id, 'operator_create', name + ' (' + mobile + ')');
        return ok(res, { user: publicUser(rows[0]) });
      }

      if (action === 'admin_applications') {
        const status = L.cleanText(body.status, 30), service = L.cleanText(body.service, 40);
        const q = '%' + L.cleanText(body.q, 60) + '%';
        const rows = await sql`SELECT a.*, u.name AS operator_name FROM applications a
          LEFT JOIN users u ON u.id = a.assigned_operator
          WHERE (${status} = '' OR a.status = ${status})
            AND (${service} = '' OR a.service = ${service})
            AND (a.ref ILIKE ${q} OR a.name ILIKE ${q} OR a.mobile ILIKE ${q})
          ORDER BY a.created_at DESC LIMIT 300`;
        return ok(res, { applications: rows });
      }

      if (action === 'admin_app_update') {
        const id = parseInt(body.id, 10);
        if (!id) return fail(res, 400, 'Application chuno');
        const app = await sql`SELECT * FROM applications WHERE id = ${id}`;
        if (!app.length) return fail(res, 404, 'Application nahi mila');
        const status = STATUSES.includes(body.status) ? body.status : app[0].status;
        const pay = PAY_STATUSES.includes(body.payment_status) ? body.payment_status : app[0].payment_status;
        const operatorId = body.assigned_operator === '' || body.assigned_operator == null
          ? app[0].assigned_operator : parseInt(body.assigned_operator, 10);
        await sql`UPDATE applications SET status = ${status}, payment_status = ${pay},
          assigned_operator = ${operatorId}, updated_at = now() WHERE id = ${id}`;
        if (status !== app[0].status) {
          await sql`INSERT INTO application_events (application_id, event, detail, actor_id)
            VALUES (${id}, ${status}, ${L.cleanText(body.detail, 200)}, ${me.id})`;
          await notify(sql, app[0].customer_id, 'Application status badla', app[0].ref + ' → ' + status);
        }
        await audit(sql, me.id, 'app_update', app[0].ref + ' status=' + status + ' pay=' + pay + ' op=' + (operatorId || '-'));
        return ok(res, {});
      }


      if (action === 'admin_recovery_list') {
        await ensureRecoveryTable(sql);
        const status = L.cleanText(body.status, 30);
        const q = '%' + L.cleanText(body.q, 60) + '%';
        const rows = await sql`SELECT id, ref, name, mobile, service_type, message, status, admin_note, created_at, updated_at
          FROM pan_recovery_requests
          WHERE (${status} = '' OR status = ${status})
            AND (ref ILIKE ${q} OR name ILIKE ${q} OR mobile ILIKE ${q})
          ORDER BY created_at DESC LIMIT 300`;
        const counts = await sql`SELECT status, COUNT(*)::int AS c FROM pan_recovery_requests GROUP BY status`;
        return ok(res, { requests: rows, counts });
      }

      if (action === 'admin_recovery_update') {
        await ensureRecoveryTable(sql);
        const id = parseInt(body.id, 10);
        if (!id) return fail(res, 400, 'Request chuno');
        const cur = await sql`SELECT * FROM pan_recovery_requests WHERE id = ${id}`;
        if (!cur.length) return fail(res, 404, 'Recovery request nahi mili');
        const status = RECOVERY_STATUSES.includes(body.status) ? body.status : cur[0].status;
        const note = L.cleanText(body.admin_note, 500);
        if (L.containsSensitive(note)) return fail(res, 400, 'Note me PAN/Aadhaar number mat likho');
        await sql`UPDATE pan_recovery_requests SET status = ${status}, admin_note = ${note}, updated_at = now() WHERE id = ${id}`;
        await audit(sql, me.id, 'recovery_update', cur[0].ref + ' ' + cur[0].status + ' → ' + status);
        if (status !== cur[0].status)
          await notify(sql, cur[0].customer_id, 'PAN Recovery status badla', cur[0].ref + ' → ' + status);
        return ok(res, {});
      }

      if (action === 'admin_services') {
        return ok(res, { services: await sql`SELECT * FROM services ORDER BY id` });
      }
      if (action === 'admin_service_toggle') {
        const slug = L.cleanText(body.slug, 40);
        await sql`UPDATE services SET active = NOT active WHERE slug = ${slug}`;
        await audit(sql, me.id, 'service_toggle', slug);
        return ok(res, { services: await sql`SELECT * FROM services ORDER BY id` });
      }

      // Service Control: active/category/provider/maintenance/pricing ek saath.
      // Jo field bheja hi nahi, wo purana hi rehta hai.
      if (action === 'admin_service_update') {
        const slug = L.cleanText(body.slug, 40);
        if (!slug) return fail(res, 400, 'Service slug bhejo');
        const found = await sql`SELECT * FROM services WHERE slug = ${slug}`;
        if (!found.length) return fail(res, 404, 'Service nahi mili');
        const cur = found[0];
        const active = body.active === undefined ? cur.active : parseBool(body.active);
        const maintenanceSvc = body.maintenance === undefined ? !!cur.maintenance : parseBool(body.maintenance);
        if (active === undefined || maintenanceSvc === undefined)
          return fail(res, 400, 'active/maintenance true ya false bhejo');
        const category = body.category === undefined
          ? (cur.category || 'application') : L.cleanText(body.category, 40).toLowerCase();
        if (!/^[a-z0-9_-]{1,40}$/.test(category)) return fail(res, 400, 'Category sahi bhejo (chhote akshar, ank, - ya _)');
        const provider = body.provider === undefined ? (cur.provider || 'native') : L.cleanText(body.provider, 30).toLowerCase();
        if (!SERVICE_PROVIDERS.includes(provider))
          return fail(res, 400, 'Provider sirf native, official_link ya api_pending ho sakta hai');
        let charge = null;
        if (body.service_charge !== undefined) {
          charge = Number(body.service_charge);
          if (!Number.isInteger(charge) || charge < 0 || charge > 100000)
            return fail(res, 400, 'Service charge sahi rupees me bhejo (0 se 100000, poora number)');
        }
        await sql`UPDATE services SET active = ${active}, category = ${category},
          provider = ${provider}, maintenance = ${maintenanceSvc} WHERE slug = ${slug}`;
        if (charge !== null && body.official_fee_note !== undefined) {
          const note = L.cleanText(body.official_fee_note, 200);
          await sql`INSERT INTO pricing (service, official_fee_note, service_charge)
            VALUES (${slug}, ${note}, ${charge})
            ON CONFLICT (service) DO UPDATE SET service_charge = ${charge}, official_fee_note = ${note}`;
        } else if (charge !== null) {
          await sql`INSERT INTO pricing (service, service_charge) VALUES (${slug}, ${charge})
            ON CONFLICT (service) DO UPDATE SET service_charge = ${charge}`;
        } else if (body.official_fee_note !== undefined) {
          const note = L.cleanText(body.official_fee_note, 200);
          await sql`INSERT INTO pricing (service, official_fee_note) VALUES (${slug}, ${note})
            ON CONFLICT (service) DO UPDATE SET official_fee_note = ${note}`;
        }
        await audit(sql, me.id, 'service_update',
          slug + ' active=' + active + ' category=' + category + ' provider=' + provider +
          ' maintenance=' + maintenanceSvc + (charge === null ? '' : ' charge=₹' + charge));
        return ok(res, {
          services: await sql`SELECT * FROM services ORDER BY id`,
          pricing: await sql`SELECT * FROM pricing ORDER BY id`
        });
      }

      if (action === 'admin_pricing') {
        return ok(res, { pricing: await sql`SELECT * FROM pricing ORDER BY id` });
      }
      if (action === 'admin_pricing_update') {
        const service = L.cleanText(body.service, 40);
        const charge = Math.max(0, parseInt(body.service_charge, 10) || 0);
        const note = L.cleanText(body.official_fee_note, 200);
        await sql`UPDATE pricing SET service_charge = ${charge}, official_fee_note = ${note} WHERE service = ${service}`;
        await audit(sql, me.id, 'pricing_update', service + ' charge=₹' + charge);
        return ok(res, { pricing: await sql`SELECT * FROM pricing ORDER BY id` });
      }

      // ---- Payment (apna UPI + YouPI gateway config) ----
      // YouPI API key yahan nahi aati: wo api_keys me provider 'youpi' se encrypted rehti hai.
      // Card detail kabhi nahi li jati; Paid sirf Super Admin verify se hota hai.
      if (action === 'admin_payment_settings') {
        const upiId = L.cleanText(body.upi_id, 80);
        const upiName = L.cleanText(body.upi_name, 80);
        const gatewayUrl = L.cleanText(body.gateway_url, 500);
        const gatewayEnabled = parseBool(body.gateway_enabled);
        if (gatewayEnabled === undefined) return fail(res, 400, 'gateway_enabled true ya false bhejo');
        if (upiId && !/^[A-Za-z0-9._-]{2,}@[A-Za-z]{2,}[A-Za-z0-9.-]*$/.test(upiId))
          return fail(res, 400, 'UPI ID sahi bhejo (jaise naam@okhdfcbank)');
        if (gatewayUrl) {
          let parsed = null;
          try { parsed = new URL(gatewayUrl); } catch (e) { parsed = null; }
          if (!parsed || parsed.protocol !== 'https:' || !parsed.hostname.includes('.'))
            return fail(res, 400, 'Gateway URL sirf sahi https link rakho');
        }
        if (gatewayEnabled && !gatewayUrl)
          return fail(res, 400, 'Gateway on karne se pehle gateway_url daalo');
        await setSetting(sql, 'upi_id', upiId);
        await setSetting(sql, 'upi_name', upiName);
        await setSetting(sql, 'gateway_url', gatewayUrl);
        await setSetting(sql, 'gateway_enabled', gatewayEnabled ? 'on' : 'off');
        await audit(sql, me.id, 'payment_settings',
          'upi_id=' + (upiId || '-') + ' gateway=' + (gatewayEnabled ? 'on' : 'off') +
          (gatewayUrl ? ' url=' + gatewayUrl : ''));
        return ok(res, await paymentConfig(sql));
      }

      if (action === 'admin_payments') {
        const status = L.cleanText(body.status, 20).toLowerCase();
        if (status && !PAYMENT_RECORD_STATUSES.includes(status))
          return fail(res, 400, 'Status filter sirf submitted, paid ya rejected ho sakta hai');
        const rows = await sql`SELECT p.*, a.service AS application_service,
            a.status AS application_status, a.payment_status AS application_payment_status
          FROM payments p LEFT JOIN applications a ON a.id = p.application_id
          WHERE (${status} = '' OR p.status = ${status})
          ORDER BY p.created_at DESC LIMIT 300`;
        const countRows = await sql`SELECT status, COUNT(*)::int AS c FROM payments GROUP BY status`;
        const counts = { submitted: 0, paid: 0, rejected: 0 };
        for (const r of countRows) if (counts[r.status] !== undefined) counts[r.status] = r.c;
        return ok(res, { payments: rows.map(withInvoice), counts });
      }

      if (action === 'admin_payment_verify') {
        const id = parseInt(body.id, 10), decision = L.cleanText(body.decision, 20).toLowerCase();
        if (!id || !['paid', 'rejected'].includes(decision))
          return fail(res, 400, 'Payment chuno aur decision paid ya rejected bhejo');
        const found = await sql`SELECT * FROM payments WHERE id = ${id}`;
        if (!found.length) return fail(res, 404, 'Payment nahi mila');
        if (found[0].status !== 'submitted')
          return fail(res, 409, 'Ye payment pehle se ' + found[0].status + ' hai');
        const rows = await sql`UPDATE payments SET status = ${decision},
            verified_by = ${me.id}, verified_at = now()
          WHERE id = ${id} AND status = 'submitted' RETURNING *`;
        if (!rows.length) return fail(res, 409, 'Ye payment pehle se decide ho chuka hai');
        const pay = rows[0];
        if (decision === 'paid' && pay.application_id) {
          await sql`UPDATE applications SET payment_status = 'paid', updated_at = now()
            WHERE id = ${pay.application_id}`;
          await sql`INSERT INTO application_events (application_id, event, detail, actor_id)
            VALUES (${pay.application_id}, 'payment_paid', ${'Payment confirm ho gaya • ₹' + pay.amount}, ${me.id})`;
        } else if (decision === 'rejected' && pay.application_id) {
          // Application payment_status 'pending' hi rehta hai, taaki sahi UTR se dobara submit ho sake.
          await sql`INSERT INTO application_events (application_id, event, detail, actor_id)
            VALUES (${pay.application_id}, 'payment_rejected', 'Payment verify nahi hua — sahi UTR ke saath dobara submit karo', ${me.id})`;
        }
        let notifyUserId = pay.customer_id;
        if (!notifyUserId) { // purani guest payment: mobile se account dhoondho
          const owner = await sql`SELECT id FROM users WHERE mobile = ${pay.mobile}`;
          if (owner.length) notifyUserId = owner[0].id;
        }
        await notify(sql, notifyUserId,
          decision === 'paid' ? 'Payment confirm ho gaya' : 'Payment verify nahi hua',
          pay.ref + ' • ₹' + pay.amount + (decision === 'paid' ? ' • Paid' : ' • sahi UTR ke saath dobara submit karo'));
        await audit(sql, me.id, 'payment_verify',
          '#' + id + ' ' + pay.ref + ' ₹' + pay.amount + ' UTR ' + pay.utr + ' → ' + decision);
        return ok(res, { payment: pay });
      }

      if (action === 'admin_tickets') {
        return ok(res, { tickets: await sql`SELECT * FROM support_tickets ORDER BY created_at DESC LIMIT 200` });
      }
      if (action === 'admin_ticket_reply') {
        const id = parseInt(body.id, 10), reply = L.cleanText(body.reply, 1000);
        const status = body.status === 'closed' ? 'closed' : 'replied';
        if (!id) return fail(res, 400, 'Ticket chuno');
        await sql`UPDATE support_tickets SET reply = ${reply}, status = ${status}, updated_at = now() WHERE id = ${id}`;
        await audit(sql, me.id, 'ticket_reply', 'ticket ' + id + ' → ' + status);
        return ok(res, {});
      }

      if (action === 'admin_notifications') {
        const rows = await sql`SELECT n.*, u.name AS user_name FROM notifications n
          LEFT JOIN users u ON u.id = n.user_id ORDER BY n.created_at DESC LIMIT 100`;
        return ok(res, { notifications: rows });
      }

      if (action === 'admin_audit') {
        const rows = await sql`SELECT a.*, u.name AS actor_name FROM audit_logs a
          LEFT JOIN users u ON u.id = a.actor_id ORDER BY a.created_at DESC LIMIT 200`;
        return ok(res, { audit: rows });
      }

      if (action === 'admin_settings') {
        return ok(res, { settings: await sql`SELECT key, value FROM settings ORDER BY key` });
      }
      if (action === 'admin_setting_set') {
        const key = L.cleanText(body.key, 50), value = L.cleanText(body.value, 300);
        if (!['maintenance_mode', 'site_notice'].includes(key)) return fail(res, 400, 'Ye setting badli nahi ja sakti');
        await sql`INSERT INTO settings (key, value) VALUES (${key}, ${value})
          ON CONFLICT (key) DO UPDATE SET value = ${value}`;
        await audit(sql, me.id, 'setting_set', key + '=' + value);
        return ok(res, {});
      }

      // ---- News & Updates: sirf Super Admin (upar role check ho chuka hai) ----
      if (action === 'admin_news_list') {
        const rows = await sql`SELECT id, title, body, source_url, published, created_at, updated_at
          FROM news ORDER BY created_at DESC, id DESC`;
        return ok(res, { news: rows });
      }
      if (action === 'admin_news_save') {
        const id = parseInt(body.id, 10) || null;
        const title = L.cleanText(body.title, 200);
        const newsBody = L.cleanText(body.body, 2000);
        const sourceUrl = L.cleanText(body.source_url, 500);
        const published = !(body.published === false || body.published === 'false' || body.published === 0);
        if (title.length < 3 || newsBody.length < 5)
          return fail(res, 400, 'News ka title aur body sahi se bharo');
        if (L.containsSensitive(title + ' ' + newsBody))
          return fail(res, 400, 'News me PAN/Aadhaar number mat likho — hum ye kabhi nahi mangte');
        if (sourceUrl) {
          let parsed = null;
          try { parsed = new URL(sourceUrl); } catch (e) { parsed = null; }
          if (!parsed || (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || !parsed.hostname.includes('.'))
            return fail(res, 400, 'Source URL sirf sahi http/https link rakho');
        }
        const dup = id
          ? await sql`SELECT id FROM news WHERE title = ${title} AND id <> ${id}`
          : await sql`SELECT id FROM news WHERE title = ${title}`;
        if (dup.length) return fail(res, 409, 'Isi title ki news pehle se hai');
        let rows;
        if (id) {
          rows = await sql`UPDATE news SET title = ${title}, body = ${newsBody},
            source_url = ${sourceUrl}, published = ${published}, updated_at = now()
            WHERE id = ${id}
            RETURNING id, title, body, source_url, published, created_at, updated_at`;
          if (!rows.length) return fail(res, 404, 'News nahi mili');
        } else {
          rows = await sql`INSERT INTO news (title, body, source_url, published)
            VALUES (${title}, ${newsBody}, ${sourceUrl}, ${published})
            RETURNING id, title, body, source_url, published, created_at, updated_at`;
        }
        await audit(sql, me.id, 'news_save', (id ? 'update #' + id + ' ' : 'nayi ') + title);
        return ok(res, { item: rows[0] });
      }
      if (action === 'admin_news_delete') {
        const id = parseInt(body.id, 10);
        if (!id) return fail(res, 400, 'News chuno');
        const rows = await sql`DELETE FROM news WHERE id = ${id} RETURNING id, title`;
        if (!rows.length) return fail(res, 404, 'News nahi mili');
        await audit(sql, me.id, 'news_delete', '#' + id + ' ' + rows[0].title);
        return ok(res, {});
      }

      // ---- Refund requests: list + decide (paisa admin haath se UPI par bhejega) ----
      if (action === 'admin_refund_requests') {
        const status = L.cleanText(body.status, 20).toLowerCase();
        if (status && !REFUND_STATUSES.includes(status))
          return fail(res, 400, 'Status filter sirf requested, approved, rejected ya refunded ho sakta hai');
        try {
          const rows = await sql`SELECT r.*, p.utr AS payment_utr, p.status AS payment_status
            FROM refund_requests r LEFT JOIN payments p ON p.id = r.payment_id
            WHERE (${status} = '' OR r.status = ${status})
            ORDER BY r.created_at DESC LIMIT 300`;
          const countRows = await sql`SELECT status, COUNT(*)::int AS c FROM refund_requests GROUP BY status`;
          const counts = { requested: 0, approved: 0, rejected: 0, refunded: 0 };
          for (const r of countRows) if (counts[r.status] !== undefined) counts[r.status] = r.c;
          return ok(res, { refunds: rows, counts });
        } catch (e) {
          if (/refund_requests|relation/i.test(String(e && e.message)))
            return fail(res, 503, 'Refund setup abhi baaki hai. Neon me refund_requests wala SQL chalao (README dekho).');
          throw e;
        }
      }
      if (action === 'admin_refund_decide') {
        const id = parseInt(body.id, 10);
        const decision = L.cleanText(body.decision, 20).toLowerCase();
        const note = L.cleanText(body.admin_note, 300);
        if (!id || !['approved', 'rejected', 'refunded'].includes(decision))
          return fail(res, 400, 'Refund request chuno aur decision approved, rejected ya refunded bhejo');
        let found;
        try { found = await sql`SELECT * FROM refund_requests WHERE id = ${id}`; }
        catch (e) {
          if (/refund_requests|relation/i.test(String(e && e.message)))
            return fail(res, 503, 'Refund setup abhi baaki hai. Neon me refund_requests wala SQL chalao (README dekho).');
          throw e;
        }
        if (!found.length) return fail(res, 404, 'Refund request nahi mili');
        if (['rejected', 'refunded'].includes(found[0].status))
          return fail(res, 409, 'Ye refund request pehle se ' + found[0].status + ' hai');
        const rows = await sql`UPDATE refund_requests SET status = ${decision},
            admin_note = ${note}, decided_by = ${me.id}, decided_at = now(), updated_at = now()
          WHERE id = ${id} AND status IN ('requested','approved') RETURNING *`;
        if (!rows.length) return fail(res, 409, 'Ye refund request pehle se decide ho chuki hai');
        const refund = rows[0];
        if (decision === 'refunded' && refund.application_id) {
          await sql`UPDATE applications SET payment_status = 'refunded', updated_at = now()
            WHERE id = ${refund.application_id}`;
          await sql`INSERT INTO application_events (application_id, event, detail, actor_id)
            VALUES (${refund.application_id}, 'payment_refunded',
              ${'Service charge refund ho gaya • ₹' + refund.amount}, ${me.id})`;
        }
        await notify(sql, refund.customer_id, 'Refund request ka jawab',
          refund.ref + ' • ₹' + refund.amount + ' • ' + decision + (note ? ' • ' + note : ''));
        await audit(sql, me.id, 'refund_decide', '#' + id + ' ' + refund.ref + ' ₹' + refund.amount + ' → ' + decision);
        return ok(res, { refund });
      }

      // ---- Provider / Architecture status: key hai ya nahi, key kabhi bahar nahi ----
      // api_keys se sirf maujudgi dekhi jaati hai; decrypted key sirf server memory
      // me providerStatus ko jaati hai aur jawab me sirf Pending/Configured aata hai.
      if (action === 'admin_provider_status') {
        const keyRows = await sql`SELECT provider, key_encrypted FROM api_keys
          WHERE provider IN ('utiitsl', 'protean', 'youpi')`;
        const configs = { utiitsl: null, protean: null };
        let youpiKey = false;
        for (const r of keyRows) {
          let plain = '';
          try { plain = L.decryptText(r.key_encrypted) || ''; } catch (e) { plain = ''; }
          if (!plain) continue;
          if (r.provider === 'youpi') youpiKey = true;
          else configs[r.provider] = { apiKey: plain };
        }
        const labels = { utiitsl: 'UTIITSL', protean: 'Protean' };
        const providers = providerStatus(configs).map(p => ({
          provider: p.provider,
          label: labels[p.provider] || p.provider,
          status: p.status === 'configured' ? 'Configured' : 'Pending',
          configured: p.status === 'configured',
          implementation: 'Pending — authorized API key/permission aur official documentation chahiye'
        }));
        const conf = await paymentConfig(sql);
        const panSevaPayActive = !!String(conf.upi_id || '').trim();
        const youpiConfigured = !!(conf.gateway_enabled && conf.gateway_url) || youpiKey;
        const architecture = [
          { part: 'Native PAN Tools', status: 'Active', note: 'Fee calculator, document checker, eligibility, form assistant, PAN format, AO code, centers' },
          { part: 'Application Wizard', status: 'Active', note: 'Assistance request form + tracking ID' },
          { part: 'Internal Backend (api/index.js)', status: 'Active', note: 'Vercel Serverless Function' },
          { part: 'PostgreSQL (Neon)', status: 'Active', note: 'Database jawab de raha hai' },
          { part: 'Application Tracking', status: 'Active', note: 'Tracking ID + mobile se timeline' },
          { part: 'PAN Seva Pay (UPI checkout)', status: panSevaPayActive ? 'Active' : 'Pending',
            note: panSevaPayActive ? 'UPI ID set hai — QR/deep-link checkout + UTR verification'
              : 'Payment Manager me UPI ID lagao, tab Active hoga' },
          { part: 'Authorized Provider Adapter (UTIITSL/Protean)', status: 'Pending',
            note: 'integrations/pan-providers taiyaar hai; authorized key/permission + official documentation baaki' },
          { part: 'YouPI Gateway (optional adapter)', status: youpiConfigured ? 'Optional / Configured' : 'Optional / Pending',
            note: 'gateway_url set ho to checkout me option dikhta hai; Paid phir bhi admin verify se' }
        ];
        return ok(res, { providers, architecture,
          youpi: { status: youpiConfigured ? 'Configured' : 'Pending', configured: youpiConfigured } });
      }

      // ---- API Keys: sirf Super Admin, encrypted store, masked list ----
      if (action === 'admin_apikeys') {
        const rows = await sql`SELECT k.provider, k.key_encrypted, k.updated_at, u.name AS updated_by_name
          FROM api_keys k LEFT JOIN users u ON u.id = k.updated_by ORDER BY k.provider`;
        return ok(res, {
          keys: rows.map(r => ({
            provider: r.provider, masked: L.maskKey(L.decryptText(r.key_encrypted)),
            updated_at: r.updated_at, updated_by: r.updated_by_name || ''
          }))
        });
      }
      if (action === 'admin_apikey_set') {
        const provider = L.cleanText(body.provider, 60).toLowerCase().replace(/[^a-z0-9_-]/g, '');
        const key = String(body.key || '').trim();
        if (!provider || key.length < 8) return fail(res, 400, 'Provider naam aur sahi API key daalo');
        await sql`INSERT INTO api_keys (provider, key_encrypted, updated_by, updated_at)
          VALUES (${provider}, ${L.encryptText(key)}, ${me.id}, now())
          ON CONFLICT (provider) DO UPDATE SET key_encrypted = ${L.encryptText(key)},
            updated_by = ${me.id}, updated_at = now()`;
        await audit(sql, me.id, 'apikey_set', provider + ' key ' + L.maskKey(key));
        return ok(res, {});
      }
      if (action === 'admin_apikey_delete') {
        const provider = L.cleanText(body.provider, 60);
        await sql`DELETE FROM api_keys WHERE provider = ${provider}`;
        await audit(sql, me.id, 'apikey_delete', provider);
        return ok(res, {});
      }

      if (action === 'admin_search') {
        const q = '%' + L.cleanText(body.q, 60) + '%';
        const apps = await sql`SELECT ref, name, mobile, service, status FROM applications
          WHERE ref ILIKE ${q} OR name ILIKE ${q} OR mobile ILIKE ${q} ORDER BY created_at DESC LIMIT 20`;
        const users = await sql`SELECT name, mobile, role, status FROM users
          WHERE name ILIKE ${q} OR mobile ILIKE ${q} ORDER BY created_at DESC LIMIT 20`;
        return ok(res, { applications: apps, users });
      }

      if (action === 'admin_report_csv') {
        const rows = await sql`SELECT ref, name, mobile, service, status, payment_status, created_at
          FROM applications ORDER BY created_at DESC LIMIT 1000`;
        const escCsv = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
        const lines = ['ref,name,mobile_masked,service,status,payment_status,created_at'];
        for (const r of rows) {
          lines.push([r.ref, r.name, '******' + String(r.mobile).slice(-4), r.service, r.status,
            r.payment_status, new Date(r.created_at).toISOString()].map(escCsv).join(','));
        }
        await audit(sql, me.id, 'report_csv', rows.length + ' rows');
        return ok(res, { csv: lines.join('\n') });
      }
    }

    return fail(res, 400, 'Galat action');
  } catch (e) {
    return fail(res, 500, 'Server error. Database setup check karo (schema.sql chala hai?).');
  }
};
