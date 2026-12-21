// Reads a listing page the visitor pasted the address of. This site's demo listings carry
// structured facts. From any other page only its text is taken, and most listing sites do
// not let a browser on another site read them at all.
import { hashPhoto } from "./photo-hash.js";

const MAX_TEXT = 5000;
const SITE = new URL("../", import.meta.url);

/** Returns {ok, listing, note} or {ok: false, reason}. */
export async function readListing(address) {
  let url;
  try {
    url = new URL(address, SITE);
  } catch {
    return { ok: false, reason: "That is not a web address. Paste the full address, or enter the details below." };
  }
  const ours = url.href.startsWith(new URL("listings/", SITE).href);
  if (!ours && url.protocol !== "https:") {
    return { ok: false, reason: "Only https addresses can be read. Enter the details below instead." };
  }
  let html;
  try {
    const response = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(10_000) });
    if (!response.ok) return { ok: false, reason: `That page answered with an error (${response.status}). Enter the details below instead.` };
    html = await response.text();
  } catch {
    return { ok: false, reason: "That site does not let other sites read its listings. Copy the listing text and enter the details below." };
  }
  const page = new DOMParser().parseFromString(html, "text/html");
  const facts = ours && page.querySelector("#rental-listing");
  if (facts) {
    const { photos, ...listing } = JSON.parse(facts.textContent);
    listing.photos = await Promise.all(photos.map(async ({ src, alt }) => {
      const image = new URL(src, url).href;
      return { src: image, name: alt, hash: await hashPhoto(image) };
    }));
    return { ok: true, listing, note: "Read the demo listing." };
  }
  for (const element of page.querySelectorAll("script, style, noscript, nav, footer")) element.remove();
  const text = page.body.textContent.replace(/\s+/g, " ").trim().slice(0, MAX_TEXT);
  if (!text) return { ok: false, reason: "No text could be read from that page. Enter the details below instead." };
  return { ok: true, listing: { text }, note: "Read the page's text only. Add the address, rent and names below." };
}
