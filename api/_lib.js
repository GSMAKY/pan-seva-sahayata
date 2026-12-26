// PAN Seva Sahayata — shared backend helpers (Vercel Serverless + Neon)
// Secrets sirf environment variables se aate hain: DATABASE_URL, AUTH_SECRET.
const crypto = require('crypto');

let _sql = null;
function db() {
  if (_sql) return _sql;
  if (!process.env.DATABASE_URL) return null;
  try {
    const { neon } = require('@neondatabase/serverless');
    _sql = neon(process.env.DATABASE_URL);
    return _sql;
  } catch (e) {
    return null;
  }
}

function secret() {
  return process.env.AUTH_SECRET || '';
}

// ---- Password (scrypt) ----
function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(pw), salt, 64).toString('hex');
  return salt + ':' + hash;
}
function verifyPassword(pw, stored) {
  try {
    const [salt, hash] = String(stored || '').split(':');
    if (!salt || !hash) return false;
    const test = crypto.scryptSync(String(pw), salt, 64);
    return crypto.timingSafeEqual(test, Buffer.from(hash, 'hex'));
  } catch (e) { return false; }
}

// ---- HMAC token (7 din) ----
function b64url(buf) {
  return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function signToken(user) {
  const payload = b64url(JSON.stringify({
    uid: user.id, role: user.role, name: user.name,
    exp: Math.floor(Date.now() / 1000) + 7 * 24 * 3600
  }));
  const sig = b64url(crypto.createHmac('sha256', secret()).update(payload).digest());
  return payload + '.' + sig;
}
function verifyToken(token) {
  try {
    if (!token || !secret()) return null;
    const [payload, sig] = String(token).split('.');
    if (!payload || !sig) return null;
    const expect = b64url(crypto.createHmac('sha256', secret()).update(payload).digest());
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expect))) return null;
    const data = JSON.parse(Buffer.from(payload.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString());
    if (!data.exp || data.exp < Math.floor(Date.now() / 1000)) return null;
    return data;
  } catch (e) { return null; }
}

// ---- API key encryption (AES-256-GCM, AUTH_SECRET se derived key) ----
function encKey() {
  return crypto.createHash('sha256').update('pan-seva-api-keys:' + secret()).digest();
}
function encryptText(plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', encKey(), iv);
  const enc = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  return iv.toString('base64') + ':' + cipher.getAuthTag().toString('base64') + ':' + enc.toString('base64');
}
function decryptText(stored) {
  try {
    const [iv, tag, data] = String(stored).split(':');
    const decipher = crypto.createDecipheriv('aes-256-gcm', encKey(), Buffer.from(iv, 'base64'));
    decipher.setAuthTag(Buffer.from(tag, 'base64'));
    return Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString('utf8');
  } catch (e) { return ''; }
}
function maskKey(plain) {
  const s = String(plain || '');
  return s.length <= 4 ? '****' : '****' + s.slice(-4);
}

// ---- Validation ----
const MOBILE_RE = /^[6-9]\d{9}$/;
// +91 / 91 / 0 prefix aur spaces-dash ke saath aaya number bhi wahi 10-digit
// mobile mana jaye, taaki setup/login/register me ek hi account mile.
function normalizeMobile(v) {
  let d = String(v == null ? '' : v).replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return d;
}
function validMobile(m) { return MOBILE_RE.test(normalizeMobile(m)); }
function cleanText(v, max) { return String(v == null ? '' : v).trim().slice(0, max || 300); }
// Note/message me PAN ya Aadhaar jaisa number likha ho to rok do
function containsSensitive(v) {
  const s = String(v || '').replace(/[\s-]/g, '');
  return /[A-Za-z]{5}\d{4}[A-Za-z]/.test(s) || /\b\d{12}\b/.test(s);
}

// ---- Login rate limit (memory, best-effort) ----
const loginAttempts = new Map();
function loginBlocked(key) {
  const rec = loginAttempts.get(key);
  return !!(rec && rec.until > Date.now());
}
function loginFailed(key) {
  const rec = loginAttempts.get(key) || { count: 0, until: 0 };
  rec.count += 1;
  if (rec.count >= 5) { rec.until = Date.now() + 5 * 60 * 1000; rec.count = 0; }
  loginAttempts.set(key, rec);
}
function loginOk(key) { loginAttempts.delete(key); }

function makeRef() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) out += chars[crypto.randomInt(chars.length)];
  return 'PAN-' + out;
}

module.exports = {
  db, secret, hashPassword, verifyPassword, signToken, verifyToken,
  encryptText, decryptText, maskKey, validMobile, normalizeMobile, cleanText, containsSensitive,
  loginBlocked, loginFailed, loginOk, makeRef
};
