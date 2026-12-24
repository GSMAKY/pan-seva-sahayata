'use strict';

// PAN Seva — PAN providers ka entry point.
//
//   const { getProvider, providerStatus } = require('../integrations/pan-providers');
//
//   const provider = getProvider('utiitsl', { apiKey });  // key admin panel se
//   provider.checkConfig();          // { configured, missing }
//   await provider.submitApplication(payload);
//   await provider.trackApplication(reference);
//   await provider.verifyPan(payload);
//
//   providerStatus({ utiitsl: { apiKey }, protean: null });
//   // -> [{ provider: 'utiitsl', status: 'configured' },
//   //     { provider: 'protean', status: 'pending' }]
//
// Bina authorized API key/config ke har function IntegrationPendingError
// dega; config hone par bhi, official documentation se asal implementation
// hone tak, ImplementationPendingError aayega. Koi network call nahi hoti,
// koi PAN/Aadhaar data log/store nahi hota.
//
// Note: requires static rakhe gaye hain taaki Vercel function bundling
// (file tracing) in modules ko api/ function ke saath include kar sake.

const {
  IntegrationPendingError,
  ImplementationPendingError,
  createProvider,
} = require('./provider-interface');

const utiitslClient = require('./utiitsl/client');
const utiitslApplication = require('./utiitsl/application');
const utiitslTracking = require('./utiitsl/tracking');
const utiitslVerification = require('./utiitsl/verification');

const proteanClient = require('./protean/client');
const proteanApplication = require('./protean/application');
const proteanTracking = require('./protean/tracking');
const proteanVerification = require('./protean/verification');

const PROVIDERS = {
  utiitsl: {
    client: utiitslClient,
    handlers: {
      submitApplication: utiitslApplication.submitApplication,
      trackApplication: utiitslTracking.trackApplication,
      verifyPan: utiitslVerification.verifyPan,
    },
  },
  protean: {
    client: proteanClient,
    handlers: {
      submitApplication: proteanApplication.submitApplication,
      trackApplication: proteanTracking.trackApplication,
      verifyPan: proteanVerification.verifyPan,
    },
  },
};

const SUPPORTED_PROVIDERS = Object.keys(PROVIDERS);

function normalizeName(name) {
  return String(name == null ? '' : name).trim().toLowerCase();
}

// getProvider('utiitsl' | 'protean', config) -> provider object
// config: { apiKey, baseUrl?, partnerId?, secret? } ya seedhi key string.
// Key sirf server-side memory me rehti hai; yahan store/log nahi hoti.
function getProvider(name, config) {
  const key = normalizeName(name);
  const entry = PROVIDERS[key];
  if (!entry) {
    throw new Error('Unknown PAN provider: sirf ' + SUPPORTED_PROVIDERS.join(' / ') + ' supported hain');
  }
  return createProvider({
    name: entry.client.PROVIDER_NAME,
    config,
    requiredFields: entry.client.REQUIRED_FIELDS,
    handlers: entry.handlers,
  });
}

// providerStatus(configs) -> [{ provider, status: 'pending' | 'configured' }]
// configs: { utiitsl: configOrNull, protean: configOrNull }
// Sirf status batata hai — key ya config ki value kabhi return nahi karta,
// isliye ye admin panel / status endpoint me surakshit roop se dikhaya ja sakta hai.
function providerStatus(configs) {
  const all = configs && typeof configs === 'object' ? configs : {};
  return SUPPORTED_PROVIDERS.map((name) => {
    const status = PROVIDERS[name].client.createClient(all[name]).checkConfig();
    return { provider: name, status: status.configured ? 'configured' : 'pending' };
  });
}

module.exports = {
  SUPPORTED_PROVIDERS,
  getProvider,
  providerStatus,
  IntegrationPendingError,
  ImplementationPendingError,
};
