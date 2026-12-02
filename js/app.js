// UI wiring for Sales Commission Calculator.
import { $, money, pct, num, kpis, table, rowEditor, onInput, readForm, store, ready } from './ui.js';
import { barChart } from './chart.js';
import { payouts } from './calc.js';

const saved = store('sales-commission-calculator');
const DEFAULTS = {
  tiers: [{ from: 0, rate: 4 }, { from: 80, rate: 6 }, { from: 100, rate: 8 }],
  reps: [
    { name: 'Tanya Brisbois', sales: 512750, clawback: 0, draw: 0 },
    { name: 'Kwame Asante', sales: 455300, clawback: 12400, draw: 0 },
    { name: 'Sophie Lalonde', sales: 310960, clawback: 0, draw: 10000 },
  ],
};

const data = saved.get(DEFAULTS);
const onChange = () => render();
const tiers = rowEditor($('#tiers'), {
  columns: [
    { key: 'from', label: 'From attainment (%)', type: 'number', min: 0 },
    { key: 'rate', label: 'Commission rate (%)', type: 'number', min: 0 },
  ],
  rows: data.tiers, blank: { from: 0, rate: 0 }, addLabel: '+ Add tier', onChange,
});
const reps = rowEditor($('#reps'), {
  columns: [
    { key: 'name', label: 'Rep', type: 'text', placeholder: 'e.g. Tanya Brisbois' },
    { key: 'sales', label: 'Sales ($)', type: 'number', min: 0 },
    { key: 'clawback', label: 'Clawback ($)', type: 'number', min: 0 },
    { key: 'draw', label: 'Draw ($)', type: 'number', min: 0 },
  ],
  rows: data.reps, blank: { name: '', sales: 0, clawback: 0, draw: 0 }, addLabel: '+ Add rep', onChange,
});

function render() {
  const f = readForm($('#inputs'));
  const lists = { tiers: tiers.get(), reps: reps.get() };
  saved.set(lists);
  const r = payouts({ quota: f.quota, mode: f.mode, recoverable: f.recoverable, ...lists });

  kpis($('#kpis'), [
    { label: 'Commission earned', value: money(r.commission, 0), tone: 'main' },
    { label: 'Paid this period', value: money(r.pay, 0), tone: 'good' },
    { label: 'Draw balance owed back', value: money(r.owed, 0), tone: r.owed > 0 ? 'warn' : '' },
    { label: 'Team attainment', value: pct(r.attainment, 1) },
  ]);

  const top = [...r.rows].sort((a, b) => b.pay - a.pay)[0];
  const owing = r.rows.filter((x) => x.owed > 0).length;
  const parts = [top
    ? `${top.name} is paid the most: ${money(top.pay)} at ${pct(top.attainment, 1)} of quota.`
    : 'Add a rep to see payouts.'];
  if (owing) parts.push(`${num(owing)} ${owing === 1 ? 'rep still owes' : 'reps still owe'} a draw balance.`);
  $('#verdict').textContent = parts.join(' ');

  table($('#table'), ['Rep', 'Net sales', 'Attainment', 'Commission', 'Effective rate', 'Draw', 'Paid', 'Draw owed'],
    r.rows.map((x) => [x.name, money(x.sales, 0), pct(x.attainment, 1), money(x.commission), pct(x.rate, 2),
      money(x.draw, 0), money(x.pay), money(x.owed)]),
    { num: [1, 2, 3, 4, 5, 6, 7] });

  barChart($('#chart'), {
    labels: r.rows.map((x) => x.name),
    series: [{ name: 'Commission', data: r.rows.map((x) => x.commission) }, { name: 'Paid', data: r.rows.map((x) => x.pay) }],
    y: (v) => money(v, 0),
  });
}

onInput($('#inputs'), render);
render(); ready();
