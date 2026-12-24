"use strict";
/* PAN Seva Sahayata — Independent PAN assistance portal (NOT a government website, does not issue PAN).
   Backend: /api (Vercel Serverless + Neon). PAN/Aadhaar number ya OTP kabhi nahi manga jata.
   Clean-URL SPA: pathname se route, vercel.json rewrites sab index.html par bhejte hain. */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
function esc(v) {
  return String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.classList.remove("hidden");
  setTimeout(() => t.classList.add("hidden"), 3600);
}

/* ---------- Language (Hindi / English toggle) ---------- */
let LANG = "hi";
try { LANG = localStorage.getItem("panSevaLang") === "en" ? "en" : "hi"; } catch (e) {}
const B = (hi, en) => ({ hi, en });
function t(v) { return v && typeof v === "object" && !Array.isArray(v) ? (v[LANG] || v.hi || "") : v; }
function tArr(v) { return (v && v[LANG]) || (v && v.hi) || []; }
const UI = {
  home: B("होम", "Home"), services: B("PAN Card Services", "PAN Card Services"),
  info: B("PAN Information", "PAN Information"), other: B("Other Services", "Other Services"),
  help: B("Help & Support", "Help & Support"), support: B("Customer Support", "Customer Support"),
  login: B("Login", "Login"), register: B("Register", "Register"), account: B("My Account", "My Account"),
  indep: B("Independent Portal — सरकारी वेबसाइट नहीं", "Independent Portal — Not a Govt. Website"),
  applyBtn: B("सहायता अनुरोध भेजें", "Apply for Assistance"), trackBtn: B("आवेदन ट्रैक करें", "Track Request"),
  viewDetails: B("विवरण देखें", "View Details"), getHelp: B("सहायता लें", "Get Assistance"),
  closed: B("अभी बंद है", "Currently Closed"), official: B("आधिकारिक पोर्टल", "Official Portals"),
  readMore: B("और पढ़ें", "Read More"), source: B("स्रोत", "Source"),
  who: B("कौन आवेदन कर सकता है", "Who Can Apply"), form: B("कौन-सा फॉर्म", "Which Form"),
  docs: B("ज़रूरी दस्तावेज़", "Documents Required"), fee: B("फीस की जानकारी", "Fee Information"),
  time: B("समय कितना लगता है", "Processing Time"), process: B("प्रक्रिया — चरण दर चरण", "Process — Step by Step"),
  faq: B("अक्सर पूछे जाने वाले सवाल", "Frequently Asked Questions"),
  officialLinks: B("आधिकारिक लिंक", "Official Links"),
  finalNote: B("अंतिम पुष्टि हमेशा आधिकारिक पोर्टल पर करें — नियम और फीस बदल सकते हैं।",
               "Always confirm finally on the official portal — rules and fees can change."),
  noSecret: B("अपना PAN नंबर, Aadhaar नंबर या OTP किसी को न दें — हमें भी नहीं। OTP केवल आधिकारिक पोर्टल पर स्वयं दर्ज करें।",
              "Never share your PAN number, Aadhaar number or OTP with anyone — including us. Enter OTP only yourself on the official portal."),
  serviceCharge: B("हमारा सेवा शुल्क", "Our Service Charge"), free: B("₹0 (मुफ़्त)", "₹0 (Free)"),
  loading: B("लोड हो रहा है…", "Loading…")
};

/* ---------- Inline SVG icons (stroke, currentColor) ---------- */
const ICON_PATHS = {
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
  bolt: '<path d="M13 2 4 14h6l-1 8 9-12h-6l1-8z"/>',
  edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>',
  print: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  shield: '<path d="M12 22s8-3.6 8-10V5l-8-3-8 3v7c0 6.4 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M9 13h6M9 17h6"/>',
  fee: '<circle cx="12" cy="12" r="9"/><path d="M9 8h6M9 11h6M15 8c0 3-3 4-6 4l6 5"/>',
  form: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 7h8M8 11h8M8 15h5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
  pin: '<path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11z"/><circle cx="12" cy="10" r="2.6"/>',
  code: '<path d="m8 6-6 6 6 6M16 6l6 6-6 6"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.13.96.36 1.9.7 2.8a2 2 0 0 1-.45 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.45c.9.34 1.84.57 2.8.7A2 2 0 0 1 22 16.9z"/>',
  track: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 3"/>',
  alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  refund: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  news: '<path d="M4 22h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0V9"/><path d="M18 14h-8M15 18h-5M10 6h8v4h-8z"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>',
  building: '<rect x="4" y="2" width="16" height="20" rx="1"/><path d="M9 22v-4h6v4M8 6h.01M16 6h.01M8 10h.01M16 10h.01M8 14h.01M16 14h.01"/>'
};
function icon(name) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    (ICON_PATHS[name] || ICON_PATHS.card) + "</svg>";
}

/* ---------- Official portals (real links only) ---------- */
const OFFICIAL = {
  incometax: { name: "Income Tax e-Filing", url: "https://www.incometax.gov.in", host: "incometax.gov.in",
    desc: B("Instant e-PAN (मुफ़्त), PAN-Aadhaar link status", "Instant e-PAN (free), PAN-Aadhaar link status") },
  protean: { name: "Protean (पूर्व NSDL / formerly NSDL)", url: "https://tinpan.proteantech.in", host: "tinpan.proteantech.in",
    desc: B("नया PAN, correction, reprint, status", "New PAN, correction, reprint, status") },
  utiitsl: { name: "UTIITSL PAN Services", url: "https://www.pan.utiitsl.com", host: "pan.utiitsl.com",
    desc: B("नया PAN, correction, reprint, status", "New PAN, correction, reprint, status") }
};
function officialCards() {
  return '<div class="grid three">' + Object.values(OFFICIAL).map(o =>
    '<a class="official" href="' + o.url + '" target="_blank" rel="noopener noreferrer"><b>' + esc(o.name) +
    "</b><span>" + esc(t(o.desc)) + "</span><em>" + esc(o.host) + " ↗</em></a>").join("") + "</div>";
}
function officialLinkList(keys) {
  return '<div class="link-list">' + keys.map(k => {
    const o = OFFICIAL[k];
    return '<a href="' + o.url + '" target="_blank" rel="noopener noreferrer">' + esc(o.name) +
      "<span>" + esc(o.host) + " ↗</span></a>";
  }).join("") + "</div>";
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
  try { return new Date(v).toLocaleString(LANG === "hi" ? "hi-IN" : "en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }); }
  catch (e) { return String(v || ""); }
}
function maskMobile(m) { return "******" + String(m || "").slice(-4); }

/* ---------- Services (route slug + backend api slug) ---------- */
const SERVICES = [
  { id: "new-pan", api: "new-pan", icon: "card",
    title: B("नया PAN Card", "New PAN Card"),
    short: B("पहली बार PAN बनवाने में सहायता — सही फॉर्म और दस्तावेज़ मार्गदर्शन।",
             "Help applying for a PAN for the first time — right form, right documents."),
    who: B("जिसके पास अभी तक PAN नहीं है — भारतीय नागरिक, नाबालिग (अभिभावक के माध्यम से), कंपनी, फर्म, ट्रस्ट या अन्य संस्था। एक व्यक्ति के पास केवल एक PAN होना चाहिए; दूसरा PAN रखना नियमों के विरुद्ध है।",
           "Anyone who does not have a PAN yet — Indian citizens, minors (through a guardian), companies, firms, trusts and other entities. One person must hold only one PAN; holding a second PAN is against the rules."),
    form: B("1 अप्रैल 2026 से: भारतीय नागरिक (Individual) — Form 93, भारतीय संस्था — Form 94, विदेशी Individual — Form 95, विदेशी संस्था — Form 96। पुराने Form 49A/49AA अब नए आवेदन के लिए नहीं हैं।",
            "From 1 April 2026: Indian individual — Form 93, Indian entity — Form 94, foreign individual — Form 95, foreign entity — Form 96. The old Form 49A/49AA are no longer for new applications."),
    docs: { hi: ["पहचान प्रमाण — Aadhaar, Voter ID, Passport या Driving Licence में से कोई एक", "पता प्रमाण — Aadhaar, हाल का बिजली/पानी बिल, बैंक स्टेटमेंट आदि", "जन्मतिथि प्रमाण — जन्म प्रमाण पत्र, 10वीं मार्कशीट/प्रमाण पत्र आदि", "हाल की रंगीन फोटो और साफ हस्ताक्षर (e-KYC मार्ग में Aadhaar फोटो चल सकती है)", "संस्था के लिए — Registration/Incorporation प्रमाण पत्र, साझेदारी विलेख आदि"],
            en: ["Identity proof — Aadhaar, Voter ID, Passport or Driving Licence", "Address proof — Aadhaar, recent utility bill, bank statement etc.", "Date of birth proof — birth certificate, Class 10 marksheet/certificate etc.", "Recent colour photo and clear signature (Aadhaar photo may work in e-KYC mode)", "For entities — registration/incorporation certificate, partnership deed etc."] },
    fee: B("आधिकारिक फीस अधिकृत पोर्टल (Protean/UTIITSL) पर आवेदन के समय दिखती है और बदल सकती है, इसलिए यहाँ कोई रकम नहीं लिखी गई है। हमारा सेवा शुल्क उससे अलग और पहले से स्पष्ट होगा।",
           "The official fee is shown on the authorised portal (Protean/UTIITSL) at application time and can change, so no amount is quoted here. Our service charge is separate and stated upfront."),
    time: B("आवेदन सही दस्तावेज़ों के साथ जमा होने के बाद e-PAN सामान्यतः पहले email पर आता है और भौतिक कार्ड डाक से बाद में पहुँचता है। सही समय पोर्टल और डाक पर निर्भर है — कोई निश्चित दिन का वादा हम नहीं करते।",
            "After a correct submission, the e-PAN usually arrives by email first and the physical card follows by post. Exact time depends on the portal and postal delivery — we do not promise a fixed number of days."),
    steps: { hi: ["सहायता अनुरोध भेजें या सीधे अधिकृत पोर्टल खोलें", "दस्तावेज़ तैयार करें और सही फॉर्म (93/94/95/96) चुनें", "Protean या UTIITSL पोर्टल पर ऑनलाइन आवेदन भरें", "आधिकारिक फीस पोर्टल पर स्वयं जमा करें, acknowledgement नंबर संभालें", "Acknowledgement नंबर से status देखें", "e-PAN email पर और कार्ड डाक से प्राप्त करें"],
             en: ["Send an assistance request or open an authorised portal directly", "Prepare documents and pick the right form (93/94/95/96)", "Fill the online application on Protean or UTIITSL", "Pay the official fee yourself on the portal and save the acknowledgement number", "Track status with the acknowledgement number", "Receive e-PAN by email and the card by post"] },
    links: ["protean", "utiitsl", "incometax"],
    faq: [
      { q: B("क्या मैं दो PAN रख सकता हूँ?", "Can I hold two PANs?"),
        a: B("नहीं। एक व्यक्ति का एक ही PAN होना चाहिए। गलती से दो बन गए हों तो अतिरिक्त PAN surrender करने की प्रक्रिया आधिकारिक पोर्टल पर देखें।",
             "No. One person must have only one PAN. If a second was created by mistake, check the surrender process on the official portal.") },
      { q: B("नाबालिग का PAN बन सकता है?", "Can a minor get a PAN?"),
        a: B("हाँ, अभिभावक के माध्यम से आवेदन होता है और अभिभावक के दस्तावेज़ लगते हैं। वयस्क होने पर फोटो/हस्ताक्षर update कराना होता है।",
             "Yes, through a guardian with the guardian's documents. Photo/signature must be updated after turning major.") }
    ] },
  { id: "instant-e-pan", api: "epan", icon: "bolt",
    title: B("Instant e-PAN", "Instant e-PAN"),
    short: B("Aadhaar से मुफ़्त Instant e-PAN की प्रक्रिया — OTP आप स्वयं आधिकारिक पोर्टल पर डालेंगे।",
             "Free Instant e-PAN using Aadhaar — you enter the OTP yourself on the official portal."),
    who: B("वह भारतीय नागरिक जिसके पास PAN नहीं है, Aadhaar है और Aadhaar से जुड़ा मोबाइल चालू है। यह सुविधा केवल Individual के लिए है; संस्था या विदेशी आवेदक के लिए नहीं।",
           "Indian individuals who have no PAN, hold an Aadhaar, and have the Aadhaar-linked mobile active. This facility is for individuals only, not entities or foreign applicants."),
    form: B("कोई कागज़ी फॉर्म नहीं — Income Tax e-Filing पोर्टल पर 'Instant e-PAN' सेवा से ऑनलाइन आवेदन होता है।",
            "No paper form — it is done online through the 'Instant e-PAN' service on the Income Tax e-Filing portal."),
    docs: { hi: ["Aadhaar (नंबर हमें कभी न दें)", "Aadhaar से जुड़ा मोबाइल — OTP वहीं आएगा", "जन्मतिथि के लिए DigiLocker पहुँच (जहाँ लागू हो)"],
            en: ["Aadhaar (never share the number with us)", "Aadhaar-linked mobile — the OTP arrives there", "DigiLocker access for date of birth (where applicable)"] },
    fee: B("Instant e-PAN Income Tax e-Filing पोर्टल पर मुफ़्त है। यदि कोई इसके लिए सरकारी फीस माँगे तो सावधान रहें। हमारी सहायता का सेवा शुल्क, यदि लिया जाए, तो पहले से स्पष्ट होगा।",
           "Instant e-PAN is free on the Income Tax e-Filing portal. Be careful if anyone demands a government fee for it. Any service charge from us will be stated upfront."),
    time: B("सफल e-KYC के बाद e-PAN PDF सामान्यतः शीघ्र ही डाउनलोड के लिए उपलब्ध हो जाता है; भौतिक कार्ड इस मार्ग से नहीं आता, वह अलग से reprint से मँगाना होता है।",
            "After successful e-KYC the e-PAN PDF is usually available for download soon; no physical card comes through this route — order it separately via reprint if needed."),
    steps: { hi: ["incometax.gov.in खोलकर Instant e-PAN सेवा चुनें", "'Get New e-PAN' विकल्प लें", "Aadhaar विवरण और OTP स्वयं आधिकारिक पोर्टल पर डालें", "विवरण जाँचकर जमा करें", "e-PAN PDF डाउनलोड करके सुरक्षित रखें"],
             en: ["Open incometax.gov.in and choose the Instant e-PAN service", "Select 'Get New e-PAN'", "Enter Aadhaar details and OTP yourself on the official portal", "Verify details and submit", "Download and safely keep the e-PAN PDF"] },
    links: ["incometax"],
    faq: [
      { q: B("क्या Instant e-PAN असली PAN है?", "Is Instant e-PAN a real PAN?"),
        a: B("हाँ, यह पूर्ण वैध PAN है, बस कार्ड की जगह PDF मिलता है। भौतिक कार्ड चाहिए तो बाद में reprint का आवेदन करें।",
             "Yes, it is a fully valid PAN, issued as a PDF instead of a card. Apply for a reprint later if you need the physical card.") },
      { q: B("Aadhaar मोबाइल बंद है, क्या होगा?", "My Aadhaar mobile is inactive. What then?"),
        a: B("OTP नहीं आएगा, इसलिए पहले Aadhaar में मोबाइल update कराएँ या दस्तावेज़ आधारित सामान्य PAN आवेदन (Form 93) का मार्ग लें।",
             "The OTP will not arrive, so first update the mobile in Aadhaar or use the document-based regular PAN application (Form 93).") }
    ] },
  { id: "pan-correction", api: "correction", icon: "edit",
    title: B("PAN Correction", "PAN Correction"),
    short: B("नाम, जन्मतिथि, पता, पिता का नाम, फोटो या हस्ताक्षर में सुधार।",
             "Correct name, date of birth, address, father's name, photo or signature."),
    who: B("जिसके मौजूदा PAN में कोई जानकारी गलत है — जैसे नाम की वर्तनी, जन्मतिथि, पता, फोटो या हस्ताक्षर। शादी के बाद नाम बदलने या Aadhaar से विवरण मेल न खाने पर भी यही प्रक्रिया है।",
           "Anyone whose existing PAN has wrong details — name spelling, date of birth, address, photo or signature. The same process applies after a name change or when details do not match Aadhaar."),
    form: B("Individual के लिए CR-01, Non-Individual (संस्था) के लिए CR-02। सुधार का प्रकार आवेदन में स्पष्ट चुनना होता है।",
            "CR-01 for individuals, CR-02 for non-individuals (entities). The type of correction must be clearly selected in the application."),
    docs: { hi: ["मौजूदा PAN की जानकारी (नंबर हमें न दें — पोर्टल पर स्वयं डालें)", "सुधार का प्रमाण — जैसे सही नाम/जन्मतिथि वाला दस्तावेज़", "पहचान व पता प्रमाण", "नई फोटो व हस्ताक्षर (यदि बदल रहे हों)"],
            en: ["Existing PAN details (do not share the number with us — enter it on the portal yourself)", "Proof of the correction — document showing the correct name/date of birth", "Identity and address proof", "New photo and signature (if changing them)"] },
    fee: B("आधिकारिक फीस अधिकृत पोर्टल पर आवेदन के समय दिखती है। हमारा सेवा शुल्क अलग और पहले से स्पष्ट होगा — कोई invented रकम यहाँ नहीं लिखी है।",
           "The official fee is shown on the authorised portal at application time. Our service charge is separate and stated upfront — no invented amount is quoted here."),
    time: B("सुधरा हुआ e-PAN सामान्यतः पहले email पर और कार्ड डाक से बाद में आता है। दस्तावेज़ अधूरे हों तो आपत्ति (objection) आ सकती है, जिससे समय बढ़ता है।",
            "The corrected e-PAN usually arrives by email first and the card by post later. Incomplete documents can raise an objection, which adds time."),
    steps: { hi: ["क्या सुधारना है, वह तय करें और उसका प्रमाण दस्तावेज़ तैयार करें", "Protean या UTIITSL पोर्टल पर correction आवेदन खोलें (CR-01/CR-02)", "केवल वही खाने बदलें जिनमें सुधार है, बाकी विवरण जैसा है वैसा रखें", "फीस पोर्टल पर स्वयं जमा करें, acknowledgement संभालें", "Status देखें और सुधरा e-PAN/कार्ड प्राप्त करें"],
             en: ["Decide what needs correction and prepare its proof document", "Open the correction application on Protean or UTIITSL (CR-01/CR-02)", "Change only the fields being corrected; keep the rest as-is", "Pay the fee yourself on the portal and save the acknowledgement", "Track status and receive the corrected e-PAN/card"] },
    links: ["protean", "utiitsl"],
    faq: [
      { q: B("सुधार पर PAN नंबर बदल जाएगा?", "Will my PAN number change after correction?"),
        a: B("नहीं, PAN नंबर वही रहता है, केवल जानकारी सुधरती है और नया कार्ड जारी होता है।",
             "No, the PAN number stays the same; only the details are corrected and a fresh card is issued.") },
      { q: B("नाम Aadhaar से अलग है, पहले क्या ठीक करूँ?", "My name differs from Aadhaar. What do I fix first?"),
        a: B("जिस दस्तावेज़ में गलती है उसे ठीक करें। PAN-Aadhaar link के लिए दोनों में नाम और जन्मतिथि का मेल ज़रूरी है।",
             "Correct whichever document is wrong. For PAN-Aadhaar linking, name and date of birth must match in both.") }
    ] },
  { id: "pan-reprint", api: "reprint", icon: "print",
    title: B("PAN Reprint", "PAN Reprint"),
    short: B("खोया या खराब हुआ कार्ड दोबारा मँगाएँ — बिना जानकारी बदले।",
             "Get a lost or damaged card reprinted — with no change in details."),
    who: B("जिसका PAN कार्ड खो गया, खराब हो गया, या Instant e-PAN के बाद भौतिक कार्ड चाहिए। विवरण में कोई बदलाव नहीं होना चाहिए; बदलाव हो तो correction का मार्ग लें।",
           "Anyone whose PAN card is lost or damaged, or who wants a physical card after Instant e-PAN. There must be no change in details; if there is, use the correction route."),
    form: B("Reprint का आवेदन उसी एजेंसी के पोर्टल पर होता है जिसने PAN जारी किया था (Protean या UTIITSL)। कार्ड के पीछे या पुराने पत्र से एजेंसी पहचानी जा सकती है।",
            "Reprint is applied on the portal of the agency that issued the PAN (Protean or UTIITSL). The agency can be identified from the back of the card or old letters."),
    docs: { hi: ["PAN विवरण (नंबर हमें न दें — पोर्टल पर स्वयं डालें)", "पहचान प्रमाण", "वर्तमान पता — कार्ड वहीं भेजा जाएगा"],
            en: ["PAN details (do not share the number with us — enter it on the portal yourself)", "Identity proof", "Current address — the card is sent there"] },
    fee: B("Reprint की आधिकारिक फीस पोर्टल पर आवेदन के समय दिखती है। हमारा सेवा शुल्क अलग और पहले से स्पष्ट होगा।",
           "The official reprint fee is shown on the portal at application time. Our service charge is separate and stated upfront."),
    time: B("आवेदन स्वीकार होने के बाद कार्ड डाक से भेजा जाता है; e-PAN प्रति email पर भी मिल सकती है। डाक का समय क्षेत्र अनुसार बदलता है।",
            "After acceptance the card is dispatched by post; an e-PAN copy may also arrive by email. Postal time varies by area."),
    steps: { hi: ["पहचानें कि PAN किस एजेंसी (Protean/UTIITSL) से बना था", "उसी पोर्टल पर reprint विकल्प खोलें", "विवरण और वर्तमान पता स्वयं डालकर जाँचें", "फीस पोर्टल पर स्वयं जमा करें", "Status देखें, कार्ड डाक से प्राप्त करें"],
             en: ["Identify which agency (Protean/UTIITSL) issued the PAN", "Open the reprint option on that portal", "Enter and verify details and current address yourself", "Pay the fee yourself on the portal", "Track status and receive the card by post"] },
    links: ["protean", "utiitsl"],
    faq: [
      { q: B("पता बदल गया है, reprint से नया पता आ जाएगा?", "My address changed. Will reprint update it?"),
        a: B("नहीं, reprint में वही जानकारी छपती है जो रिकॉर्ड में है। पता बदलना हो तो correction (CR-01) करें।",
             "No, reprint prints what is on record. Use correction (CR-01) to change the address.") },
      { q: B("एजेंसी कैसे पता करूँ?", "How do I find the issuing agency?"),
        a: B("पुराने कार्ड/पत्र पर एजेंसी का नाम होता है। न पता हो तो दोनों पोर्टल पर reprint पृष्ठ पर विवरण डालकर जाँच की जा सकती है।",
             "The agency name appears on the old card/letter. If unknown, you can check by entering details on either portal's reprint page.") }
    ] },
  { id: "epan-download", api: "epan", icon: "download",
    title: B("e-PAN Download", "e-PAN Download"),
    short: B("अपने PAN की PDF प्रति (e-PAN) आधिकारिक पोर्टल से डाउनलोड करने की जानकारी।",
             "How to download the PDF copy (e-PAN) of your PAN from official portals."),
    who: B("जिसके पास पहले से PAN है और उसकी डिजिटल प्रति चाहिए — बैंक, नौकरी या KYC के लिए। e-PAN भौतिक कार्ड जितना ही वैध है।",
           "Anyone who already has a PAN and needs its digital copy — for bank, job or KYC. The e-PAN is as valid as the physical card."),
    form: B("कोई फॉर्म नहीं — जिस एजेंसी ने PAN जारी किया (Protean/UTIITSL) या e-Filing पोर्टल (Instant e-PAN वालों के लिए) से डाउनलोड होता है।",
            "No form — download from the issuing agency (Protean/UTIITSL), or the e-Filing portal for Instant e-PAN holders."),
    docs: { hi: ["PAN विवरण (नंबर हमें न दें — पोर्टल पर स्वयं डालें)", "पंजीकृत मोबाइल/email — OTP या लिंक वहीं आएगा", "जन्मतिथि (पहचान जाँच के लिए)"],
            en: ["PAN details (do not share the number with us — enter it on the portal yourself)", "Registered mobile/email — OTP or link arrives there", "Date of birth (for identity check)"] },
    fee: B("हाल के आवेदन के साथ e-PAN सामान्यतः email पर मुफ़्त आता है; पुराने PAN की प्रति के लिए पोर्टल पर शुल्क लग सकता है — वर्तमान शुल्क पोर्टल पर ही देखें, यहाँ कोई रकम नहीं लिखी है।",
           "With a recent application the e-PAN usually arrives free by email; a copy for an old PAN may carry a portal charge — check the current charge on the portal itself; no amount is quoted here."),
    time: B("सफल सत्यापन के बाद PDF सामान्यतः तुरंत या email लिंक से मिल जाता है।",
            "After successful verification the PDF is usually available immediately or through an email link."),
    steps: { hi: ["जिस एजेंसी से PAN बना था, उसका पोर्टल खोलें (या Instant e-PAN के लिए e-Filing)", "e-PAN download विकल्प चुनें", "PAN विवरण और OTP स्वयं पोर्टल पर डालें", "PDF डाउनलोड करके सुरक्षित जगह रखें — किसी अनजान को न भेजें"],
             en: ["Open the issuing agency's portal (or e-Filing for Instant e-PAN)", "Choose the e-PAN download option", "Enter PAN details and OTP yourself on the portal", "Download the PDF and keep it safe — do not send it to strangers"] },
    links: ["protean", "utiitsl", "incometax"],
    faq: [
      { q: B("e-PAN का password क्या होता है?", "What is the e-PAN PDF password?"),
        a: B("आमतौर पर PDF आपकी जन्मतिथि (DDMMYYYY प्रारूप) से खुलता है। सही प्रारूप email/पोर्टल पर बताया जाता है।",
             "The PDF usually opens with your date of birth in DDMMYYYY format. The exact format is stated in the email/portal.") },
      { q: B("पंजीकृत मोबाइल बंद है तो?", "What if my registered mobile is inactive?"),
        a: B("पहले correction प्रक्रिया से संपर्क विवरण update कराएँ, फिर e-PAN डाउनलोड करें।",
             "First update contact details through the correction process, then download the e-PAN.") }
    ] },
  { id: "pan-status", api: "status", icon: "search",
    title: B("PAN Status", "PAN Application Status"),
    short: B("आवेदन की असली स्थिति acknowledgement नंबर से आधिकारिक पोर्टल पर देखने में मार्गदर्शन।",
             "Guidance to check your real application status with the acknowledgement number on the official portal."),
    who: B("जिसने नया PAN, correction या reprint का आवेदन किया है और जानना चाहता है कि वह किस चरण में है — जाँच, आपत्ति, छपाई या डाक।",
           "Anyone who applied for a new PAN, correction or reprint and wants to know its stage — verification, objection, printing or dispatch."),
    form: B("कोई फॉर्म नहीं — आवेदन के समय मिला acknowledgement/reference नंबर ही कुंजी है। वह नंबर किसी अनजान को न दें।",
            "No form — the acknowledgement/reference number received at application time is the key. Do not share it with strangers."),
    docs: { hi: ["Acknowledgement / Reference नंबर (आधिकारिक पोर्टल पर स्वयं डालें)", "आवेदन में दिया नाम और जन्मतिथि"],
            en: ["Acknowledgement / reference number (enter it on the official portal yourself)", "Name and date of birth given in the application"] },
    fee: B("Status देखना आधिकारिक पोर्टल पर मुफ़्त है। हमारी वेबसाइट की tracking केवल हमारी आंतरिक सहायता-स्थिति दिखाती है, सरकारी स्थिति नहीं।",
           "Checking status on the official portal is free. Tracking on our website shows only our internal assistance status, not the government status."),
    time: B("Status तुरंत दिखता है। यदि 'objection' या दस्तावेज़ कमी दिखे तो पोर्टल पर बताए अनुसार दस्तावेज़ फिर से भेजें, वरना आवेदन अटका रहेगा।",
            "Status shows instantly. If an objection or document shortfall appears, resubmit documents as directed on the portal, otherwise the application stays stuck."),
    steps: { hi: ["जिस पोर्टल पर आवेदन किया था (Protean/UTIITSL), वही खोलें", "Status / Track Application विकल्प चुनें", "Acknowledgement नंबर और जन्मतिथि स्वयं डालें", "स्थिति पढ़ें — आपत्ति हो तो निर्देश अनुसार दस्तावेज़ भेजें"],
             en: ["Open the portal where you applied (Protean/UTIITSL)", "Choose the Status / Track Application option", "Enter the acknowledgement number and date of birth yourself", "Read the status — if there is an objection, send documents as directed"] },
    links: ["protean", "utiitsl", "incometax"],
    faq: [
      { q: B("Acknowledgement नंबर खो गया तो?", "I lost my acknowledgement number. What now?"),
        a: B("आवेदन की email/SMS रसीद में नंबर होता है। न मिले तो उसी एजेंसी के सहायता माध्यम से संपर्क करें; हम नंबर नहीं रखते।",
             "The number is in your application email/SMS receipt. If not found, contact that agency's support; we do not store it.") },
      { q: B("यहाँ की tracking और सरकारी status में क्या अंतर है?", "How is tracking here different from government status?"),
        a: B("यहाँ की tracking हमारे सहायता अनुरोध की स्थिति है। असली सरकारी स्थिति केवल आधिकारिक पोर्टल पर acknowledgement नंबर से मिलती है।",
             "Tracking here is the status of your assistance request with us. The real government status is only on the official portal with the acknowledgement number.") }
    ] },
  { id: "pan-aadhaar", api: "pan-aadhaar", icon: "link",
    title: B("PAN-Aadhaar Link", "PAN-Aadhaar Linking"),
    short: B("PAN-Aadhaar link की स्थिति और प्रक्रिया की जानकारी — link केवल आधिकारिक पोर्टल पर होता है।",
             "PAN-Aadhaar link status and process information — linking happens only on the official portal."),
    who: B("वह PAN धारक जिसे नियमों के अनुसार Aadhaar से link करना आवश्यक है और जिसने अभी तक नहीं किया, या जो link की स्थिति जाँचना चाहता है। छूट की श्रेणियाँ नियमों में दी हैं — अपनी स्थिति आधिकारिक पोर्टल पर जाँचें।",
           "PAN holders who are required to link Aadhaar under the rules and have not yet done so, or who want to check link status. Exempt categories are defined in the rules — check your position on the official portal."),
    form: B("कोई कागज़ी फॉर्म नहीं — Income Tax e-Filing पोर्टल पर 'Link Aadhaar' सेवा से ऑनलाइन होता है।",
            "No paper form — it is done online through the 'Link Aadhaar' service on the Income Tax e-Filing portal."),
    docs: { hi: ["PAN व Aadhaar (नंबर हमें न दें — पोर्टल पर स्वयं डालें)", "Aadhaar से जुड़ा मोबाइल — OTP के लिए", "दोनों में नाम और जन्मतिथि का मेल होना चाहिए"],
            en: ["PAN and Aadhaar (do not share numbers with us — enter them on the portal yourself)", "Aadhaar-linked mobile — for OTP", "Name and date of birth must match in both"] },
    fee: B("Link पर लागू शुल्क/नियम समय के साथ बदलते रहे हैं, इसलिए यहाँ कोई रकम नहीं लिखी है — वर्तमान शुल्क और प्रक्रिया e-Filing पोर्टल पर ही देखें और वहीं जमा करें।",
           "The applicable fee/rules for linking have changed over time, so no amount is quoted here — check the current fee and process on the e-Filing portal and pay there itself."),
    time: B("सफल अनुरोध के बाद link की पुष्टि पोर्टल पर status से जाँची जा सकती है; विवरण में अंतर हो तो पहले correction कराना पड़ सकता है।",
            "After a successful request, link confirmation can be checked via status on the portal; if details differ, a correction may be needed first."),
    steps: { hi: ["incometax.gov.in पर 'Link Aadhaar Status' से पहले स्थिति जाँचें", "Link न हो तो 'Link Aadhaar' सेवा खोलें", "PAN, Aadhaar और OTP स्वयं आधिकारिक पोर्टल पर डालें", "लागू शुल्क हो तो पोर्टल के निर्देश अनुसार वहीं जमा करें", "कुछ समय बाद status फिर जाँचकर पुष्टि करें"],
             en: ["First check status via 'Link Aadhaar Status' on incometax.gov.in", "If not linked, open the 'Link Aadhaar' service", "Enter PAN, Aadhaar and OTP yourself on the official portal", "If a fee applies, pay it there as directed by the portal", "Recheck status after some time to confirm"] },
    links: ["incometax"],
    faq: [
      { q: B("Link न करने से क्या होगा?", "What happens if I do not link?"),
        a: B("नियमों के अनुसार PAN निष्क्रिय (inoperative) हो सकता है, जिससे बैंक/कर संबंधी काम अटक सकते हैं। वर्तमान नियम आधिकारिक पोर्टल पर देखें।",
             "Under the rules the PAN can become inoperative, which can block banking/tax work. Check the current rules on the official portal.") },
      { q: B("नाम में अंतर है, link नहीं हो रहा?", "Name mismatch is blocking the link. What to do?"),
        a: B("पहले PAN या Aadhaar — जिसमें गलती है — उसे सुधारें, फिर link का प्रयास करें।",
             "First correct whichever is wrong — PAN or Aadhaar — then try linking again.") }
    ] },
  { id: "pan-verification", api: "status", icon: "shield",
    title: B("PAN Verification", "PAN Verification"),
    short: B("PAN वैध है या नहीं, यह आधिकारिक माध्यम से जाँचने की जानकारी।",
             "How to verify whether a PAN is valid through official channels."),
    who: B("वह व्यक्ति या संस्था जिसे अपने या (सहमति से) किसी के PAN की वैधता जाँचनी है — जैसे बैंक KYC या नौकरी के समय। किसी और का PAN बिना सहमति जाँचना या उपयोग करना उचित नहीं है।",
           "Individuals or organisations who need to verify their own PAN, or someone else's with consent — for example during bank KYC or hiring. Verifying or using another person's PAN without consent is not appropriate."),
    form: B("कोई फॉर्म नहीं — Income Tax e-Filing पोर्टल पर 'Verify Your PAN' जैसी सेवा उपलब्ध है; संस्थाओं के लिए अलग सत्यापन माध्यम होते हैं।",
            "No form — services like 'Verify Your PAN' are available on the Income Tax e-Filing portal; organisations have separate verification channels."),
    docs: { hi: ["PAN विवरण (नंबर हमें न दें — पोर्टल पर स्वयं डालें)", "PAN पर दर्ज नाम और जन्मतिथि", "पंजीकृत मोबाइल — OTP के लिए"],
            en: ["PAN details (do not share the number with us — enter it on the portal yourself)", "Name and date of birth as on the PAN", "Registered mobile — for OTP"] },
    fee: B("अपने PAN की सामान्य जाँच आधिकारिक पोर्टल पर उपलब्ध सेवा से होती है; संस्थागत सत्यापन की शर्तें पोर्टल पर देखें। यहाँ कोई रकम नहीं लिखी है।",
           "Basic verification of your own PAN is through the official portal service; institutional verification terms are on the portal. No amount is quoted here."),
    time: B("जाँच का परिणाम सामान्यतः तुरंत दिखता है — PAN सक्रिय है, निष्क्रिय है या विवरण मेल नहीं खाता।",
            "The result usually shows immediately — whether the PAN is active, inoperative, or details do not match."),
    steps: { hi: ["incometax.gov.in खोलकर PAN verification सेवा चुनें", "PAN विवरण, नाम, जन्मतिथि और OTP स्वयं डालें", "परिणाम पढ़ें — निष्क्रिय दिखे तो PAN-Aadhaar link की स्थिति जाँचें", "विवरण मेल न खाए तो correction प्रक्रिया देखें"],
             en: ["Open incometax.gov.in and choose the PAN verification service", "Enter PAN details, name, date of birth and OTP yourself", "Read the result — if inoperative, check PAN-Aadhaar link status", "If details do not match, see the correction process"] },
    links: ["incometax"],
    faq: [
      { q: B("PAN 'inoperative' दिख रहा है, क्यों?", "Why does my PAN show as 'inoperative'?"),
        a: B("आम कारण PAN-Aadhaar link न होना है। पहले link status जाँचें और आधिकारिक प्रक्रिया अपनाएँ।",
             "A common reason is PAN-Aadhaar not being linked. Check link status first and follow the official process.") },
      { q: B("क्या आप मेरा PAN जाँचकर दे सकते हैं?", "Can you verify my PAN for me?"),
        a: B("हम PAN नंबर लेते ही नहीं, इसलिए जाँच आप स्वयं आधिकारिक पोर्टल पर करेंगे। हम चरण समझा सकते हैं।",
             "We never take PAN numbers, so you verify it yourself on the official portal. We can explain the steps.") }
    ] }
];
function svcById(id) { return SERVICES.find(s => s.id === id); }
function serviceTitle(apiId) {
  const s = SERVICES.find(x => x.api === apiId) || svcById(apiId);
  return s ? t(s.title) : apiId;
}

/* ---------- Global FAQ / static news fallback ---------- */
const FAQS = [
  { q: B("क्या यह सरकारी वेबसाइट है?", "Is this a government website?"),
    a: B("नहीं। यह स्वतंत्र सहायता वेबसाइट है। PAN केवल Income Tax Department की अधिकृत एजेंसियों — Protean और UTIITSL — तथा e-Filing पोर्टल (Instant e-PAN) से बनता है। हम PAN जारी नहीं करते।",
         "No. This is an independent assistance website. PAN is issued only through the Income Tax Department's authorised agencies — Protean and UTIITSL — and the e-Filing portal (Instant e-PAN). We do not issue PAN.") },
  { q: B("क्या आप मेरा PAN नंबर या OTP माँगेंगे?", "Will you ask for my PAN number or OTP?"),
    a: B("कभी नहीं। PAN नंबर, Aadhaar नंबर या OTP किसी को न दें। OTP हमेशा आप स्वयं आधिकारिक पोर्टल पर डालेंगे।",
         "Never. Do not share your PAN number, Aadhaar number or OTP with anyone. You always enter the OTP yourself on the official portal.") },
  { q: B("नया PAN किस फॉर्म से बनेगा?", "Which form is used for a new PAN?"),
    a: B("1 अप्रैल 2026 से: भारतीय नागरिक Form 93, भारतीय संस्था Form 94, विदेशी Individual Form 95, विदेशी संस्था Form 96। Correction के लिए CR-01 (Individual) / CR-02 (Non-Individual)। अंतिम पुष्टि आधिकारिक पोर्टल पर करें।",
         "From 1 April 2026: Indian individual Form 93, Indian entity Form 94, foreign individual Form 95, foreign entity Form 96. Correction uses CR-01 (individual) / CR-02 (non-individual). Confirm finally on the official portal.") },
  { q: B("फीस कितनी लगेगी?", "How much will it cost?"),
    a: B("आधिकारिक फीस अधिकृत पोर्टल पर आवेदन के समय दिखती है और बदल सकती है, इसलिए हम यहाँ कोई रकम नहीं लिखते। Instant e-PAN मुफ़्त है। हमारा सेवा शुल्क सरकारी फीस से अलग और पहले से स्पष्ट होगा — Fees पृष्ठ देखें।",
         "The official fee is shown on the authorised portal at application time and can change, so we quote no amount here. Instant e-PAN is free. Our service charge is separate from the government fee and stated upfront — see the Fees page.") },
  { q: B("आवेदन की असली स्थिति कहाँ देखें?", "Where do I check the real application status?"),
    a: B("जिस पोर्टल पर आवेदन किया था (Protean/UTIITSL), वहाँ acknowledgement नंबर से। इस वेबसाइट की tracking हमारी आंतरिक सहायता-स्थिति है।",
         "On the portal where you applied (Protean/UTIITSL), using the acknowledgement number. Tracking on this website is our internal assistance status.") },
  { q: B("दस्तावेज़ अपलोड सुरक्षित है?", "Is document upload safe?"),
    a: B("अभी केवल फ़ाइल का नाम रखा जाता है, असली फ़ाइल अपलोड नहीं होती। सुरक्षित private storage जुड़ने पर ही दस्तावेज़ लिए जाएँगे, सहमति के साथ।",
         "Currently only the file name is stored; the actual file is not uploaded. Documents will be accepted only once secure private storage is connected, with consent.") }
];
const STATIC_NEWS = [
  { title: B("नए PAN फॉर्म लागू — Form 93, 94, 95, 96 और CR-01/CR-02",
             "New PAN forms in effect — Form 93, 94, 95, 96 and CR-01/CR-02"),
    body: B("1 अप्रैल 2026 से नया PAN भारतीय नागरिक के लिए Form 93, भारतीय संस्था के लिए Form 94, विदेशी Individual के लिए Form 95 और विदेशी संस्था के लिए Form 96 से बनता है। Correction के लिए CR-01/CR-02 हैं। पुराने Form 49A/49AA नए आवेदन के लिए नहीं रहे।",
            "From 1 April 2026, new PAN uses Form 93 for Indian individuals, Form 94 for Indian entities, Form 95 for foreign individuals and Form 96 for foreign entities. Correction uses CR-01/CR-02. The old Form 49A/49AA are no longer for new applications."),
    source_url: "https://www.incometax.gov.in" },
  { title: B("Instant e-PAN e-Filing पोर्टल पर मुफ़्त है",
             "Instant e-PAN is free on the e-Filing portal"),
    body: B("Aadhaar आधारित Instant e-PAN Income Tax e-Filing पोर्टल पर बिना सरकारी फीस के बनता है। कोई इसके लिए सरकारी फीस माँगे तो सावधान रहें और OTP किसी को न दें।",
            "Aadhaar-based Instant e-PAN is issued on the Income Tax e-Filing portal with no government fee. Be careful if anyone demands a government fee for it, and never share your OTP."),
    source_url: "https://www.incometax.gov.in" },
  { title: B("PAN-Aadhaar link status आधिकारिक पोर्टल पर जाँचें",
             "Check PAN-Aadhaar link status on the official portal"),
    body: B("Link न होने पर PAN निष्क्रिय हो सकता है। अपनी स्थिति Income Tax e-Filing पोर्टल पर 'Link Aadhaar Status' से स्वयं जाँचें; लागू शुल्क/नियम भी वहीं देखें।",
            "An unlinked PAN can become inoperative. Check your status yourself via 'Link Aadhaar Status' on the Income Tax e-Filing portal; current fee/rules are also shown there."),
    source_url: "https://www.incometax.gov.in" }
];

/* ---------- Information / support content pages ---------- */
const PAGES = {
  "information/documents": {
    title: B("दस्तावेज़ गाइड", "Document Guide"), icon: "doc",
    desc: B("PAN आवेदन के लिए पहचान, पता और जन्मतिथि प्रमाण — क्या चलेगा, क्या नहीं।",
            "Identity, address and date-of-birth proof for a PAN application — what works and what does not."),
    sections: [
      { h: B("तीन तरह के प्रमाण", "Three kinds of proof"),
        items: { hi: ["पहचान प्रमाण — Aadhaar, Voter ID, Passport, Driving Licence आदि में से कोई एक", "पता प्रमाण — Aadhaar, हाल का बिजली/पानी/गैस बिल, बैंक स्टेटमेंट, Passport आदि", "जन्मतिथि प्रमाण — जन्म प्रमाण पत्र, 10वीं मार्कशीट/प्रमाण पत्र, Driving Licence आदि"],
                 en: ["Identity proof — Aadhaar, Voter ID, Passport, Driving Licence etc.", "Address proof — Aadhaar, recent electricity/water/gas bill, bank statement, Passport etc.", "Date of birth proof — birth certificate, Class 10 marksheet/certificate, Driving Licence etc."] } },
      { h: B("फोटो और हस्ताक्षर", "Photo and signature"),
        p: B("हाल की रंगीन फोटो और सफेद कागज़ पर काले/नीले पेन से साफ हस्ताक्षर चाहिए। e-KYC (Aadhaar OTP) मार्ग में Aadhaar की फोटो उपयोग हो सकती है। धुंधली या कटी हुई प्रति से आपत्ति आती है।",
             "A recent colour photo and a clear signature in black/blue pen on white paper are needed. In the e-KYC (Aadhaar OTP) route the Aadhaar photo may be used. Blurry or cropped copies cause objections.") },
      { h: B("संस्था (Non-Individual) के लिए", "For entities (non-individuals)"),
        p: B("कंपनी के लिए Incorporation प्रमाण पत्र, फर्म के लिए साझेदारी विलेख, ट्रस्ट के लिए ट्रस्ट विलेख/पंजीकरण — संस्था के प्रकार अनुसार दस्तावेज़ बदलते हैं। सही सूची आवेदन के समय पोर्टल पर दिखती है।",
             "Incorporation certificate for a company, partnership deed for a firm, trust deed/registration for a trust — documents vary by entity type. The exact list is shown on the portal at application time.") },
      { h: B("आम गलतियाँ जिनसे आवेदन अटकता है", "Common mistakes that stall applications"),
        items: { hi: ["नाम की वर्तनी दस्तावेज़ों में अलग-अलग होना", "जन्मतिथि का मेल न खाना", "पुराना पता प्रमाण देना", "फोटो/हस्ताक्षर का अस्पष्ट होना", "दूसरे का मोबाइल/email दे देना — सूचना उसी पर जाती है"],
                 en: ["Name spelling differing across documents", "Date of birth not matching", "Submitting an old address proof", "Unclear photo/signature", "Giving someone else's mobile/email — updates go there"] } }
    ] },
  "information/forms": {
    title: B("PAN फॉर्म गाइड — Form 93/94/95/96, CR-01/CR-02", "PAN Forms Guide — Form 93/94/95/96, CR-01/CR-02"), icon: "form",
    desc: B("किसके लिए कौन-सा फॉर्म है — 1 अप्रैल 2026 से लागू नई व्यवस्था।",
            "Which form is for whom — the new system effective 1 April 2026."),
    extra: "formsTable",
    sections: [
      { h: B("पुराने फॉर्म क्यों नहीं चलेंगे", "Why the old forms no longer work"),
        p: B("Form 49A (भारतीय) और 49AA (विदेशी) पुरानी व्यवस्था के फॉर्म थे। 1 अप्रैल 2026 से नए आवेदन नए फॉर्मों से होते हैं। यदि कोई पुराना फॉर्म भरने को कहे तो पहले आधिकारिक पोर्टल पर जाँच लें।",
             "Form 49A (Indian) and 49AA (foreign) belonged to the old system. From 1 April 2026 new applications use the new forms. If anyone asks you to fill an old form, check the official portal first.") },
      { h: B("फॉर्म भरते समय ध्यान दें", "While filling the form"),
        items: { hi: ["नाम बिल्कुल वैसा लिखें जैसा प्रमाण दस्तावेज़ में है", "जन्मतिथि प्रमाण से मिलाकर डालें", "अपना ही मोबाइल और email दें", "जमा करने से पहले preview ध्यान से पढ़ें"],
                 en: ["Write the name exactly as in the proof document", "Match the date of birth with the proof", "Give your own mobile and email", "Read the preview carefully before submitting"] } }
    ] },
  "information/eligibility": {
    title: B("पात्रता — PAN किसे चाहिए, कौन ले सकता है", "Eligibility — Who Needs and Who Can Get a PAN"), icon: "user",
    desc: B("PAN किन कामों के लिए ज़रूरी है और आवेदन कौन कर सकता है।",
            "What PAN is needed for and who can apply."),
    sections: [
      { h: B("PAN क्यों ज़रूरी है", "Why PAN is needed"),
        items: { hi: ["आयकर रिटर्न भरने और TDS संबंधी कामों के लिए", "बैंक खाता, बड़े लेन-देन और KYC के लिए", "संपत्ति/वाहन खरीद जैसे बड़े सौदों में", "नौकरी और व्यवसाय पंजीकरण में"],
                 en: ["Filing income-tax returns and TDS-related work", "Bank accounts, large transactions and KYC", "Large deals such as property/vehicle purchase", "Employment and business registration"] } },
      { h: B("कौन आवेदन कर सकता है", "Who can apply"),
        items: { hi: ["भारतीय नागरिक — वयस्क स्वयं, नाबालिग अभिभावक के माध्यम से", "कंपनी, फर्म, LLP, ट्रस्ट, सोसायटी आदि संस्था", "विदेशी नागरिक/संस्था, यदि भारत में कर संबंधी आवश्यकता हो"],
                 en: ["Indian citizens — adults themselves, minors through a guardian", "Companies, firms, LLPs, trusts, societies and other entities", "Foreign citizens/entities with a tax requirement in India"] } },
      { h: B("एक व्यक्ति, एक PAN", "One person, one PAN"),
        p: B("एक ही व्यक्ति के पास एक से अधिक PAN होना नियमों के विरुद्ध है और जुर्माना लग सकता है। गलती से दूसरा बन गया हो तो अतिरिक्त PAN surrender करने की प्रक्रिया आधिकारिक पोर्टल पर देखें।",
             "Holding more than one PAN is against the rules and can attract a penalty. If a second PAN was created by mistake, check the surrender process on the official portal.") }
    ] },
  "information/process": {
    title: B("आवेदन प्रक्रिया", "Application Process"), icon: "track",
    desc: B("दस्तावेज़ से लेकर कार्ड मिलने तक — पूरी प्रक्रिया सरल चरणों में।",
            "From documents to receiving the card — the full process in simple steps."),
    extra: "processSteps",
    sections: [
      { h: B("आवेदन के बाद क्या होता है", "What happens after applying"),
        items: { hi: ["Acknowledgement नंबर मिलता है — वही status की कुंजी है", "दस्तावेज़ों की जाँच होती है; कमी हो तो आपत्ति (objection) आती है", "स्वीकृति के बाद e-PAN email पर आता है", "भौतिक कार्ड डाक से पते पर भेजा जाता है"],
                 en: ["You receive an acknowledgement number — the key to status", "Documents are verified; shortfalls raise an objection", "After approval the e-PAN arrives by email", "The physical card is posted to your address"] } }
    ] },
  "information/ao-code": {
    title: B("AO Code गाइड", "AO Code Guide"), icon: "code",
    desc: B("Assessing Officer (AO) code क्या है और आवेदन में कहाँ लगता है।",
            "What the Assessing Officer (AO) code is and where it is used in the application."),
    sections: [
      { h: B("AO Code क्या होता है", "What is an AO code"),
        p: B("AO Code आपके क्षेत्र के आयकर अधिकारी (Assessing Officer) का कोड है, जो आवेदन में क्षेत्र/वार्ड पहचानने के लिए मांगा जा सकता है। यह आपके शहर और आय के स्रोत के अनुसार तय होता है।",
             "The AO code identifies the Assessing Officer for your area and may be asked in the application to identify your jurisdiction/ward. It depends on your city and source of income.") },
      { h: B("सही AO Code कैसे चुनें", "How to choose the right AO code"),
        items: { hi: ["ऑनलाइन आवेदन में शहर/पता डालने पर पोर्टल विकल्प दिखाता है", "वेतनभोगी, व्यवसायी आदि श्रेणी सही चुनें", "संदेह हो तो Income Tax पोर्टल पर AO code खोजने की सुविधा देखें", "गलत AO code से आवेदन गलत क्षेत्र में जा सकता है, इसलिए ध्यान से चुनें"],
                 en: ["The portal shows options after you enter city/address in the online form", "Choose the correct category — salaried, business etc.", "If unsure, use the AO-code search facility on the Income Tax portal", "A wrong AO code can route the application to the wrong jurisdiction, so choose carefully"] } }
    ] },
  "information/centers": {
    title: B("PAN Center / सेवा केंद्र गाइड", "PAN Center Guide"), icon: "pin",
    desc: B("ऑफलाइन सहायता केंद्र कैसे खोजें और वहाँ क्या सावधानी रखें।",
            "How to find offline assistance centers and what to watch out for."),
    sections: [
      { h: B("केंद्र कैसे खोजें", "How to find a center"),
        p: B("Protean और UTIITSL की आधिकारिक वेबसाइटों पर सेवा केंद्र खोजने की सुविधा होती है। वहीं से अपने शहर का अधिकृत केंद्र देखें — किसी अनजान सूची पर भरोसा न करें।",
             "The official Protean and UTIITSL websites have a service-center locator. Find an authorised center in your city there — do not trust unknown lists.") },
      { h: B("केंद्र पर सावधानी", "Precautions at a center"),
        items: { hi: ["आधिकारिक फीस और केंद्र का शुल्क अलग-अलग पूछकर रसीद लें", "OTP किसी को न बताएँ — स्वयं डालें", "Acknowledgement नंबर की प्रति ज़रूर लें", "मूल दस्तावेज़ जमा न करें, केवल प्रति दें जहाँ मांगी जाए"],
                 en: ["Ask the official fee and center charge separately and take a receipt", "Never tell anyone your OTP — enter it yourself", "Always take a copy of the acknowledgement number", "Do not hand over original documents; give copies only where asked"] } }
    ] },
  "about": {
    title: B("हमारे बारे में", "About Us"), icon: "building",
    desc: B("PAN Seva Sahayata क्या है और क्या नहीं है — स्पष्ट जानकारी।",
            "What PAN Seva Sahayata is and is not — stated clearly."),
    sections: [
      { h: B("हम क्या करते हैं", "What we do"),
        p: B("हम एक स्वतंत्र PAN सहायता सेवा हैं। हम लोगों को सही दस्तावेज़ तैयार करने, सही फॉर्म चुनने और अधिकृत पोर्टल (Protean, UTIITSL, Income Tax e-Filing) पर आवेदन करने में मार्गदर्शन देते हैं।",
             "We are an independent PAN assistance service. We guide people to prepare the right documents, choose the right form, and apply on authorised portals (Protean, UTIITSL, Income Tax e-Filing).") },
      { h: B("हम क्या नहीं हैं", "What we are not"),
        items: { hi: ["हम सरकारी वेबसाइट नहीं हैं और किसी सरकारी विभाग से संबद्ध नहीं हैं", "हम PAN जारी नहीं करते — PAN केवल अधिकृत माध्यमों से बनता है", "हम PAN/Aadhaar नंबर या OTP कभी नहीं माँगते", "हम सरकारी फीस तय नहीं करते — वह पोर्टल पर दिखती है"],
                 en: ["We are not a government website and are not affiliated with any government department", "We do not issue PAN — PAN is issued only through authorised channels", "We never ask for PAN/Aadhaar numbers or OTP", "We do not set government fees — they are shown on the portal"] } }
    ] },
  "privacy": {
    title: B("Privacy Policy", "Privacy Policy"), icon: "shield",
    desc: B("हम कौन-सी जानकारी लेते हैं, क्यों लेते हैं और कैसे सुरक्षित रखते हैं।",
            "What information we take, why, and how we keep it safe."),
    sections: [
      { h: B("हम क्या लेते हैं", "What we collect"),
        p: B("केवल सहायता के लिए आवश्यक न्यूनतम जानकारी — नाम, मोबाइल, सेवा प्रकार और आपका नोट। खाता बनाने पर email (वैकल्पिक) और password का सुरक्षित hash रखा जाता है, असली password नहीं।",
             "Only the minimum needed for assistance — name, mobile, service type and your note. For accounts, an optional email and a secure password hash are stored, never the plain password.") },
      { h: B("हम क्या कभी नहीं लेते", "What we never collect"),
        items: { hi: ["PAN नंबर", "Aadhaar नंबर", "OTP या बैंक विवरण", "दस्तावेज़ की असली फ़ाइल (अभी केवल फ़ाइल का नाम रखा जाता है)"],
                 en: ["PAN number", "Aadhaar number", "OTP or bank details", "Actual document files (currently only the file name is stored)"] } },
      { h: B("डेटा का उपयोग और सुरक्षा", "Use and protection of data"),
        p: B("आपका डेटा सुरक्षित database में, सहमति के साथ, सीमित समय के लिए रखा जाता है और काम पूरा होने पर हटाया जा सकता है। आपका डेटा बेचा नहीं जाएगा। हटाने का अनुरोध सहायता टिकट से भेज सकते हैं।",
             "Your data is kept in a secure database, with consent, for a limited time, and can be deleted after the work is done. Your data will not be sold. You can request deletion through a support ticket.") }
    ] },
  "terms": {
    title: B("Terms & Conditions", "Terms & Conditions"), icon: "doc",
    desc: B("इस स्वतंत्र सहायता सेवा का उपयोग करने की शर्तें।",
            "Terms for using this independent assistance service."),
    sections: [
      { h: B("मुख्य शर्तें", "Key terms"),
        items: { hi: ["यह स्वतंत्र सहायता वेबसाइट है, सरकारी पोर्टल नहीं", "PAN आवेदन/सुधार केवल अधिकृत माध्यमों से होता है; हम मार्गदर्शन व सहायता देते हैं", "आधिकारिक फीस और हमारा सेवा शुल्क अलग-अलग दिखाया जाएगा; भुगतान से पहले कुल राशि स्पष्ट होगी", "गलत जानकारी देने पर आवेदन अस्वीकार हो सकता है, जिसकी ज़िम्मेदारी आवेदक की होगी", "OTP हमेशा आवेदक स्वयं आधिकारिक पोर्टल पर दर्ज करेगा", "नियम/फीस बदलने पर आधिकारिक पोर्टल की जानकारी ही अंतिम मानी जाएगी"],
                 en: ["This is an independent assistance website, not a government portal", "PAN application/correction happens only through authorised channels; we provide guidance and assistance", "Official fee and our service charge will be shown separately; the total will be clear before payment", "Wrong information can cause rejection, which is the applicant's responsibility", "The applicant always enters OTP themselves on the official portal", "If rules/fees change, the official portal's information is final"] } }
    ] },
  "refund-policy": {
    title: B("Refund Policy", "Refund Policy"), icon: "refund",
    desc: B("सेवा शुल्क वापसी की नीति — सरल और स्पष्ट।",
            "Service-charge refund policy — simple and clear."),
    sections: [
      { h: B("नीति", "Policy"),
        items: { hi: ["सरकारी/आधिकारिक फीस पोर्टल पर जमा होती है — उसकी वापसी उसी पोर्टल के नियमों से होगी, हमसे नहीं", "हमारा सेवा शुल्क: यदि सहायता शुरू ही न हुई हो और आप अनुरोध रद्द करें, तो शुल्क वापस किया जाएगा", "सहायता शुरू होने के बाद वापसी काम की स्थिति देखकर तय होगी और कारण स्पष्ट बताया जाएगा", "Refund का अनुरोध सहायता टिकट या संपर्क पृष्ठ से भेजें; स्थिति My Account में दिखेगी"],
                 en: ["Government/official fees are paid on the portal — their refund follows that portal's rules, not us", "Our service charge: if assistance has not started and you cancel, the charge will be refunded", "After assistance starts, refunds are decided by work status with the reason stated clearly", "Send refund requests via a support ticket or the contact page; status shows in My Account"] } }
    ] },
  "help": {
    title: B("Help Center", "Help Center"), icon: "help",
    desc: B("आम समस्याओं के हल और सही पृष्ठ तक सीधा रास्ता।",
            "Solutions to common problems and direct routes to the right page."),
    extra: "helpLinks",
    sections: [
      { h: B("आम समस्याएँ", "Common problems"),
        items: { hi: ["आवेदन अटका है — पहले आधिकारिक पोर्टल पर status देखें, आपत्ति हो तो दस्तावेज़ फिर भेजें", "नाम/जन्मतिथि गलत है — PAN Correction (CR-01) पृष्ठ देखें", "कार्ड खो गया — PAN Reprint पृष्ठ देखें", "PAN निष्क्रिय दिख रहा है — PAN-Aadhaar link status जाँचें", "हमारी सहायता की स्थिति — Track Request पृष्ठ पर Application ID से देखें"],
                 en: ["Application stuck — check status on the official portal first; resend documents if there is an objection", "Wrong name/date of birth — see the PAN Correction (CR-01) page", "Card lost — see the PAN Reprint page", "PAN shows inoperative — check PAN-Aadhaar link status", "Our assistance status — check with your Application ID on the Track Request page"] } }
    ] }
};

/* ---------- API ---------- */
let TOKEN = "";
try { TOKEN = localStorage.getItem("panSevaToken") || ""; } catch (e) {}
let ME = null;
let SITE = { services: [], pricing: [], maintenance: false, setup_needed: false, notice: "" };
let NEWS_CACHE = null;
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
  renderHeader();
}
function pricingOf(apiId) {
  return SITE.pricing.find(p => p.service === apiId) ||
    { official_fee_note: t(B("आधिकारिक पोर्टल पर वर्तमान फीस देखें", "See current fee on the official portal")), service_charge: 0 };
}
function isActiveService(apiId) {
  const s = SITE.services.find(x => x.slug === apiId);
  return s ? !!s.active : true;
}
async function loadNews() {
  if (NEWS_CACHE) return NEWS_CACHE;
  try {
    const out = await api("news_list");
    const list = out.news || out.items || out.updates || [];
    if (Array.isArray(list) && list.length) {
      NEWS_CACHE = list.map(n => ({
        title: n.title || "", body: n.body || "", source_url: n.source_url || "",
        created_at: n.created_at || n.published_at || ""
      }));
      return NEWS_CACHE;
    }
    throw new Error("empty");
  } catch (e) {
    NEWS_CACHE = STATIC_NEWS.map(n => ({ title: t(n.title), body: t(n.body), source_url: n.source_url, created_at: "" }));
    return NEWS_CACHE;
  }
}
function newsCards(list, limit) {
  return '<div class="grid three">' + list.slice(0, limit || list.length).map(n =>
    '<article class="news-card"><span class="news-tag">' + esc(t(B("Important Update", "Important Update"))) + "</span><h3>" +
    esc(n.title) + "</h3><p>" + esc(n.body) + '</p><div class="news-meta"><span>' +
    esc(n.created_at ? fmtDate(n.created_at) : t(B("आधिकारिक जानकारी", "Official information"))) + "</span>" +
    (n.source_url ? '<a href="' + esc(n.source_url) + '" target="_blank" rel="noopener noreferrer">' +
      esc(t(UI.source)) + " ↗</a>" : "") + "</div></article>").join("") + "</div>";
}

/* ---------- Mega menu structure ---------- */
function menuData() {
  const svc = id => { const s = svcById(id); return { href: "/services/" + id, icon: s.icon, label: t(s.title), desc: t(s.short) }; };
  return [
    { label: t(UI.home), href: "/" },
    { label: t(UI.services), items: ["new-pan", "instant-e-pan", "pan-correction", "pan-reprint",
        "epan-download", "pan-status", "pan-verification", "pan-aadhaar"].map(svc) },
    { label: t(UI.info), narrow: true, items: [
      { href: "/information/eligibility", icon: "user", label: t(B("Eligibility — पात्रता", "Eligibility")), desc: t(B("PAN किसे चाहिए, कौन ले सकता है", "Who needs PAN and who can get it")) },
      { href: "/information/documents", icon: "doc", label: t(B("Documents — दस्तावेज़", "Documents")), desc: t(B("पहचान, पता, जन्मतिथि प्रमाण", "Identity, address, DOB proof")) },
      { href: "/information/forms", icon: "form", label: t(B("Forms — फॉर्म गाइड", "Forms Guide")), desc: "Form 93/94/95/96, CR-01/CR-02" },
      { href: "/information/fees", icon: "fee", label: t(B("Fees — फीस जानकारी", "Fees")), desc: t(B("आधिकारिक फीस + सेवा शुल्क अलग-अलग", "Official fee and service charge, separately")) },
      { href: "/information/process", icon: "track", label: t(B("Process — प्रक्रिया", "Process")), desc: t(B("आवेदन के चरण", "Application steps")) },
      { href: "/updates", icon: "news", label: t(B("Rules / Updates", "Rules / Updates")), desc: t(B("नए नियम और महत्वपूर्ण सूचना", "New rules and important updates")) },
      { href: "/information/faq", icon: "help", label: "FAQ", desc: t(B("आम सवालों के जवाब", "Answers to common questions")) }
    ] },
    { label: t(UI.other), narrow: true, items: [
      { href: "/services/pan-aadhaar", icon: "link", label: t(B("PAN-Aadhaar Guide", "PAN-Aadhaar Guide")), desc: t(B("Link स्थिति और प्रक्रिया", "Link status and process")) },
      { href: "/information/ao-code", icon: "code", label: t(B("AO Code Guide", "AO Code Guide")), desc: t(B("Assessing Officer code कैसे चुनें", "How to choose the AO code")) },
      { href: "/information/centers", icon: "pin", label: t(B("Center Locator Guide", "Center Locator Guide")), desc: t(B("अधिकृत सेवा केंद्र खोजें", "Find authorised service centers")) },
      { href: "/help", icon: "help", label: t(B("Customer Assistance", "Customer Assistance")), desc: t(B("मदद और आम समस्याओं के हल", "Help and common-problem solutions")) }
    ] },
    { label: t(UI.help), narrow: true, items: [
      { href: "/support/contact", icon: "phone", label: t(B("Contact — संपर्क", "Contact")), desc: t(B("सहायता टिकट बनाएँ", "Create a support ticket")) },
      { href: "/support/track-request", icon: "track", label: t(UI.trackBtn), desc: t(B("Application ID से स्थिति देखें", "Check status with Application ID")) },
      { href: "/support/complaint", icon: "alert", label: t(B("Complaint — शिकायत", "Complaint")), desc: t(B("शिकायत दर्ज करें", "Register a complaint")) },
      { href: "/refund-policy", icon: "refund", label: t(B("Refund Policy", "Refund Policy")), desc: t(B("शुल्क वापसी की नीति", "Service-charge refund policy")) },
      { href: "/help", icon: "help", label: t(B("Help Center", "Help Center")), desc: t(B("आम समस्याओं के हल", "Common-problem solutions")) }
    ] }
  ];
}
function renderHeader() {
  const menu = menuData();
  const accountLabel = ME ? ("👤 " + ME.name.split(" ")[0]) : t(UI.account);
  $("#siteHeader").innerHTML =
    '<div class="topstrip"><div class="wrap">' +
      '<span class="indep-badge">🛡️ ' + esc(t(UI.indep)) + "</span>" +
      '<a class="hide-sm" href="/support/contact">📞 ' + esc(t(UI.support)) + "</a>" +
      '<span class="spacer"></span>' +
      '<span class="lang-switch" role="group" aria-label="Language">' +
        '<button type="button" data-lang="hi" class="' + (LANG === "hi" ? "active" : "") + '">हिंदी</button>' +
        '<button type="button" data-lang="en" class="' + (LANG === "en" ? "active" : "") + '">English</button></span>' +
      (ME ? '<a href="/account">' + esc(accountLabel) + "</a>"
          : '<a href="/account">' + esc(t(UI.login)) + '</a><a href="/account?mode=register">' + esc(t(UI.register)) + "</a>") +
    "</div></div>" +
    '<header class="header"><div class="wrap">' +
      '<a class="brand" href="/"><img src="/logo.svg" alt="PAN Seva Sahayata logo" width="50" height="50">' +
      "<span><b>PAN SEVA SAHAYATA</b><small>PAN Card Services Assistance</small></span></a>" +
      '<button id="menuBtn" class="menu-btn" type="button" aria-label="Menu" aria-expanded="false">☰</button>' +
      '<nav class="main-nav" aria-label="Main">' + menu.map(m => {
        if (!m.items) return '<div class="nav-item"><a class="nav-link" href="' + m.href + '">' + esc(m.label) + "</a></div>";
        return '<div class="nav-item"><button type="button" class="nav-link" aria-haspopup="true" aria-expanded="false">' +
          esc(m.label) + ' <span class="chev">▾</span></button>' +
          '<div class="mega' + (m.narrow ? " narrow" : "") + '"><div class="mega-grid">' +
          m.items.map(i => '<a href="' + i.href + '"><span class="mega-ic">' + icon(i.icon) + "</span><span><b>" +
            esc(i.label) + "</b><span>" + esc(i.desc) + "</span></span></a>").join("") +
          "</div></div></div>";
      }).join("") + "</nav>" +
    '</div><nav id="mobileNav" class="mobile-nav" aria-label="Mobile">' +
      menu.map(m => {
        if (!m.items) return '<a class="m-single" href="' + m.href + '">' + esc(m.label) + "</a>";
        return '<div class="m-acc"><button type="button" class="m-acc-btn" aria-expanded="false">' + esc(m.label) +
          ' <span class="chev">▾</span></button><div class="m-acc-panel">' +
          m.items.map(i => '<a href="' + i.href + '"><span class="mega-ic">' + icon(i.icon) + "</span>" + esc(i.label) + "</a>").join("") +
          "</div></div>";
      }).join("") +
      '<a class="m-single" href="/account">' + esc(accountLabel) + "</a>" +
    "</nav></header>";
  $$("[data-lang]").forEach(b => b.addEventListener("click", () => {
    LANG = b.dataset.lang;
    try { localStorage.setItem("panSevaLang", LANG); } catch (e) {}
    NEWS_CACHE = null;
    document.documentElement.lang = LANG;
    renderHeader(); renderFooter(); renderRoute(false);
  }));
  const menuBtn = $("#menuBtn"), mobileNav = $("#mobileNav");
  menuBtn.addEventListener("click", () => {
    const open = mobileNav.classList.toggle("open");
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.textContent = open ? "✕" : "☰";
  });
  $$(".m-acc-btn").forEach(b => b.addEventListener("click", () => {
    const acc = b.parentElement, open = acc.classList.toggle("open");
    b.setAttribute("aria-expanded", String(open));
  }));
  $$(".nav-item > button.nav-link").forEach(b => b.addEventListener("click", () => {
    const item = b.parentElement, was = item.classList.contains("open");
    $$(".nav-item.open").forEach(x => { x.classList.remove("open"); const btn = $("button.nav-link", x); if (btn) btn.setAttribute("aria-expanded", "false"); });
    if (!was) { item.classList.add("open"); b.setAttribute("aria-expanded", "true"); }
  }));
}
function renderFooter() {
  const col = (h, links) => "<div><h4>" + esc(h) + "</h4>" +
    links.map(l => '<a href="' + l[0] + '">' + esc(l[1]) + "</a>").join("") + "</div>";
  $("#siteFooter").innerHTML =
    '<footer class="footer"><div class="wrap footer-grid">' +
      "<div>" +
        '<a class="brand" href="/"><img src="/logo.svg" alt="PAN Seva Sahayata logo" width="46" height="46">' +
        "<span><b>PAN SEVA SAHAYATA</b><small>PAN Card Services Assistance</small></span></a>" +
        "<p>" + esc(t(B("स्वतंत्र सहायता पोर्टल — यह सरकारी वेबसाइट नहीं है और PAN जारी नहीं करती। PAN केवल अधिकृत माध्यमों (Protean / UTIITSL / Income Tax e-Filing) से बनता है। हम PAN/Aadhaar नंबर या OTP कभी नहीं माँगते।",
                        "Independent assistance portal — this is not a government website and does not issue PAN. PAN is issued only through authorised channels (Protean / UTIITSL / Income Tax e-Filing). We never ask for PAN/Aadhaar numbers or OTP."))) + "</p>" +
      "</div>" +
      col(t(UI.services), SERVICES.map(s => ["/services/" + s.id, t(s.title)])) +
      col(t(UI.info), [
        ["/information/eligibility", t(B("पात्रता", "Eligibility"))],
        ["/information/documents", t(B("दस्तावेज़ गाइड", "Document Guide"))],
        ["/information/forms", t(B("फॉर्म गाइड", "Forms Guide"))],
        ["/information/fees", t(B("फीस जानकारी", "Fees"))],
        ["/information/process", t(B("प्रक्रिया", "Process"))],
        ["/updates", t(B("Rules / Updates", "Rules / Updates"))],
        ["/information/faq", "FAQ"]
      ]) +
      col(t(B("Useful Links", "Useful Links")), [
        ["https://www.incometax.gov.in", "Income Tax e-Filing ↗"],
        ["https://tinpan.proteantech.in", "Protean (NSDL) ↗"],
        ["https://www.pan.utiitsl.com", "UTIITSL ↗"],
        ["/information/ao-code", t(B("AO Code गाइड", "AO Code Guide"))],
        ["/information/centers", t(B("सेवा केंद्र गाइड", "Center Guide"))]
      ]) +
      col(t(UI.help), [
        ["/support/contact", t(B("संपर्क", "Contact"))],
        ["/support/track-request", t(UI.trackBtn)],
        ["/support/complaint", t(B("शिकायत", "Complaint"))],
        ["/refund-policy", t(B("Refund Policy", "Refund Policy"))],
        ["/help", t(B("Help Center", "Help Center"))],
        ["/account", t(UI.account)]
      ]) +
    '</div><div class="footer-bottom"><div class="wrap">' +
      "<span>© 2026 PAN Seva Sahayata — " + esc(t(B("स्वतंत्र सहायता सेवा, सरकारी वेबसाइट नहीं", "Independent assistance service, not a government website"))) + "</span>" +
      '<span><a href="/about">About</a> • <a href="/privacy">Privacy</a> • <a href="/terms">Terms</a> • <a href="/sitemap.xml">Sitemap</a></span>' +
    "</div></div></footer>";
}
function applySiteBars() {
  $("#maintBar").classList.toggle("hidden", !SITE.maintenance);
  const nb = $("#noticeBar");
  nb.textContent = SITE.notice || "";
  nb.classList.toggle("hidden", !SITE.notice);
}

/* ---------- Shared page pieces ---------- */
function sectionHead(eyebrow, title, sub, center) {
  return '<div class="section-head' + (center ? " center" : "") + '"><span class="eyebrow">' + esc(eyebrow) +
    "</span><h2>" + esc(title) + "</h2>" + (sub ? "<p>" + esc(sub) + "</p>" : "") + "</div>";
}
function serviceCard(s) {
  const off = !isActiveService(s.api);
  return '<article class="service-card"><div class="service-ic">' + icon(s.icon) + "</div><h3>" + esc(t(s.title)) +
    "</h3><p>" + esc(t(s.short)) + '</p><div class="card-actions">' +
    (off ? '<span class="status rejected">' + esc(t(UI.closed)) + "</span>" : "") +
    '<a class="btn ghost small" href="/services/' + s.id + '">' + esc(t(UI.viewDetails)) + "</a>" +
    (off ? "" : '<a class="btn primary small" href="/apply?service=' + s.id + '">' + esc(t(UI.getHelp)) + "</a>") +
    "</div></article>";
}
function faqHtml(list) {
  return list.map(f => '<details class="faq"><summary>' + esc(t(f.q)) + "</summary><p>" + esc(t(f.a)) + "</p></details>").join("");
}
function processStepsHtml() {
  const steps = [
    [B("दस्तावेज़ तैयार करें", "Prepare Documents"), B("पहचान, पता और जन्मतिथि प्रमाण सही और स्पष्ट रखें।", "Keep identity, address and date-of-birth proof correct and clear.")],
    [B("सही फॉर्म चुनें", "Choose the Right Form"), B("Form 93/94/95/96 या correction के लिए CR-01/CR-02।", "Form 93/94/95/96, or CR-01/CR-02 for correction.")],
    [B("आधिकारिक पोर्टल पर आवेदन", "Apply on the Official Portal"), B("Protean / UTIITSL / e-Filing पर स्वयं आवेदन और फीस जमा करें।", "Apply and pay the fee yourself on Protean / UTIITSL / e-Filing.")],
    [B("e-PAN और कार्ड प्राप्त करें", "Receive e-PAN and Card"), B("e-PAN email पर, भौतिक कार्ड डाक से। Status acknowledgement नंबर से देखें।", "e-PAN by email, physical card by post. Track with the acknowledgement number.")]
  ];
  return '<div class="steps">' + steps.map((s, i) =>
    '<article class="step-card"><div class="step-num">' + (i + 1) + "</div><h3>" + esc(t(s[0])) +
    "</h3><p>" + esc(t(s[1])) + "</p></article>").join("") + "</div>";
}
function ctaBand() {
  return '<section class="section"><div class="wrap"><div class="cta-band"><div><h2>' +
    esc(t(B("PAN में सहायता चाहिए?", "Need help with your PAN?"))) + "</h2><p>" +
    esc(t(B("सहायता अनुरोध भेजें — हम सही दस्तावेज़ और प्रक्रिया समझाएँगे। PAN/Aadhaar नंबर या OTP हम कभी नहीं माँगते।",
            "Send an assistance request — we will explain the right documents and process. We never ask for PAN/Aadhaar numbers or OTP."))) +
    '</p></div><div class="row-btns"><a class="btn gold" href="/apply">' + esc(t(UI.applyBtn)) +
    '</a><a class="btn ghost-light" href="/support/track-request">' + esc(t(UI.trackBtn)) + "</a></div></div></div></section>";
}
function pageHero(crumbs, title, desc) {
  return '<section class="page-hero"><div class="wrap"><nav class="breadcrumb" aria-label="Breadcrumb">' +
    crumbs.map((c, i) => (i ? "<span>›</span>" : "") +
      (c[0] ? '<a href="' + c[0] + '">' + esc(c[1]) + "</a>" : "<span>" + esc(c[1]) + "</span>")).join("") +
    "</nav><h1>" + esc(title) + "</h1>" + (desc ? "<p>" + esc(desc) + "</p>" : "") + "</div></section>";
}
function sideCta() {
  return '<aside class="side-cta"><h3>' + esc(t(B("सहायता चाहिए?", "Need Assistance?"))) + "</h3><p>" +
    esc(t(B("हमारी टीम सही दस्तावेज़, सही फॉर्म और सही प्रक्रिया समझाएगी। आवेदन हमेशा आधिकारिक पोर्टल पर होगा।",
            "Our team will explain the right documents, form and process. The application always happens on the official portal."))) +
    '</p><div class="row-btns"><a class="btn gold small" href="/apply">' + esc(t(UI.applyBtn)) +
    '</a><a class="btn ghost-light small" href="/support/contact">' + esc(t(B("संपर्क करें", "Contact Us"))) + "</a></div>" +
    '<p class="mt">🔒 ' + esc(t(UI.noSecret)) + "</p></aside>";
}

/* ---------- Homepage ---------- */
function homeHtml() {
  const quick = ["new-pan", "instant-e-pan", "pan-correction", "pan-reprint", "pan-status", "pan-aadhaar"];
  const docCards = [
    ["doc", B("पहचान प्रमाण", "Identity Proof"), B("Aadhaar, Voter ID, Passport, Driving Licence आदि में से कोई एक।", "Aadhaar, Voter ID, Passport, Driving Licence etc.")],
    ["pin", B("पता प्रमाण", "Address Proof"), B("Aadhaar, बिजली/पानी बिल, बैंक स्टेटमेंट, Passport आदि — हाल का और स्पष्ट।", "Aadhaar, utility bill, bank statement, Passport etc. — recent and clear.")],
    ["user", B("जन्मतिथि प्रमाण", "Date of Birth Proof"), B("जन्म प्रमाण पत्र, 10वीं मार्कशीट/प्रमाण पत्र, Driving Licence आदि।", "Birth certificate, Class 10 marksheet/certificate, Driving Licence etc.")]
  ];
  return '' +
  '<section class="hero"><div class="wrap hero-grid"><div>' +
    '<span class="badge">🛡️ ' + esc(t(B("Independent Assistance Portal • स्वतंत्र सहायता पोर्टल", "Independent Assistance Portal"))) + "</span>" +
    "<h1>PAN Card <span class=\"hl\">Services</span> &amp; Assistance</h1>" +
    '<p class="hero-sub">' + esc(t(B("नया PAN, Instant e-PAN, नाम/जन्मतिथि सुधार, reprint, e-PAN download और status जानकारी — सही दस्तावेज़, सही प्रक्रिया और आधिकारिक पोर्टल के सीधे लिंक के साथ।",
      "New PAN, Instant e-PAN, name/date-of-birth correction, reprint, e-PAN download and status information — with the right documents, the right process and direct official-portal links."))) + "</p>" +
    '<div class="hero-actions"><a class="btn gold" href="/apply">' + esc(t(UI.applyBtn)) + ' →</a>' +
    '<a class="btn ghost-light" href="/support/track-request">' + esc(t(UI.trackBtn)) + "</a></div>" +
    '<ul class="trust">' +
      "<li><span class=\"tick\">✓</span>" + esc(t(B("PAN / Aadhaar नंबर या OTP हम कभी नहीं माँगते", "We never ask for PAN / Aadhaar numbers or OTP"))) + "</li>" +
      "<li><span class=\"tick\">✓</span>" + esc(t(B("सरकारी फीस और सेवा शुल्क हमेशा अलग-अलग", "Government fee and service charge always shown separately"))) + "</li>" +
      "<li><span class=\"tick\">✓</span>" + esc(t(B("आवेदन केवल अधिकृत पोर्टल पर — हम PAN जारी नहीं करते", "Application only on authorised portals — we do not issue PAN"))) + "</li>" +
    "</ul></div>" +
    '<div class="hero-visual"><div class="hero-chip chip-b">⚡<span>' + esc(t(B("Instant e-PAN", "Instant e-PAN"))) +
      "<small>" + esc(t(B("e-Filing पोर्टल पर मुफ़्त", "Free on e-Filing portal"))) + "</small></span></div>" +
    '<div class="pan-card" aria-label="PAN card illustration"><div class="pan-card-top"><span>PERMANENT ACCOUNT NUMBER</span><span class="chip"></span></div>' +
    '<div class="pan-num">ABCDE••••F</div>' +
    '<div class="pan-row"><span>' + esc(t(B("नाम / Name", "Name"))) + "<br><b>YOUR NAME</b></span><span>" +
      esc(t(B("जन्मतिथि / DOB", "Date of Birth"))) + "<br><b>01/01/2000</b></span></div>" +
    "<small>" + esc(t(B("यह केवल उदाहरण कार्ड है — असली PAN नहीं", "Illustration only — not a real PAN"))) + "</small></div>" +
    '<div class="hero-chip chip-a">🛡️<span>' + esc(t(B("सुरक्षित मार्गदर्शन", "Safe Guidance"))) +
      "<small>" + esc(t(B("OTP हमेशा आप स्वयं डालेंगे", "You always enter OTP yourself"))) + "</small></span></div>" +
    "</div></div></section>" +
  '<div class="disclaimer-strip"><div class="wrap">⚠️ ' +
    esc(t(B("यह स्वतंत्र सहायता वेबसाइट है — Income Tax Department या किसी सरकारी विभाग की आधिकारिक वेबसाइट नहीं है। PAN केवल अधिकृत माध्यमों (Protean / UTIITSL / e-Filing) से जारी होता है।",
            "This is an independent assistance website — not the official website of the Income Tax Department or any government department. PAN is issued only through authorised channels (Protean / UTIITSL / e-Filing)."))) +
    "</div></div>" +
  '<section class="section"><div class="wrap">' +
    sectionHead(t(B("Quick Services", "Quick Services")), t(B("सबसे ज़्यादा उपयोग होने वाली सेवाएँ", "Most Used Services")),
      t(B("एक क्लिक में सही जानकारी और आधिकारिक लिंक तक पहुँचें।", "Reach the right information and official links in one click.")), true) +
    '<div class="grid six">' + quick.map(id => {
      const s = svcById(id);
      return '<a class="card quick-card" href="/services/' + id + '"><span class="service-ic">' + icon(s.icon) +
        "</span><b>" + esc(t(s.title)) + "</b><span>" + esc(t(UI.viewDetails)) + " →</span></a>";
    }).join("") + "</div></div></section>" +
  '<section class="section alt"><div class="wrap">' +
    sectionHead(t(B("Important Updates", "Important Updates")), t(B("महत्वपूर्ण सूचना और नियम अपडेट", "Important Notices & Rule Updates")),
      t(B("PAN से जुड़े नए नियम और ज़रूरी जानकारी — स्रोत के साथ।", "New PAN rules and essential information — with sources."))) +
    '<div id="homeNews"><p class="muted">' + esc(t(UI.loading)) + "</p></div>" +
    '<p class="mt"><a class="btn ghost small" href="/updates">' + esc(t(B("सभी Updates देखें", "View All Updates"))) + " →</a></p>" +
    "</div></section>" +
  '<section class="section"><div class="wrap">' +
    sectionHead(t(B("All PAN Services", "All PAN Services")), t(B("हमारी सभी PAN सेवाएँ", "All Our PAN Services")),
      t(B("हर सेवा की जानकारी, दस्तावेज़, फॉर्म और आधिकारिक लिंक — अलग पृष्ठ पर।", "Information, documents, form and official links for every service — on its own page."))) +
    '<div class="grid">' + SERVICES.map(serviceCard).join("") + "</div></div></section>" +
  '<section class="section alt"><div class="wrap">' +
    sectionHead(t(B("Application Process", "Application Process")), t(B("आवेदन कैसे होता है — 4 आसान चरण", "How Applying Works — 4 Simple Steps")), "", true) +
    processStepsHtml() + "</div></section>" +
  '<section class="section"><div class="wrap">' +
    sectionHead(t(B("Document Guide", "Document Guide")), t(B("दस्तावेज़ गाइड — संक्षेप में", "Document Guide — In Brief")),
      t(B("पूरी सूची और आम गलतियाँ दस्तावेज़ पृष्ठ पर पढ़ें।", "Read the full list and common mistakes on the documents page."))) +
    '<div class="grid three">' + docCards.map(d =>
      '<article class="card"><div class="service-ic">' + icon(d[0]) + "</div><h3>" + esc(t(d[1])) +
      "</h3><p>" + esc(t(d[2])) + "</p></article>").join("") + "</div>" +
    '<p class="mt"><a class="btn ghost small" href="/information/documents">' + esc(t(B("पूरी दस्तावेज़ गाइड", "Full Document Guide"))) + " →</a></p>" +
    "</div></section>" +
  '<section class="section alt"><div class="wrap">' +
    sectionHead(t(UI.official), t(B("आधिकारिक पोर्टल — आवेदन यहीं होता है", "Official Portals — Applications Happen Here")),
      t(B("हम मार्गदर्शन देते हैं; असली आवेदन, फीस और OTP केवल इन अधिकृत पोर्टलों पर।", "We provide guidance; the real application, fee and OTP happen only on these authorised portals."))) +
    officialCards() +
    '<div class="notice"><b>' + esc(t(B("नए फॉर्म (1 अप्रैल 2026 से):", "New forms (from 1 April 2026):"))) + "</b> " +
    esc(t(B("भारतीय नागरिक — Form 93, भारतीय संस्था — Form 94, विदेशी Individual — Form 95, विदेशी संस्था — Form 96, Individual correction — CR-01, Non-Individual correction — CR-02। अंतिम पुष्टि हमेशा आधिकारिक पोर्टल पर करें।",
            "Indian individual — Form 93, Indian entity — Form 94, foreign individual — Form 95, foreign entity — Form 96, individual correction — CR-01, non-individual correction — CR-02. Always confirm finally on the official portal."))) +
    "</div></div></section>" +
  '<section class="section"><div class="wrap">' +
    sectionHead("FAQ", t(UI.faq), "") + faqHtml(FAQS) +
    '<p class="mt"><a class="btn ghost small" href="/information/faq">' + esc(t(B("सभी सवाल देखें", "View All Questions"))) + " →</a></p>" +
    "</div></section>" + ctaBand();
}

/* ---------- Service detail page ---------- */
function servicePageHtml(s) {
  const p = pricingOf(s.api);
  const off = !isActiveService(s.api);
  return pageHero([["/", t(UI.home)], ["/services", t(UI.services)], [null, t(s.title)]], t(s.title), t(s.short)) +
  '<section class="page-body"><div class="wrap two-col"><div>' +
    '<div class="panel"><div class="fact-grid">' +
      '<div class="fact"><small>' + esc(t(UI.form)) + "</small><b>" + esc(t(s.form).split("।")[0].split(". ")[0]) + "</b></div>" +
      '<div class="fact"><small>' + esc(t(UI.serviceCharge)) + "</small><b>" +
        (p.service_charge > 0 ? "₹" + esc(p.service_charge) : esc(t(UI.free))) + "</b></div>" +
      '<div class="fact"><small>' + esc(t(B("आधिकारिक फीस", "Official Fee"))) + "</small><b>" + esc(p.official_fee_note) + "</b></div>" +
    "</div>" +
    "<h2>" + esc(t(UI.who)) + "</h2><p>" + esc(t(s.who)) + "</p>" +
    "<h2>" + esc(t(UI.form)) + "</h2><p>" + esc(t(s.form)) + "</p>" +
    '<div class="notice warn">ℹ️ ' + esc(t(UI.finalNote)) + "</div></div>" +
    '<div class="panel"><h2>📄 ' + esc(t(UI.docs)) + "</h2><ul>" +
      tArr(s.docs).map(d => "<li>" + esc(d) + "</li>").join("") + "</ul>" +
      '<div class="notice warn">🔒 ' + esc(t(UI.noSecret)) + "</div></div>" +
    '<div class="panel"><h2>🪜 ' + esc(t(UI.process)) + "</h2><ol>" +
      tArr(s.steps).map(d => "<li>" + esc(d) + "</li>").join("") + "</ol>" +
      "<h3>" + esc(t(UI.fee)) + "</h3><p>" + esc(t(s.fee)) + "</p>" +
      "<h3>" + esc(t(UI.time)) + "</h3><p>" + esc(t(s.time)) + "</p></div>" +
    '<div class="panel"><h2>' + esc(t(UI.faq)) + "</h2>" + faqHtml(s.faq) + "</div>" +
  "</div><div>" + sideCta() +
    '<div class="panel mt"><h3>' + esc(t(UI.officialLinks)) + "</h3>" + officialLinkList(s.links) +
    (off ? '<p class="mt"><span class="status rejected">' + esc(t(UI.closed)) + "</span></p>"
         : '<p class="mt"><a class="btn primary" href="/apply?service=' + s.id + '">' + esc(t(UI.applyBtn)) + "</a></p>") +
    "</div></div></div></section>" + ctaBand();
}
function servicesIndexHtml() {
  return pageHero([["/", t(UI.home)], [null, t(UI.services)]],
    t(B("सभी PAN सेवाएँ", "All PAN Services")),
    t(B("नया PAN से लेकर PAN-Aadhaar link तक — हर सेवा की जानकारी, दस्तावेज़ और आधिकारिक लिंक।",
        "From new PAN to PAN-Aadhaar linking — information, documents and official links for every service."))) +
  '<section class="page-body"><div class="wrap"><div class="grid">' + SERVICES.map(serviceCard).join("") +
  '</div><div class="notice warn mt">⚠️ ' +
  esc(t(B("यह स्वतंत्र सहायता वेबसाइट है, सरकारी वेबसाइट नहीं, और PAN जारी नहीं करती। आवेदन केवल अधिकृत पोर्टल पर होता है।",
          "This is an independent assistance website, not a government website, and does not issue PAN. Applications happen only on authorised portals."))) +
  "</div></div></section>" + ctaBand();
}

/* ---------- Generic content page ---------- */
function extraHtml(key) {
  if (key === "formsTable") {
    const rows = [
      ["Form 93", B("भारतीय नागरिक (Individual) — नया PAN", "Indian individual — new PAN")],
      ["Form 94", B("भारतीय संस्था — नया PAN", "Indian entity — new PAN")],
      ["Form 95", B("विदेशी Individual — नया PAN", "Foreign individual — new PAN")],
      ["Form 96", B("विदेशी संस्था — नया PAN", "Foreign entity — new PAN")],
      ["CR-01", B("Individual — PAN correction", "Individual — PAN correction")],
      ["CR-02", B("Non-Individual — PAN correction", "Non-individual — PAN correction")]
    ];
    return '<div class="table-wrap mb"><table><thead><tr><th>' + esc(t(B("फॉर्म", "Form"))) + "</th><th>" +
      esc(t(B("किसके लिए", "For Whom"))) + "</th></tr></thead><tbody>" +
      rows.map(r => "<tr><td><b>" + r[0] + "</b></td><td>" + esc(t(r[1])) + "</td></tr>").join("") +
      "</tbody></table></div><div class=\"notice warn mb\">ℹ️ " + esc(t(UI.finalNote)) + "</div>";
  }
  if (key === "processSteps") return '<div class="mb">' + processStepsHtml() + "</div>";
  if (key === "helpLinks") {
    const links = [
      ["/services", t(UI.services)], ["/information/documents", t(B("दस्तावेज़ गाइड", "Document Guide"))],
      ["/information/fees", t(B("फीस जानकारी", "Fees"))], ["/information/faq", "FAQ"],
      ["/support/track-request", t(UI.trackBtn)], ["/support/contact", t(B("संपर्क / टिकट", "Contact / Ticket"))]
    ];
    return '<div class="link-list mb">' + links.map(l =>
      '<a href="' + l[0] + '">' + esc(l[1]) + "<span>→</span></a>").join("") + "</div>";
  }
  return "";
}
function genericPageHtml(path, page) {
  const crumbTop = path.startsWith("information/")
    ? ["/information/documents", t(UI.info)]
    : path.startsWith("support/") ? ["/help", t(UI.help)] : null;
  const crumbs = [["/", t(UI.home)]].concat(crumbTop ? [crumbTop] : [], [[null, t(page.title)]]);
  return pageHero(crumbs, t(page.title), t(page.desc)) +
  '<section class="page-body"><div class="wrap two-col"><div><div class="panel">' +
    extraHtml(page.extra) +
    page.sections.map(sec => "<h2>" + esc(t(sec.h)) + "</h2>" +
      (sec.p ? "<p>" + esc(t(sec.p)) + "</p>" : "") +
      (sec.items ? "<ul>" + tArr(sec.items).map(i => "<li>" + esc(i) + "</li>").join("") + "</ul>" : "")
    ).join("") +
    '<div class="notice warn">🔒 ' + esc(t(UI.noSecret)) + "</div>" +
  "</div></div><div>" + sideCta() +
    '<div class="panel mt"><h3>' + esc(t(UI.officialLinks)) + "</h3>" +
    officialLinkList(["incometax", "protean", "utiitsl"]) + "</div></div></div></section>" + ctaBand();
}

/* ---------- Fees / FAQ / Updates pages ---------- */
function feesPageHtml() {
  return pageHero([["/", t(UI.home)], ["/information/documents", t(UI.info)], [null, t(B("फीस जानकारी", "Fees"))]],
    t(B("फीस की पारदर्शी जानकारी", "Transparent Fee Information")),
    t(B("आधिकारिक फीस और हमारा सेवा शुल्क हमेशा अलग-अलग — कोई छिपा शुल्क नहीं, कोई invented सरकारी रकम नहीं।",
        "Official fee and our service charge always separate — no hidden charges, no invented government amounts."))) +
  '<section class="page-body"><div class="wrap">' +
    '<div class="table-wrap"><table><thead><tr><th>' + esc(t(B("सेवा", "Service"))) + "</th><th>" +
    esc(t(B("आधिकारिक फीस (अधिकृत पोर्टल पर)", "Official Fee (on authorised portal)"))) + "</th><th>" +
    esc(t(UI.serviceCharge)) + "</th><th>" + esc(t(B("कुल", "Total"))) + "</th></tr></thead><tbody>" +
    SERVICES.map(s => {
      const p = pricingOf(s.api);
      return "<tr><td><b>" + esc(t(s.title)) + "</b></td><td>" + esc(p.official_fee_note) + "</td><td>" +
        (p.service_charge > 0 ? "₹" + esc(p.service_charge) : esc(t(UI.free))) + "</td><td>" +
        esc(t(B("आधिकारिक फीस (पोर्टल पर)", "Official fee (on portal)"))) + " + " +
        (p.service_charge > 0 ? "₹" + esc(p.service_charge) : "₹0") + "</td></tr>";
    }).join("") + "</tbody></table></div>" +
    '<p class="muted mt">' + esc(t(B("आधिकारिक फीस समय-समय पर बदल सकती है — भुगतान से पहले आधिकारिक पोर्टल पर वर्तमान फीस अवश्य देखें। Instant e-PAN e-Filing पोर्टल पर मुफ़्त है। सेवा शुल्क केवल हमारी सहायता के लिए है, सरकारी फीस नहीं।",
      "Official fees can change — always check the current fee on the official portal before paying. Instant e-PAN is free on the e-Filing portal. The service charge is only for our assistance, not a government fee."))) + "</p>" +
    '<div class="panel mt calc"><h2>🧮 Fee Calculator</h2><label>' + esc(t(B("सेवा चुनें", "Choose a service"))) +
    '<select id="calcService">' + SERVICES.map(s =>
      '<option value="' + s.id + '">' + esc(t(s.title)) + "</option>").join("") + "</select></label>" +
    '<div id="calcResult" class="calc-result"></div>' +
    '<p class="muted">' + esc(t(B("आधिकारिक फीस हम नहीं तय करते — वह अधिकृत पोर्टल पर वर्तमान दर अनुसार लगेगी। Calculator केवल हमारा सेवा शुल्क और कुल का प्रारूप दिखाता है।",
      "We do not set the official fee — it applies at the current rate on the authorised portal. The calculator only shows our service charge and the total format."))) +
    "</p></div></div></section>" + ctaBand();
}
function renderCalc() {
  const sel = $("#calcService"); if (!sel) return;
  const s = svcById(sel.value) || SERVICES[0];
  const p = pricingOf(s.api);
  $("#calcResult").innerHTML =
    "<div><span>" + esc(t(B("आधिकारिक फीस", "Official Fee"))) + "</span><b>" + esc(p.official_fee_note) + "</b></div>" +
    "<div><span>" + esc(t(UI.serviceCharge)) + "</span><b>" + (p.service_charge > 0 ? "₹" + esc(p.service_charge) : esc(t(UI.free))) + "</b></div>" +
    '<div class="calc-total"><span>' + esc(t(B("कुल", "Total"))) + "</span><b>" +
    esc(t(B("आधिकारिक फीस", "Official fee"))) + " + " + (p.service_charge > 0 ? "₹" + esc(p.service_charge) : "₹0") + "</b></div>";
}
function faqPageHtml() {
  return pageHero([["/", t(UI.home)], ["/information/documents", t(UI.info)], [null, "FAQ"]],
    t(UI.faq), t(B("PAN सेवाओं पर आम सवालों के सीधे जवाब।", "Straight answers to common PAN service questions."))) +
  '<section class="page-body"><div class="wrap two-col"><div>' + faqHtml(FAQS) +
  "</div><div>" + sideCta() + "</div></div></section>" + ctaBand();
}
function updatesPageHtml() {
  return pageHero([["/", t(UI.home)], [null, t(B("Rules / Updates", "Rules / Updates"))]],
    t(B("महत्वपूर्ण सूचना और नियम अपडेट", "Important Notices & Rule Updates")),
    t(B("PAN से जुड़े नए नियम और ज़रूरी जानकारी — हर सूचना के साथ स्रोत। अंतिम पुष्टि आधिकारिक पोर्टल पर करें।",
        "New PAN rules and essential information — with a source for every notice. Confirm finally on the official portal."))) +
  '<section class="page-body"><div class="wrap"><div id="updatesList"><p class="muted">' +
  esc(t(UI.loading)) + "</p></div></div></section>" + ctaBand();
}

/* ---------- Apply / Track / Contact pages ---------- */
function applyPageHtml(preset) {
  const opts = SERVICES.filter(s => isActiveService(s.api)).map(s =>
    '<option value="' + s.id + '"' + (s.id === preset ? " selected" : "") + ">" +
    esc(t(s.title)) + "</option>").join("");
  return pageHero([["/", t(UI.home)], [null, t(UI.applyBtn)]],
    t(B("सहायता अनुरोध", "Request Assistance")),
    t(B("3 आसान चरण — हम सही दस्तावेज़ और प्रक्रिया समझाएँगे। PAN/Aadhaar नंबर या OTP यहाँ कभी न लिखें।",
        "3 easy steps — we will explain the right documents and process. Never write PAN/Aadhaar numbers or OTP here."))) +
  '<section class="page-body"><div class="wrap two-col"><div>' +
  '<form id="applyForm" class="form" novalidate>' +
    '<div class="steps-bar"><span class="step-dot active" data-dot="1">1. ' + esc(t(B("सेवा", "Service"))) +
    '</span><span class="step-dot" data-dot="2">2. ' + esc(t(B("जानकारी", "Details"))) +
    '</span><span class="step-dot" data-dot="3">3. ' + esc(t(B("पुष्टि", "Confirm"))) + "</span></div>" +
    '<fieldset class="step" data-step="1"><label>' + esc(t(B("कौन-सी सेवा चाहिए? *", "Which service do you need? *"))) +
      '<select name="service" id="serviceSelect" required>' + opts + "</select></label>" +
      '<p class="muted" id="applyServiceNote"></p>' +
      '<button class="btn primary" type="button" data-next="2">' + esc(t(B("आगे बढ़ें", "Continue"))) + " →</button></fieldset>" +
    '<fieldset class="step hidden" data-step="2">' +
      "<label>" + esc(t(B("पूरा नाम *", "Full name *"))) + '<input name="name" required maxlength="60" autocomplete="name" placeholder="Ramesh Kumar"></label>' +
      "<label>" + esc(t(B("मोबाइल नंबर *", "Mobile number *"))) + '<input name="mobile" required inputmode="numeric" maxlength="10" autocomplete="tel" placeholder="10-digit mobile"></label>' +
      "<label>" + esc(t(B("नोट (वैकल्पिक)", "Note (optional)"))) +
        '<textarea name="note" maxlength="300" rows="3" placeholder="' +
        esc(t(B("अपनी ज़रूरत लिखें — PAN/Aadhaar नंबर या OTP यहाँ न लिखें", "Write your need — do not write PAN/Aadhaar number or OTP here"))) + '"></textarea></label>' +
      "<label>" + esc(t(B("दस्तावेज़ फ़ाइल का नाम (केवल नाम रखा जाएगा — असली फ़ाइल अभी अपलोड नहीं होती)",
                          "Document file name (only the name is stored — the file is not uploaded yet)"))) +
        '<input type="file" name="doc" accept=".jpg,.jpeg,.png,.pdf"></label>' +
      '<div class="row-btns"><button class="btn ghost" type="button" data-next="1">← ' + esc(t(B("पीछे", "Back"))) +
      '</button><button class="btn primary" type="button" data-next="3">' + esc(t(B("आगे बढ़ें", "Continue"))) + " →</button></div></fieldset>" +
    '<fieldset class="step hidden" data-step="3"><div id="applySummary" class="summary-box"></div>' +
      '<label class="check"><input type="checkbox" name="consent" required> ' +
      esc(t(B("मैं सहमत हूँ कि यह स्वतंत्र सहायता सेवा है, सरकारी पोर्टल नहीं, और मेरा अनुरोध सहायता के लिए रखा जाएगा। *",
              "I agree this is an independent assistance service, not a government portal, and my request will be stored for assistance. *"))) + "</label>" +
      '<div class="row-btns"><button class="btn ghost" type="button" data-next="2">← ' + esc(t(B("पीछे", "Back"))) +
      '</button><button class="btn primary" type="submit">' + esc(t(B("अनुरोध भेजें", "Send Request"))) + "</button></div></fieldset>" +
    '<p id="applyMsg" class="msg" role="status"></p></form>' +
  "</div><div>" + sideCta() + "</div></div></section>";
}
function gotoStep(n) {
  $$("#applyForm .step").forEach(f => f.classList.toggle("hidden", f.dataset.step !== String(n)));
  $$("#applyForm .step-dot").forEach(d => d.classList.toggle("active", Number(d.dataset.dot) <= n));
  if (n === 3) {
    const f = $("#applyForm");
    const doc = f.doc.files && f.doc.files[0] ? f.doc.files[0].name : "—";
    const s = svcById(f.service.value);
    $("#applySummary").innerHTML =
      "<b>" + esc(t(B("सेवा", "Service"))) + ":</b> " + esc(s ? t(s.title) : f.service.value) +
      "<br><b>" + esc(t(B("नाम", "Name"))) + ":</b> " + esc(f.name.value) +
      "<br><b>" + esc(t(B("मोबाइल", "Mobile"))) + ":</b> " + esc(maskMobile(f.mobile.value)) +
      "<br><b>" + esc(t(B("नोट", "Note"))) + ":</b> " + esc(f.note.value || "—") +
      "<br><b>" + esc(t(B("दस्तावेज़ फ़ाइल नाम", "Document file name"))) + ":</b> " + esc(doc);
  }
}
function validApplyStep(n) {
  const f = $("#applyForm"), msg = $("#applyMsg");
  msg.textContent = ""; msg.className = "msg";
  if (n === 2 && !f.service.value) { msg.textContent = t(B("सेवा चुनें", "Choose a service")); msg.className = "msg err"; return false; }
  if (n === 3) {
    if (f.name.value.trim().length < 2) { msg.textContent = t(B("पूरा नाम लिखें", "Enter your full name")); msg.className = "msg err"; return false; }
    if (!/^[6-9]\d{9}$/.test(f.mobile.value.trim())) { msg.textContent = t(B("10 अंकों का सही मोबाइल नंबर लिखें", "Enter a correct 10-digit mobile number")); msg.className = "msg err"; return false; }
    if (/[A-Za-z]{5}\d{4}[A-Za-z]/.test(f.note.value.replace(/[\s-]/g, "")) || /\d{12}/.test(f.note.value.replace(/[\s-]/g, ""))) {
      msg.textContent = t(B("नोट में PAN/Aadhaar नंबर न लिखें — हम ये कभी नहीं माँगते", "Do not write PAN/Aadhaar numbers in the note — we never ask for them"));
      msg.className = "msg err"; return false;
    }
  }
  return true;
}
function applyServiceNote() {
  const sel = $("#serviceSelect"); if (!sel) return;
  const s = svcById(sel.value);
  $("#applyServiceNote").textContent = s ? t(s.short) : "";
}
async function submitApply(ev) {
  ev.preventDefault();
  const f = $("#applyForm"), msg = $("#applyMsg");
  if (!f.consent.checked) { msg.textContent = t(B("सहमति आवश्यक है", "Consent is required")); msg.className = "msg err"; return; }
  msg.textContent = t(B("भेजा जा रहा है…", "Sending…")); msg.className = "msg";
  const s = svcById(f.service.value);
  try {
    const out = await api("assistance", {
      name: f.name.value.trim(), mobile: f.mobile.value.trim(),
      service: s ? s.api : f.service.value,
      note: f.note.value.trim(), doc_name: f.doc.files && f.doc.files[0] ? f.doc.files[0].name : ""
    });
    msg.innerHTML = "✅ " + esc(t(B("अनुरोध मिल गया! आपकी Application ID:", "Request received! Your Application ID:"))) +
      " <b>" + esc(out.ref) + "</b> — " +
      esc(t(B("इसे नोट कर लें, ट्रैकिंग में काम आएगी।", "note it down for tracking."))) +
      ' <a href="/support/track-request">' + esc(t(UI.trackBtn)) + "</a>";
    msg.className = "msg ok";
    toast(t(B("अनुरोध भेजा गया: ", "Request sent: ")) + out.ref);
    f.reset(); gotoStep(1); applyServiceNote();
  } catch (e) { msg.textContent = "❌ " + e.message; msg.className = "msg err"; }
}
function trackPageHtml() {
  return pageHero([["/", t(UI.home)], ["/help", t(UI.help)], [null, t(UI.trackBtn)]],
    t(B("आवेदन ट्रैक करें", "Track Your Request")),
    t(B("Application ID और वही मोबाइल नंबर डालकर हमारी सहायता-स्थिति देखें।",
        "Enter your Application ID and the same mobile number to see our assistance status."))) +
  '<section class="page-body"><div class="wrap two-col"><div><div class="panel">' +
    '<p class="muted">' + esc(t(B("यह हमारी आंतरिक सहायता-स्थिति है, सरकारी आवेदन की असली स्थिति नहीं। असली status आधिकारिक पोर्टल (Protean/UTIITSL/e-Filing) पर acknowledgement नंबर से देखें।",
      "This is our internal assistance status, not the real government application status. Check the real status on the official portal (Protean/UTIITSL/e-Filing) with the acknowledgement number."))) + "</p>" +
    '<form id="trackForm" class="inline-form">' +
      '<input name="trackId" placeholder="Application ID, e.g. PAN-ABC123" maxlength="20" required>' +
      '<input name="trackMobile" placeholder="' + esc(t(B("वही मोबाइल नंबर", "Same mobile number"))) + '" maxlength="10" inputmode="numeric" required>' +
      '<button class="btn primary" type="submit">' + esc(t(B("स्थिति देखें", "Check Status"))) + "</button></form>" +
    '<div id="trackResult"></div></div></div><div>' + sideCta() + "</div></div></section>";
}
async function submitTrack(ev) {
  ev.preventDefault();
  const f = $("#trackForm"), box = $("#trackResult");
  box.innerHTML = "<p class='muted'>" + esc(t(B("देखा जा रहा है…", "Checking…"))) + "</p>";
  try {
    const out = await api("track", { ref: f.trackId.value.trim(), mobile: f.trackMobile.value.trim() });
    const a = out.application;
    box.innerHTML = '<div class="card mt"><h3>' + esc(a.ref) + " — " + esc(serviceTitle(a.service)) +
      "</h3><p>" + esc(t(B("नाम", "Name"))) + ": <b>" + esc(a.name) + "</b> • " +
      esc(t(B("स्थिति", "Status"))) + ": " + statusBadge(a.status) +
      " • " + esc(t(B("भुगतान", "Payment"))) + ": <b>" + esc(a.payment_status) + "</b><br>" +
      esc(t(B("अनुरोध", "Requested"))) + ": " + esc(fmtDate(a.created_at)) + "</p>" +
      '<ol class="timeline">' + out.events.map(e =>
        '<li class="done"><span><b>' + esc(STATUS_LABEL[e.event] || e.event) + "</b>" +
        (e.detail ? " — " + esc(e.detail) : "") + "<br><small>" + esc(fmtDate(e.created_at)) + "</small></span></li>").join("") +
      "</ol><p class='muted'>" + esc(t(B("यह आंतरिक सहायता-स्थिति है। असली सरकारी status आधिकारिक पोर्टल पर acknowledgement नंबर से देखें।",
        "This is the internal assistance status. Check the real government status on the official portal with the acknowledgement number."))) + "</p></div>";
  } catch (e) { box.innerHTML = "<p class='msg err'>❌ " + esc(e.message) + "</p>"; }
}
function contactPageHtml(kind) {
  const complaint = kind === "complaint";
  const title = complaint ? t(B("शिकायत दर्ज करें", "Register a Complaint")) : t(B("संपर्क करें", "Contact Us"));
  return pageHero([["/", t(UI.home)], ["/help", t(UI.help)], [null, title]], title,
    complaint ? t(B("आपकी शिकायत सहायता टिकट के रूप में दर्ज होगी और जवाब My Account में दिखेगा।",
                    "Your complaint will be recorded as a support ticket and the reply will show in My Account."))
              : t(B("सहायता टिकट बनाएँ — जवाब My Account में दिखेगा। PAN/Aadhaar नंबर या OTP न लिखें।",
                    "Create a support ticket — the reply will show in My Account. Do not write PAN/Aadhaar numbers or OTP."))) +
  '<section class="page-body"><div class="wrap">' +
    '<div class="grid three mb">' +
      '<article class="card"><div class="service-ic">' + icon("phone") + "</div><h3>" +
        esc(t(B("WhatsApp सहायता", "WhatsApp Assistance"))) + "</h3><p>" +
        esc(t(B("सहायता अनुरोध के बाद हमारी टीम संपर्क करेगी।", "Our team will contact you after an assistance request."))) + "</p></article>" +
      '<article class="card"><div class="service-ic">' + icon("doc") + "</div><h3>" +
        esc(t(B("सहायता टिकट", "Support Ticket"))) + "</h3><p>" +
        esc(t(B("नीचे टिकट बनाएँ — जवाब My Account में दिखेगा।", "Create a ticket below — the reply shows in My Account."))) + "</p></article>" +
      '<article class="card"><div class="service-ic">' + icon("clock") + "</div><h3>" +
        esc(t(B("समय", "Hours"))) + "</h3><p>" +
        esc(t(B("सोमवार–शनिवार, सुबह 10 – शाम 7 बजे", "Monday–Saturday, 10 AM – 7 PM"))) + "</p></article>" +
    "</div>" +
    '<form id="ticketForm" class="form"><h3>🎫 ' +
      esc(complaint ? t(B("शिकायत टिकट", "Complaint Ticket")) : t(B("सहायता टिकट बनाएँ", "Create a Support Ticket"))) + "</h3>" +
      "<label>" + esc(t(B("पूरा नाम *", "Full name *"))) + '<input name="name" required maxlength="60"></label>' +
      "<label>" + esc(t(B("मोबाइल *", "Mobile *"))) + '<input name="mobile" required maxlength="10" inputmode="numeric"></label>' +
      "<label>" + esc(t(B("विषय *", "Subject *"))) + '<input name="subject" required maxlength="120" value="' +
        (complaint ? esc(t(B("शिकायत: ", "Complaint: "))) : "") + '" placeholder="' +
        esc(t(B("जैसे: Correction में दिक्कत", "e.g. Problem with correction"))) + '"></label>' +
      "<label>" + esc(t(B("संदेश *", "Message *"))) + '<textarea name="message" required maxlength="1000" rows="3" placeholder="' +
        esc(t(B("PAN/Aadhaar नंबर या OTP न लिखें", "Do not write PAN/Aadhaar number or OTP"))) + '"></textarea></label>' +
      '<button class="btn primary" type="submit">' + esc(t(B("टिकट भेजें", "Send Ticket"))) + "</button>" +
      '<p id="ticketMsg" class="msg" role="status"></p></form>' +
  "</div></section>";
}
async function submitTicket(ev) {
  ev.preventDefault();
  const f = $("#ticketForm"), msg = $("#ticketMsg");
  msg.textContent = t(B("भेजा जा रहा है…", "Sending…")); msg.className = "msg";
  try {
    const out = await api("ticket_create", {
      name: f.name.value.trim(), mobile: f.mobile.value.trim(),
      subject: f.subject.value.trim(), message: f.message.value.trim()
    });
    msg.textContent = "✅ " + t(B("टिकट बन गया (ID ", "Ticket created (ID ")) + out.ticket_id +
      t(B(")। जवाब My Account में दिखेगा।", "). The reply will show in My Account."));
    msg.className = "msg ok"; f.reset();
  } catch (e) { msg.textContent = "❌ " + e.message; msg.className = "msg err"; }
}
function accountPageHtml() {
  return pageHero([["/", t(UI.home)], [null, t(UI.account)]], "My Account",
    t(B("Customer • Operator • Super Admin — अपने अनुरोध, टिकट और सूचनाएँ देखें।",
        "Customer • Operator • Super Admin — see your requests, tickets and notifications."))) +
  '<section class="page-body"><div class="wrap"><div id="accountArea"><p class="muted">' +
  esc(t(UI.loading)) + "</p></div></div></section>";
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
        ? 'खाता नहीं है? <a href="/account?mode=register" data-auth="register">नया खाता बनाएँ</a>'
        : 'खाता है? <a href="/account" data-auth="login">Login करें</a>') + "</p>") +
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
  if (!box) return;
  if (!ME) {
    const mode = new URLSearchParams(location.search).get("mode") === "register" ? "register" : "login";
    box.innerHTML = authFormHtml(SITE.setup_needed ? "setup" : mode);
    $("#authForm").addEventListener("submit", submitAuth);
    return;
  }
  box.innerHTML = '<div class="account-head"><div><b>' + esc(ME.name) + "</b> • " + esc(maskMobile(ME.mobile)) +
    ' • <span class="status">' + esc(ME.role === "super_admin" ? "Super Admin" : ME.role === "operator" ? "Operator" : "Customer") +
    '</span></div><button class="btn ghost small" type="button" id="logoutBtn">Logout</button></div><div id="dashArea"><p class="muted">' +
    esc(t(UI.loading)) + "</p></div>";
  $("#logoutBtn").addEventListener("click", logout);
  try {
    if (ME.role === "super_admin") await renderAdmin();
    else if (ME.role === "operator") await renderOperator();
    else await renderCustomer();
  } catch (e) {
    const d = $("#dashArea"); if (d) d.innerHTML = "<p class='msg err'>❌ " + esc(e.message) + "</p>";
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
      "</tbody></table></div>" : '<p class="muted">अभी कोई अनुरोध नहीं। <a href="/apply">पहला अनुरोध भेजें</a></p>') +
    "<h3>🔔 सूचनाएँ</h3>" + (apps.notifications.length ?
      apps.notifications.map(n => '<div class="card mb"><b>' + esc(n.title) + "</b> — " + esc(n.body) +
        "<br><small class='muted'>" + esc(fmtDate(n.created_at)) + "</small></div>").join("") : '<p class="muted">कोई सूचना नहीं</p>') +
    "<h3>🎫 मेरे टिकट</h3>" + (tickets.tickets.length ?
      tickets.tickets.map(tk => '<div class="card mb"><b>' + esc(tk.subject) + '</b> <span class="status">' + esc(tk.status) +
        "</span><p>" + esc(tk.message) + "</p>" + (tk.reply ? "<p><b>जवाब:</b> " + esc(tk.reply) + "</p>" : "") + "</div>").join("") :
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

/* ---------- Super Admin modules (18 + News) ---------- */
const ADMIN_MODULES = [
  ["overview", "📊 Overview"], ["customers", "👥 Customers"], ["operators", "🧑‍💼 Operators"],
  ["applications", "📋 Applications"], ["services", "🛠️ Service Manager"], ["pricing", "💰 Pricing Manager"],
  ["documents", "📁 Document Center"], ["payments", "💳 Payment Manager"], ["refunds", "↩️ Refund Manager"],
  ["support", "🎫 Support Center"], ["notifications", "🔔 Notifications"], ["cms", "📝 CMS"],
  ["news", "📰 News / Updates"], ["seo", "🔎 SEO Manager"], ["reports", "📥 Reports"], ["analytics", "📈 Analytics"],
  ["apikeys", "🔑 API Keys"], ["security", "🛡️ Security / Audit"], ["settings", "⚙️ System Settings"]
];
let adminModule = "overview";
let OPERATORS_CACHE = [];
async function renderAdmin() {
  $("#dashArea").innerHTML =
    '<div class="admin-layout"><aside class="admin-menu">' +
    ADMIN_MODULES.map(m => '<button type="button" class="admin-item' + (m[0] === adminModule ? " active" : "") +
      '" data-module="' + m[0] + '">' + m[1] + "</button>").join("") +
    '</aside><div class="admin-main" id="adminMain"><p class="muted">' + esc(t(UI.loading)) + "</p></div></div>";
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
      '</tbody></table></div><form id="opCreate" class="form mt"><h4>➕ नया Operator बनाएँ</h4>' +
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
    const apiServices = [...new Set(SERVICES.map(s => s.api))];
    main.innerHTML = '<h3>📋 Applications</h3><form id="appFilter" class="inline-form">' +
      '<input name="q" placeholder="खोज: नाम/मोबाइल/ID"><select name="status"><option value="">सभी स्थिति</option>' +
      STATUS_LIST.map(st => '<option value="' + st + '">' + esc(STATUS_LABEL[st]) + "</option>").join("") + "</select>" +
      '<select name="service"><option value="">सभी सेवाएँ</option>' +
      apiServices.map(id => '<option value="' + id + '">' + esc(serviceTitle(id)) + "</option>").join("") + "</select>" +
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
      '<div class="card mb"><b>' + esc(s.name) + "</b> (" + esc(s.slug) + ") " +
      (s.active ? '<span class="status done">चालू</span>' : '<span class="status rejected">बंद</span>') +
      ' <button class="btn ghost small" type="button" data-toggle-service="' + esc(s.slug) + '">' +
      (s.active ? "बंद करें" : "चालू करें") + "</button></div>").join("");
    $$("[data-toggle-service]").forEach(b => b.addEventListener("click", async () => {
      await api("admin_service_toggle", { slug: b.dataset.toggleService });
      SITE = await api("status"); renderAdmin();
    }));
  },
  async pricing(main) {
    const out = await api("admin_pricing");
    main.innerHTML = "<h3>💰 Pricing Manager</h3><p class='muted'>आधिकारिक फीस का नोट और हमारा सेवा शुल्क (₹) बदलें। सरकारी फीस की रकम यहाँ invented न लिखें।</p>" +
      out.pricing.map(p => '<form class="form pricing-form mb" data-service="' + esc(p.service) + '">' +
        "<b>" + esc(serviceTitle(p.service)) + '</b><label>आधिकारिक फीस नोट<input name="note" value="' + esc(p.official_fee_note) + '" maxlength="200"></label>' +
        '<label>सेवा शुल्क (₹)<input name="charge" type="number" min="0" value="' + esc(p.service_charge) + '"></label>' +
        '<button class="btn primary small" type="submit">Save</button></form>').join("");
    $$(".pricing-form").forEach(f => f.addEventListener("submit", async ev => {
      ev.preventDefault();
      await api("admin_pricing_update", { service: f.dataset.service, official_fee_note: f.note.value.trim(), service_charge: f.charge.value });
      SITE = await api("status"); toast("Pricing save हो गई");
    }));
  },
  async documents(main) {
    main.innerHTML = "<h3>📁 Document Center</h3>" + needKeyNote("सुरक्षित document upload/storage", "storage (जैसे Supabase Storage / S3)") +
      '<p class="muted">अभी आवेदन में केवल फ़ाइल का नाम रखा जाता है — असली फ़ाइल अपलोड नहीं होती। PAN/Aadhaar की कॉपी तब तक न लें जब तक सुरक्षित private storage, सहमति और retention नीति तैयार न हो।</p>';
  },
  async payments(main) {
    const [ov, apps] = await Promise.all([api("admin_overview"), api("admin_applications", {})]);
    const rows = apps.applications || [];
    const byPay = st => rows.filter(a => a.payment_status === st).length;
    main.innerHTML = "<h3>💳 Payment Manager — भुगतान का हिसाब</h3>" + statCards([
      [byPay("paid"), "Paid"], [byPay("pending"), "Pending"],
      [byPay("failed"), "Failed"], [byPay("refunded"), "Refunded"],
      [rows.length, "कुल Applications"]
    ]) + needKeyNote("Online payment (UPI/Card)", "razorpay") +
      '<p class="muted">Abhi bhugtan ki sthiti <b>Applications</b> module me haath se darj hoti hai (paid/pending/failed/refunded). Gateway key judne par server-side verification ke saath asli bhugtan chalu hoga. Neeche haal ke applications ka payment hisaab hai:</p>' +
      '<div class="table-wrap"><table><thead><tr><th>ID / ग्राहक</th><th>सेवा</th><th>स्थिति</th><th>भुगतान</th><th>तारीख</th></tr></thead><tbody>' +
      rows.slice(0, 25).map(a => "<tr><td><b>" + esc(a.ref) + "</b><br>" + esc(a.name) + " " + esc(maskMobile(a.mobile)) +
        "</td><td>" + esc(serviceTitle(a.service)) + "</td><td>" + statusBadge(a.status) +
        '</td><td><span class="status ' + (a.payment_status === "paid" ? "done" : a.payment_status === "pending" ? "pending" : "rejected") + '">' +
        esc(a.payment_status) + "</span></td><td>" + esc(fmtDate(a.created_at)) + "</td></tr>").join("") +
      "</tbody></table></div>";
  },
  async refunds(main) {
    const apps = await api("admin_applications", {});
    const refunded = (apps.applications || []).filter(a => a.payment_status === "refunded");
    main.innerHTML = "<h3>↩️ Refund Manager</h3>" + statCards([[refunded.length, "Refund दर्ज"]]) +
      needKeyNote("स्वचालित refund", "razorpay") +
      '<p class="muted">Refund ki sthiti Applications module me payment_status = refunded karke darj karein. Refund policy website par /refund-policy par hai.</p>' +
      (refunded.length ? '<div class="table-wrap"><table><thead><tr><th>ID / ग्राहक</th><th>सेवा</th><th>तारीख</th></tr></thead><tbody>' +
        refunded.map(a => "<tr><td><b>" + esc(a.ref) + "</b><br>" + esc(a.name) + " " + esc(maskMobile(a.mobile)) +
          "</td><td>" + esc(serviceTitle(a.service)) + "</td><td>" + esc(fmtDate(a.created_at)) + "</td></tr>").join("") +
        "</tbody></table></div>" : '<p class="muted">Abhi koi refund darj nahi hai.</p>');
  },
  async support(main) {
    const out = await api("admin_tickets");
    main.innerHTML = "<h3>🎫 Support Center (" + out.tickets.length + ")</h3>" + (out.tickets.map(tk =>
      '<div class="card mb"><b>' + esc(tk.subject) + '</b> <span class="status">' + esc(tk.status) + "</span><br>" +
      esc(tk.name) + " " + esc(maskMobile(tk.mobile)) + " • " + esc(fmtDate(tk.created_at)) + "<p>" + esc(tk.message) + "</p>" +
      '<form class="ticket-reply" data-id="' + tk.id + '"><label>जवाब<textarea name="reply" rows="2" maxlength="1000">' + esc(tk.reply || "") + "</textarea></label>" +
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
      '<p class="muted">Application ki sthiti badalte hi grahak ko website ke andar suchna apne-aap jati hai (My Account me dikhti hai). SMS/WhatsApp/Email suchna provider key judne par chalu hogi.</p>' +
      "<h4>Website के अंदर की सूचनाएँ</h4>" + (out.notifications.map(n =>
        '<div class="card mb"><b>' + esc(n.title) + "</b> — " + esc(n.body) +
        "<br><small class='muted'>" + esc(n.user_name || "") + " • " + esc(fmtDate(n.created_at)) + "</small></div>").join("") ||
        '<p class="muted">कोई सूचना नहीं</p>');
  },
  async cms(main) {
    const out = await api("admin_settings");
    const notice = (out.settings.find(s => s.key === "site_notice") || {}).value || "";
    main.innerHTML = '<h3>📝 CMS — Content Control Center</h3>' +
      '<p class="muted">Chhote badlav ke liye developer ki zaroorat nahi — neeche sab admin panel se badla ja sakta hai:</p>' +
      '<div class="grid three mb">' +
      [["news","📰 News / Updates","Homepage aur /updates ki suchna jodein, badlein, draft/publish karein"],
       ["pricing","💰 Pricing","Har seva ka service charge aur official fee note badlein"],
       ["services","🛠️ Services","Koi seva chalu/band karein — website par turant asar"],
       ["notifications","🔔 Notifications","Grahakon ko gayi suchnayein dekhein"],
       ["settings","⚙️ Site Settings","Maintenance mode chalu/band karein"],
       ["support","🎫 Support","Ticket ke jawab dein, complaint band karein"]].map(c =>
        '<article class="card"><h3>' + c[1] + '</h3><p>' + c[2] + '</p>' +
        '<button class="btn ghost small" type="button" data-goto-module="' + c[0] + '">Kholein →</button></article>').join("") +
      '</div><form id="cmsForm" class="form"><label>Website सूचना पट्टी / Site Notice (खाली = बंद)' +
      '<input name="notice" maxlength="300" value="' + esc(notice) + '" placeholder="जैसे: रविवार को सेवा बंद रहेगी"></label>' +
      '<button class="btn primary" type="submit">Save</button></form>' +
      '<p class="muted">Page ka bada content (seva jaankari, FAQ) code se badalta hai taaki galat jaankari na chhape; roz ke badlav upar wale modules se ho jate hain.</p>';
    $$("[data-goto-module]", main).forEach(b => b.addEventListener("click", () => { adminModule = b.dataset.gotoModule; renderAdmin(); }));
    $("#cmsForm").addEventListener("submit", async ev => {
      ev.preventDefault();
      await api("admin_setting_set", { key: "site_notice", value: ev.target.notice.value.trim() });
      SITE = await api("status"); applySiteBars(); toast("सूचना save हो गई");
    });
  },
  async news(main) {
    main.innerHTML = "<h3>📰 News / Important Updates</h3>" +
      '<p class="muted">Homepage और /updates पृष्ठ पर दिखने वाली सूचना यहाँ से जोड़ें/बदलें। केवल असली, स्रोत सहित जानकारी डालें — कोई invented नियम या फीस नहीं।</p>' +
      '<div id="newsAdminList"><p class="muted">लोड हो रहा है…</p></div>' +
      '<form id="newsForm" class="form mt"><h4 id="newsFormTitle">➕ नई सूचना जोड़ें</h4>' +
      '<input type="hidden" name="id" value="">' +
      '<label>शीर्षक *<input name="title" required maxlength="200" placeholder="जैसे: नए PAN फॉर्म लागू"></label>' +
      '<label>विवरण *<textarea name="body" required maxlength="2000" rows="4" placeholder="सूचना का पूरा विवरण लिखें"></textarea></label>' +
      '<label>स्रोत URL (आधिकारिक लिंक)<input name="source_url" type="url" maxlength="500" placeholder="https://www.incometax.gov.in"></label>' +
      '<label class="check"><input type="checkbox" name="published" checked> Published (website पर दिखाएँ)</label>' +
      '<div class="row-btns"><button class="btn primary" type="submit">Save करें</button>' +
      '<button class="btn ghost hidden" type="button" id="newsCancelEdit">Edit रद्द करें</button></div>' +
      '<p id="newsMsg" class="msg" role="status"></p></form>';
    const form = $("#newsForm"), listBox = $("#newsAdminList");
    const resetForm = () => {
      form.reset(); form.id.value = ""; form.published.checked = true;
      $("#newsFormTitle").textContent = "➕ नई सूचना जोड़ें";
      $("#newsCancelEdit").classList.add("hidden");
    };
    $("#newsCancelEdit").addEventListener("click", resetForm);
    const loadList = async () => {
      try {
        const out = await api("admin_news_list");
        const list = out.news || out.items || out.updates || [];
        listBox.innerHTML = list.length ? list.map(n =>
          '<div class="card mb"><div class="news-row"><div><b>' + esc(n.title) + "</b> " +
          (n.published ? '<span class="status done">Published</span>' : '<span class="status pending">Draft</span>') +
          "<p>" + esc(n.body) + "</p>" +
          (n.source_url ? '<small class="muted">स्रोत: ' + esc(n.source_url) + "</small><br>" : "") +
          '<small class="muted">' + esc(n.created_at ? fmtDate(n.created_at) : "") + "</small></div>" +
          '<div class="row-btns"><button class="btn ghost small" type="button" data-news-edit="' + esc(n.id) + '">Edit</button>' +
          '<button class="btn ghost small" type="button" data-news-del="' + esc(n.id) + '">Delete</button></div></div></div>').join("")
          : '<p class="muted">अभी कोई सूचना नहीं जोड़ी गई — website पर static असली updates दिख रहे हैं।</p>';
        $$("[data-news-edit]", listBox).forEach(b => b.addEventListener("click", () => {
          const n = list.find(x => String(x.id) === b.dataset.newsEdit); if (!n) return;
          form.id.value = n.id; form.title.value = n.title || ""; form.body.value = n.body || "";
          form.source_url.value = n.source_url || ""; form.published.checked = !!n.published;
          $("#newsFormTitle").textContent = "✏️ सूचना बदलें";
          $("#newsCancelEdit").classList.remove("hidden");
          form.scrollIntoView({ behavior: "smooth" });
        }));
        $$("[data-news-del]", listBox).forEach(b => b.addEventListener("click", async () => {
          if (!confirm("यह सूचना हटाएँ?")) return;
          try {
            await api("admin_news_delete", { id: b.dataset.newsDel });
            NEWS_CACHE = null; toast("सूचना हट गई"); loadList();
          } catch (e) { toast("❌ " + e.message); }
        }));
      } catch (e) {
        listBox.innerHTML = '<div class="notice warn">⚙️ News backend अभी तैयार नहीं है: ' + esc(e.message) +
          " — तब तक website पर static असली updates दिखेंगे।</div>";
      }
    };
    form.addEventListener("submit", async ev => {
      ev.preventDefault();
      const msg = $("#newsMsg");
      msg.textContent = "Save हो रहा है…"; msg.className = "msg";
      try {
        await api("admin_news_save", {
          id: form.id.value || null,
          title: form.title.value.trim(), body: form.body.value.trim(),
          source_url: form.source_url.value.trim(), published: form.published.checked
        });
        NEWS_CACHE = null;
        msg.textContent = "✅ सूचना save हो गई"; msg.className = "msg ok";
        toast("News save हो गई"); resetForm(); loadList();
      } catch (e) { msg.textContent = "❌ " + e.message; msg.className = "msg err"; }
    });
    await loadList();
  },
  async seo(main) {
    main.innerHTML = "<h3>🔎 SEO Manager</h3>" + statCards([
      ["panseva.vercel.app", "Domain"], ["sitemap.xml", "Sitemap"], ["robots.txt", "Robots"]
    ]) + '<p class="muted">हर पृष्ठ का title/meta description route के अनुसार बदलता है; canonical, OG tags और JSON-LD लगे हैं। Google Search Console में sitemap submit करने से indexing तेज़ होगी।</p>';
  },
  async reports(main) {
    const out = await api("admin_overview"), o = out.overview;
    main.innerHTML = "<h3>📥 Reports</h3>" + statCards([
      [o.applications, "कुल Applications"], [o.today, "आज के"], [o.pending, "Pending"],
      [o.completed, "पूर्ण"], [o.paid, "Paid"], [o.open_tickets, "खुले टिकट"],
      [o.customers, "Customers"], [o.operators, "Operators"]
    ]) + "<h4>सेवा अनुसार</h4>" + statCards(out.by_service.map(r => [r.c, serviceTitle(r.service)])) +
      "<h4>स्थिति अनुसार</h4>" + statCards(out.by_status.map(r => [r.c, STATUS_LABEL[r.status] || r.status])) +
      '<p class="muted">Applications ki CSV report (mobile masked) download karein — Excel/Sheets me khulegi.</p>' +
      '<button class="btn primary" type="button" id="csvBtn">CSV Download</button>';
    $("#csvBtn").addEventListener("click", async () => {
      const r = await api("admin_report_csv");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([r.csv], { type: "text/csv" }));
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
      (out.keys.map(k => '<div class="card mb"><b>' + esc(k.provider) + "</b> • " + esc(k.masked) +
        "<br><small class='muted'>बदला: " + esc(k.updated_by || "—") + " • " + esc(fmtDate(k.updated_at)) + "</small> " +
        '<button class="btn ghost small" type="button" data-del-key="' + esc(k.provider) + '">हटाएँ</button></div>').join("") ||
        '<p class="muted">अभी कोई API key नहीं जुड़ी</p>') +
      '<form id="keyForm" class="form mt"><h4>➕ Key जोड़ें / बदलें</h4>' +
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
    const perms = [
      ["सहायता अनुरोध भेजना / ट्रैक करना", "✓", "✓", "✓"],
      ["अपने अनुरोध, टिकट, सूचनाएँ देखना", "✓", "✓", "✓"],
      ["सभी applications देखना व स्थिति बदलना", "—", "✓", "✓"],
      ["Operator को काम सौंपना", "—", "—", "✓"],
      ["Customers/Operators बनाना, suspend करना", "—", "—", "✓"],
      ["Services चालू/बंद, Pricing बदलना", "—", "—", "✓"],
      ["News/Updates, Site Notice (CMS)", "—", "—", "✓"],
      ["Support टिकट के जवाब", "—", "—", "✓"],
      ["Payments/Refunds का हिसाब, Reports CSV", "—", "—", "✓"],
      ["API Keys, Maintenance, Audit Log", "—", "—", "✓"]
    ];
    main.innerHTML = "<h3>🛡️ Security / Roles & Permissions</h3>" +
      '<div class="table-wrap mb"><table><thead><tr><th>काम / Permission</th><th>Customer</th><th>Operator</th><th>Super Admin</th></tr></thead><tbody>' +
      perms.map(r => "<tr><td>" + esc(r[0]) + "</td><td>" + r[1] + "</td><td>" + r[2] + "</td><td><b>" + r[3] + "</b></td></tr>").join("") +
      "</tbody></table></div>" +
      '<p class="muted">Login lockout: 5 गलत कोशिश = 5 मिनट रोक। Password scrypt hash, token HMAC signed (7 दिन)। हर admin कार्रवाई नीचे audit log में दर्ज है।</p>' +
      "<h4>Audit Log</h4>" +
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

/* ---------- Router (clean URLs) ---------- */
const ROUTE_META = {
  "/": [B("PAN Card Services & Assistance — PAN Seva Sahayata", "PAN Card Services & Assistance — PAN Seva Sahayata"),
        B("स्वतंत्र PAN सहायता पोर्टल: नया PAN, Instant e-PAN, correction, reprint, e-PAN download, status और PAN-Aadhaar जानकारी। सरकारी वेबसाइट नहीं, PAN जारी नहीं करती।",
          "Independent PAN assistance portal: new PAN, Instant e-PAN, correction, reprint, e-PAN download, status and PAN-Aadhaar information. Not a government website; does not issue PAN.")],
  "/services": [B("सभी PAN सेवाएँ — PAN Seva Sahayata", "All PAN Services — PAN Seva Sahayata"),
        B("नया PAN, Instant e-PAN, correction, reprint, e-PAN download, status, verification और PAN-Aadhaar — हर सेवा की जानकारी।",
          "New PAN, Instant e-PAN, correction, reprint, e-PAN download, status, verification and PAN-Aadhaar — information for every service.")],
  "/information/fees": [B("PAN फीस जानकारी व Fee Calculator — PAN Seva Sahayata", "PAN Fees & Fee Calculator — PAN Seva Sahayata"),
        B("आधिकारिक फीस और सेवा शुल्क अलग-अलग। कोई invented सरकारी रकम नहीं; Instant e-PAN मुफ़्त।",
          "Official fee and service charge shown separately. No invented government amounts; Instant e-PAN is free.")],
  "/information/faq": [B("PAN FAQ — आम सवाल — PAN Seva Sahayata", "PAN FAQ — PAN Seva Sahayata"),
        B("PAN सेवाओं पर आम सवालों के जवाब: फॉर्म, फीस, status और सुरक्षा।",
          "Answers to common PAN questions: forms, fees, status and safety.")],
  "/support/contact": [B("संपर्क — PAN Seva Sahayata", "Contact — PAN Seva Sahayata"),
        B("सहायता टिकट बनाएँ। PAN/Aadhaar नंबर या OTP कभी न लिखें।",
          "Create a support ticket. Never write PAN/Aadhaar numbers or OTP.")],
  "/support/complaint": [B("शिकायत — PAN Seva Sahayata", "Complaint — PAN Seva Sahayata"),
        B("शिकायत दर्ज करें — जवाब My Account में दिखेगा।", "Register a complaint — the reply shows in My Account.")],
  "/support/track-request": [B("आवेदन ट्रैक करें — PAN Seva Sahayata", "Track Request — PAN Seva Sahayata"),
        B("Application ID से हमारी सहायता-स्थिति देखें। असली सरकारी status आधिकारिक पोर्टल पर।",
          "Check our assistance status with your Application ID. Real government status is on the official portal.")],
  "/updates": [B("Important Updates — PAN Seva Sahayata", "Important Updates — PAN Seva Sahayata"),
        B("PAN नियम अपडेट और महत्वपूर्ण सूचना, स्रोत के साथ।", "PAN rule updates and important notices, with sources.")],
  "/apply": [B("सहायता अनुरोध — PAN Seva Sahayata", "Apply for Assistance — PAN Seva Sahayata"),
        B("3 चरणों में PAN सहायता अनुरोध भेजें। PAN/Aadhaar नंबर या OTP नहीं मांगा जाता।",
          "Send a PAN assistance request in 3 steps. PAN/Aadhaar numbers or OTP are never asked.")],
  "/account": [B("My Account — PAN Seva Sahayata", "My Account — PAN Seva Sahayata"),
        B("Login/Register — अपने अनुरोध, टिकट और सूचनाएँ देखें।", "Login/Register — see your requests, tickets and notifications.")]
};
function setMeta(path, title, desc) {
  document.title = title;
  const md = $('meta[name="description"]'); if (md) md.setAttribute("content", desc);
  const can = $('link[rel="canonical"]'); if (can) can.setAttribute("href", "https://panseva.vercel.app" + path);
  const ogt = $('meta[property="og:title"]'); if (ogt) ogt.setAttribute("content", title);
  const ogd = $('meta[property="og:description"]'); if (ogd) ogd.setAttribute("content", desc);
  const ogu = $('meta[property="og:url"]'); if (ogu) ogu.setAttribute("content", "https://panseva.vercel.app" + path);
}
function notFoundHtml() {
  return pageHero([["/", t(UI.home)], [null, "404"]],
    t(B("पृष्ठ नहीं मिला", "Page Not Found")),
    t(B("यह पृष्ठ मौजूद नहीं है। नीचे से सही सेवा चुनें।", "This page does not exist. Choose the right service below."))) +
  '<section class="page-body"><div class="wrap"><div class="grid">' + SERVICES.map(serviceCard).join("") +
  '</div><p class="mt"><a class="btn primary" href="/">' + esc(t(UI.home)) + "</a></p></div></section>";
}
async function renderRoute(scroll) {
  let path = location.pathname.replace(/\/+$/, "") || "/";
  const app = $("#app");
  const params = new URLSearchParams(location.search);
  let meta = ROUTE_META[path];
  if (path === "/") {
    app.innerHTML = homeHtml();
    loadNews().then(list => { const box = $("#homeNews"); if (box) box.innerHTML = newsCards(list, 3); });
  } else if (path === "/services") {
    app.innerHTML = servicesIndexHtml();
  } else if (path.startsWith("/services/")) {
    const s = svcById(path.slice(10));
    if (s) {
      app.innerHTML = servicePageHtml(s);
      meta = [B(t(s.title) + " — PAN Seva Sahayata", t(s.title) + " — PAN Seva Sahayata"), s.short];
    } else app.innerHTML = notFoundHtml();
  } else if (path === "/information/fees") {
    app.innerHTML = feesPageHtml();
    $("#calcService").addEventListener("change", renderCalc);
    renderCalc();
  } else if (path === "/information/faq") {
    app.innerHTML = faqPageHtml();
  } else if (path === "/updates") {
    app.innerHTML = updatesPageHtml();
    loadNews().then(list => { const box = $("#updatesList"); if (box) box.innerHTML = newsCards(list); });
  } else if (path === "/apply") {
    app.innerHTML = applyPageHtml(params.get("service") || "");
    $("#serviceSelect").addEventListener("change", applyServiceNote);
    applyServiceNote();
    $("#applyForm").addEventListener("submit", submitApply);
  } else if (path === "/support/track-request") {
    app.innerHTML = trackPageHtml();
    $("#trackForm").addEventListener("submit", submitTrack);
  } else if (path === "/support/contact" || path === "/support/complaint") {
    app.innerHTML = contactPageHtml(path.endsWith("complaint") ? "complaint" : "contact");
    $("#ticketForm").addEventListener("submit", submitTicket);
  } else if (path === "/account") {
    app.innerHTML = accountPageHtml();
    renderAccount();
  } else if (PAGES[path.slice(1)]) {
    const page = PAGES[path.slice(1)];
    app.innerHTML = genericPageHtml(path.slice(1), page);
    meta = [B(t(page.title) + " — PAN Seva Sahayata", t(page.title) + " — PAN Seva Sahayata"), page.desc];
  } else if (path === "/information" || path === "/support") {
    history.replaceState(null, "", path === "/information" ? "/information/documents" : "/help");
    return renderRoute(scroll);
  } else {
    app.innerHTML = notFoundHtml();
    meta = [B("पृष्ठ नहीं मिला — PAN Seva Sahayata", "Page Not Found — PAN Seva Sahayata"),
            B("यह पृष्ठ मौजूद नहीं है।", "This page does not exist.")];
  }
  if (meta) setMeta(path, t(meta[0]), t(meta[1]));
  const mn = $("#mobileNav");
  if (mn) mn.classList.remove("open");
  const mb = $("#menuBtn");
  if (mb) { mb.textContent = "☰"; mb.setAttribute("aria-expanded", "false"); }
  if (scroll !== false) window.scrollTo({ top: 0, behavior: "instant" });
}
function navigate(href) {
  history.pushState(null, "", href);
  renderRoute(true);
}
/* Purane hash links (#account, #apply, #service/x ...) naye clean URL par */
function legacyHashRedirect() {
  const h = location.hash || "";
  if (!h || h === "#") return false;
  const map = {
    "#home": "/", "#services": "/services", "#apply": "/apply", "#track": "/support/track-request",
    "#account": "/account", "#documents": "/information/documents", "#fees": "/information/fees",
    "#faq": "/information/faq", "#contact": "/support/contact", "#about": "/about",
    "#privacy": "/privacy", "#terms": "/terms"
  };
  const svcMap = { "new-pan": "new-pan", "correction": "pan-correction", "reprint": "pan-reprint",
    "epan": "instant-e-pan", "status": "pan-status", "pan-aadhaar": "pan-aadhaar" };
  let target = map[h];
  if (!target && h.startsWith("#service/")) {
    const id = svcMap[h.slice(9)];
    if (id) target = "/services/" + id;
  }
  if (target) { history.replaceState(null, "", target); return true; }
  return false;
}

/* ---------- Init ---------- */
document.addEventListener("click", ev => {
  const auth = ev.target.closest("[data-auth]");
  if (auth) {
    ev.preventDefault();
    history.replaceState(null, "", auth.dataset.auth === "register" ? "/account?mode=register" : "/account");
    $("#accountArea").innerHTML = authFormHtml(auth.dataset.auth);
    $("#authForm").addEventListener("submit", submitAuth);
    return;
  }
  const next = ev.target.closest("[data-next]");
  if (next) {
    const n = Number(next.dataset.next);
    if (n === 1 || validApplyStep(n)) gotoStep(n);
    return;
  }
  const a = ev.target.closest("a[href]");
  if (!a) return;
  const href = a.getAttribute("href");
  if (href && href.startsWith("/") && !href.startsWith("//") && a.target !== "_blank" &&
      !ev.metaKey && !ev.ctrlKey && !ev.shiftKey && ev.button === 0) {
    if (href === "/sitemap.xml") return;
    ev.preventDefault();
    if (href !== location.pathname + location.search) navigate(href);
    else renderRoute(true);
  }
});
window.addEventListener("popstate", () => renderRoute(true));
async function init() {
  document.documentElement.lang = LANG;
  legacyHashRedirect();
  renderHeader();
  renderFooter();
  renderRoute(false);
  try {
    SITE = await api("status");
    applySiteBars();
    renderRoute(false); /* pricing/service status ke saath dobara */
  } catch (e) {
    const box = $("#accountArea");
    if (box) box.innerHTML = '<div class="notice">⚙️ Backend setup baaki hai: ' + esc(e.message) + "</div>";
  }
  if (TOKEN) {
    try { const out = await api("me"); setSession(TOKEN, out.user); }
    catch (e) { setSession("", null); }
    if (location.pathname === "/account") renderAccount();
  }
  if ("serviceWorker" in navigator) { navigator.serviceWorker.register("/sw.js").catch(() => {}); }
}
document.addEventListener("DOMContentLoaded", init);
