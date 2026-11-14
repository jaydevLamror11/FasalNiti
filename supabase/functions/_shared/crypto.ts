import { requireEnv } from "./http.ts";

/**
 * PHONE_HMAC_SECRET  — any long random string (≥ 32 chars). Used for phone lookups.
 * PII_ENCRYPTION_KEY — 32 random bytes, base64-encoded (AES-256-GCM key for the vault).
 * Generate with:  openssl rand -base64 32
 */

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

let hmacKey: Promise<CryptoKey> | null = null;
let aesKey: Promise<CryptoKey> | null = null;

function getHmacKey() {
  if (!hmacKey) {
    const secret = requireEnv("PHONE_HMAC_SECRET");
    if (secret.length < 32) throw new Error("PHONE_HMAC_SECRET must be at least 32 characters");
    hmacKey = crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  }
  return hmacKey;
}

function getAesKey() {
  if (!aesKey) {
    const raw = fromBase64(requireEnv("PII_ENCRYPTION_KEY"));
    if (raw.length !== 32) throw new Error("PII_ENCRYPTION_KEY must be 32 bytes (base64)");
    aesKey = crypto.subtle.importKey("raw", raw, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
  }
  return aesKey;
}

/** HMAC-SHA256(phone, PHONE_HMAC_SECRET) as lowercase hex. */
export async function hmacPhone(phoneE164: string): Promise<string> {
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", await getHmacKey(), encoder.encode(phoneE164)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** AES-256-GCM encrypt with a fresh random 96-bit nonce. */
export async function encryptPhone(phoneE164: string): Promise<{ ciphertext: string; iv: string }> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await getAesKey(), encoder.encode(phoneE164)));
  return { ciphertext: toBase64(ct), iv: toBase64(iv) };
}

export async function decryptPhone(ciphertext: string, iv: string): Promise<string> {
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64(iv) }, await getAesKey(), fromBase64(ciphertext));
  return decoder.decode(pt);
}
