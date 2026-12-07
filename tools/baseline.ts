// Baseline numbers for SORT BY TRUE. Fixed seed, so every run prints the same output.
// Usage: node tools/baseline.ts
// 1. Checks that every bank puzzle has exactly one solution (engine brute force over 3^n).
// 2. Par per weekday. Par = number of non-zero votes in the solution, as parOf in src/server/core/thread.ts.
// 3. Two naive players. A move is one tap on one comment, up or down, using tap() from the engine,
//    the same rule the client applies in onVote. Neither player uses undo or reset.
//    Random: taps a random comment up or down each step, up to 200 taps.
//    Greedy: makes the single tap that raises the count of true claims most, stops at a local optimum.
//    The "in 3x par" column is the share of random runs that solve within 3 times that puzzle's par.
import { BANK } from '../src/shared/bank.ts';
import { WEEKDAYS } from '../src/shared/daily.ts';
import { isSolved, solutions, tap, truths } from '../src/shared/engine.ts';
import type { Comment } from '../src/shared/engine.ts';

const CAP = 200;
const RUNS = 500; // random runs per puzzle
let seed = 20261202;
const rnd = () =>
  (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const median = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length % 2 ? s[(s.length - 1) / 2]! : (s[s.length / 2 - 1]! + s[s.length / 2]!) / 2;
};
const nTrue = (c: Comment[], v: number[]) => truths(c, v).filter(Boolean).length;

// Taps used by the random player, or Infinity if unsolved within the cap.
function randomPlayer(c: Comment[]): number {
  const v: number[] = Array(c.length).fill(0);
  for (let t = 1; t <= CAP; t++) {
    const i = Math.floor(rnd() * c.length);
    v[i] = tap(v[i]!, rnd() < 0.5 ? 1 : -1);
    if (isSolved(c, v)) return t;
  }
  return Infinity;
}

function greedyPlayer(c: Comment[]): boolean {
  let v: number[] = Array(c.length).fill(0);
  let cur = nTrue(c, v);
  for (;;) {
    if (cur === c.length) return true;
    let best = v;
    let bestT = cur;
    for (let i = 0; i < c.length; i++)
      for (const d of [1, -1]) {
        const w = [...v];
        w[i] = tap(w[i]!, d);
        const t = nTrue(c, w);
        if (t > bestT) [best, bestT] = [w, t];
      }
    if (bestT === cur) return false;
    [v, cur] = [best, bestT];
  }
}

let unique = 0;
let total = 0;
const rows: string[] = [];
for (const day of WEEKDAYS) {
  const list = BANK[day] ?? [];
  const pars: number[] = [];
  const allTaps: number[] = [];
  let within3 = 0;
  let randomSolved = 0;
  let randomRuns = 0;
  let greedySolved = 0;
  for (const p of list) {
    total++;
    const sols = solutions(p.comments);
    if (sols.length === 1 && sols[0]!.every((x, i) => x === p.solution[i])) unique++;
    pars.push(p.solution.filter((x) => x !== 0).length);
    const taps = Array.from({ length: RUNS }, () => randomPlayer(p.comments));
    randomSolved += taps.filter(Number.isFinite).length;
    randomRuns += RUNS;
    allTaps.push(...taps);
    within3 += taps.filter((t) => t <= 3 * pars[pars.length - 1]!).length;
    if (greedyPlayer(p.comments)) greedySolved++;
  }
  const pct = (a: number, b: number) => `${((100 * a) / b).toFixed(1)}%`;
  const med = median(allTaps);
  rows.push(
    [
      day.padEnd(4),
      String(list[0]?.comments.length).padStart(2),
      `${Math.min(...pars)}-${Math.max(...pars)} (med ${median(pars)})`.padEnd(14),
      (Number.isFinite(med) ? String(med) : `>${CAP}`).padStart(10),
      pct(randomSolved, randomRuns).padStart(11),
      pct(within3, randomRuns).padStart(11),
      `${greedySolved}/${list.length}`.padStart(8),
    ].join('  ')
  );
}

console.log(`${unique} of ${total} unique`);
console.log(`random player: ${RUNS} runs per puzzle, cap ${CAP} taps, seed 20261202`);
console.log('med taps is the pooled median over all runs of the weekday; unsolved runs count as above the cap');
console.log(
  ['day '.padEnd(4), ' n', 'par'.padEnd(14), 'med taps'.padStart(10), 'rand solved'.padStart(11), 'in 3x par'.padStart(11), 'greedy'.padStart(8)].join('  ')
);
for (const r of rows) console.log(r);
