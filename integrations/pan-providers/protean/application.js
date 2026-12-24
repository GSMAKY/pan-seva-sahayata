'use strict';

// Protean — PAN application submit karne ka module (shell).
// Official API documentation milne par payload mapping yahan hogi aur
// asal call client.request() se jayegi. Tab tak koi network call nahi,
// koi jhootha success nahi, aur payload log/store nahi hota.

const { assertConfigured, assertPayload, assertImplemented } = require('../provider-interface');
const { PROVIDER_NAME, REQUIRED_FIELDS } = require('./client');

async function submitApplication(payload, config) {
  // Pehle config: bina authorized API key/permission aage kuch nahi.
  assertConfigured(PROVIDER_NAME, config, REQUIRED_FIELDS);
  assertPayload(payload);
  // TODO(official-docs): Protean ke documented format me payload map karke
  // createClient(config).request(...) call karo. Abhi saaf pending error.
  assertImplemented(PROVIDER_NAME);
}

module.exports = { submitApplication };
