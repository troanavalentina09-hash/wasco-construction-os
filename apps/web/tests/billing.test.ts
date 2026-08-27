import assert from "node:assert/strict";
import { decryptBillingSecrets, encryptBillingSecrets } from "../lib/billing/crypto.ts";
import { normalizeVatCode, vatNameForRate } from "../lib/billing/provider-utils.ts";

process.env.BILLING_ENCRYPTION_KEY = "wasco-test-key-2026-at-least-16-chars";
const original = { username: "test@example.com", token: "secret-token" };
const cipher = encryptBillingSecrets(original);
assert.notEqual(cipher.includes(original.token), true);
assert.deepEqual(decryptBillingSecrets(cipher), original);
assert.equal(normalizeVatCode(" ro 123 456 "), "RO123456");
assert.equal(vatNameForRate(21), "Normala");
assert.equal(vatNameForRate(11), "Redusa");
assert.equal(vatNameForRate(19), "Veche");
console.log("billing.test.ts: OK");
