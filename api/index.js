// PAN Seva Sahayata — ek hi serverless API endpoint: POST /api  { action, ... }
// Auth: Authorization: Bearer <token>. Secrets sirf env vars me (DATABASE_URL, AUTH_SECRET).
// Niyam: PAN/Aadhaar number ya OTP kabhi store nahi hota. Queries hamesha parameterized.
const L = require('./_lib');

const STATUSES = ['received', 'documents_pending', 'under_review', 'submitted', 'completed', 'rejected', 'cancelled'];
const PAY_STATUSES = ['pending', 'paid', 'failed', 'refunded'];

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
async function currentUser(sql, req) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const data = L.verifyToken(token);
  if (!data) return null;
  const rows = await sql`SELECT id, name, mobile, email, role, status FROM users WHERE id = ${data.uid}`;
  if (!rows.length || rows[0].status !== 'active') return null;
  return rows[0];
}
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
      const services = await sql`SELECT slug, name, active FROM services ORDER BY id`;
      const pricing = await sql`SELECT service, official_fee_note, service_charge FROM pricing ORDER BY id`;
      const admins = await sql`SELECT COUNT(*)::int AS c FROM users WHERE role = 'super_admin'`;
      return ok(res, {
        maintenance, services, pricing,
        setup_needed: admins[0].c === 0,
        notice: await getSetting(sql, 'site_notice')
      });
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
      const name = L.cleanText(body.name, 60), mobile = L.cleanText(body.mobile, 10);
      const email = L.cleanText(body.email, 120), pw = String(body.password || '');
      if (name.length < 2 || !L.validMobile(mobile)) return fail(res, 400, 'Sahi naam aur 10-digit mobile daalo');
      if (pw.length < 8) return fail(res, 400, 'Password kam se kam 8 akshar ka rakho');
      const rows = await sql`INSERT INTO users (name, mobile, email, password_hash, role)
        VALUES (${name}, ${mobile}, ${email || null}, ${L.hashPassword(pw)}, 'super_admin')
        RETURNING id, name, mobile, email, role, status`;
      await audit(sql, rows[0].id, 'setup_admin', 'Pehla Super Admin bana');
      return ok(res, { token: L.signToken(rows[0]), user: publicUser(rows[0]) });
    }

    if (action === 'register') {
      if (maintenance) return fail(res, 503, 'Website maintenance me hai, thodi der baad try karo');
      const name = L.cleanText(body.name, 60), mobile = L.cleanText(body.mobile, 10);
      const email = L.cleanText(body.email, 120), pw = String(body.password || '');
      if (name.length < 2 || !L.validMobile(mobile)) return fail(res, 400, 'Sahi naam aur 10-digit mobile daalo');
      if (pw.length < 6) return fail(res, 400, 'Password kam se kam 6 akshar ka rakho');
      const exists = await sql`SELECT id FROM users WHERE mobile = ${mobile}`;
      if (exists.length) return fail(res, 409, 'Is mobile se account pehle se hai. Login karo.');
      const rows = await sql`INSERT INTO users (name, mobile, email, password_hash, role)
        VALUES (${name}, ${mobile}, ${email || null}, ${L.hashPassword(pw)}, 'customer')
        RETURNING id, name, mobile, email, role, status`;
      return ok(res, { token: L.signToken(rows[0]), user: publicUser(rows[0]) });
    }

    if (action === 'login') {
      const mobile = L.cleanText(body.mobile, 10), pw = String(body.password || '');
      const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
      const key = mobile + '|' + ip;
      if (L.loginBlocked(key)) return fail(res, 429, 'Bahut galat koshish. 5 minute baad try karo.');
      const rows = await sql`SELECT * FROM users WHERE mobile = ${mobile}`;
      if (!rows.length || !L.verifyPassword(pw, rows[0].password_hash)) {
        L.loginFailed(key);
        return fail(res, 401, 'Mobile ya password galat hai');
      }
      if (rows[0].status !== 'active') return fail(res, 403, 'Account band (suspended) hai. Admin se sampark karo.');
      if (maintenance && rows[0].role !== 'super_admin') return fail(res, 503, 'Website maintenance me hai');
      L.loginOk(key);
      return ok(res, { token: L.signToken(rows[0]), user: publicUser(rows[0]) });
    }

    if (action === 'assistance') {
      if (maintenance) return fail(res, 503, 'Website maintenance me hai, thodi der baad try karo');
      const name = L.cleanText(body.name, 60), mobile = L.cleanText(body.mobile, 10);
      const service = L.cleanText(body.service, 40), note = L.cleanText(body.note, 300);
      const docName = L.cleanText(body.doc_name, 120);
      if (name.length < 2 || !L.validMobile(mobile)) return fail(res, 400, 'Sahi naam aur 10-digit mobile daalo');
      if (L.containsSensitive(note)) return fail(res, 400, 'Note me PAN/Aadhaar number mat likho — hum ye kabhi nahi mangte');
      const svc = await sql`SELECT slug FROM services WHERE slug = ${service} AND active = true`;
      if (!svc.length) return fail(res, 400, 'Ye seva abhi uplabdh nahi hai');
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
      const ref = L.cleanText(body.ref, 20).toUpperCase(), mobile = L.cleanText(body.mobile, 10);
      if (!ref || !L.validMobile(mobile)) return fail(res, 400, 'Application ID aur wahi mobile daalo jo अनुरोध me diya tha');
      const rows = await sql`SELECT id, ref, name, service, status, payment_status, created_at, updated_at
        FROM applications WHERE ref = ${ref} AND mobile = ${mobile}`;
      if (!rows.length) return fail(res, 404, 'Is ID aur mobile ka koi अनुरोध nahi mila');
      const events = await sql`SELECT event, detail, created_at FROM application_events
        WHERE application_id = ${rows[0].id} ORDER BY created_at`;
      return ok(res, { application: rows[0], events });
    }

    if (action === 'ticket_create') {
      const name = L.cleanText(body.name, 60), mobile = L.cleanText(body.mobile, 10);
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
          maintenance
        };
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

      if (action === 'admin_user_status') {
        const id = parseInt(body.id, 10), status = body.status === 'suspended' ? 'suspended' : 'active';
        if (!id || id === me.id) return fail(res, 400, 'Apna account band nahi kar sakte');
        await sql`UPDATE users SET status = ${status} WHERE id = ${id} AND role != 'super_admin'`;
        await audit(sql, me.id, 'user_status', 'user ' + id + ' → ' + status);
        return ok(res, {});
      }

      if (action === 'admin_operator_create') {
        const name = L.cleanText(body.name, 60), mobile = L.cleanText(body.mobile, 10);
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

      if (action === 'admin_services') {
        return ok(res, { services: await sql`SELECT * FROM services ORDER BY id` });
      }
      if (action === 'admin_service_toggle') {
        const slug = L.cleanText(body.slug, 40);
        await sql`UPDATE services SET active = NOT active WHERE slug = ${slug}`;
        await audit(sql, me.id, 'service_toggle', slug);
        return ok(res, { services: await sql`SELECT * FROM services ORDER BY id` });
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
