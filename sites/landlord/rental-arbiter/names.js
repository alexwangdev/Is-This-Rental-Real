// Exact comparison of names and addresses after harmless differences are removed.
// A near miss is still a mismatch: look-alike names are an attack, not a typo to forgive.

function fold(text) {
  if (typeof text !== "string") return "";
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/\p{Cf}/gu, "")
    .replace(/['’.]/g, "");
}

const squash = text => text.replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** "Chen, Wei" becomes "wei chen". Order otherwise matters. */
export function normalizeName(name) {
  const parts = fold(name).split(",");
  return squash(parts.length === 2 ? `${parts[1]} ${parts[0]}` : parts.join(" "));
}

/** "priya k raman" without its middle initials: "priya raman". */
const withoutInitials = name => name.replace(/(?<=\S )(?:[a-z] )+(?=\S)/g, "");

/** Equal, or equal once one side's middle initials are left out. Two different initials differ. */
export function sameName(a, b) {
  const [left, right] = [normalizeName(a), normalizeName(b)];
  return left !== "" && (left === right || withoutInitials(left) === right || left === withoutInitials(right));
}

/** True when two different names are within two edits. Only used to explain a mismatch. */
export function isNearMiss(a, b) {
  const left = [...normalizeName(a)];
  const right = [...normalizeName(b)];
  if (!left.length || !right.length || Math.max(left.length, right.length) > 200) return false;
  let row = right.map((_, i) => i + 1);
  row.unshift(0);
  for (let i = 1; i <= left.length; i++) {
    const next = [i];
    for (let j = 1; j <= right.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (left[i - 1] === right[j - 1] ? 0 : 1));
    }
    row = next;
  }
  const distance = row[right.length];
  return distance > 0 && distance <= 2;
}

const STREET_WORDS = {
  street: "st", avenue: "ave", road: "rd", drive: "dr", boulevard: "blvd", lane: "ln",
  court: "ct", crescent: "cres", place: "pl", apartment: "unit", apt: "unit", suite: "unit",
  north: "n", south: "s", east: "e", west: "w",
};

export function sameAddress(a, b) {
  const normalize = address => squash(fold(address))
    .split(" ")
    .map(word => (Object.hasOwn(STREET_WORDS, word) ? STREET_WORDS[word] : word))
    .join(" ");
  const left = normalize(a);
  return left !== "" && left === normalize(b);
}
