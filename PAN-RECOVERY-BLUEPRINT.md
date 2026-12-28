# PAN Recovery Portal — Blueprint Notes (28 Dec 2026)

User ne Complete Professional Technical Blueprint bheja. Maujooda PAN Seva website
(https://panseva.vercel.app, Vercel + Neon, clean-URL SPA + /api serverless) me
lagu kiya gaya — Next.js rewrite nahi.

## Pakke niyam (blueprint se)
- Ek vyakti ka PAN sirf pehchan satyapit karke aur vaidh adhikrit srot se.
- Automatic lookup API tabhi, jab Protean/UTIITSL se likhit anumati + asal API mile.
  Tab tak "Integration Pending — official raste se", fake result kabhi nahi.
- Verify PAN API me PAN number input anivarya hai — naam/janmtithi se agyaat PAN
  khojne wali API samajhna galat hai.
- Koi scraping, nakli sarkari API, anumaan se PAN nahi.
- Team user ke Aadhaar OTP / e-Filing password se login nahi karegi.
- PAN/Aadhaar/OTP site par kabhi nahi manga/store hota. 100% guarantee kabhi nahi.
- Sarkari logo/pehchan nahi; private sahayata seva saaf likhi hai.
- DPDP: consent, data minimization, privacy line, data sirf sahayata ke liye.

## Lagu hua (28 Dec 2026)
1. `/services/pan-recovery` page — do vikalp: Recover PAN Number (official raste,
   `/tools/pan-number-kho-gaya` joda) aur Duplicate PAN Card (UTIITSL/Protean
   official link). Disclaimer: private sahayata, sarkari website nahi, 100%
   guarantee nahi, Integration Pending saaf.
2. Assisted Recovery form: naam, mobile, seva type (number recovery / duplicate /
   correction / status), chhota sandesh, consent tick pakka. PAN/Aadhaar/OTP/
   password nahi manga jata; sandesh me PAN/Aadhaar jaisa number ho to server rokta hai.
   Submit par unique Request ID `PR-XXXXXX`, status `submitted`.
3. Tracking: Request ID + mobile se status (Submitted / Processing /
   Manual Assistance / Awaiting Customer / Completed / Rejected) + admin note.
4. Admin dashboard: "Recovery Requests" module — list, status badalna, note,
   sirf Super Admin login se. Audit log me har badlav.
5. Backend: Neon table `pan_recovery_requests` (pehli request par surakshit
   CREATE TABLE IF NOT EXISTS, purana data touch nahi; schema.sql me bhi joda).
   Rate limit: ek mobile se 24 ghante me 5, ek IP (hash) se 1 ghante me 10.
   Duplicate rok: same mobile + type pending ho to wahi purani Request ID milti hai.

## Baaki (blueprint ke aage ke phase, anumati ke bina nahi)
- Protean/UTIITSL se likhit poochh: third-party integration, demographic lookup
  API, sub-agent model, commercial/security shartein.
- OTP verification (SMS provider paid — approval chahiye), VAPT, alag staff role.
- Provider adapter pehle se `integrations/pan-providers/` me hai (Integration Pending).
