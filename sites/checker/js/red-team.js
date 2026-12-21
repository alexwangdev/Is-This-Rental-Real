// Shows the red team's published results. The numbers come from red-team.json, which the
// harness writes, so the page cannot claim anything the tests did not produce.
function make(tag, text, ...children) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  element.append(...children);
  return element;
}

const listOf = (cases, line) => make("ul", "", ...cases.map(item => make("li", "", make("strong", `${item.name}: `), line(item))));

export async function drawRedTeam(target) {
  let data;
  try {
    const response = await fetch(new URL("../red-team.json", import.meta.url));
    if (!response.ok) return;
    data = await response.json();
  } catch {
    return;
  }
  const { totals, firstRun, scams, legitimate } = data;
  const wrong = cases => cases.filter(({ ok }) => !ok);
  const numbers = make("p", `${totals.caught} of ${totals.scams} made-up scams caught. ${totals.falseAlarms} false alarms on ${totals.legitimate} legitimate rentals.`);
  numbers.className = "numbers";
  target.replaceChildren(
    numbers,
    make("p", `These are scripted cases we wrote ourselves, not real listings. The first run caught ${firstRun.caught}, with ${firstRun.falseAlarms} false alarms. We then improved the rules using the same cases, so expect a new kind of scam to do better than this.`),
    make("h3", "Scams it missed"), listOf(wrong(scams), ({ outcome, reason }) => `Result: ${outcome}. ${reason}`),
    make("h3", "Legitimate rentals it did not verify"), listOf(wrong(legitimate), ({ reason }) => reason),
    make("details", "", make("summary", "Every case"),
      make("h3", "Scams"), listOf(scams, ({ story, outcome }) => `${story} Result: ${outcome}.`),
      make("h3", "Legitimate rentals"), listOf(legitimate, ({ story, outcome }) => `${story} Result: ${outcome}.`)),
  );
}
