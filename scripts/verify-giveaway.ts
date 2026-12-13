import assert from "node:assert/strict";
import {
  chanceCount,
  defaultDisplayName,
  normalizeReferralCode,
  parseHandle,
  parseWhatsapp,
  publicAlias,
} from "../src/lib/giveaway/rules";

assert.equal(chanceCount("validated", "validated", 100), 102);
assert.equal(chanceCount("validated", "pending", 0), 1);
assert.equal(chanceCount("pending", "pending", 3), 3);
assert.equal(chanceCount("rejected", "validated", 0), 1);

assert.equal(publicAlias("Ramiro Tule"), "Ramiro T.");
assert.equal(publicAlias("Ana"), "Ana");
assert.equal(publicAlias("  "), "Participante");
assert.equal(publicAlias("Ana   María López"), "Ana M.");

assert.equal(normalizeReferralCode("Ab12Cd34"), "ab12cd34");
assert.equal(normalizeReferralCode("short"), null);
assert.equal(normalizeReferralCode("juan123"), null);
assert.equal(parseHandle(" @Ramiro.Tule ").handle, "ramiro.tule");
assert.equal(parseHandle("").handle, null);
assert.equal(parseHandle("a").ok, false);
assert.equal(parseWhatsapp("2954 15-123456").whatsapp, "295415123456");
assert.equal(parseWhatsapp("").whatsapp, null);
assert.equal(parseWhatsapp("123").ok, false);
assert.equal(defaultDisplayName({ email: "ana.perez@test.com", user_metadata: {} }), "ana perez");
assert.equal(
  defaultDisplayName({ email: "a@test.com", user_metadata: { name: "Ana Pérez" } }),
  "Ana Pérez",
);

console.log("giveaway rules ok");
