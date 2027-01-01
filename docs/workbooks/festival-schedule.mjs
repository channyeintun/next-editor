// Run with node festival-schedule.mjs. All times are hours on the same day.
// Input contracts: unique ids, positive durations, nonnegative setup time
// and whole-kyat fees. The room can be reused at the exact ready time.
import assert from "node:assert/strict";

const talks = [
  { id: "A", start: 9, end: 10, fee: 3 },
  { id: "B", start: 10, end: 11, fee: 3 },
  { id: "C", start: 11, end: 12, fee: 3 },
  { id: "D", start: 9, end: 12, fee: 11 },
];
const lateEntry = { id: "E", start: 10, end: 12, fee: 9 };

function mostTalks(events, gap) {
  const ids = [];
  let ready = -Infinity;
  for (const talk of [...events].sort((a, b) => a.end - b.end)) {
    if (talk.start < ready) continue;
    ids.push(talk.id);
    ready = talk.end + gap;
  }
  return { ids, total: ids.length };
}

function mostIncome(events, gap) {
  const sorted = [...events].sort((a, b) => a.end - b.end);
  // best[k] is the most income among the first k talks in finish order.
  const best = [0];
  const previous = [];
  for (const [i, current] of sorted.entries()) {
    // Count earlier talks finishing in time. The compatible ones form a prefix.
    let lo = 0;
    let hi = i;
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (sorted[mid].end + gap <= current.start) lo = mid + 1;
      else hi = mid;
    }
    previous[i] = lo;
    best.push(Math.max(best[i], best[lo] + current.fee));
  }
  const ids = [];
  for (let k = sorted.length; k > 0;) {
    const i = k - 1;
    if (best[k] === best[i]) k = i;
    else {
      ids.push(sorted[i].id);
      k = previous[i];
    }
  }
  return { ids: ids.reverse(), total: best.at(-1) };
}

// Verify the returned talks and their score independently of the solver.
// Exhaustive pair checks are deliberately simple for this small classroom example.
function validPlan(events, gap, revenue, { ids, total }) {
  const lookup = new Map(events.map((t) => [t.id, t]));
  const rows = ids.map((id) => lookup.get(id));
  if (rows.some((t) => !t) || new Set(ids).size !== ids.length) return false;
  for (const [i, a] of rows.entries()) {
    for (const b of rows.slice(i + 1)) {
      if (a.end + gap > b.start && b.end + gap > a.start) return false;
    }
  }
  return rows.reduce((sum, t) => sum + (revenue ? t.fee : 1), 0) === total;
}

function smallOptimum(events, gap, revenue) {
  // Compare values, since tied plans may list different talks.
  if (events.length > 12) throw new RangeError("Use a small example to check the solver");
  let best = 0;
  for (let mask = 0; mask < 2 ** events.length; mask++) {
    const chosen = events.filter((_, i) => mask & (1 << i));
    const candidate = {
      ids: chosen.map((e) => e.id),
      total: chosen.reduce((v, t) => v + (revenue ? t.fee : 1), 0),
    };
    if (validPlan(events, gap, revenue, candidate)) best = Math.max(best, candidate.total);
  }
  return best;
}

function check(events, gap, revenue) {
  const result = revenue ? mostIncome(events, gap) : mostTalks(events, gap);
  assert.ok(validPlan(events, gap, revenue, result));
  assert.equal(result.total, smallOptimum(events, gap, revenue));
  return result;
}

assert.ok(!validPlan(talks, 0, true, { ids: ["A", "D"], total: 14 }));
assert.ok(!validPlan(talks, 0, true, { ids: ["A", "A"], total: 6 }));
assert.ok(!validPlan(talks, 0, true, { ids: ["A", "B"], total: 7 }));
assert.ok(!validPlan(talks, 0, true, { ids: ["E"], total: 9 }));
assert.ok(!validPlan(talks, 0.25, false, { ids: ["A", "B"], total: 2 }));

const extra = [...talks, lateEntry];
const tie = talks.map((t) => (t.id === "D" ? { ...t, fee: 9 } : t));
for (const sample of [[], talks, tie, extra, [...extra].reverse()]) {
  for (const gap of [0, 0.25, 1]) {
    check(sample, gap, false);
    check(sample, gap, true);
  }
}

for (const [label, result, expected] of [
  ["Talks", check(talks, 0, false), 3],
  ["15 min break", check(talks, 0.25, false), 2],
  ["Income", check(talks, 0, true), 11],
  ["With E", check(extra, 0, true), 12],
]) {
  assert.equal(result.total, expected);
  console.log(label, result.ids.join(" + "), "→", result.total);
}
