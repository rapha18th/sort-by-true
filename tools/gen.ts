// Builds the SORT BY TRUE puzzle bank. Every puzzle is proven to have exactly one solution.
// Usage: node tools/gen.ts [weeks] [seed]  -> writes src/shared/bank.ts
// Speed: views depend only on base, age and votes, so each candidate claim becomes a bitmask
// over all 3^n vote vectors and the solution count is a popcount of an AND.
import { writeFileSync } from 'node:fs';
import {
  view,
  evalStmt,
  allVotes,
  text,
  tap,
  solutions,
} from '../src/shared/engine.ts';
import type { Comment, Stmt, View } from '../src/shared/engine.ts';

const WEEKS = Number(process.argv[2] ?? 16);
let seed = Number(process.argv[3] ?? 20261201);
const rnd = () =>
  (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const pick = <T>(a: T[]): T => a[Math.floor(rnd() * a.length)] as T;
const shuffle = <T>(a: T[]): T[] => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j] as T, a[i] as T];
  }
  return a;
};

const USERS = [
  'spoon_theory',
  'Mild_Gravy_42',
  'throwaway_kettle',
  'quiet_lobster',
  'NotThatKevin',
  'pothos_dad',
  'Brine_Shrimp_CEO',
  'midnight_toast',
  'sock_goblin',
  'UnpaidIntern_77',
  'ferret_logic',
  'cold_brew_hands',
  'lamp_enjoyer',
  'SirLurksALot',
  'tiny_tectonic',
  'bagel_heretic',
  'Moss_Accountant',
  'fig_jam_fan',
  'stairwell_echo',
  'Dr_Crumbs',
  'gravel_poet',
  'Velvet_Forklift',
  'okay_but_why',
  'soup_season_4ever',
  'Haunted_Toaster',
  'pigeon_lawyer',
  'thrift_wizard',
  'Absurd_Turnip',
  'lukewarm_takes',
  'cardigan_energy',
  'Retired_Crow',
  'snail_mail_sam',
  'ProbablyAGoose',
  'pickle_diplomat',
  'damp_philosopher',
  'Big_Spoon_Energy',
  'yarn_bandit',
  'MoonPieMondays',
  'casual_comet',
  'loaf_of_regret',
  'Feral_Librarian',
  'hinge_whisperer',
];
const TITLES = [
  'TIL octopuses taste with their arms',
  "What's a hill you will die on?",
  'My cat learned to open the fridge. Advice?',
  'Is it weird to iron your socks?',
  'Name a snack that is wildly underrated',
  "What's the best way to fold a fitted sheet?",
  'Rate my extremely average sandwich',
  'Which household chore secretly rules?',
  'What did you believe as a kid that was completely wrong?',
  'Found this rock. Is it special?',
  'Unpopular opinion: soup is a breakfast food',
  'What smell instantly takes you back?',
  'My neighbour mows his lawn at 6am. AITA for asking him to stop?',
  'Best thing you ever bought for under $10?',
  "What's a skill everyone should learn by 30?",
  'Pigeons are underrated. Change my mind.',
  'What is the most useless fact you know?',
  'Just finished a 1000 piece puzzle. AMA',
  'Which fictional town would you live in?',
  'How do you actually keep a houseplant alive?',
  'What is the correct way to eat a KitKat?',
  'My grandma still uses a flip phone and thrives',
  'What tiny thing made your day today?',
  'Is cereal a soup? Final answer only.',
  'What job would you do if money did not matter?',
  'Found a 2009 receipt in a library book',
  'What overrated food will you never understand?',
  'My dog stares at the wall for minutes at a time',
];
const SUBS = [
  'r/NoStupidQuestions',
  'r/AskReddit',
  'r/mildlyinteresting',
  'r/CasualConversation',
  'r/Cooking',
  'r/todayilearned',
  'r/houseplants',
  'r/AmItheAsshole',
  'r/whatisthisthing',
  'r/Showerthoughts',
];

const POS = [
  'top',
  'bottom',
  'rank',
  'above',
  'below',
  'justAbove',
  'topIs',
  'aboveUpvoted',
  'belowDownvoted',
];
const PARITY = ['myParity', 'theirParity', 'sameParityAs', 'evenCount'];
const RARE: Record<string, number> = {
  myScore: 1,
  votedMe: 0,
  distinct: 1,
  top: 1,
  bottom: 1,
};

function candidates(n: number, i: number, v: View): Stmt[] {
  const out: Stmt[] = [];
  const add = (s: Stmt) => {
    if (evalStmt(s, i, v)) out.push(s);
  };
  add({ type: 'top' });
  add({ type: 'bottom' });
  for (let k = 1; k < n - 1; k++) add({ type: 'rank', k });
  for (let x = 0; x < n; x++)
    if (x !== i) {
      add({ type: 'above', x });
      add({ type: 'below', x });
      add({ type: 'justAbove', x });
      add({ type: 'theirParity', x, p: 0 });
      add({ type: 'theirParity', x, p: 1 });
      add({ type: 'topIs', x });
      add({ type: 'sameParityAs', x });
    }
  add({ type: 'myParity', p: 0 });
  add({ type: 'myParity', p: 1 });
  add({ type: 'myScore', k: v.scores[i] ?? 0 });
  for (let k = 0; k <= n; k++) {
    add({ type: 'negCount', k });
    add({ type: 'upCount', k });
    add({ type: 'downCount', k });
    add({ type: 'evenCount', k });
  }
  add({ type: 'aboveUpvoted' });
  add({ type: 'belowDownvoted' });
  add({ type: 'distinct' });
  return out;
}

type Built = { comments: Comment[]; solution: number[]; masks: Uint8Array[] };

function makePuzzle(n: number, VOTES: number[][]): Built | null {
  const ages = shuffle([...Array(23)].map((_, i) => i + 1)).slice(0, n);
  const users = shuffle([...USERS]).slice(0, n);
  const comments: Comment[] = users.map((user, i) => ({
    user,
    age: ages[i] ?? 1,
    base: Math.floor(rnd() * 12) - 1,
    stmt: { type: 'top' },
  }));
  const target = Array(n)
    .fill(0)
    .map(() => (rnd() < 0.65 ? pick([-1, 1]) : 0));
  if (target.filter((x) => x).length < Math.min(2, n - 1)) return null;
  const views = VOTES.map((vv) => view(comments, vv));
  const tIdx = VOTES.findIndex((vv) => vv.every((x, j) => x === target[j]));
  const tv = views[tIdx];
  if (!tv) return null;
  const pools = comments.map((_, i) =>
    shuffle(candidates(n, i, tv)).map((s) => ({
      s,
      m: Uint8Array.from(views, (v) => (evalStmt(s, i, v) ? 1 : 0)),
    }))
  );
  const cur = pools.map((p) => p[0]);
  if (cur.some((c) => !c)) return null;
  const solCount = () => {
    let c = 0;
    for (let m = 0; m < VOTES.length; m++) {
      let ok = 1;
      for (let i = 0; i < n && ok; i++) ok = cur[i]!.m[m]!;
      c += ok;
    }
    return c;
  };
  let best = solCount();
  for (let round = 0; round < 4 && best > 1; round++) {
    for (const i of shuffle([...Array(n).keys()])) {
      for (const cand of (pools[i] ?? []).slice(0, 60)) {
        const prev = cur[i];
        cur[i] = cand;
        const c = solCount();
        if (c >= 1 && c < best) best = c;
        else cur[i] = prev;
        if (best === 1) break;
      }
      if (best === 1) break;
    }
  }
  if (best !== 1) return null;
  comments.forEach((c, i) => (c.stmt = cur[i]!.s));
  const types: Record<string, number> = {};
  for (const c of comments) types[c.stmt.type] = (types[c.stmt.type] ?? 0) + 1;
  for (const [t, k] of Object.entries(types))
    if (k > (RARE[t] ?? 2)) return null;
  const nPos = comments.filter((c) => POS.includes(c.stmt.type)).length;
  const nPar = comments.filter((c) => PARITY.includes(c.stmt.type)).length;
  if (nPos * 2 < n || nPar > (n >= 6 ? 2 : 1)) return null;
  return { comments, solution: target, masks: cur.map((c) => c!.m) };
}

function truthsAt(b: Built, VOTES: number[][], vv: number[]) {
  const idx = vv.reduce((acc, x, i) => acc + (x + 1) * 3 ** i, 0);
  void VOTES;
  return b.masks.map((m) => m[idx] === 1);
}

function greedy(b: Built, VOTES: number[][]) {
  const n = b.comments.length;
  let v: number[] = Array(n).fill(0);
  let cur = truthsAt(b, VOTES, v).filter(Boolean).length;
  for (let step = 1; step <= 3 * n; step++) {
    let best: number[] = v;
    let bestT = -1;
    for (let i = 0; i < n; i++)
      for (const d of [1, -1]) {
        const w = [...v];
        w[i] = tap(w[i] ?? 0, d);
        const t = truthsAt(b, VOTES, w).filter(Boolean).length;
        if (t > bestT) {
          bestT = t;
          best = w;
        }
      }
    if (bestT <= cur) return false;
    v = best;
    cur = bestT;
    if (cur === n) return true;
  }
  return false;
}

function stats(b: Built, VOTES: number[][]) {
  const n = b.comments.length;
  const start = truthsAt(b, VOTES, Array(n).fill(0)).filter(Boolean).length;
  let near = 0;
  for (let m = 0; m < VOTES.length; m++) {
    let t = 0;
    for (const mk of b.masks) t += mk[m] ?? 0;
    if (t === n - 1) near++;
  }
  return {
    n,
    par: b.solution.filter((x) => x).length,
    start,
    near,
    greedy: greedy(b, VOTES),
  };
}

const WEEK = [
  { day: 'Mon', n: 4, hard: false },
  { day: 'Tue', n: 4, hard: false },
  { day: 'Wed', n: 5, hard: false },
  { day: 'Thu', n: 5, hard: true },
  { day: 'Fri', n: 6, hard: true },
  { day: 'Sat', n: 6, hard: true },
  { day: 'Sun', n: 7, hard: true },
];

const VOTES_BY_N = new Map<number, number[][]>();
const bank: Record<string, unknown[]> = {};
for (const d of WEEK) {
  if (!VOTES_BY_N.has(d.n)) VOTES_BY_N.set(d.n, allVotes(d.n));
  const VOTES = VOTES_BY_N.get(d.n) ?? [];
  bank[d.day] = [];
  const t0 = Date.now();
  for (let w = 0; w < WEEKS; w++) {
    const found: { b: Built; st: ReturnType<typeof stats> }[] = [];
    for (let tries = 0; tries < 6000 && found.length < 12; tries++) {
      const b = makePuzzle(d.n, VOTES);
      if (!b) continue;
      const st = stats(b, VOTES);
      if (st.start > d.n - 2 || st.start < 1) continue;
      if (d.hard && st.greedy) continue;
      if (!d.hard && !st.greedy && tries < 4000) continue;
      found.push({ b, st });
    }
    if (!found.length) {
      console.log(d.day, 'week', w, 'none found');
      continue;
    }
    found.sort((a, b) =>
      d.hard ? b.st.near - a.st.near : a.st.near - b.st.near
    );
    const chosen = found[Math.floor(found.length / (d.hard ? 4 : 2))];
    if (!chosen) continue;
    const { b, st } = chosen;
    // Independent proof with the plain engine, no masks.
    const sols = solutions(b.comments);
    if (sols.length !== 1 || sols[0]?.some((x, j) => x !== b.solution[j]))
      throw new Error('uniqueness proof failed');
    (bank[d.day] ?? []).push({
      title: pick(TITLES),
      sub: pick(SUBS),
      comments: b.comments,
      solution: b.solution,
      stats: st,
    });
    if (w === 0) {
      console.log(
        `${d.day} n=${st.n} par=${st.par} start=${st.start} near=${st.near} greedy=${st.greedy}`
      );
      b.comments.forEach((c, i) =>
        console.log(
          `   [${c.base} ${c.age}h] u/${c.user}: ${text(c.stmt, b.comments)}  sol=${b.solution[i]}`
        )
      );
    }
  }
  console.log(
    d.day,
    (bank[d.day] ?? []).length,
    'puzzles in',
    ((Date.now() - t0) / 1000).toFixed(1),
    's'
  );
}

const out = `// Generated by tools/gen.ts. Do not edit by hand. Each puzzle has exactly one solution.
import type { BankPuzzle } from './bankTypes';

export const BANK: Record<string, BankPuzzle[]> = ${JSON.stringify(bank)};
`;
writeFileSync(new URL('../src/shared/bank.ts', import.meta.url), out);
