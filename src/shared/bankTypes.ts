import type { Comment } from './engine';

export type BankPuzzle = {
  title: string;
  sub: string;
  comments: Comment[];
  solution: number[];
  stats: {
    n: number;
    par: number;
    start: number;
    near: number;
    greedy: boolean;
  };
};
