// Combined with generate.mjs by build.mjs for offline use from a local file.
const find = (selector) => document.querySelector(selector);
const clocks = document.querySelectorAll(".clock");
const methods = ["Spreadsheet", "GapTrace"];
const attempts = [];
let seed;
let pair;
let timer;
let start;
const link = (selector, content, type, name, label) => {
  const file = document.createElement("a");
  file.download = name;
  file.textContent = label;
  find(selector).replaceChildren(file);
  file.href = URL.createObjectURL(new Blob([content], { type }));
};
function showClock(index, ms) {
  const two = (n) => String(n).padStart(2, "0");
  clocks[index].querySelector("span").textContent =
    `${two(Math.floor(ms / 60000))}:${two(Math.floor(ms / 1000) % 60)}.${Math.floor(ms / 100) % 10}`;
}
function title(text) {
  find("h1").textContent = text;
  find("h1").focus();
}
find("#start").onclick = () => {
  if (start !== undefined || attempts.length >= 2) return;
  const i = attempts.length;
  if (!pair) {
    // Keep the live seed away from the public test seeds and GapBench ranges.
    seed = (crypto.getRandomValues(new Uint32Array(1))[0] % 1000000) + 4000000;
    pair = generate(seed);
  }
  for (const [id, side] of [
    ["#left", "a"],
    ["#right", "b"],
  ]) {
    link(
      id,
      pair[i][side],
      "text/csv",
      `${methods[i]}-${side.toUpperCase()}.csv`,
      `Download ${side.toUpperCase()}`,
    );
  }
  find("#intro").hidden = true;
  find("#ready").hidden = true;
  find("form").hidden = false;
  title(`Use ${i ? "GapTrace" : "a spreadsheet"}`);
  start = performance.now();
  showClock(i, 0);
  timer = setInterval(() => showClock(i, performance.now() - start), 100);
};
find("form").onsubmit = (event) => {
  event.preventDefault();
  if (start === undefined) return;
  const i = attempts.length;
  const ms = Math.round(performance.now() - start);
  clearInterval(timer);
  start = undefined;
  showClock(i, ms);
  clocks[i].removeAttribute("data-active");
  const { gap, keys } = pair[i].answer;
  const [whole, fraction = ""] = find("#gap").value.replace("−", "-").split(/[,.]/);
  const amount = BigInt(whole + fraction.padEnd(2, "0"));
  const ids = find("#keys").value.toUpperCase().split(/[, ]+/).sort();
  attempts.push({
    method: methods[i],
    elapsedMs: ms,
    gapCorrect: amount === BigInt(gap.replace(".", "")),
    keysCorrect: ids.join() === keys.join(),
  });
  find("form").hidden = true;
  find("form").reset();
  for (const id of ["#left", "#right"]) {
    URL.revokeObjectURL(find(id).firstElementChild.href);
    find(id).replaceChildren();
  }
  if (i === 0) {
    title("Spreadsheet task complete");
    clocks[1].setAttribute("data-active", "");
    find("#intro").hidden = false;
    find("#intro h2").textContent = "Next, use GapTrace";
    find("#intro p").textContent =
      "Start from the file picker. Use id as the key and amount as the measure. The next pair has different records. Both answers will be checked at the end.";
    find("#ready").hidden = false;
    find("#start").textContent = "Start GapTrace task";
    return;
  }
  title("Both comparisons complete");
  find("#goal").hidden = true;
  find("#recap").hidden = false;
  const mark = (ok) => (ok ? "correct" : "incorrect");
  find("#outcomes").textContent = attempts
    .map((a) => `${a.method} · net ${mark(a.gapCorrect)}, IDs ${mark(a.keysCorrect)}.`)
    .join(" ");
  const data = `${JSON.stringify({ seed, attempts }, null, 2)}\n`;
  find("pre").textContent = data;
  link("#save", data, "application/json", "gaptrace-trial.json", "Save results");
};
