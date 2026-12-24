'use strict';

// PAN Seva — provider integration ka common contract.
//
// Niyam (sab providers par laagu):
// 1. Bina authorized API key/config ke koi network call nahi hoga.
// 2. Config hone par bhi, jab tak official API documentation ke hisaab se
//    asal implementation nahi likhi jaati, function implementation-pending
//    error dega — jhootha success kabhi nahi.
// 3. PAN/Aadhaar ya koi bhi personal data yahan log/store nahi hota,
//    aur error messages me payload kabhi echo nahi hota.
// 4. Scraping ya login automation kabhi nahi — sirf authorized API.
//
// Contract (har provider object ye shape deta hai):
//   provider.checkConfig()            -> { configured: bool, missing: [...] }
//   provider.submitApplication(payload)   -> Promise<result>
//   provider.trackApplication(reference)  -> Promise<result>
//   provider.verifyPan(payload)           -> Promise<result>
//
// Config shape (key Super Admin panel se decrypted hokar sirf server-side
// memory me aati hai, code/repo me kabhi nahi):
//   { apiKey: '...', baseUrl?: '...', partnerId?: '...', secret?: '...' }

class IntegrationPendingError extends Error {
  constructor(provider) {
    super('Integration Pending: authorized API key/permission chahiye');
    this.name = 'IntegrationPendingError';
    this.code = 'INTEGRATION_PENDING';
    if (provider) this.provider = provider;
  }
}

class ImplementationPendingError extends Error {
  constructor(provider) {
    super('Implementation pending: official API documentation chahiye');
    this.name = 'ImplementationPendingError';
    this.code = 'IMPLEMENTATION_PENDING';
    if (provider) this.provider = provider;
  }
}

// Config ko ek hi shape me laata hai. String config ko apiKey mana jaata hai
// (admin panel me stored key ek string hoti hai).
function normalizeConfig(config) {
  if (!config) return {};
  if (typeof config === 'string') return { apiKey: config };
  if (typeof config === 'object') return config;
  return {};
}

function isPresent(value) {
  return typeof value === 'string' ? value.trim().length > 0 : value != null && value !== '';
}

// checkConfig(config, requiredFields) -> { configured, missing }
// Sirf field ke NAAM batata hai, value kabhi return/log nahi karta.
function checkConfig(config, requiredFields) {
  const cfg = normalizeConfig(config);
  const required = Array.isArray(requiredFields) && requiredFields.length ? requiredFields : ['apiKey'];
  const missing = required.filter((field) => !isPresent(cfg[field]));
  return { configured: missing.length === 0, missing };
}

// Config na ho to IntegrationPendingError. Har provider function sabse
// pehle yahi chalata hai, taaki bina permission network call ho hi na sake.
function assertConfigured(provider, config, requiredFields) {
  const status = checkConfig(config, requiredFields);
  if (!status.configured) throw new IntegrationPendingError(provider);
  return status;
}

// Config hai lekin official documentation ke bina asal endpoint
// implementation nahi likhi gayi — saaf error, jhootha success nahi.
function assertImplemented(provider) {
  throw new ImplementationPendingError(provider);
}

// Payload ki basic jaanch. Data ko error me echo nahi kiya jaata.
function assertPayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload) || Object.keys(payload).length === 0) {
    throw new TypeError('payload zaroori hai (non-empty object)');
  }
}

function assertReference(reference) {
  if (!isPresent(reference) || (typeof reference !== 'string' && typeof reference !== 'number')) {
    throw new TypeError('reference zaroori hai');
  }
}

// createProvider({ name, config, requiredFields, handlers }) -> provider object
// handlers optional hain; jab official API documentation milegi, provider ke
// application/tracking/verification modules apne asal handlers yahan denge.
// Handler na ho to config-check ke baad implementation-pending error aayega.
function createProvider(options) {
  const opts = options || {};
  const name = opts.name || 'unknown';
  const config = normalizeConfig(opts.config);
  const requiredFields = opts.requiredFields;
  const handlers = opts.handlers || {};

  function guard(handlerName, validate, arg) {
    // 1) Pehle config — bina authorized key/permission aage kuch nahi.
    assertConfigured(name, config, requiredFields);
    // 2) Phir input ki basic jaanch (data echo kiye bina).
    if (validate) validate(arg);
    // 3) Asal handler ho to wahi chalega; na ho to saaf pending error.
    const handler = handlers[handlerName];
    if (typeof handler !== 'function') assertImplemented(name);
    return handler(arg, config);
  }

  return {
    provider: name,
    name,
    checkConfig() {
      return checkConfig(config, requiredFields);
    },
    async submitApplication(payload) {
      return guard('submitApplication', assertPayload, payload);
    },
    async trackApplication(reference) {
      return guard('trackApplication', assertReference, reference);
    },
    async verifyPan(payload) {
      return guard('verifyPan', assertPayload, payload);
    },
  };
}

module.exports = {
  IntegrationPendingError,
  ImplementationPendingError,
  normalizeConfig,
  checkConfig,
  assertConfigured,
  assertImplemented,
  assertPayload,
  assertReference,
  createProvider,
};
