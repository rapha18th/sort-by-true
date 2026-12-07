import type { Comment } from '../shared/engine';

// Three comments, one solution: [+1, 0, -1]. Teaches the vote, the sort and the tie rule.
export const TUTORIAL: {
  title: string;
  sub: string;
  comments: Comment[];
  par: number;
} = {
  title: 'Welcome. Three comments, three claims.',
  sub: 'r/SortByTrue',
  par: 2,
  comments: [
    { user: 'fig_jam_fan', age: 9, base: 5, stmt: { type: 'top' } },
    { user: 'quiet_lobster', age: 4, base: 6, stmt: { type: 'votedMe', d: 0 } },
    { user: 'sock_goblin', age: 2, base: 2, stmt: { type: 'myScore', k: 1 } },
  ],
};

export function coachLine(votes: number[]): string {
  if (votes[1] !== 0)
    return 'u/quiet_lobster wants no vote. Tap its lit arrow again to take the vote back.';
  if (votes[2] !== -1)
    return 'Red means the comment is false right now. Tap ▼ on u/sock_goblin to bring its score to 1.';
  return 'One left. u/fig_jam_fan wants the top spot. An upvote ties it with u/quiet_lobster, and ties go to the older comment.';
}
