// The checker's small demo index of photos already seen in other listings.
// It covers these made-up listings only, not the web.

/** Hashes differing in at most this many of 64 bits count as the same photo. */
const MAX_DISTANCE = 6;

export const DEMO_PHOTO_INDEX = [
  {
    landlordName: "Harriet Vale",
    address: "18 Harbour Lane, Unit 1203, Demo City",
    hashes: ["d05ecec0c0149820", "0002020b0e4d6940"],
  },
];

function distance(a, b) {
  let bits = BigInt(`0x${a}`) ^ BigInt(`0x${b}`);
  let count = 0;
  for (; bits; bits >>= 1n) count += Number(bits & 1n);
  return count;
}

/** The arbiter's photoIndex evidence for a listing's photo hashes. */
export function lookUpPhotos(hashes, index = DEMO_PHOTO_INDEX) {
  const usable = hashes.filter(hash => /^[0-9a-f]{16}$/.test(hash));
  const matches = index.filter(entry => entry.hashes.some(known => usable.some(hash => distance(hash, known) <= MAX_DISTANCE)));
  return { checked: usable.length, matches: matches.map(({ landlordName, address }) => ({ landlordName, address })) };
}
