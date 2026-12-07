// SORT BY TRUE rules. Pure functions shared by client, server and generator.
// A puzzle is a thread of comments. Each has a base score, an age in hours (distinct)
// and one claim. The player sets one vote per comment: -1, 0 or +1. Score = base + vote.
// The thread sorts by score, high first; ties go to the older comment.
// Goal: every claim true. Every shipped puzzle has exactly one solution.

export type Vote = -1 | 0 | 1;

export type StmtType =
  | 'top'
  | 'bottom'
  | 'rank'
  | 'above'
  | 'below'
  | 'justAbove'
  | 'myParity'
  | 'theirParity'
  | 'myScore'
  | 'negCount'
  | 'upCount'
  | 'downCount'
  | 'votedMe'
  | 'topIs'
  | 'aboveUpvoted'
  | 'belowDownvoted'
  | 'evenCount'
  | 'distinct'
  | 'sameParityAs';

export type Stmt = {
  type: StmtType;
  k?: number;
  x?: number;
  p?: number;
  d?: number;
};

export type Comment = { user: string; age: number; base: number; stmt: Stmt };

export type Puzzle = {
  comments: Comment[];
  title: string;
  sub: string;
};

export type View = {
  n: number;
  scores: number[];
  order: number[];
  rank: number[];
  votes: number[];
};

export const mod2 = (x: number) => ((x % 2) + 2) % 2;
const count = (arr: number[], f: (x: number) => boolean) =>
  arr.reduce((n, x) => n + (f(x) ? 1 : 0), 0);
const get = (arr: number[], i: number | undefined) => arr[i ?? -1] ?? NaN;

export function view(comments: Comment[], votes: number[]): View {
  const n = comments.length;
  const scores = comments.map((c, i) => c.base + (votes[i] ?? 0));
  const ages = comments.map((c) => c.age);
  const order = [...Array(n).keys()].sort(
    (a, b) => get(scores, b) - get(scores, a) || get(ages, b) - get(ages, a)
  );
  const rank: number[] = Array<number>(n).fill(0);
  order.forEach((c, r) => (rank[c] = r));
  return { n, scores, order, rank, votes };
}

type Evaluator = (s: Stmt, i: number, v: View) => boolean;

const EVAL: Record<StmtType, Evaluator> = {
  top: (_s, i, v) => get(v.rank, i) === 0,
  bottom: (_s, i, v) => get(v.rank, i) === v.n - 1,
  rank: (s, i, v) => get(v.rank, i) === s.k,
  above: (s, i, v) => get(v.rank, i) < get(v.rank, s.x),
  below: (s, i, v) => get(v.rank, i) > get(v.rank, s.x),
  justAbove: (s, i, v) => get(v.rank, s.x) === get(v.rank, i) + 1,
  myParity: (s, i, v) => mod2(get(v.scores, i)) === s.p,
  theirParity: (s, _i, v) => mod2(get(v.scores, s.x)) === s.p,
  myScore: (s, i, v) => get(v.scores, i) === s.k,
  negCount: (s, _i, v) => count(v.scores, (x) => x < 0) === s.k,
  upCount: (s, _i, v) => count(v.votes, (x) => x === 1) === s.k,
  downCount: (s, _i, v) => count(v.votes, (x) => x === -1) === s.k,
  votedMe: (s, i, v) => get(v.votes, i) === s.d,
  topIs: (s, _i, v) => v.order[0] === s.x,
  aboveUpvoted: (_s, i, v) =>
    v.votes.some((x, j) => j !== i && x === 1) &&
    v.votes.every(
      (x, j) => j === i || x !== 1 || get(v.rank, i) < get(v.rank, j)
    ),
  belowDownvoted: (_s, i, v) =>
    v.votes.some((x, j) => j !== i && x === -1) &&
    v.votes.every(
      (x, j) => j === i || x !== -1 || get(v.rank, i) > get(v.rank, j)
    ),
  evenCount: (s, _i, v) => count(v.scores, (x) => mod2(x) === 0) === s.k,
  distinct: (_s, _i, v) => new Set(v.scores).size === v.n,
  sameParityAs: (s, i, v) =>
    mod2(get(v.scores, i)) === mod2(get(v.scores, s.x)),
};

export const evalStmt = (s: Stmt, i: number, v: View) => EVAL[s.type](s, i, v);

export const truths = (comments: Comment[], votes: number[]) => {
  const v = view(comments, votes);
  return comments.map((c, i) => evalStmt(c.stmt, i, v));
};

export const isSolved = (comments: Comment[], votes: number[]) =>
  votes.length === comments.length &&
  votes.every((x) => x === -1 || x === 0 || x === 1) &&
  truths(comments, votes).every(Boolean);

const ORD = ['top', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh'];
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];
const parity = (k: number | undefined) => (k ? 'odd' : 'even');

// Claim text in the commenter's voice. Every line maps to exactly one rule.
export function text(s: Stmt, comments: Comment[]): string {
  const u = (x: number | undefined) => 'u/' + (comments[x ?? -1]?.user ?? '?');
  const k = s.k ?? 0;
  switch (s.type) {
    case 'top':
      return "I'm the top comment.";
    case 'bottom':
      return "I'm the bottom comment.";
    case 'rank':
      return `I'm the ${ORD[k]} comment from the top.`;
    case 'above':
      return `I'm somewhere above ${u(s.x)}.`;
    case 'below':
      return `I'm somewhere below ${u(s.x)}.`;
    case 'justAbove':
      return `${u(s.x)} is directly below me.`;
    case 'myParity':
      return `My score is ${parity(s.p)}.`;
    case 'theirParity':
      return `${u(s.x)} has an ${parity(s.p)} score.`;
    case 'myScore':
      return `My score is exactly ${k}.`;
    case 'negCount':
      return k === 0
        ? 'Nobody here is in the negatives.'
        : `Exactly ${NUM[k]} of us ${k === 1 ? 'is' : 'are'} in the negatives.`;
    case 'upCount':
      return k === 0
        ? "You didn't upvote anyone."
        : `You upvoted exactly ${NUM[k]} comment${k === 1 ? '' : 's'}.`;
    case 'downCount':
      return k === 0
        ? "You didn't downvote anyone."
        : `You downvoted exactly ${NUM[k]} comment${k === 1 ? '' : 's'}.`;
    case 'votedMe':
      return s.d === 1
        ? 'You upvoted me.'
        : s.d === -1
          ? 'You downvoted me.'
          : 'Leave my score alone.';
    case 'topIs':
      return `${u(s.x)} is the top comment.`;
    case 'aboveUpvoted':
      return "I'm above every other comment you upvoted.";
    case 'belowDownvoted':
      return "I'm below every other comment you downvoted.";
    case 'evenCount':
      return `Exactly ${NUM[k]} of our scores ${k === 1 ? 'is' : 'are'} even.`;
    case 'distinct':
      return 'No two of us have the same score.';
    case 'sameParityAs':
      return `My score and ${u(s.x)}'s are both even or both odd.`;
  }
}

// All 3^n vote vectors.
export function allVotes(n: number): number[][] {
  const out: number[][] = [];
  const total = 3 ** n;
  for (let m = 0; m < total; m++) {
    const v: number[] = [];
    let r = m;
    for (let i = 0; i < n; i++) {
      v.push((r % 3) - 1);
      r = Math.floor(r / 3);
    }
    out.push(v);
  }
  return out;
}

export const solutions = (comments: Comment[]) =>
  allVotes(comments.length).filter((v) => truths(comments, v).every(Boolean));

export const tap = (vote: number, dir: number) => (vote === dir ? 0 : dir);
