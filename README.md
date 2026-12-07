# Sort by True

A fake Reddit thread where every comment makes a claim about its own votes, and you fix the lies with upvotes and downvotes.

Sort by True is a daily puzzle game for Reddit, built on Devvit Web. A new thread appears every UTC midnight. Each thread has one solution, and the server checks it.

## How to play

Each comment has a score and one claim. You can upvote, downvote or leave each comment alone. The thread sorts by score, highest first. Ties go to the older comment. Make every claim true.

Thread #1 (Monday), "My dog stares at the wall for minutes at a time", has four comments. At zero votes only one claim is true:

```
 6  u/Big_Spoon_Energy   5h  You upvoted exactly two comments.           false
 4  u/Velvet_Forklift    4h  I'm somewhere above u/Absurd_Turnip.        true
 2  u/Absurd_Turnip     19h  I'm above every other comment you upvoted.  false
 1  u/Feral_Librarian   12h  Exactly two of our scores are even.         false
```

The solution is three votes: upvote u/Absurd_Turnip, upvote u/Feral_Librarian, downvote u/Big_Spoon_Energy. Leave u/Velvet_Forklift alone. The scores become 5, 4, 3 and 2, and all four claims hold. The engine confirms that this is the only one of the 81 possible vote sets that works.

Best possible (par) is the number of non-zero votes in the solution. Every tap is a move, including Undo.

## Delightful UX

- The feed card shows how many of today's comments are lying, two of the liars, three numbered steps, a Play button and a How to play button. How to play opens the tutorial directly.
- A three-comment tutorial opens until you solve it once. A coach line above the thread reacts to your votes. The How to play tab restarts it at any time.
- Every comment shows a live true or false verdict, a red or green edge and a flip animation when the verdict changes.
- The thread re-sorts after each vote. Comments slide to their new place (320 ms).
- A meter shows how many comments are true, your moves so far and the best possible.
- Undo and Start over sit under the thread until you solve. On a daily thread, Start over clears the votes and keeps your move count.
- The inline post card counts the liars at zero votes and shows three comments, liars first, with a button that opens the full game.
- The win panel gives a verdict (Clean solve at par or better), a histogram of votes used by everyone who solved the thread, your streak and a countdown to the next thread.

## Polish

- TypeScript is set to `strict`, `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`. The CI workflow runs typecheck, lint, unit tests and build.
- Light and dark themes follow the system setting.
- The layout is one column, 640 px at most. Vote buttons use `touch-action: manipulation` and carry `aria-label`s. The histogram has a label too.
- Progress for each thread saves to `localStorage`. If storage is blocked, progress stays in memory.
- Signed-out players can play. Saving the solve, the streak, the leaderboard and commenting need a login.
- Your first saved solve of a thread stands. Reopening the post shows it from the server. If a save failed, the game sends it again on the next open.
- Load errors, rejected solves and failed comments each show a message.

## Community fit

- The puzzle is made of Reddit parts: a post title, a subreddit, usernames, comment ages, vote arrows and the Top sort.
- Each day's thread is a custom post in the subreddit. Players solve it inside the post.
- "Comment my result" posts a real comment under the thread as the player. It carries the thread number, weekday and a count of ▲ and ▼, so it does not reveal the solution.
- A fewest-moves leaderboard lists the top ten solvers of a thread. Ties go to whoever solved first.
- Moderators get a menu item, "Post today's Sort by True thread". The scheduler posts it on its own, and the install trigger posts the first one.
- Older thread posts keep their own puzzle, so the archive stays playable. Archive solves leave streaks alone.

## Recurring content

- The bank holds 112 puzzles: 16 weeks x 7 weekdays. One plays per UTC day. After 112 days the cycle repeats.
- Thread #1 is Monday 2026-11-23. Difficulty follows the week. Monday and Tuesday have 4 comments, Wednesday and Thursday 5, Friday and Saturday 6, Sunday 7.
- The generator keeps Thursday to Sunday puzzles only if a greedy vote-by-vote climb fails to solve them.
- Streaks count consecutive daily threads solved on their own day. The app stores the best streak too.
- `node tools/gen.ts` rebuilds the bank. More weeks mean more days before the cycle repeats.

## How it works

**Engine.** `src/shared/engine.ts` holds the rules. A comment has a user, an age, a base score and one claim. There are 19 claim types, and `text()` turns each into the commenter's voice. `view()` computes scores and order. `isSolved()` checks a vote set. `solutions()` tries all 3^n vote sets. The client, the server and the generator share this file.

**Server-side verification.** The puzzle bank is imported only by the server (`src/server/core/thread.ts`), and the built client bundle holds no daily puzzles. `GET /api/init` returns the comments and claims and never the stored solution. `POST /api/solve` runs `isSolved()` against the stored puzzle and answers 400 if any claim is false. The vote count comes from the client. The server raises it to at least par and caps it at 999.

**Daily scheduler and numbering.** `devvit.json` schedules `daily-thread` with the cron `0 0 * * *`. The thread number is `floor((now - EPOCH) / 86400000) + 1`, with `EPOCH` at 2026-11-23 UTC. The puzzle for thread `n` is `BANK[weekday][floor((n - 1) / 7) % 16]`. Each post carries `{ n }` in its post data. `hSetNX` on `posted:0` keeps the cron and the install trigger from posting one number twice. The mod menu skips that check, so a second press posts another copy.

**Redis keys.**

| Key | Type | Holds |
| --- | --- | --- |
| `solve:{n}` | hash | user to JSON of votes, vote count and solve order |
| `board:{n}` | sorted set | user, scored by votes x 1,000,000 + solve order |
| `hist:{n}` | hash | votes used (capped at 30) to number of solvers |
| `count:{n}` | string | solvers of thread n |
| `streak:{user}` | hash | current, best and last thread number |
| `posted:0` | hash | thread numbers already posted |

**Sharing the result.** `POST /api/comment` submits the result as a comment on the post with `runAs: 'USER'`. If the server reports a failure, the client copies a short share line to the clipboard and shows a toast. The win panel also has a Copy button.

## Run it

Node 24 or later is required (`.nvmrc` pins 24.18.0).

```
npm install
npm run build
```

Commands from `package.json`:

| Command | Does |
| --- | --- |
| `npm run build` | Builds the client and the server with Vite |
| `npm run dev` | `devvit playtest` |
| `npm run test:types` | `tsc --build` |
| `npm run test:unit` | Node test runner on `src/**/*.test.ts` |
| `npm run lint` | ESLint on `src` |
| `npm run prettier` | Formats the repo |
| `npm run deploy` | Typecheck, lint, then `devvit upload` |
| `npm run launch` | `deploy`, then `devvit publish` |
| `npm run login` | `devvit login` |

`dev`, `deploy`, `launch` and `login` need a Reddit developer account.

### Generate the bank

```
node tools/gen.ts [weeks] [seed]
```

The defaults are 16 weeks and seed 20261201. The script overwrites `src/shared/bank.ts`.

For each candidate puzzle, the generator turns each claim that is true at the intended solution into a bitmask over all 3^n vote sets. It keeps the puzzle only when exactly one vote set makes every claim true. It then re-checks the chosen puzzle with the plain `solutions()` from the engine and throws if the count is not one or the solution differs. All 112 puzzles in the current bank pass `solutions()` with exactly one result.

## License

BSD 3-Clause. The `LICENSE` file carries the copyright line "Copyright (c) 2025 Reddit Inc." `package.json` declares `BSD-3-Clause`.
