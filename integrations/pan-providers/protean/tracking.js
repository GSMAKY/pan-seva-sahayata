'use strict';

// Protean — application status track karne ka module (shell).
// Official API documentation milne par asal call client.request() se
// jayegi. Tab tak koi network call nahi aur koi jhootha status nahi.

const { assertConfigured, assertReference, assertImplemented } = require('../provider-interface');
const { PROVIDER_NAME, REQUIRED_FIELDS } = require('./client');

async function trackApplication(reference, config) {
  // Pehle config: bina authorized API key/permission aage kuch nahi.
  assertConfigured(PROVIDER_NAME, config, REQUIRED_FIELDS);
  assertReference(reference);
  // TODO(official-docs): documented tracking endpoint call karo.
  assertImplemented(PROVIDER_NAME);
}

module.exports = { trackApplication };
