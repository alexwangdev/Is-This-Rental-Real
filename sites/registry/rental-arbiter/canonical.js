// One byte sequence per value, so equal facts always hash the same.

/** Serialize JSON data with sorted keys. Undefined members are dropped; non-JSON values throw. */
export function canonicalize(value) {
  if (value === null || typeof value === "boolean") return String(value);
  if (typeof value === "string") return JSON.stringify(value.normalize("NFC"));
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new TypeError("Cannot hash a non-finite number");
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(",")}]`;
  if (typeof value === "object") {
    const members = Object.keys(value)
      .filter(key => value[key] !== undefined)
      .sort()
      .map(key => `${JSON.stringify(key)}:${canonicalize(value[key])}`);
    return `{${members.join(",")}}`;
  }
  throw new TypeError(`Cannot hash a ${typeof value}`);
}

/** SHA-256 of a value, as hex. The label keeps hashes of different kinds of thing apart. */
export async function hash(label, value) {
  const bytes = new TextEncoder().encode(`rental-arbiter/v1/${label}\n${canonicalize(value)}`);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}
