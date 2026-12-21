import assert from "node:assert/strict";
import { test } from "node:test";
import { canonicalize } from "../src/canonical.js";
import { isNearMiss, sameAddress, sameName } from "../src/names.js";
import { findPressure } from "../src/pressure.js";

const signals = text => findPressure(text)?.map(({ signal }) => signal);

test("names match through harmless differences only", () => {
  assert.ok(sameName("Chen, Wei", "wei  chen"));
  assert.ok(sameName("José O'Brien", "Jose OBrien"));
  assert.ok(sameName("王伟", "王伟"));
  assert.ok(!sameName("Wang Li", "Li Wang"));
  assert.ok(!sameName("Dana Demo", "D\u0430na Demo"), "Cyrillic look-alike");
  assert.ok(isNearMiss("Dana Demo", "D\u0430na Demo"));
  assert.ok(sameName("Priya K. Raman", "Raman, Priya"), "a middle initial left out");
  for (const [a, b] of [["Priya K Raman", "Priya J Raman"], ["Priya Raman K", "Priya Raman"], ["K Raman", "Raman"], ["Priya \u043a Raman", "Priya Raman"], ["Priya Kay Raman", "Priya Raman"]]) {
    assert.ok(!sameName(a, b), `${a} / ${b}`);
  }
  assert.ok(!sameName("", ""));
  assert.ok(!sameName(undefined, undefined));
});

test("addresses match through abbreviations but not other units", () => {
  assert.ok(sameAddress("12 King Street West, Apt. 4", "12 king st w unit 4"));
  assert.ok(!sameAddress("12 King St W Unit 4", "12 King St W Unit 5"));
});

test("pressure signals are found", () => {
  assert.deepEqual(signals("Wire transfer only."), ["wire-only"]);
  assert.deepEqual(signals("Payment by Western Union."), ["wire-only"]);
  assert.deepEqual(signals("No checks, wire only"), ["wire-only"]);
  assert.deepEqual(signals("I am abroad so I can’t show the unit"), ["no-viewing"]);
  assert.deepEqual(signals("Please don't tell the current tenant"), ["secrecy"]);
  assert.deepEqual(signals("If you don't send the deposit today you lose it"), ["wire-only", "urgency"]);
});

test("ordinary and protective wording is not pressure", () => {
  for (const text of [
    "We will never ask you to wire money.",
    "Please do not send a deposit before you have seen the home.",
    "Viewings every Saturday. Available immediately.",
    "Building has a moving elevator and wired internet.",
  ]) assert.deepEqual(signals(text), [], text);
});

test("text the rules cannot read is not judged clean", () => {
  assert.equal(findPressure(""), null);
  assert.equal(findPressure("请立即汇款"), null);
});

test("canonical form ignores key order and rejects what JSON cannot hold", () => {
  assert.equal(canonicalize({ b: 1, a: [undefined ?? null, "x"] }), '{"a":[null,"x"],"b":1}');
  assert.equal(canonicalize({ a: undefined }), "{}");
  assert.throws(() => canonicalize({ a: NaN }));
  assert.throws(() => canonicalize([undefined]));
});
