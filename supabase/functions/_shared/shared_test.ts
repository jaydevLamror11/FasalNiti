// Run with:  npx deno@2.5.6 test supabase/functions/_shared/shared_test.ts
import { assert, assertEquals, assertNotEquals, assertRejects } from "jsr:@std/assert@1";
import { isOtpCode, isQuantity, isUuid, normaliseIndianPhone } from "./validate.ts";

// Test-only secrets (never used anywhere real).
Deno.env.set("PHONE_HMAC_SECRET", "test-secret-test-secret-test-secret-1234");
Deno.env.set("PII_ENCRYPTION_KEY", btoa(String.fromCharCode(...new Uint8Array(32).map((_, i) => i + 1))));
const { decryptPhone, encryptPhone, hmacPhone } = await import("./crypto.ts");

Deno.test("phone numbers normalise to +91 E.164", () => {
  assertEquals(normaliseIndianPhone("98765 43210"), "+919876543210");
  assertEquals(normaliseIndianPhone("+91-98765-43210"), "+919876543210");
  assertEquals(normaliseIndianPhone("919876543210"), "+919876543210");
  assertEquals(normaliseIndianPhone("09876543210"), "+919876543210");
  assertEquals(normaliseIndianPhone("5876543210"), null); // Indian mobiles start 6–9
  assertEquals(normaliseIndianPhone("98765"), null);
  assertEquals(normaliseIndianPhone(9876543210), null); // must be a string
});

Deno.test("OTP, quantity and uuid validation", () => {
  assert(isOtpCode("123456"));
  assert(!isOtpCode("12345"));
  assert(!isOtpCode(123456));
  assert(isQuantity(20));
  assert(isQuantity(12.5));
  assert(!isQuantity(0));
  assert(!isQuantity(-5));
  assert(!isQuantity(1.234));
  assert(!isQuantity(Number.NaN));
  assert(!isQuantity("20"));
  assert(isUuid("3f2b6c1e-8a9d-4c3b-9e1f-0a1b2c3d4e5f"));
  assert(!isUuid("not-a-uuid"));
});

Deno.test("HMAC is stable per phone and differs between phones", async () => {
  const a1 = await hmacPhone("+919876543210");
  const a2 = await hmacPhone("+919876543210");
  const b = await hmacPhone("+919876543211");
  assertEquals(a1, a2);
  assertNotEquals(a1, b);
  assertEquals(a1.length, 64);
});

Deno.test("AES-256-GCM round-trips, uses a fresh nonce, and rejects tampering", async () => {
  const one = await encryptPhone("+919876543210");
  const two = await encryptPhone("+919876543210");
  assertNotEquals(one.iv, two.iv);
  assertNotEquals(one.ciphertext, two.ciphertext);
  assertEquals(await decryptPhone(one.ciphertext, one.iv), "+919876543210");

  const bytes = Uint8Array.from(atob(one.ciphertext), (c) => c.charCodeAt(0));
  bytes[0] ^= 0xff;
  const tampered = btoa(String.fromCharCode(...bytes));
  await assertRejects(() => decryptPhone(tampered, one.iv));
});
