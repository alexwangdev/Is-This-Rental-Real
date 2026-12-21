// Rule-based pressure signals in the listing text. English only, and it says so.

const RULES = [
  {
    signal: "wire-only", penalty: 60, negatable: true,
    patterns: [
      /\b(?:wire|western union|moneygram|crypto|bitcoin|gift cards?)\s+(?:transfers?\s+)?only\b/,
      /\bonly\s+(?:accept|take|by|via)?\s*(?:a\s+)?(?:bank\s+)?(?:wire|western union|moneygram|crypto|bitcoin|gift cards?)\b/,
      /\b(?:wire|send|transfer)\s+(?:me\s+|us\s+|over\s+)?(?:the\s+|your\s+|a\s+)?(?:full\s+)?(?:money|deposit|funds|payment|first|last|rent)\b/,
      /\b(?:western union|moneygram|bitcoin|gift cards?)\b/,
    ],
  },
  {
    signal: "secrecy", penalty: 60, negatable: false,
    patterns: [
      /\b(?:do not|don't|dont|never)\s+(?:tell|contact|call|speak to|talk to|mention)\b/,
      /\bkeep (?:this|it) (?:private|secret|confidential|between us|quiet)\b/,
      /\bbetween (?:us|you and me)\b/,
    ],
  },
  {
    signal: "no-viewing", penalty: 60, negatable: false,
    patterns: [
      /\b(?:no|without(?: a)?) (?:in[- ]person )?(?:viewings?|showings?|visits?|tours?)\b/,
      /\b(?:cannot|can't|cant|can not|unable to|not able to|won't be able to) (?:show|arrange a viewing|do (?:a )?(?:viewings?|showings?))\b/,
      /\b(?:viewings?|showings?) (?:is |are )?(?:not (?:possible|available)|impossible|unavailable)\b/,
      /\bkeys? (?:will be |are )?(?:mailed|couriered|shipped)\b/,
      /\bsight unseen\b/,
    ],
  },
  {
    signal: "urgency", penalty: 30, negatable: true,
    patterns: [
      /\b(?:pay|send|wire|transfer|deposit|decide|act)\b[^.!?\n]{0,40}\b(?:today|tonight|now|immediately|asap|right away|within \d+ hours?)\b/,
      /\b(?:urgent|act fast|last chance)\b/,
      /\bother (?:people|tenants|applicants|renters) (?:are )?(?:waiting|interested|ready to pay)\b/,
    ],
  },
];

// "We never ask you to wire money" is advice. "If you don't wire today" is a threat.
const NEGATION = /\b(?:never|will not|won't|do not|don't|dont)\b(?:\s+\S+){0,5}\s*$/;

function isNegated(text, index) {
  const clause = text.slice(0, index).split(/[.,;!?\n]/).pop();
  return NEGATION.test(clause) && !/\b(?:if|unless)\b/.test(clause);
}

function findSignal(rule, text) {
  for (const pattern of rule.patterns) {
    for (const match of text.matchAll(new RegExp(pattern.source, "g"))) {
      if (!rule.negatable || !isNegated(text, match.index)) return match[0];
    }
  }
  return null;
}

/** Returns null when the text cannot be judged by these rules. */
export function findPressure(rawText) {
  if (typeof rawText !== "string") return null;
  const text = rawText.normalize("NFKC").toLowerCase().replace(/’/g, "'").replace(/[^\S\n]+/g, " ");
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  const latin = text.match(/\p{Script=Latin}/gu)?.length ?? 0;
  if (letters === 0 || latin * 2 < letters) return null;
  const found = [];
  for (const rule of RULES) {
    const quote = findSignal(rule, text);
    if (quote) found.push({ signal: rule.signal, penalty: rule.penalty, quote });
  }
  return found;
}
