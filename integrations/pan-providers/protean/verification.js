'use strict';

// Protean — PAN verification ka module (shell).
// Official API documentation milne par asal call client.request() se
// jayegi. Tab tak koi network call nahi, koi jhootha result nahi,
// aur PAN data log/store nahi hota.

const { assertConfigured, assertPayload, assertImplemented } = require('../provider-interface');
const { PROVIDER_NAME, REQUIRED_FIELDS } = require('./client');

async function verifyPan(payload, config) {
  // Pehle config: bina authorized API key/permission aage kuch nahi.
  assertConfigured(PROVIDER_NAME, config, REQUIRED_FIELDS);
  assertPayload(payload);
  // TODO(official-docs): documented verification endpoint call karo.
  // Response me sirf zaroori status rakho, PAN data persist mat karo.
  assertImplemented(PROVIDER_NAME);
}

module.exports = { verifyPan };
