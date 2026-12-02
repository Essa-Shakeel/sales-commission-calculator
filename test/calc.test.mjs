import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commission, afterDraw, payouts } from '../js/calc.js';

const near = (a, b, tol = 0.005) => assert.ok(Math.abs(a - b) <= tol, `expected ${b}, got ${a}`);
const TIERS = [{ from: 0, rate: 5 }, { from: 100, rate: 8 }];

test('marginal: 100000 quota at 5%, the 50000 above quota at 8%: 5000 + 4000 = 9000', () => {
  near(commission(150000, 100000, TIERS, 'marginal'), 9000);
});

test('retroactive: 150% attainment pays 8% on all 150000 = 12000', () => {
  near(commission(150000, 100000, TIERS, 'retroactive'), 12000);
});

test('effective rate is 6% marginal and 8% retroactive on 150000', () => {
  const m = payouts({ quota: 100000, tiers: TIERS, reps: [{ name: 'A', sales: 150000 }] });
  near(m.rows[0].rate, 0.06, 1e-9);
  const r = payouts({ quota: 100000, tiers: TIERS, mode: 'retroactive', reps: [{ name: 'A', sales: 150000 }] });
  near(r.rows[0].rate, 0.08, 1e-9);
});

test('exactly 100% attainment: retroactive uses the 8% tier, marginal pays 5000 only', () => {
  near(commission(100000, 100000, TIERS, 'retroactive'), 8000);
  near(commission(100000, 100000, TIERS, 'marginal'), 5000);
});

test('three tiers on 512750 with 480000 quota: 384000 x 4% + 96000 x 6% + 32750 x 8% = 23740', () => {
  const tiers = [{ from: 0, rate: 4 }, { from: 80, rate: 6 }, { from: 100, rate: 8 }];
  near(commission(512750, 480000, tiers, 'marginal'), 23740);
});

test('recoverable draw: 9000 commission against a 10000 draw pays 0 and owes 1000 back', () => {
  const a = afterDraw(9000, 10000, true);
  near(a.pay, 0);
  near(a.owed, 1000);
  const b = afterDraw(9000, 5000, true);
  near(b.pay, 4000);
  near(b.owed, 0);
});

test('guaranteed draw is a floor: 3000 commission with 4000 draw pays 4000, nothing owed', () => {
  const a = afterDraw(3000, 4000, false);
  near(a.pay, 4000);
  near(a.owed, 0);
  near(afterDraw(9000, 4000, false).pay, 9000);
});

test('clawbacks reverse sales first: 120000 less 20000 clawed back is 100000 at 100%', () => {
  const r = payouts({ quota: 100000, tiers: TIERS, reps: [{ name: 'B', sales: 120000, clawback: 20000 }] });
  near(r.rows[0].sales, 100000);
  near(r.rows[0].commission, 5000);
  near(r.rows[0].attainment, 1, 1e-9);
});

test('no reps and zero quota give zero totals, never NaN', () => {
  const r = payouts({ quota: 100000, tiers: TIERS, reps: [] });
  assert.equal(r.rows.length, 0);
  assert.equal(r.pay, 0);
  assert.equal(r.attainment, null);
  assert.equal(commission(50000, 0, TIERS), 0);
});
