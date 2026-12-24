"use strict";
/* PAN Seva Sahayata — Real working portal. Backend: /api (Vercel Serverless + Neon).
   PAN/Aadhaar number ya OTP kabhi nahi manga jata. */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
function esc(v) {
  return String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.classList.remove("hidden");
  setTimeout(() => t.classList.add("hidden"), 3600);
}
const STATUS_LABEL = {
  received: "अनुरोध प्राप्त", documents_pending: "दस्तावेज़ प्रतीक्षित", under_review: "जाँच जारी",
  submitted: "अधिकृत पोर्टल पर जमा (सहायता)", completed: "पूर्ण", rejected: "अस्वीकृत", cancelled: "रद्द"
};
const STATUS_LIST = Object.keys(STATUS_LABEL);
function statusBadge(st) {
  const cls = st === "completed" ? "done" : (st === "rejected" || st === "cancelled" ? "rejected" : (st === "received" ? "pending" : ""));
  return '<span class="status ' + cls + '">' + esc(STATUS_LABEL[st] || st) + "</span>";
}
function fmtDate(v) {
  try { return new Date(v).toLocaleString("hi-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }); }
  catch (e) { return String(v || ""); }
}
function maskMobile(m) { return "******" + String(m || "").slice(-4); }

const SERVICES = [
  { id: "new-pan", icon: "🆕", title: "नया PAN Card", en: "New PAN Application",
    desc: "पहली बार PAN बनवाने में सहायता — सही फॉर्म (Form 93/94/95/96) और दस्तावेज़ मार्गदर्शन।",
    docs: ["पहचान प्रमाण (Aadhaar/Voter ID/Passport आदि)", "पता प्रमाण", "जन्मतिथि प्रमाण (10वीं मार्कशीट/जन्म प्रमाण पत्र आदि)", "फोटो व हस्ताक्षर"],
    steps: ["सहायता अनुरोध भेजें", "हम दस्तावेज़ जाँचकर सही फॉर्म बताएंगे", "आधिकारिक पोर्टल (Protean/UTIITSL) पर आवेदन", "Acknowledgement नंबर से status देखें", "e-PAN email पर / कार्ड डाक से"] },
  { id: "correction", icon: "✏️", title: "PAN Correction", en: "Name / DOB / Address Correction",
    desc: "नाम, जन्मतिथि, पता, पिता का नाम, फोटो या हस्ताक्षर में सुधार (CR-01 / CR-02)।",
    docs: ["मौजूदा PAN की जानकारी (नंबर हमें न दें)", "सुधार का प्रमाण दस्तावेज़", "पहचान व पता प्रमाण", "फोटो व हस्ताक्षर"],
    steps: ["सहायता अनुरोध भेजें", "सुधार के अनुसार प्रमाण तय करें", "आधिकारिक पोर्टल पर CR-01/CR-02 आवेदन", "Acknowledgement से status देखें", "सुधरा हुआ कार्ड/e-PAN प्राप्त करें"] },
  { id: "reprint", icon: "🖨️", title: "PAN Reprint", en: "Reprint / Duplicate Card",
    desc: "खोया या खराब हुआ कार्ड दोबारा मँगवाने में सहायता — बिना जानकारी बदले।",
    docs: ["PAN विवरण (नंबर हमें न दें)", "पहचान प्रमाण", "वर्तमान पता प्रमाण"],
    steps: ["सहायता अनुरोध भेजें", "जिस एजेंसी से PAN बना था, वही पोर्टल चुनें", "आधिकारिक पोर्टल पर reprint आवेदन", "Status देखें", "कार्ड डाक से प्राप्त करें"] },
  { id: "epan", icon: "⚡", title: "e-PAN सहायता", en: "Instant e-PAN Help",
    desc: "Aadhaar से मुफ़्त Instant e-PAN की प्रक्रिया समझाएँ — OTP आप स्वयं आधिकारिक पोर्टल पर डालेंगे।",
    docs: ["Aadhaar (नंबर हमें न दें)", "Aadhaar से जुड़ा मोबाइल", "DigiLocker पहुँच (जन्मतिथि प्रमाण के लिए)"],
    steps: ["incometax.gov.in पर Instant e-PAN खोलें", "Get New e-PAN चुनें", "Aadhaar व OTP स्वयं आधिकारिक पोर्टल पर डालें", "e-PAN PDF डाउनलोड करें"] },
  { id: "status", icon: "🔍", title: "PAN Status", en: "Application Status Help",
    desc: "आवेदन की असली स्थिति acknowledgement नंबर से आधिकारिक पोर्टल पर देखने में मार्गदर्शन।",
    docs: ["Acknowledgement / Reference नंबर (आधिकारिक पोर्टल पर स्वयं डालें)"],
    steps: ["जिस पोर्टल पर आवेदन किया, वही खोलें", "Status/Track विकल्प चुनें", "Acknowledgement नंबर डालकर स्थिति देखें"] },
  { id: "pan-aadhaar", icon: "🔗", title: "PAN-Aadhaar Link", en: "PAN-Aadhaar Linking Info",
    desc: "PAN-Aadhaar link की स्थिति और प्रक्रिया की जानकारी — link केवल आधिकारिक पोर्टल पर होता है।",
    docs: ["PAN व Aadhaar (नंबर हमें न दें)", "Aadhaar से जुड़ा मोबाइल"],
    steps: ["incometax.gov.in पर Link Aadhaar Status देखें", "Link न हो तो आधिकारिक प्रक्रिया अपनाएँ", "लागू शुल्क/नियम पोर्टल पर ही देखें"] }
];
const FAQS = [
  ["क्या यह सरकारी वेबसाइट है?", "नहीं। यह स्वतंत्र सहायता वेबसाइट है। PAN केवल Income Tax Department की अधिकृत एजेंसियों — Protean और UTIITSL — तथा e-Filing पोर्टल (Instant e-PAN) से बनता है।"],
  ["क्या आप मेरा PAN नंबर या OTP माँगेंगे?", "कभी नहीं। PAN नंबर, Aadhaar नंबर या OTP किसी को न दें। OTP हमेशा आप स्वयं आधिकारिक पोर्टल पर डालेंगे।"],
  ["नया PAN किस फॉर्म से बनेगा?", "1 अप्रैल 2026 से: भारतीय नागरिक Form 93, भारतीय संस्था Form 94, विदेशी Individual Form 95, विदेशी संस्था Form 96। Correction के लिए CR-01 (Individual) / CR-02 (Non-Individual)। अंतिम पुष्टि आधिकारिक पोर्टल पर करें।"],
  ["फीस कितनी लगेगी?", "आधिकारिक फीस अधिकृत पोर्टल पर आवेदन के समय दिखती है और बदल सकती है, इसलिए हम यहाँ कोई रकम नहीं लिखते। Instant e-PAN मुफ़्त है। हमारा सेवा शुल्क सरकारी फीस से अलग और पहले से स्पष्ट होगा — Fee Calculator देखें।"],
  ["आवेदन की असली स्थिति कहाँ देखें?", "जिस पोर्टल पर आवेदन किया था (Protean/UTIITSL), वहाँ acknowledgement नंबर से। इस वेबसाइट की tracking हमारी आंतरिक सहायता-स्थिति है।"],
  ["दस्तावेज़ अपलोड सुरक्षित है?", "अभी केवल फ़ाइल का नाम रखा जाता है, असली फ़ाइल अपलोड नहीं होती। सुरक्षित private storage जुड़ने पर ही दस्तावेज़ लिए जाएँगे, सहमति के साथ।"]
];

/* ---------- API ---------- */
let TOKEN = "";
try { TOKEN = localStorage.getItem("panSevaToken") || ""; } catch (e) {}
let ME = null;
let SITE = { services: [], pricing: [], maintenance: false, setup_needed: false, notice: "" };
async function api(action, data) {
  const res = await fetch("/api", {
    method: "POST",
    headers: Object.assign({ "Content-Type": "application/json" }, TOKEN ? { Authorization: "Bearer " + TOKEN } : {}),
    body: JSON.stringify(Object.assign({ action }, data || {}))
  });
  let out = {};
  try { out = await res.json(); } catch (e) {}
  if (!out.ok) throw new Error(out.error || "Server error, dobara try karo");
  return out;
}
function setSession(token, user) {
  TOKEN = token || ""; ME = user || null;
  try { token ? localStorage.setItem("panSevaToken", token) : localStorage.removeItem("panSevaToken"); } catch (e) {}
  $("#accountLink").textContent = ME ? ("👤 " + ME.name.split(" ")[0]) : "Login / My Account";
}
function serviceTitle(id) { const s = SERVICES.find(x => x.id === id); return s ? s.title : id; }
function pricingOf(id) { return SITE.pricing.find(p => p.service === id) || { official_fee_note: "आधिकारिक पोर्टल पर वर्तमान फीस देखें", service_charge: 0 }; }
function isActiveService(id) {
  const s = SITE.services.find(x => x.slug === id);
  return s ? !!s.active : true;
}

/* ---------- Services / Fees / Calculator ---------- */
function renderServices() {
  $("#serviceGrid").innerHTML = SERVICES.map(s => {
    const off = !isActiveService(s.id);
    return '<article class="service-card"><div class="service-icon">' + s.icon + "</div><h3>" + esc(s.title) +
      "</h3><p>" + esc(s.desc) + "</p>" + (off ? '<span class="status rejected">अभी बंद है</span> ' : "") +
      '<a class="btn ghost small" href="#service/' + esc(s.id) + '">विवरण देखें</a> ' +
      (off ? "" : '<a class="btn primary small" href="#apply" data-apply="' + esc(s.id) + '">सहायता लें</a>') + "</article>";
  }).join("");
  $("#feeTable").innerHTML = SERVICES.map(s => {
    const p = pricingOf(s.id);
    return "<tr><td><b>" + esc(s.title) + "</b></td><td>" + esc(p.official_fee_note) + "</td><td>" +
      (p.service_charge > 0 ? "₹" + esc(p.service_charge) : "मुफ़्त / तय नहीं") +
      "</td><td>आधिकारिक फीस (पोर्टल पर) + " + (p.service_charge > 0 ? "₹" + esc(p.service_charge) : "₹0") + "</td></tr>";
  }).join("");
  $("#serviceSelect").innerHTML = SERVICES.filter(s => isActiveService(s.id)).map(s =>
    '<option value="' + esc(s.id) + '">' + esc(s.title) + " — " + esc(s.en) + "</option>").join("");
  $("#calcService").innerHTML = SERVICES.map(s =>
    '<option value="' + esc(s.id) + '">' + esc(s.title) + "</option>").join("");
  renderCalc(); applyServiceNote();
}
function renderCalc() {
  const id = $("#calcService").value || "new-pan";
  const p = pricingOf(id);
  $("#calcResult").innerHTML =
    "<div><span>आधिकारिक फीस</span><b>" + esc(p.official_fee_note) + "</b></div>" +
    "<div><span>हमारा सेवा शुल्क</span><b>" + (p.service_charge > 0 ? "₹" + esc(p.service_charge) : "₹0 (मुफ़्त)") + "</b></div>" +
    "<div class='calc-total'><span>कुल</span><b>आधिकारिक फीस + " + (p.service_charge > 0 ? "₹" + esc(p.service_charge) : "₹0") + "</b></div>";
}
function applyServiceNote() {
  const s = SERVICES.find(x => x.id === $("#serviceSelect").value);
  $("#applyServiceNote").textContent = s ? s.desc : "";
}
function showService(id) {
  const s = SERVICES.find(x => x.id === id); if (!s) return;
  const p = pricingOf(id);
  const box = $("#serviceDetail");
  box.innerHTML = "<h2>" + s.icon + " " + esc(s.title) + " <small>" + esc(s.en) + "</small></h2><p>" + esc(s.desc) + "</p>" +
    '<div class="grid three"><article class="card"><h3>📄 ज़रूरी दस्तावेज़</h3><ul>' +
    s.docs.map(d => "<li>" + esc(d) + "</li>").join("") + "</ul></article>" +
    '<article class="card"><h3>🪜 प्रक्रिया</h3><ol>' + s.steps.map(d => "<li>" + esc(d) + "</li>").join("") + "</ol></article>" +
    '<article class="card"><h3>🧾 फीस</h3><p>आधिकारिक फीस: <b>' + esc(p.official_fee_note) + "</b><br>सेवा शुल्क: <b>" +
    (p.service_charge > 0 ? "₹" + esc(p.service_charge) : "₹0 (मुफ़्त)") + "</b></p>" +
    (isActiveService(id) ? '<a class="btn primary small" href="#apply" data-apply="' + esc(s.id) + '">सहायता अनुरोध भेजें</a>' : '<span class="status rejected">ये सेवा अभी बंद है</span>') +
    "</article></div>";
  box.classList.remove("hidden");
  box.scrollIntoView({ behavior: "smooth" });
}
function renderFaq() {
  $("#faqList").innerHTML = FAQS.map(f =>
    "<details><summary>" + esc(f[0]) + "</summary><p>" + esc(f[1]) + "</p></details>").join("");
}

/* ---------- Multi-step assistance form ---------- */
function gotoStep(n) {
  $$("#applyForm .step").forEach(f => f.classList.toggle("hidden", f.dataset.step !== String(n)));
  $$("#applyForm .step-dot").forEach(d => d.classList.toggle("active", Number(d.dataset.dot) <= n));
  if (n === 3) {
    const f = $("#applyForm");
    const doc = f.doc.files && f.doc.files[0] ? f.doc.files[0].name : "—";
    $("#applySummary").innerHTML =
      "<b>सेवा:</b> " + esc(serviceTitle(f.service.value)) + "<br><b>नाम:</b> " + esc(f.name.value) +
      "<br><b>मोबाइल:</b> " + esc(maskMobile(f.mobile.value)) +
      "<br><b>नोट:</b> " + esc(f.note.value || "—") + "<br><b>दस्तावेज़ फ़ाइल नाम:</b> " + esc(doc);
  }
}
function validApplyStep(n) {
  const f = $("#applyForm"), msg = $("#applyMsg");
  msg.textContent = ""; msg.className = "msg";
  if (n === 2) {
    if (!f.service.value) { msg.textContent = "सेवा चुनें"; msg.className = "msg err"; return false; }
  }
  if (n === 3) {
    if (f.name.value.trim().length < 2) { msg.textContent = "पूरा नाम लिखें"; msg.className = "msg err"; return false; }
    if (!/^[6-9]\d{9}$/.test(f.mobile.value.trim())) { msg.textContent = "10 अंकों का सही मोबाइल नंबर लिखें"; msg.className = "msg err"; return false; }
    if (/[A-Za-z]{5}\d{4}[A-Za-z]/.test(f.note.value.replace(/[\s-]/g, "")) || /\d{12}/.test(f.note.value.replace(/[\s-]/g, ""))) {
      msg.textContent = "नोट में PAN/Aadhaar नंबर न लिखें — हम ये कभी नहीं माँगते"; msg.className = "msg err"; return false;
    }
  }
  return true;
}
async function submitApply(ev) {
  ev.preventDefault();
  const f = $("#applyForm"), msg = $("#applyMsg");
  if (!f.consent.checked) { msg.textContent = "सहमति आवश्यक है"; msg.className = "msg err"; return; }
  msg.textContent = "भेजा जा रहा है…"; msg.className = "msg";
  try {
    const out = await api("assistance", {
      name: f.name.value.trim(), mobile: f.mobile.value.trim(), service: f.service.value,
      note: f.note.value.trim(), doc_name: f.doc.files && f.doc.files[0] ? f.doc.files[0].name : ""
    });
    msg.innerHTML = "✅ अनुरोध मिल गया! आपकी Application ID: <b>" + esc(out.ref) + "</b> — इसे नोट कर लें, ट्रैकिंग में काम आएगी।";
    msg.className = "msg ok";
    toast("अनुरोध भेजा गया: " + out.ref);
    f.reset(); gotoStep(1);
  } catch (e) { msg.textContent = "❌ " + e.message; msg.className = "msg err"; }
}

/* ---------- Tracking ---------- */
async function submitTrack(ev) {
  ev.preventDefault();
  const f = $("#trackForm"), box = $("#trackResult");
  box.innerHTML = "<p class='muted'>देखा जा रहा है…</p>";
  try {
    const out = await api("track", { ref: f.trackId.value.trim(), mobile: f.trackMobile.value.trim() });
    const a = out.application;
    box.innerHTML = '<div class="card" style="margin-top:16px"><h3>' + esc(a.ref) + " — " + esc(serviceTitle(a.service)) +
      "</h3><p>नाम: <b>" + esc(a.name) + "</b> • स्थिति: " + statusBadge(a.status) +
      " • भुगतान: <b>" + esc(a.payment_status) + "</b><br>अनुरोध: " + esc(fmtDate(a.created_at)) + "</p>" +
      '<ol class="timeline">' + out.events.map(e =>
        '<li class="done"><span><b>' + esc(STATUS_LABEL[e.event] || e.event) + "</b>" +
        (e.detail ? " — " + esc(e.detail) : "") + "<br><small>" + esc(fmtDate(e.created_at)) + "</small></span></li>").join("") +
      "</ol><p class='muted'>यह आंतरिक सहायता-स्थिति है। असली सरकारी status आधिकारिक पोर्टल पर acknowledgement नंबर से देखें।</p></div>";
  } catch (e) { box.innerHTML = "<p class='msg err'>❌ " + esc(e.message) + "</p>"; }
}

/* ---------- Support ticket ---------- */
async function submitTicket(ev) {
  ev.preventDefault();
  const f = $("#ticketForm"), msg = $("#ticketMsg");
  msg.textContent = "भेजा जा रहा है…"; msg.className = "msg";
  try {
    const out = await api("ticket_create", {
      name: f.name.value.trim(), mobile: f.mobile.value.trim(),
      subject: f.subject.value.trim(), message: f.message.value.trim()
    });
    msg.textContent = "✅ टिकट बन गया (ID " + out.ticket_id + ")। जवाब My Account में दिखेगा।";
    msg.className = "msg ok"; f.reset();
  } catch (e) { msg.textContent = "❌ " + e.message; msg.className = "msg err"; }
}

/* ---------- Account: login / register / setup ---------- */
function authFormHtml(mode) {
  const setup = mode === "setup";
  return '<form id="authForm" class="form" data-mode="' + mode + '">' +
    "<h3>" + (setup ? "🛡️ पहला Super Admin बनाएँ (केवल पहली बार)" : mode === "register" ? "📝 नया खाता बनाएँ" : "🔐 Login करें") + "</h3>" +
    (mode !== "login" ? '<label>पूरा नाम *<input name="name" required maxlength="60" autocomplete="name"></label>' : "") +
    '<label>मोबाइल नंबर *<input name="mobile" required maxlength="10" inputmode="numeric" autocomplete="tel"></label>' +
    (mode !== "login" ? '<label>Email (वैकल्पिक)<input name="email" type="email" maxlength="120" autocomplete="email"></label>' : "") +
    '<label>Password *<input name="password" type="password" required minlength="' + (setup ? 8 : 6) + '" autocomplete="' + (mode === "login" ? "current-password" : "new-password") + '"></label>' +
    '<button class="btn primary" type="submit">' + (setup ? "Super Admin बनाएँ" : mode === "register" ? "खाता बनाएँ" : "Login") + "</button>" +
    '<p id="authMsg" class="msg" role="status"></p>' +
    (setup ? '<p class="muted">Super Admin बनते ही ये setup अपने-आप बंद हो जाएगा।</p>' :
      '<p class="muted">' + (mode === "login"
        ? 'खाता नहीं है? <a href="#account" data-auth="register">नया खाता बनाएँ</a>'
        : 'खाता है? <a href="#account" data-auth="login">Login करें</a>') + "</p>") +
    "</form>";
}
async function submitAuth(ev) {
  ev.preventDefault();
  const f = ev.target, mode = f.dataset.mode, msg = $("#authMsg");
  msg.textContent = "कृपया रुकें…"; msg.className = "msg";
  try {
    const action = mode === "setup" ? "setup_admin" : mode;
    const out = await api(action, {
      name: f.name ? f.name.value.trim() : "", mobile: f.mobile.value.trim(),
      email: f.email ? f.email.value.trim() : "", password: f.password.value
    });
    setSession(out.token, out.user);
    toast("स्वागत है, " + out.user.name + "!");
    renderAccount();
  } catch (e) { msg.textContent = "❌ " + e.message; msg.className = "msg err"; }
}
function logout() { setSession("", null); renderAccount(); toast("Logout हो गया"); }

async function renderAccount() {
  const box = $("#accountArea");
  if (!ME) {
    box.innerHTML = authFormHtml(SITE.setup_needed ? "setup" : "login");
    $("#authForm").addEventListener("submit", submitAuth);
    return;
  }
  box.innerHTML = '<div class="account-head"><div><b>' + esc(ME.name) + "</b> • " + esc(maskMobile(ME.mobile)) +
    ' • <span class="status">' + esc(ME.role === "super_admin" ? "Super Admin" : ME.role === "operator" ? "Operator" : "Customer") +
    '</span></div><button class="btn ghost small" type="button" id="logoutBtn">Logout</button></div><div id="dashArea"><p class="muted">लोड हो रहा है…</p></div>';
  $("#logoutBtn").addEventListener("click", logout);
  try {
    if (ME.role === "super_admin") await renderAdmin();
    else if (ME.role === "operator") await renderOperator();
    else await renderCustomer();
  } catch (e) {
    $("#dashArea").innerHTML = "<p class='msg err'>❌ " + esc(e.message) + "</p>";
  }
}

/* ---------- Customer dashboard ---------- */
async function renderCustomer() {
  const [apps, tickets] = await Promise.all([api("my_applications"), api("my_tickets")]);
  $("#dashArea").innerHTML =
    "<h3>📋 मेरे अनुरोध</h3>" + (apps.applications.length ?
      '<div class="table-wrap"><table><thead><tr><th>ID</th><th>सेवा</th><th>स्थिति</th><th>भुगतान</th><th>तारीख</th></tr></thead><tbody>' +
      apps.applications.map(a => "<tr><td><b>" + esc(a.ref) + "</b></td><td>" + esc(serviceTitle(a.service)) + "</td><td>" +
        statusBadge(a.status) + "</td><td>" + esc(a.payment_status) + "</td><td>" + esc(fmtDate(a.created_at)) + "</td></tr>").join("") +
      "</tbody></table></div>" : '<p class="muted">अभी कोई अनुरोध नहीं। <a href="#apply">पहला अनुरोध भेजें</a></p>') +
    "<h3>🔔 सूचनाएँ</h3>" + (apps.notifications.length ?
      apps.notifications.map(n => '<div class="card" style="margin-bottom:8px"><b>' + esc(n.title) + "</b> — " + esc(n.body) +
        "<br><small class='muted'>" + esc(fmtDate(n.created_at)) + "</small></div>").join("") : '<p class="muted">कोई सूचना नहीं</p>') +
    "<h3>🎫 मेरे टिकट</h3>" + (tickets.tickets.length ?
      tickets.tickets.map(t => '<div class="card" style="margin-bottom:8px"><b>' + esc(t.subject) + '</b> <span class="status">' + esc(t.status) +
        "</span><p>" + esc(t.message) + "</p>" + (t.reply ? "<p><b>जवाब:</b> " + esc(t.reply) + "</p>" : "") + "</div>").join("") :
      '<p class="muted">कोई टिकट नहीं</p>');
}

/* ---------- Operator dashboard ---------- */
async function renderOperator() {
  const out = await api("op_list");
  const rows = out.applications;
  const pending = rows.filter(a => ["received", "documents_pending", "under_review"].includes(a.status)).length;
  $("#dashArea").innerHTML =
    '<div class="stat-grid"><div class="stat"><b>' + rows.length + "</b>कुल काम</div>" +
    '<div class="stat"><b>' + pending + "</b>Pending</div>" +
    '<div class="stat"><b>' + rows.filter(a => a.status === "completed").length + "</b>पूर्ण</div></div>" +
    '<div class="table-wrap"><table><thead><tr><th>ID</th><th>ग्राहक</th><th>सेवा</th><th>स्थिति बदलें</th><th>Operator</th></tr></thead><tbody>' +
    rows.map(a => "<tr><td><b>" + esc(a.ref) + "</b><br><small>" + esc(fmtDate(a.created_at)) + "</small></td><td>" +
      esc(a.name) + "<br>" + esc(maskMobile(a.mobile)) + (a.note ? "<br><small>" + esc(a.note) + "</small>" : "") +
      "</td><td>" + esc(serviceTitle(a.service)) + '</td><td><select data-op-status="' + a.id + '">' +
      STATUS_LIST.map(st => '<option value="' + st + '"' + (st === a.status ? " selected" : "") + ">" + esc(STATUS_LABEL[st]) + "</option>").join("") +
      '</select></td><td>' + esc(a.operator_name || "—") + "</td></tr>").join("") +
    "</tbody></table></div>" +
    '<p class="muted">स्थिति बदलते ही ग्राहक को सूचना जाएगी। असली PAN जारी होने का दावा तभी करें जब अधिकृत पोर्टल से पुष्टि मिले।</p>';
  $$("[data-op-status]").forEach(sel => sel.addEventListener("change", async () => {
    try { await api("op_status", { id: sel.dataset.opStatus, status: sel.value }); toast("स्थिति बदल गई"); }
    catch (e) { toast("❌ " + e.message); renderOperator(); }
  }));
}

/* ---------- Super Admin: 18 modules ---------- */
const ADMIN_MODULES = [
  ["overview", "📊 Overview"], ["customers", "👥 Customers"], ["operators", "🧑‍💼 Operators"],
  ["applications", "📋 Applications"], ["services", "🛠️ Service Manager"], ["pricing", "💰 Pricing Manager"],
  ["documents", "📁 Document Center"], ["payments", "💳 Payment Manager"], ["refunds", "↩️ Refund Manager"],
  ["support", "🎫 Support Center"], ["notifications", "🔔 Notifications"], ["cms", "📝 CMS"],
  ["seo", "🔎 SEO Manager"], ["reports", "📥 Reports"], ["analytics", "📈 Analytics"],
  ["apikeys", "🔑 API Keys"], ["security", "🛡️ Security / Audit"], ["settings", "⚙️ System Settings"]
];
let adminModule = "overview";
let OPERATORS_CACHE = [];
async function renderAdmin() {
  $("#dashArea").innerHTML =
    '<div class="admin-layout"><aside class="admin-menu">' +
    ADMIN_MODULES.map(m => '<button type="button" class="admin-item' + (m[0] === adminModule ? " active" : "") +
      '" data-module="' + m[0] + '">' + m[1] + "</button>").join("") +
    '</aside><div class="admin-main" id="adminMain"><p class="muted">लोड हो रहा है…</p></div></div>';
  $$(".admin-item").forEach(b => b.addEventListener("click", () => { adminModule = b.dataset.module; renderAdmin(); }));
  const main = $("#adminMain");
  try { await ADMIN_VIEWS[adminModule](main); }
  catch (e) { main.innerHTML = "<p class='msg err'>❌ " + esc(e.message) + "</p>"; }
}
function statCards(items) {
  return '<div class="stat-grid">' + items.map(i =>
    '<div class="stat"><b>' + esc(i[0]) + "</b>" + esc(i[1]) + "</div>").join("") + "</div>";
}
function needKeyNote(what, provider) {
  return '<div class="notice">🔌 <b>' + esc(what) + '</b> अभी चालू नहीं है। Super Admin <b>API Keys</b> module में <b>' +
    esc(provider) + '</b> की key जोड़ दे, तब ये सुविधा जोड़ी जा सकेगी। कोई झूठा data नहीं दिखाया जाएगा।</div>';
}
const ADMIN_VIEWS = {
  async overview(main) {
    const out = await api("admin_overview"), o = out.overview;
    main.innerHTML = "<h3>📊 Overview</h3>" + statCards([
      [o.customers, "Customers"], [o.operators, "Operators"], [o.applications, "कुल Applications"],
      [o.today, "आज के"], [o.pending, "Pending"], [o.completed, "पूर्ण"],
      [o.open_tickets, "खुले टिकट"], [o.paid, "Paid (भुगतान दर्ज)"]
    ]) + (o.maintenance ? '<p class="msg err">🛠️ Maintenance Mode चालू है</p>' : "") +
    '<h4>🔍 Global Search</h4><form id="adminSearch" class="inline-form"><input name="q" placeholder="नाम / मोबाइल / Application ID" required><button class="btn primary small" type="submit">खोजें</button></form><div id="searchResult"></div>';
    $("#adminSearch").addEventListener("submit", async ev => {
      ev.preventDefault();
      const r = await api("admin_search", { q: ev.target.q.value.trim() });
      $("#searchResult").innerHTML =
        "<h4>Applications</h4>" + (r.applications.map(a => "<p><b>" + esc(a.ref) + "</b> " + esc(a.name) + " " +
          esc(maskMobile(a.mobile)) + " " + statusBadge(a.status) + "</p>").join("") || '<p class="muted">नहीं मिला</p>') +
        "<h4>Users</h4>" + (r.users.map(u => "<p>" + esc(u.name) + " " + esc(maskMobile(u.mobile)) +
          ' <span class="status">' + esc(u.role) + "</span></p>").join("") || '<p class="muted">नहीं मिला</p>');
    });
  },
  async customers(main) {
    const out = await api("admin_customers");
    main.innerHTML = "<h3>👥 Customers (" + out.users.length + ')</h3><div class="table-wrap"><table><thead><tr><th>नाम</th><th>मोबाइल</th><th>Email</th><th>स्थिति</th><th>कार्रवाई</th></tr></thead><tbody>' +
      out.users.map(u => "<tr><td>" + esc(u.name) + "</td><td>" + esc(maskMobile(u.mobile)) + "</td><td>" + esc(u.email || "—") +
        "</td><td>" + esc(u.status) + '</td><td><button class="btn ghost small" type="button" data-user-status="' + u.id +
        '" data-to="' + (u.status === "active" ? "suspended" : "active") + '">' +
        (u.status === "active" ? "Suspend" : "Activate") + "</button></td></tr>").join("") + "</tbody></table></div>";
    bindUserStatus(main, "customers");
  },
  async operators(main) {
    const out = await api("admin_operators");
    OPERATORS_CACHE = out.users;
    main.innerHTML = "<h3>🧑‍💼 Operators (" + out.users.length + ')</h3><div class="table-wrap"><table><thead><tr><th>नाम</th><th>मोबाइल</th><th>स्थिति</th><th>कार्रवाई</th></tr></thead><tbody>' +
      out.users.map(u => "<tr><td>" + esc(u.name) + "</td><td>" + esc(maskMobile(u.mobile)) + "</td><td>" + esc(u.status) +
        '</td><td><button class="btn ghost small" type="button" data-user-status="' + u.id + '" data-to="' +
        (u.status === "active" ? "suspended" : "active") + '">' + (u.status === "active" ? "Suspend" : "Activate") + "</button></td></tr>").join("") +
      '</tbody></table></div><form id="opCreate" class="form" style="margin-top:16px"><h4>➕ नया Operator बनाएँ</h4>' +
      '<label>नाम *<input name="name" required maxlength="60"></label>' +
      '<label>मोबाइल *<input name="mobile" required maxlength="10" inputmode="numeric"></label>' +
      '<label>Email<input name="email" type="email" maxlength="120"></label>' +
      '<label>Password *<input name="password" type="password" required minlength="6"></label>' +
      '<button class="btn primary" type="submit">Operator बनाएँ</button><p id="opMsg" class="msg"></p></form>';
    bindUserStatus(main, "operators");
    $("#opCreate").addEventListener("submit", async ev => {
      ev.preventDefault();
      const f = ev.target;
      try {
        await api("admin_operator_create", { name: f.name.value.trim(), mobile: f.mobile.value.trim(), email: f.email.value.trim(), password: f.password.value });
        toast("Operator बन गया"); renderAdmin();
      } catch (e) { $("#opMsg").textContent = "❌ " + e.message; $("#opMsg").className = "msg err"; }
    });
  },
  async applications(main) {
    if (!OPERATORS_CACHE.length) { try { OPERATORS_CACHE = (await api("admin_operators")).users; } catch (e) {} }
    main.innerHTML = '<h3>📋 Applications</h3><form id="appFilter" class="inline-form">' +
      '<input name="q" placeholder="खोज: नाम/मोबाइल/ID"><select name="status"><option value="">सभी स्थिति</option>' +
      STATUS_LIST.map(st => '<option value="' + st + '">' + esc(STATUS_LABEL[st]) + "</option>").join("") + "</select>" +
      '<select name="service"><option value="">सभी सेवाएँ</option>' +
      SERVICES.map(s => '<option value="' + s.id + '">' + esc(s.title) + "</option>").join("") + "</select>" +
      '<button class="btn primary small" type="submit">Filter</button></form><div id="appList"><p class="muted">लोड…</p></div>';
    const load = async () => {
      const f = $("#appFilter");
      const out = await api("admin_applications", { q: f.q.value.trim(), status: f.status.value, service: f.service.value });
      $("#appList").innerHTML = '<div class="table-wrap"><table><thead><tr><th>ID / ग्राहक</th><th>सेवा</th><th>स्थिति</th><th>भुगतान</th><th>Operator</th><th></th></tr></thead><tbody>' +
        out.applications.map(a => "<tr><td><b>" + esc(a.ref) + "</b><br>" + esc(a.name) + " " + esc(maskMobile(a.mobile)) +
          "<br><small>" + esc(fmtDate(a.created_at)) + (a.doc_name ? " • 📄 " + esc(a.doc_name) : "") + "</small></td><td>" +
          esc(serviceTitle(a.service)) + '</td><td><select data-f="status" data-id="' + a.id + '">' +
          STATUS_LIST.map(st => '<option value="' + st + '"' + (st === a.status ? " selected" : "") + ">" + esc(STATUS_LABEL[st]) + "</option>").join("") +
          '</select></td><td><select data-f="payment_status" data-id="' + a.id + '">' +
          ["pending", "paid", "failed", "refunded"].map(p => '<option value="' + p + '"' + (p === a.payment_status ? " selected" : "") + ">" + p + "</option>").join("") +
          '</select></td><td><select data-f="assigned_operator" data-id="' + a.id + '"><option value="">— कोई नहीं —</option>' +
          OPERATORS_CACHE.map(o => '<option value="' + o.id + '"' + (o.id === a.assigned_operator ? " selected" : "") + ">" + esc(o.name) + "</option>").join("") +
          '</select></td><td><button class="btn primary small" type="button" data-save-app="' + a.id + '">Save</button></td></tr>').join("") +
        "</tbody></table></div>";
      $$("[data-save-app]").forEach(btn => btn.addEventListener("click", async () => {
        const id = btn.dataset.saveApp, data = { id };
        $$('[data-id="' + id + '"]').forEach(sel => { data[sel.dataset.f] = sel.value; });
        try { await api("admin_app_update", data); toast("Save हो गया"); }
        catch (e) { toast("❌ " + e.message); }
      }));
    };
    $("#appFilter").addEventListener("submit", ev => { ev.preventDefault(); load(); });
    await load();
  },
  async services(main) {
    const out = await api("admin_services");
    main.innerHTML = "<h3>🛠️ Service Manager</h3>" + out.services.map(s =>
      '<div class="card" style="margin-bottom:8px"><b>' + esc(s.name) + "</b> (" + esc(s.slug) + ") " +
      (s.active ? '<span class="status done">चालू</span>' : '<span class="status rejected">बंद</span>') +
      ' <button class="btn ghost small" type="button" data-toggle-service="' + esc(s.slug) + '">' +
      (s.active ? "बंद करें" : "चालू करें") + "</button></div>").join("");
    $$("[data-toggle-service]").forEach(b => b.addEventListener("click", async () => {
      await api("admin_service_toggle", { slug: b.dataset.toggleService });
      SITE = await api("status"); renderServices(); renderAdmin();
    }));
  },
  async pricing(main) {
    const out = await api("admin_pricing");
    main.innerHTML = "<h3>💰 Pricing Manager</h3><p class='muted'>आधिकारिक फीस का नोट और हमारा सेवा शुल्क (₹) बदलें। सरकारी फीस की रकम यहाँ invented न लिखें।</p>" +
      out.pricing.map(p => '<form class="form pricing-form" data-service="' + esc(p.service) + '" style="margin-bottom:12px">' +
        "<b>" + esc(serviceTitle(p.service)) + '</b><label>आधिकारिक फीस नोट<input name="note" value="' + esc(p.official_fee_note) + '" maxlength="200"></label>' +
        '<label>सेवा शुल्क (₹)<input name="charge" type="number" min="0" value="' + esc(p.service_charge) + '"></label>' +
        '<button class="btn primary small" type="submit">Save</button></form>').join("");
    $$(".pricing-form").forEach(f => f.addEventListener("submit", async ev => {
      ev.preventDefault();
      await api("admin_pricing_update", { service: f.dataset.service, official_fee_note: f.note.value.trim(), service_charge: f.charge.value });
      SITE = await api("status"); renderServices(); toast("Pricing save हो गई");
    }));
  },
  async documents(main) {
    main.innerHTML = "<h3>📁 Document Center</h3>" + needKeyNote("सुरक्षित document upload/storage", "storage (जैसे Supabase Storage / S3)") +
      '<p class="muted">अभी आवेदन में केवल फ़ाइल का नाम रखा जाता है — असली फ़ाइल अपलोड नहीं होती। PAN/Aadhaar की कॉपी तब तक न लें जब तक सुरक्षित private storage, सहमति और retention नीति तैयार न हो।</p>';
  },
  async payments(main) {
    const out = await api("admin_overview");
    main.innerHTML = "<h3>💳 Payment Manager</h3>" + statCards([[out.overview.paid, "Paid दर्ज applications"]]) +
      needKeyNote("Online payment (UPI/Card)", "razorpay") +
      '<p class="muted">अभी भुगतान की स्थिति Applications module में हाथ से दर्ज होती है। Gateway key जुड़ने पर server-side verification के साथ असली भुगतान चालू होगा।</p>';
  },
  async refunds(main) {
    main.innerHTML = "<h3>↩️ Refund Manager</h3>" + needKeyNote("स्वचालित refund", "razorpay") +
      '<p class="muted">अभी refund की स्थिति Applications में payment_status = refunded करके दर्ज करें।</p>';
  },
  async support(main) {
    const out = await api("admin_tickets");
    main.innerHTML = "<h3>🎫 Support Center (" + out.tickets.length + ")</h3>" + (out.tickets.map(t =>
      '<div class="card" style="margin-bottom:10px"><b>' + esc(t.subject) + '</b> <span class="status">' + esc(t.status) + "</span><br>" +
      esc(t.name) + " " + esc(maskMobile(t.mobile)) + " • " + esc(fmtDate(t.created_at)) + "<p>" + esc(t.message) + "</p>" +
      '<form class="ticket-reply" data-id="' + t.id + '"><label>जवाब<textarea name="reply" rows="2" maxlength="1000">' + esc(t.reply || "") + "</textarea></label>" +
      '<div class="row-btns"><button class="btn primary small" type="submit" data-st="replied">जवाब भेजें</button>' +
      '<button class="btn ghost small" type="submit" data-st="closed">बंद करें</button></div></form></div>').join("") ||
      '<p class="muted">कोई टिकट नहीं</p>');
    $$(".ticket-reply").forEach(f => f.addEventListener("submit", async ev => {
      ev.preventDefault();
      const st = ev.submitter && ev.submitter.dataset.st ? ev.submitter.dataset.st : "replied";
      await api("admin_ticket_reply", { id: f.dataset.id, reply: f.reply.value.trim(), status: st });
      toast("टिकट update हो गया"); renderAdmin();
    }));
  },
  async notifications(main) {
    const out = await api("admin_notifications");
    main.innerHTML = "<h3>🔔 Notifications</h3>" + needKeyNote("SMS / WhatsApp / Email सूचना", "whatsapp / sms / email provider") +
      "<h4>Website के अंदर की सूचनाएँ</h4>" + (out.notifications.map(n =>
        '<div class="card" style="margin-bottom:8px"><b>' + esc(n.title) + "</b> — " + esc(n.body) +
        "<br><small class='muted'>" + esc(n.user_name || "") + " • " + esc(fmtDate(n.created_at)) + "</small></div>").join("") ||
        '<p class="muted">कोई सूचना नहीं</p>');
  },
  async cms(main) {
    const out = await api("admin_settings");
    const notice = (out.settings.find(s => s.key === "site_notice") || {}).value || "";
    main.innerHTML = '<h3>📝 CMS</h3><form id="cmsForm" class="form"><label>Homepage सूचना पट्टी (खाली = बंद)' +
      '<input name="notice" maxlength="300" value="' + esc(notice) + '" placeholder="जैसे: रविवार को सेवा बंद रहेगी"></label>' +
      '<button class="btn primary" type="submit">Save</button></form>' +
      '<p class="muted">सेवाएँ और फीस अपने modules से बदलें। बाकी page content code से बदलता है।</p>';
    $("#cmsForm").addEventListener("submit", async ev => {
      ev.preventDefault();
      await api("admin_setting_set", { key: "site_notice", value: ev.target.notice.value.trim() });
      SITE = await api("status"); applySiteBars(); toast("सूचना save हो गई");
    });
  },
  async seo(main) {
    main.innerHTML = "<h3>🔎 SEO Manager</h3>" + statCards([
      ["panseva.vercel.app", "Domain"], ["sitemap.xml", "Sitemap"], ["robots.txt", "Robots"]
    ]) + '<p class="muted">Meta title/description, OG tags, canonical और JSON-LD index.html में लगे हैं। Google Search Console में sitemap submit करने से indexing तेज़ होगी।</p>';
  },
  async reports(main) {
    main.innerHTML = '<h3>📥 Reports</h3><p class="muted">Applications की CSV report (मोबाइल masked) download करें।</p>' +
      '<button class="btn primary" type="button" id="csvBtn">CSV Download</button>';
    $("#csvBtn").addEventListener("click", async () => {
      const out = await api("admin_report_csv");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([out.csv], { type: "text/csv" }));
      a.download = "pan-seva-applications.csv"; a.click();
      URL.revokeObjectURL(a.href);
    });
  },
  async analytics(main) {
    const out = await api("admin_overview");
    main.innerHTML = "<h3>📈 Analytics</h3><h4>सेवा अनुसार</h4>" +
      statCards(out.by_service.map(r => [r.c, serviceTitle(r.service)])) +
      "<h4>स्थिति अनुसार</h4>" + statCards(out.by_status.map(r => [r.c, STATUS_LABEL[r.status] || r.status]));
  },
  async apikeys(main) {
    const out = await api("admin_apikeys");
    main.innerHTML = "<h3>🔑 API Keys — केवल Super Admin</h3>" +
      '<p class="muted">Key encrypted (AES-256-GCM) रखी जाती है, यहाँ केवल आखिरी 4 अंक दिखते हैं। असली key कभी browser को नहीं भेजी जाती।</p>' +
      (out.keys.map(k => '<div class="card" style="margin-bottom:8px"><b>' + esc(k.provider) + "</b> • " + esc(k.masked) +
        "<br><small class='muted'>बदला: " + esc(k.updated_by || "—") + " • " + esc(fmtDate(k.updated_at)) + "</small> " +
        '<button class="btn ghost small" type="button" data-del-key="' + esc(k.provider) + '">हटाएँ</button></div>').join("") ||
        '<p class="muted">अभी कोई API key नहीं जुड़ी</p>') +
      '<form id="keyForm" class="form" style="margin-top:14px"><h4>➕ Key जोड़ें / बदलें</h4>' +
      '<label>Provider (जैसे razorpay, whatsapp, sms, email, pan-provider)<input name="provider" required maxlength="60" placeholder="razorpay"></label>' +
      '<label>API Key *<input name="key" type="password" required minlength="8" autocomplete="off" placeholder="key यहाँ paste करें"></label>' +
      '<button class="btn primary" type="submit">Encrypted Save करें</button><p id="keyMsg" class="msg"></p></form>';
    $$("[data-del-key]").forEach(b => b.addEventListener("click", async () => {
      if (!confirm(b.dataset.delKey + " की key हटाएँ?")) return;
      await api("admin_apikey_delete", { provider: b.dataset.delKey }); toast("Key हट गई"); renderAdmin();
    }));
    $("#keyForm").addEventListener("submit", async ev => {
      ev.preventDefault();
      const f = ev.target;
      try {
        await api("admin_apikey_set", { provider: f.provider.value.trim(), key: f.key.value.trim() });
        toast("API key encrypted save हो गई"); renderAdmin();
      } catch (e) { $("#keyMsg").textContent = "❌ " + e.message; $("#keyMsg").className = "msg err"; }
    });
  },
  async security(main) {
    const out = await api("admin_audit");
    main.innerHTML = "<h3>🛡️ Security / Audit Log</h3>" +
      '<p class="muted">Login lockout: 5 गलत कोशिश = 5 मिनट रोक। Password scrypt hash, token HMAC signed (7 दिन)। हर admin कार्रवाई नीचे दर्ज है।</p>' +
      '<div class="table-wrap"><table><thead><tr><th>समय</th><th>किसने</th><th>कार्रवाई</th><th>विवरण</th></tr></thead><tbody>' +
      out.audit.map(a => "<tr><td>" + esc(fmtDate(a.created_at)) + "</td><td>" + esc(a.actor_name || "—") + "</td><td>" +
        esc(a.action) + "</td><td>" + esc(a.detail) + "</td></tr>").join("") + "</tbody></table></div>";
  },
  async settings(main) {
    const out = await api("admin_settings");
    const maint = (out.settings.find(s => s.key === "maintenance_mode") || {}).value === "on";
    main.innerHTML = "<h3>⚙️ System Settings</h3>" +
      '<div class="card"><b>Maintenance Mode:</b> ' + (maint ? '<span class="status rejected">चालू</span>' : '<span class="status done">बंद</span>') +
      '<p class="muted">चालू करने पर नए अनुरोध और customer/operator login बंद हो जाएँगे (Super Admin login चलता रहेगा)।</p>' +
      '<button class="btn ' + (maint ? "ghost" : "primary") + ' small" type="button" id="maintBtn">' +
      (maint ? "Maintenance बंद करें" : "Maintenance चालू करें") + "</button></div>";
    $("#maintBtn").addEventListener("click", async () => {
      await api("admin_setting_set", { key: "maintenance_mode", value: maint ? "off" : "on" });
      SITE = await api("status"); applySiteBars(); toast("Setting save हो गई"); renderAdmin();
    });
  }
};
function bindUserStatus(main, module) {
  $$("[data-user-status]", main).forEach(b => b.addEventListener("click", async () => {
    try {
      await api("admin_user_status", { id: b.dataset.userStatus, status: b.dataset.to });
      toast("स्थिति बदल गई"); adminModule = module; renderAdmin();
    } catch (e) { toast("❌ " + e.message); }
  }));
}

/* ---------- Init ---------- */
function applySiteBars() {
  $("#maintBar").classList.toggle("hidden", !SITE.maintenance);
  const nb = $("#noticeBar");
  nb.textContent = SITE.notice || "";
  nb.classList.toggle("hidden", !SITE.notice);
}
function handleHash() {
  const h = location.hash || "";
  if (h.startsWith("#service/")) showService(h.slice(9));
}
document.addEventListener("click", ev => {
  const apply = ev.target.closest("[data-apply]");
  if (apply) { const sel = $("#serviceSelect"); if (sel) { sel.value = apply.dataset.apply; applyServiceNote(); } }
  const auth = ev.target.closest("[data-auth]");
  if (auth) {
    ev.preventDefault();
    $("#accountArea").innerHTML = authFormHtml(auth.dataset.auth);
    $("#authForm").addEventListener("submit", submitAuth);
  }
  const next = ev.target.closest("[data-next]");
  if (next) { const n = Number(next.dataset.next); if (n === 1 || validApplyStep(n)) gotoStep(n); }
});
async function init() {
  renderFaq();
  renderServices();
  $("#menuBtn").addEventListener("click", () => $("#mainNav").classList.toggle("open"));
  $$("#mainNav a").forEach(a => a.addEventListener("click", () => $("#mainNav").classList.remove("open")));
  $("#langBtn").addEventListener("click", () => toast("Hindi + English dono saath dikhte hain / Both languages are shown together"));
  $("#calcService").addEventListener("change", renderCalc);
  $("#serviceSelect").addEventListener("change", applyServiceNote);
  $("#applyForm").addEventListener("submit", submitApply);
  $("#trackForm").addEventListener("submit", submitTrack);
  $("#ticketForm").addEventListener("submit", submitTicket);
  window.addEventListener("hashchange", handleHash);
  try {
    SITE = await api("status");
    applySiteBars(); renderServices();
  } catch (e) {
    $("#accountArea").innerHTML = '<div class="notice">⚙️ Backend setup baaki hai: ' + esc(e.message) + "</div>";
  }
  if (TOKEN) {
    try { const out = await api("me"); setSession(TOKEN, out.user); }
    catch (e) { setSession("", null); }
  }
  renderAccount();
  handleHash();
  if ("serviceWorker" in navigator) { navigator.serviceWorker.register("sw.js").catch(() => {}); }
}
document.addEventListener("DOMContentLoaded", init);
