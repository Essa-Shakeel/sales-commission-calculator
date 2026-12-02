// Pure math for Sales Commission Calculator. No DOM: unit-tested in Node.
// Tier thresholds are attainment percents (100 = quota) and rates are percents; both become fractions here.

const num0 = (x) => Math.max(0, Number(x) || 0);

/** Sorted tiers as fractions: [{from, rate}]. An accelerator is just a tier with from = 100. */
function cleanTiers(tiers) {
  return tiers
    .map((t) => ({ from: num0(t.from) / 100, rate: num0(t.rate) / 100 }))
    .sort((a, b) => a.from - b.from);
}

/**
 * Commission on net sales.
 * marginal: each slice of sales earns the rate of the tier it falls in.
 * retroactive: every dollar earns the rate of the highest tier reached, once the threshold is hit.
 */
export function commission(sales, quota, tiers, mode = 'marginal') {
  const ts = cleanTiers(tiers || []);
  const q = num0(quota);
  const s = num0(sales);
  if (!(q > 0) || !ts.length || s <= 0) return 0;
  if (mode === 'retroactive') {
    const hit = ts.filter((t) => s / q >= t.from).pop();
    return hit ? s * hit.rate : 0;
  }
  let total = 0;
  ts.forEach((t, i) => {
    const lo = t.from * q;
    const hi = i + 1 < ts.length ? ts[i + 1].from * q : Infinity;
    const slice = Math.min(s, hi) - lo;
    if (slice > 0) total += slice * t.rate;
  });
  return total;
}

/**
 * What the rep is paid after the draw.
 * recoverable: the draw is an advance. Any shortfall is owed back (draw balance) and comes off future commission.
 * guaranteed (non-recoverable): the draw is a floor and is never clawed back.
 */
export function afterDraw(comm, draw, recoverable = true) {
  const d = num0(draw);
  if (recoverable) {
    const net = comm - d;
    return { pay: Math.max(0, net), owed: Math.max(0, -net) };
  }
  return { pay: Math.max(comm, d), owed: 0 };
}

/**
 * Plan-wide payout.
 * @param reps [{name, sales, clawback, draw}] clawback = sales reversed (cancelled deals)
 */
export function payouts({ quota = 0, tiers = [], mode = 'marginal', recoverable = true, reps = [] } = {}) {
  const q = num0(quota);
  const rows = reps.filter((r) => String(r.name ?? '').trim()).map((r) => {
    const net = Math.max(0, num0(r.sales) - num0(r.clawback));
    const comm = commission(net, q, tiers, mode);
    const { pay, owed } = afterDraw(comm, r.draw, recoverable);
    return {
      name: String(r.name).trim(),
      sales: net,
      attainment: q > 0 ? net / q : null,
      commission: comm,
      rate: net > 0 ? comm / net : null,
      draw: num0(r.draw),
      pay,
      owed,
    };
  });
  const total = (k) => rows.reduce((s, r) => s + r[k], 0);
  return {
    rows,
    sales: total('sales'),
    commission: total('commission'),
    pay: total('pay'),
    owed: total('owed'),
    attainment: q > 0 && rows.length ? total('sales') / (q * rows.length) : null,
  };
}
