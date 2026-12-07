// Every shipped puzzle must have exactly one solution, and the stored solution must be it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
// Node runs this file with type stripping, which needs .ts extensions on relative imports.
// The server tsconfig rejects those in static imports, so the modules load dynamically
// and take their types from the extensionless paths.
type BankModule = typeof import('../shared/bank');
type EngineModule = typeof import('../shared/engine');
const bankPath: string = '../shared/bank.ts';
const enginePath: string = '../shared/engine.ts';
const bankModule: BankModule = await import(bankPath);
const engineModule: EngineModule = await import(enginePath);
const { BANK } = bankModule;
const { isSolved, solutions } = engineModule;

await test('every puzzle in the bank has exactly one solution', () => {
  let total = 0;
  let unique = 0;
  let slowest = { label: '', ms: 0 };
  const start = performance.now();
  for (const [day, puzzles] of Object.entries(BANK)) {
    puzzles.forEach((p, i) => {
      const label = `${day}[${i}] "${p.title}"`;
      const t0 = performance.now();
      const found = solutions(p.comments);
      const ms = performance.now() - t0;
      if (ms > slowest.ms) slowest = { label, ms };
      total += 1;
      assert.equal(found.length, 1, `${label} has ${found.length} solutions`);
      assert.deepEqual(
        found[0],
        p.solution,
        `${label} stored solution differs`
      );
      assert.ok(isSolved(p.comments, p.solution), `${label} is not solved`);
      unique += 1;
    });
  }
  assert.ok(total > 0, 'the bank is empty');
  const secs = ((performance.now() - start) / 1000).toFixed(2);
  console.log(`${unique} of ${total} unique`);
  console.log(
    `solver time ${secs}s total, slowest ${slowest.ms.toFixed(0)}ms (${slowest.label})`
  );
});
