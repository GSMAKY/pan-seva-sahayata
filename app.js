"use strict";
/* PAN Seva Sahayata — Demo MVP. Data sirf browser localStorage me. PAN/Aadhaar/OTP kabhi nahi manga jata. */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
function esc(v) {
  return String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.classList.remove("hidden");
  setTimeout(() => t.classList.add("hidden"), 3200);
}

const SERVICES = [
  { id: "new-pan", icon: "🆕", title: "नया PAN Card", en: "New PAN Application",
    desc: "पहली बार PAN बनवाने में सहायता — सही फॉर्म (Form 93/94/95/96) और दस्तावेज़ मार्गदर्शन।",
    docs: ["पहचान प्रमाण (Aadhaar/Voter ID/Passport आदि)", "पता प्रमाण", "जन्मतिथि प्रमाण (10वीं मार्कशीट/जन्म प्रमाण पत्र आदि)", "फोटो व हस्ताक्षर"],
    steps: ["सहायता अनुरोध भेजें", "हम दस्तावेज़ जाँचकर सही फॉर्म बताएंगे", "आधिकारिक पोर्टल (Protean/UTIITSL) पर आवेदन", "Acknowledgement नंबर से status देखें", "e-PAN email पर / कार्ड डाक से"],
    official: "आधिकारिक पोर्टल पर वर्तमान फीस देखें", serviceFee: "लॉन्च पर तय होगा" },
  { id: "correction", icon: "✏️", title: "PAN Correction", en: "Name / DOB / Address Correction",
    desc: "नाम, जन्मतिथि, पता, पिता का नाम, फोटो या हस्ताक्षर में सुधार (CR-01 / CR-02)।",
    docs: ["मौजूदा PAN की जानकारी (नंबर हमें न दें)", "सुधार का प्रमाण दस्तावेज़", "पहचान व पता प्रमाण", "फोटो व हस्ताक्षर"],
    steps: ["सहायता अनुरोध भेजें", "सुधार के अनुसार प्रमाण तय करें", "आधिकारिक पोर्टल पर CR-01/CR-02 आवेदन", "Acknowledgement से status देखें", "सुधरा हुआ कार्ड/e-PAN प्राप्त करें"],
    official: "आधिकारिक पोर्टल पर वर्तमान फीस देखें", serviceFee: "लॉन्च पर तय होगा" },
  { id: "reprint", icon: "🖨️", title: "PAN Reprint", en: "Reprint / Duplicate Card",
    desc: "खोया या खराब हुआ कार्ड दोबारा मँगवाने में सहायता — बिना जानकारी बदले।",
    docs: ["PAN विवरण (नंबर हमें न दें)", "पहचान प्रमाण", "वर्तमान पता प्रमाण"],
    steps: ["सहायता अनुरोध भेजें", "जिस एजेंसी से PAN बना था, वही पोर्टल चुनें", "आधिकारिक पोर्टल पर reprint आवेदन", "Status देखें", "कार्ड डाक से प्राप्त करें"],
    official: "आधिकारिक पोर्टल पर वर्तमान फीस देखें", serviceFee: "लॉन्च पर तय होगा" },
  { id: "epan", icon: "⚡", title: "e-PAN सहायता", en: "Instant e-PAN Help",
    desc: "Aadhaar से मुफ़्त Instant e-PAN की प्रक्रिया समझाएँ — OTP आप स्वयं आधिकारिक पोर्टल पर डालेंगे।",
    docs: ["Aadhaar (नंबर हमें न दें)", "Aadhaar से जुड़ा मोबाइल", "DigiLocker पहुँच (जन्मतिथि प्रमाण के लिए)"],
    steps: ["incometax.gov.in पर Instant e-PAN खोलें", "Get New e-PAN चुनें", "Aadhaar व OTP स्वयं आधिकारिक पोर्टल पर डालें", "e-PAN PDF डाउनलोड करें"],
    official: "मुफ़्त (e-Filing पोर्टल पर)", serviceFee: "मार्गदर्शन शुल्क लॉन्च पर तय होगा" },
  { id: "status", icon: "🔍", title: "PAN Status", en: "Application Status Help",
    desc: "आवेदन की असली स्थिति acknowledgement नंबर से आधिकारिक पोर्टल पर देखने में मार्गदर्शन।",
    docs: ["Acknowledgement / Reference नंबर (आधिकारिक पोर्टल पर स्वयं डालें)"],
    steps: ["जिस पोर्टल पर आवेदन किया, वही खोलें", "Status/Track विकल्प चुनें", "Acknowledgement नंबर डालकर स्थिति देखें"],
    official: "मुफ़्त", serviceFee: "मुफ़्त मार्गदर्शन" },
  { id: "link", icon: "🔗", title: "PAN-Aadhaar Link", en: "PAN-Aadhaar Linking Info",
    desc: "PAN-Aadhaar link की स्थिति और प्रक्रिया की जानकारी — link केवल आधिकारिक पोर्टल पर होता है।",
    docs: ["PAN व Aadhaar (नंबर हमें न दें)", "Aadhaar से जुड़ा मोबाइल"],
    steps: ["incometax.gov.in पर Link Aadhaar Status देखें", "Link न हो तो आधिकारिक प्रक्रिया अपनाएँ", "लागू शुल्क/नियम पोर्टल पर ही देखें"],
    official: "आधिकारिक पोर्टल पर वर्तमान नियम/शुल्क देखें", serviceFee: "मुफ़्त मार्गदर्शन" }
];

const FAQS = [
  ["क्या यह सरकारी वेबसाइट है?", "नहीं। यह स्वतंत्र सहायता वेबसाइट है। PAN केवल Income Tax Department की अधिकृत एजेंसियों — Protean और UTIITSL — तथा e-Filing पोर्टल (Instant e-PAN) से बनता है।"],
  ["क्या आप मेरा PAN नंबर या OTP माँगेंगे?", "कभी नहीं। PAN नंबर, Aadhaar नंबर या OTP किसी को न दें। OTP हमेशा आप स्वयं आधिकारिक पोर्टल पर डालेंगे।"],
  ["नया PAN किस फॉर्म से बनेगा?", "1 अप्रैल 2026 से: भारतीय नागरिक Form 93, भारतीय संस्था Form 94, विदेशी Individual Form 95, विदेशी संस्था Form 96। Correction के लिए CR-01 (Individual) / CR-02 (Non-Individual)। अंतिम पुष्टि आधिकारिक पोर्टल पर करें।"],
  ["फीस कितनी लगेगी?", "आधिकारिक फीस अधिकृत पोर्टल पर आवेदन के समय दिखती है और बदल सकती है, इसलिए हम यहाँ कोई रकम नहीं लिखते। Instant e-PAN मुफ़्त है। हमारा सेवा शुल्क (यदि हो) सरकारी फीस से अलग और पहले से स्पष्ट होगा।"],
  ["आवेदन की असली स्थिति कहाँ देखें?", "जिस पोर्टल पर आवेदन किया था (Protean/UTIITSL), वहाँ acknowledgement नंबर से। इस वेबसाइट की tracking केवल हमारी आंतरिक सहायता-स्थिति है।"],
  ["दस्तावेज़ अपलोड सुरक्षित है?", "इस डेमो में कोई फ़ाइल सर्वर पर नहीं जाती — केवल फ़ाइल का नाम आपके browser में रहता है। असली लॉन्च पर दस्तावेज़ सुरक्षित private storage में, सहमति के साथ रखे जाएँगे।"]
];

const STATUSES = ["अनुरोध प्राप्त", "दस्तावेज़ जाँच जारी", "आधिकारिक पोर्टल पर आवेदन में सहायता", "प्रक्रिया जारी", "पूर्ण"];
const OPERATORS = [
  { name: "Operator 1 (Demo)", area: "Barabanki", active: true },
  { name: "Operator 2 (Demo)", area: "Lucknow", active: true },
  { name: "Operator 3 (Demo)", area: "Ayodhya", active: false }
];
const KEY = "panSevaDemoAppsV1";
function seed() {
  return [
    { id: "PAN-DEMO-1001", name: "Demo Customer", mobile: "9000000001", service: "new-pan", note: "Demo आवेदन", doc: "", status: 1, date: "2026-12-24", operator: "Operator 1 (Demo)" },
    { id: "PAN-DEMO-1002", name: "Demo Customer 2", mobile: "9000000002", service: "correction", note: "नाम सुधार (Demo)", doc: "", status: 3, date: "2026-12-23", operator: "Operator 2 (Demo)" },
    { id: "PAN-DEMO-1003", name: "Demo Customer 3", mobile: "9000000003", service: "reprint", note: "Demo", doc: "", status: 4, date: "2026-12-22", operator: "Operator 1 (Demo)" }
  ];
}
function loadApps() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const a = JSON.parse(raw); if (Array.isArray(a)) return a; }
  } catch (e) { /* ignore */ }
  const s = seed(); saveApps(s); return s;
}
function saveApps(a) { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) { /* ignore */ } }
function serviceTitle(id) { const s = SERVICES.find(x => x.id === id); return s ? s.title : id; }
function statusBadge(i) {
  const cls = i >= 4 ? "done" : (i === 0 ? "pending" : "");
  return '<span class="status ' + cls + '">' + esc(STATUSES[i] || STATUSES[0]) + "</span>";
}
function maskMobile(m) { return "******" + String(m || "").slice(-4); }
function timelineHtml(app) {
  return '<ol class="timeline">' + STATUSES.map((s, i) =>
    '<li class="' + (i <= app.status ? "done" : "") + '">' + esc(s) + "</li>").join("") + "</ol>";
}

/* Services grid + fees + select */
function renderServices() {
  $("#serviceGrid").innerHTML = SERVICES.map(s =>
    '<article class="service-card"><div class="service-icon">' + s.icon + "</div><h3>" + esc(s.title) +
    "</h3><p>" + esc(s.desc) + '</p><button class="btn ghost small" type="button" data-service="' + esc(s.id) +
    '">विवरण देखें</button> <a class="btn primary small" href="#apply" data-apply="' + esc(s.id) + '">सहायता लें</a></article>'
  ).join("");
  $("#feeTable").innerHTML = SERVICES.map(s =>
    "<tr><td><b>" + esc(s.title) + "</b></td><td>" + esc(s.official) + "</td><td>" + esc(s.serviceFee) +
    "</td><td>भुगतान से पहले स्पष्ट बताया जाएगा</td></tr>").join("");
  $("#serviceSelect").innerHTML = SERVICES.map(s =>
    '<option value="' + esc(s.id) + '">' + esc(s.title) + " — " + esc(s.en) + "</option>").join("");
}
function showService(id) {
  const s = SERVICES.find(x => x.id === id); if (!s) return;
  const box = $("#serviceDetail");
  box.innerHTML = "<h2>" + s.icon + " " + esc(s.title) + " <small>" + esc(s.en) + "</small></h2><p>" + esc(s.desc) + "</p>" +
    '<div class="grid three"><article class="card"><h3>📄 ज़रूरी दस्तावेज़</h3><ul>' +
    s.docs.map(d => "<li>" + esc(d) + "</li>").join("") + "</ul></article>" +
    '<article class="card"><h3>🪜 प्रक्रिया</h3><ol>' + s.steps.map(d => "<li>" + esc(d) + "</li>").join("") + "</ol></article>" +
    '<article class="card"><h3>🧾 फीस</h3><p>आधिकारिक फीस: <b>' + esc(s.official) + "</b><br>सेवा शुल्क: <b>" + esc(s.serviceFee) +
    '</b></p><a class="btn primary small" href="#apply" data-apply="' + esc(s.id) + '">सहायता अनुरोध भेजें</a></article></div>';
  box.classList.remove("hidden");
  box.scrollIntoView({ behavior: "smooth" });
}

/* FAQ */
function renderFaq() {
  $("#faqList").innerHTML = FAQS.map(f =>
    "<details><summary>" + esc(f[0]) + "</summary><p>" + esc(f[1]) + "</p></details>").join("");
}

/* Apply form */
function handleApply(ev) {
  ev.preventDefault();
  const f = ev.target, msg = $("#applyMsg");
  const name = f.name.value.trim(), mobile = f.mobile.value.trim(), service = f.service.value;
  const note = f.note.value.trim();
  function fail(t) { msg.textContent = t; msg.className = "msg err"; }
  if (name.length < 3) return fail("कृपया पूरा नाम लिखें।");
  if (!/^[6-9]\d{9}$/.test(mobile)) return fail("कृपया सही 10 अंकों का मोबाइल नंबर डालें।");
  if (/\b\d{12}\b/.test(note) || /[A-Za-z]{5}\d{4}[A-Za-z]/.test(note))
    return fail("नोट में PAN/Aadhaar नंबर न लिखें — सुरक्षा के लिए अनुरोध रोका गया।");
  if (!f.consent.checked) return fail("कृपया सहमति वाला बॉक्स चुनें।");
  const docName = f.doc.files && f.doc.files[0] ? f.doc.files[0].name.slice(0, 80) : "";
  const apps = loadApps();
  const id = "PAN-DEMO-" + (1000 + apps.length + 1);
  apps.unshift({ id, name, mobile, service, note, doc: docName, status: 0,
    date: new Date().toISOString().slice(0, 10), operator: "Operator 1 (Demo)" });
  saveApps(apps);
  msg.textContent = "✅ अनुरोध दर्ज (Demo)। आपकी आवेदन ID: " + id + " — इससे नीचे Track में स्थिति देखें।";
  msg.className = "msg ok";
  f.reset(); renderDashboards();
  toast("अनुरोध दर्ज: " + id);
}

/* Track */
function handleTrack(ev) {
  ev.preventDefault();
  const id = ev.target.trackId.value.trim().toUpperCase();
  const app = loadApps().find(a => a.id.toUpperCase() === id);
  const box = $("#trackResult");
  if (!app) { box.innerHTML = '<p class="msg err">इस ID का कोई डेमो आवेदन नहीं मिला। Demo ID आज़माएँ: PAN-DEMO-1001</p>'; return; }
  box.innerHTML = '<div class="card"><h3>' + esc(app.id) + " — " + esc(serviceTitle(app.service)) + "</h3><p>नाम: " +
    esc(app.name) + " • मोबाइल: " + esc(maskMobile(app.mobile)) + " • तारीख: " + esc(app.date) + "</p>" +
    statusBadge(app.status) + timelineHtml(app) +
    '<p class="muted">यह आंतरिक सहायता-स्थिति है, सरकारी स्थिति नहीं।</p></div>';
}

/* Dashboards */
function appRow(a, actions) {
  return "<tr><td><b>" + esc(a.id) + "</b><br><small>" + esc(a.date) + "</small></td><td>" + esc(a.name) +
    "<br><small>" + esc(maskMobile(a.mobile)) + "</small></td><td>" + esc(serviceTitle(a.service)) +
    "</td><td>" + statusBadge(a.status) + "</td><td>" + (actions || "") + "</td></tr>";
}
function statusSelect(a) {
  return '<select data-status-for="' + esc(a.id) + '" aria-label="Status badlein">' +
    STATUSES.map((s, i) => '<option value="' + i + '"' + (i === a.status ? " selected" : "") + ">" + esc(s) + "</option>").join("") +
    "</select>";
}
function renderDashboards() {
  const apps = loadApps();
  /* Customer */
  $("#tab-customer").innerHTML =
    '<div class="stat-grid"><div class="stat"><b>' + apps.length + "</b>मेरे आवेदन (Demo)</div>" +
    '<div class="stat"><b>' + apps.filter(a => a.status < 4).length + "</b>जारी</div>" +
    '<div class="stat"><b>' + apps.filter(a => a.status >= 4).length + "</b>पूर्ण</div></div>" +
    '<p><a class="btn primary small" href="#apply">+ नया अनुरोध</a></p>' +
    apps.map(a => '<div class="card" style="margin-bottom:12px"><h3>' + esc(a.id) + " — " + esc(serviceTitle(a.service)) +
      "</h3>" + statusBadge(a.status) + timelineHtml(a) + "</div>").join("");
  /* Operator */
  const pending = apps.filter(a => a.status < 4);
  $("#tab-operator").innerHTML =
    '<div class="stat-grid"><div class="stat"><b>' + pending.length + "</b>Pending काम</div>" +
    '<div class="stat"><b>' + apps.filter(a => a.status >= 4).length + "</b>पूर्ण</div></div>" +
    '<div class="table-wrap"><table><thead><tr><th>ID</th><th>ग्राहक</th><th>सेवा</th><th>स्थिति</th><th>कार्रवाई</th></tr></thead><tbody>' +
    apps.map(a => appRow(a, statusSelect(a) + ' <button class="btn ghost small" type="button" data-receipt="' + esc(a.id) + '">रसीद</button>')).join("") +
    "</tbody></table></div><div id=\"receiptBox\"></div>";
  /* Admin */
  $("#tab-admin").innerHTML =
    '<div class="stat-grid"><div class="stat"><b>' + apps.length + "</b>कुल आवेदन</div>" +
    '<div class="stat"><b>' + pending.length + "</b>Pending</div>" +
    '<div class="stat"><b>' + apps.filter(a => a.status >= 4).length + "</b>पूर्ण</div>" +
    '<div class="stat"><b>' + OPERATORS.filter(o => o.active).length + "</b>सक्रिय Operator</div></div>" +
    '<p><button class="btn primary small" type="button" id="csvBtn">CSV Export (मोबाइल masked)</button></p>' +
    '<div class="table-wrap"><table><thead><tr><th>ID</th><th>ग्राहक</th><th>सेवा</th><th>स्थिति</th><th>Operator / स्थिति बदलें</th></tr></thead><tbody>' +
    apps.map(a => appRow(a, esc(a.operator || "-") + "<br>" + statusSelect(a))).join("") +
    "</tbody></table></div><h3 style=\"margin-top:20px\">Operator सूची (Demo)</h3>" +
    '<div class="grid three">' + OPERATORS.map(o => '<article class="card"><h3>' + esc(o.name) + "</h3><p>क्षेत्र: " +
      esc(o.area) + " • " + (o.active ? "✅ सक्रिय" : "⏸️ रोका गया") + "</p></article>").join("") + "</div>";
  const csv = $("#csvBtn");
  if (csv) csv.addEventListener("click", exportCsv);
}
function exportCsv() {
  const rows = [["ID", "Date", "Name", "Mobile (masked)", "Service", "Status", "Operator"]];
  loadApps().forEach(a => rows.push([a.id, a.date, a.name, maskMobile(a.mobile), serviceTitle(a.service), STATUSES[a.status], a.operator || ""]));
  const text = rows.map(r => r.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(",")).join("\n");
  const url = URL.createObjectURL(new Blob(["\ufeff" + text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a"); a.href = url; a.download = "pan-applications-masked.csv"; a.click();
  URL.revokeObjectURL(url); toast("CSV डाउनलोड हो गया (मोबाइल masked)");
}
function showReceipt(id) {
  const a = loadApps().find(x => x.id === id); if (!a) return;
  $("#receiptBox").innerHTML = '<div class="receipt"><h3>🧾 सहायता रसीद (Demo)</h3><p>आवेदन ID: <b>' + esc(a.id) +
    "</b><br>नाम: " + esc(a.name) + "<br>मोबाइल: " + esc(maskMobile(a.mobile)) + "<br>सेवा: " + esc(serviceTitle(a.service)) +
    "<br>स्थिति: " + esc(STATUSES[a.status]) + "<br>तारीख: " + esc(a.date) +
    '</p><p class="muted">आधिकारिक फीस और सेवा शुल्क अलग-अलग दिखाए जाएँगे। यह सरकारी रसीद नहीं है।</p>' +
    '<button class="btn primary small" type="button" id="printBtn">Print करें</button></div>';
  $("#printBtn").addEventListener("click", () => window.print());
}

/* Language toggle (mukhyah shirshak) */
const I18N = {
  hi: { navHome: "होम", navServices: "सेवाएँ", navDocs: "दस्तावेज़ गाइड", navFees: "फीस", navTrack: "ट्रैक करें", navFaq: "FAQ", navDash: "Dashboard (Demo)", navContact: "संपर्क",
    heroTitle: "PAN Card की सभी सेवाओं में सहायता, एक ही जगह",
    heroSub: "नया PAN, नाम/जन्मतिथि सुधार, reprint, e-PAN सहायता और status जानकारी — सही दस्तावेज़, सही प्रक्रिया और आधिकारिक पोर्टल के सीधे लिंक के साथ।",
    heroApply: "सहायता अनुरोध भेजें", heroTrack: "आवेदन ट्रैक करें", servicesTitle: "हमारी सेवाएँ" },
  en: { navHome: "Home", navServices: "Services", navDocs: "Document Guide", navFees: "Fees", navTrack: "Track", navFaq: "FAQ", navDash: "Dashboard (Demo)", navContact: "Contact",
    heroTitle: "Help with all PAN Card services, in one place",
    heroSub: "New PAN, name/DOB correction, reprint, e-PAN help and status guidance — with the right documents, the right process and direct links to official portals.",
    heroApply: "Request Assistance", heroTrack: "Track Application", servicesTitle: "Our Services" }
};
let lang = "hi";
function setLang(l) {
  lang = l;
  $$("[data-i18n]").forEach(el => { const v = I18N[l][el.getAttribute("data-i18n")]; if (v) el.textContent = v; });
  $("#langBtn").textContent = l === "hi" ? "English" : "हिंदी";
  document.documentElement.lang = l;
}

/* Events — koi inline onclick nahi */
document.addEventListener("DOMContentLoaded", () => {
  renderServices(); renderFaq(); renderDashboards();
  $("#applyForm").addEventListener("submit", handleApply);
  $("#trackForm").addEventListener("submit", handleTrack);
  $("#menuBtn").addEventListener("click", () => $("#mainNav").classList.toggle("open"));
  $("#langBtn").addEventListener("click", () => setLang(lang === "hi" ? "en" : "hi"));
  document.addEventListener("click", ev => {
    const svc = ev.target.closest("[data-service]");
    if (svc) showService(svc.getAttribute("data-service"));
    const ap = ev.target.closest("[data-apply]");
    if (ap) $("#serviceSelect").value = ap.getAttribute("data-apply");
    const tab = ev.target.closest(".tab");
    if (tab) {
      $$(".tab").forEach(t => t.classList.toggle("active", t === tab));
      ["customer", "operator", "admin"].forEach(k =>
        $("#tab-" + k).classList.toggle("hidden", k !== tab.getAttribute("data-tab")));
    }
    const rec = ev.target.closest("[data-receipt]");
    if (rec) showReceipt(rec.getAttribute("data-receipt"));
  });
  document.addEventListener("change", ev => {
    const sel = ev.target.closest("[data-status-for]");
    if (!sel) return;
    const apps = loadApps();
    const app = apps.find(a => a.id === sel.getAttribute("data-status-for"));
    if (app) { app.status = Number(sel.value); saveApps(apps); renderDashboards(); toast(app.id + " स्थिति अपडेट: " + STATUSES[app.status]); }
  });
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
});
