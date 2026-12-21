// Landlord declarations: ECDSA P-256 signatures over the canonical payload.
// A signature proves the payload is unaltered and which key made it. Whether that key
// belongs to the owner is for the registry's signingKeys to say.
import { canonicalize, hash } from "./canonical.js";

const KEY = { name: "ECDSA", namedCurve: "P-256" };
const SIGNATURE = { name: "ECDSA", hash: "SHA-256" };
const bytesOf = payload => new TextEncoder().encode(`rental-arbiter/v1/declaration\n${canonicalize(payload)}`);

export function generateSigningKey() {
  return globalThis.crypto.subtle.generateKey(KEY, true, ["sign", "verify"]);
}

/** Fingerprint of a public JWK, the form the registry publishes. */
export function keyFingerprint({ kty, crv, x, y }) {
  return hash("key", { kty, crv, x, y });
}

export async function signDeclaration(payload, keyPair) {
  const { subtle } = globalThis.crypto;
  const signature = new Uint8Array(await subtle.sign(SIGNATURE, keyPair.privateKey, bytesOf(payload)));
  const { kty, crv, x, y } = await subtle.exportKey("jwk", keyPair.publicKey);
  return { payload, publicKey: { kty, crv, x, y }, signature: btoa(String.fromCharCode(...signature)) };
}

/** False for anything malformed: a declaration that cannot be checked is not evidence. */
export async function verifyDeclaration(declaration) {
  try {
    const { subtle } = globalThis.crypto;
    const { payload, publicKey: { kty, crv, x, y }, signature } = declaration;
    if (payload === null || typeof payload !== "object" || Array.isArray(payload)) return false;
    const key = await subtle.importKey("jwk", { kty, crv, x, y }, KEY, false, ["verify"]);
    const bytes = Uint8Array.from(atob(signature), char => char.charCodeAt(0));
    return await subtle.verify(SIGNATURE, key, bytes, bytesOf(payload));
  } catch {
    return false;
  }
}
