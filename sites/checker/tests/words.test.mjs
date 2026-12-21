import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { SCAMS, LEGITIMATE } from "../../../redteam/scenarios.mjs";
import { evaluationOf } from "../../../redteam/run.mjs";
import { findingText, nextSteps, reasonText, WORDS, ZH_FINDINGS } from "../js/words.js";

const evaluations = await Promise.all([...SCAMS, ...LEGITIMATE].map(async item => ({ item, ...await evaluationOf(item) })));

function shape(value) {
  if (Array.isArray(value)) return value.map(shape);
  return typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, shape(inner)])) : typeof value;
}

test("both languages have the same words", () => {
  assert.deepEqual(shape(WORDS.zh), shape(WORDS.en));
});

test("every code the arbiter can give has a Chinese finding", async () => {
  const source = await readFile(new URL("../rental-arbiter/evaluate.js", import.meta.url), "utf8");
  const plain = [...source.matchAll(/(?:unknown|rate|nameMismatch)\([^"`]*?"([a-z]+(?:-[a-z]+)+)"/g)].map(([, code]) => code);
  const chosen = [...source.matchAll(/\? "([a-z-]+)" : "([a-z-]+)"/g)].flatMap(([, a, b]) => [a, b]).filter(code => code.includes("-"));
  const codes = new Set([...plain, ...chosen]);
  assert.ok(codes.size > 35, `only ${codes.size} codes found`);
  for (const code of codes) assert.ok(Object.hasOwn(ZH_FINDINGS, code), code);
  for (const code of Object.keys(ZH_FINDINGS)) assert.ok(source.includes(code.replace("-near-miss", "")), `${code} is not a code`);
});

test("in every red-team case the Chinese keeps the numbers and names, and leaves no English sentence", () => {
  for (const { item, evaluation } of evaluations) {
    for (const [name, factor] of Object.entries(evaluation.factors)) {
      const text = findingText("zh", factor);
      const where = `${item.name}, ${name}: ${text}`;
      assert.match(text, /[\u4e00-\u9fff].*。$/, where);
      assert.doesNotMatch(text, /undefined|“”/, where);
      if (factor.code !== "no-open-complaints") for (const number of factor.detail.match(/\d+/g) ?? []) assert.ok(text.includes(number), where);
      for (const [, quote] of factor.detail.matchAll(/"([^"]+)"/g)) if (factor.code !== "licence-not-valid") assert.ok(text.includes(quote), where);
    }
  }
});

test("the advice fits the verdict in both languages", () => {
  for (const lang of ["en", "zh"]) {
    const { steps, reasons } = WORDS[lang];
    for (const { item, evaluation, hold } of evaluations) {
      const advice = nextSteps(lang, evaluation, hold);
      assert.ok(advice.length > 0 && advice.every(Boolean) && reasonText(lang, evaluation), item.name);
      if (evaluation.verdict !== "Verified") {
        assert.ok(!advice.includes(steps.match), item.name);
        assert.notEqual(reasonText(lang, evaluation), reasons.verified, item.name);
      }
      if (evaluation.hardFails.length && hold?.state !== "frozen") assert.equal(advice[0], steps.stop, item.name);
      if (hold?.state === "frozen") assert.deepEqual(advice, [steps.frozen]);
    }
  }
});
