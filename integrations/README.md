# PAN Seva — Provider Integrations (UTIITSL / Protean)

Ye folder PAN service providers ke **authorized API integration** ke liye hai.
Abhi ye sirf ek saaf, surakshit **shell (contract + guards)** hai — koi asal
API call nahi hoti.

## Sabse zaroori niyam

1. **Asal implementation sirf official API documentation aur authorized
   permission milne par inhi modules me hoga.** Bina uske koi endpoint,
   payload format ya response guess nahi kiya jayega.
2. **Scraping / login automation kabhi nahi.** Provider ki website par
   automated login, form bharna ya data scrape karna is project me
   hamesha ke liye mana hai — sirf authorized API hi raasta hai.
3. **API key code me kabhi nahi.** Key Super Admin panel ke **API Keys**
   section se daali jaati hai aur database me **encrypted** store hoti hai.
   Provider naam bilkul ye rakhe jayein: `utiitsl` aur `protean`.
   Key sirf server-side memory me decrypted hokar config ke roop me
   in modules ko di jaati hai; browser/frontend ko kabhi nahi bheji jaati.
4. **Jhootha success kabhi nahi.** Bina config ke
   `Integration Pending: authorized API key/permission chahiye` error
   aayega; config hone par bhi, asal implementation hone tak,
   `Implementation pending: official API documentation chahiye` error
   aayega. Koi nakli reference number ya status nahi banaya jayega.
5. **PAN/Aadhaar data log/store nahi hota** in modules me, aur error
   messages me payload kabhi echo nahi hota.

## Structure

```
integrations/
  README.md
  pan-providers/
    provider-interface.js   # common contract + error classes + guards
    index.js                # getProvider() / providerStatus() entry point
    utiitsl/
      client.js             # config check; future me asal HTTP calls yahin
      application.js        # submitApplication(payload, config)
      tracking.js           # trackApplication(reference, config)
      verification.js       # verifyPan(payload, config)
    protean/
      client.js
      application.js
      tracking.js
      verification.js
```

Plain JavaScript (CommonJS) hai — wahi style jo `api/_lib.js` use karta hai —
taaki Vercel Serverless Function se seedha `require` ho sake. `index.js` me
requires static hain, isliye Vercel ki file tracing in modules ko function
bundle me include kar legi.

## Contract

```js
const { getProvider, providerStatus } = require('../integrations/pan-providers');

const provider = getProvider('utiitsl', { apiKey }); // ya 'protean'
provider.checkConfig();
// -> { configured: true, missing: [] }
// -> bina key: { configured: false, missing: ['apiKey'] }

await provider.submitApplication(payload);   // abhi pending error
await provider.trackApplication(reference); // abhi pending error
await provider.verifyPan(payload);          // abhi pending error

providerStatus({ utiitsl: { apiKey }, protean: null });
// -> [ { provider: 'utiitsl', status: 'configured' },
//      { provider: 'protean', status: 'pending' } ]
```

Config shape: `{ apiKey, baseUrl?, partnerId?, secret? }` — seedhi key
string bhi chalegi (`getProvider('protean', keyString)`), kyunki admin panel
me stored key ek string hoti hai. `providerStatus()` sirf
`pending`/`configured` batata hai, key ki value kabhi return nahi karta,
isliye admin panel me surakshit roop se dikhaya ja sakta hai.

## Error classes

| Error | Code | Kab aata hai | Sujhaya HTTP status |
|---|---|---|---|
| `IntegrationPendingError` | `INTEGRATION_PENDING` | Authorized API key/config nahi hai | 503 |
| `ImplementationPendingError` | `IMPLEMENTATION_PENDING` | Key hai, lekin official documentation se asal implementation abhi nahi hui | 501 |

Dono `index.js` aur `provider-interface.js` se export hote hain, taaki API
layer inhe pakad kar user ko saaf message dikha sake.

## Authorized permission milne par implementation kaise hoga

1. Provider (UTIITSL / Protean) se authorized API access, sandbox
   credentials aur **official documentation** lo.
2. Documentation ke hisaab se `client.js` ke `REQUIRED_FIELDS` update karo
   (jaise `partnerId`/`agentId` chahiye ho to), aur asal HTTP call sirf
   `client.js` ke `request()` me likho — timeout, error mapping aur
   response sanitization ke saath. Key header me jayegi, URL/log me kabhi nahi.
3. `application.js` / `tracking.js` / `verification.js` me documented
   format me payload mapping likho aur `assertImplemented(...)` hata kar
   `createClient(config).request(...)` call karo. Guard
   (`assertConfigured`) sabse pehle waise hi rahega.
4. Pehle sandbox/test mode me poora flow test karo; production key tabhi
   admin panel me daalo jab sandbox pass ho jaye.
5. Response me sirf zaroori cheezein (reference/status) rakho — PAN/Aadhaar
   data persist ya log mat karo.

## Test

```bash
for f in $(find integrations -name '*.js'); do node --check "$f"; done
```

Bina config ke `providerStatus` dono ko `pending` batayega aur har function
`IntegrationPendingError` dega; nakli config ke saath status `configured`
hoga lekin submit/track/verify par `ImplementationPendingError` aayega —
bina kisi network call ke.
