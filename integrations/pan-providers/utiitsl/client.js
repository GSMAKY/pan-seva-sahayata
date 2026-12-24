'use strict';

// UTIITSL (UTI Infrastructure Technology And Services Ltd) — API client shell.
//
// Abhi koi asal endpoint implementation NAHI hai. Jab UTIITSL se authorized
// API access aur official documentation milegi, asal HTTP calls sirf isi
// file me likhi jayengi. Tab tak:
//   - bina config  -> IntegrationPendingError
//   - config ke saath bhi -> ImplementationPendingError (koi network call nahi)
// Scraping/login automation kabhi nahi — sirf authorized API.

const {
  normalizeConfig,
  checkConfig,
  assertConfigured,
  assertImplemented,
} = require('../provider-interface');

const PROVIDER_NAME = 'utiitsl';

// Authorized access milne par official documentation ke hisaab se ye list
// badh sakti hai (jaise partnerId/agentId). Abhi minimum apiKey hai.
const REQUIRED_FIELDS = ['apiKey'];

function createClient(config) {
  const cfg = normalizeConfig(config);

  return {
    provider: PROVIDER_NAME,

    checkConfig() {
      return checkConfig(cfg, REQUIRED_FIELDS);
    },

    // Asal API request ka ekmatra raasta (future me). Abhi guard ke baad
    // implementation-pending error deta hai; network call bilkul nahi hoti.
    // Payload yahan log/store nahi hota.
    async request(/* path, payload */) {
      assertConfigured(PROVIDER_NAME, cfg, REQUIRED_FIELDS);
      assertImplemented(PROVIDER_NAME);
    },
  };
}

module.exports = { PROVIDER_NAME, REQUIRED_FIELDS, createClient };
