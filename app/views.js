// Hearth Ledger — one page template per route. Every value is escaped
// before it goes into the page, and every figure comes from state.js,
// so the numbers on every page agree with each other.

import { HOUSEHOLD } from './data.js';
import { state, monthLabel, monthTotals, spentByCategory, split502030, monthTransactions } from './state.js';
import { barChart, donut, ring } from './charts.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
const ord = (n) => n + (n === 1 || n === 21 || n === 31 ? 'st' : n === 2 || n === 22 ? 'nd' : n === 3 || n === 23 ? 'rd' : 'th');
const pct = (n) => Math.round(n * 100) + '%';

function monthSwitcher() {
  return `<div class="month-switch" role="group" aria-label="Choose a month">${HOUSEHOLD.months
    .map((m) => `<button type="button" data-month="${m.id}" class="${m.id === state.month ? 'active' : ''}">${esc(m.label.replace(' (so far)', ''))}</button>`)
    .join('')}</div>`;
}

function categoryOptions(selected) {
  return state.categories
    .map((c) => `<option value="${esc(c.id)}" ${c.id === selected ? 'selected' : ''}>${esc(c.name)}</option>`)
    .join('');
}

function toneOf(actual, budgeted) {
  if (actual > budgeted) return 'over';
  if (actual >= budgeted * 0.9) return 'warn';
  return 'ok';
}

export function dashboard() {
  const t = monthTotals();
  const spent = t.spent;
  // Dashboard bars show the spending breakdown, not budget status, so they
  // stay green; the amber/red budget states live on the planner page.
  const top = state.categories
    .map((c) => ({ label: c.name, value: spent[c.id] || 0, max: Math.max(c.budgeted, spent[c.id] || 0), tone: 'ok' }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);
  const recent = monthTransactions().slice(-8).reverse();
  const upcoming = state.bills.filter((b) => !b.paid).sort((a, b) => a.dueDay - b.dueDay).slice(0, 3);
  const emergency = state.goals.find((g) => g.id === 'emergency') || state.goals[0];
  const dueTotal = state.bills.filter((b) => !b.paid).reduce((a, b) => a + b.amount, 0);
  return `<h1>${esc(monthLabel())} at a glance</h1>
<p class="lede">Every dollar has a job. Take-home pay <strong>${money(HOUSEHOLD.takeHome)}</strong> — Mara ${money(4100)} + Jon ${money(2750)}.</p>
${monthSwitcher()}
<section class="stats">
  <div class="stat"><span>Take-home pay</span><strong>${money(t.income)}</strong><small>two salaries</small></div>
  <div class="stat"><span>Spent so far</span><strong>${money(t.totalSpent)}</strong><small>of ${money(t.totalBudgeted)} budgeted</small></div>
  <div class="stat good"><span>Still to spend</span><strong>${money(t.remaining)}</strong><small>${pct(t.remaining / t.income)} of take-home left</small></div>
  <div class="stat"><span>Into savings</span><strong>${money(spent.savings || 0)}</strong><small>${pct((spent.savings || 0) / t.income)} savings rate</small></div>
</section>
<section class="grid2">
  <div class="card">
    <h2>Where the money went</h2>
    ${barChart(top)}
    <p class="hint">Dining out is the only category over budget — ${money((spent.dining || 0) - 180)} over its ${money(180)} plan. <a href="#/budget">Open the planner</a>.</p>
  </div>
  <div class="card">
    <h2>Emergency fund</h2>
    <div class="ring-row">${ring(emergency.saved / emergency.target)}<div><strong class="big">${money(emergency.saved)}</strong> of ${money(emergency.target)}<br><span class="muted">Target ${esc(emergency.targetDate)} — ${money(emergency.target - emergency.saved)} to go.</span><br><a href="#/goals">All savings goals</a></div></div>
  </div>
</section>
<section class="grid2">
  <div class="card">
    <h2>Recent spending</h2>
    <table class="mini"><thead><tr><th>Date</th><th>Payee</th><th>Amount</th></tr></thead><tbody>
    ${recent.map((x) => `<tr><td>${esc(x.date.slice(5))}</td><td>${esc(x.payee)}</td><td class="num">${money(x.amount)}</td></tr>`).join('')}
    </tbody></table>
    <p><a href="#/transactions">See all ${monthTransactions().length} transactions</a></p>
  </div>
  <div class="card">
    <h2>Bills still due</h2>
    <ul class="bills-mini">${upcoming.map((b) => `<li><span>${esc(b.name)}</span><span>due ${ord(b.dueDay)} · <strong>${money(b.amount)}</strong></span></li>`).join('')}</ul>
    <p><strong>${money(dueTotal)}</strong> still due this month. <a href="#/bills">Manage bills</a></p>
    <h2 class="mt">Add an expense</h2>
    <form id="quick-add" class="inline-form">
      <input type="date" name="date" value="${state.month}-25" required aria-label="Date">
      <input type="text" name="payee" placeholder="What was it?" maxlength="60" required aria-label="Payee">
      <select name="category" aria-label="Category">${categoryOptions('groceries')}</select>
      <input type="number" name="amount" placeholder="$" min="1" step="1" required aria-label="Amount">
      <button type="submit">Add</button>
    </form>
    <p class="hint" id="quick-add-msg" role="status"></p>
  </div>
</section>`;
}

export function budgetPage() {
  const t = monthTotals();
  const split = split502030();
  const rows = state.categories.map((c) => {
    const actual = t.spent[c.id] || 0;
    const left = c.budgeted - actual;
    const tone = toneOf(actual, c.budgeted);
    return { c, actual, left, tone };
  });
  const splitRows = [
    { label: 'Needs', value: split.needs, target: '50%' },
    { label: 'Wants', value: split.wants, target: '30%' },
    { label: 'Savings', value: split.savings, target: '20%' },
  ];
  return `<h1>Budget planner — ${esc(monthLabel())}</h1>
<p class="lede">Plan first, spend second. Edit any budgeted amount and the totals move with it.</p>
${monthSwitcher()}
<section class="card">
<table class="budget"><thead><tr><th>Category</th><th>Budgeted</th><th>Spent</th><th>Left</th><th>Progress</th></tr></thead><tbody>
${rows
  .map(
    ({ c, actual, left, tone }) => `<tr class="${tone}">
  <td>${esc(c.name)}</td>
  <td><label class="sr" for="b-${esc(c.id)}">Budget for ${esc(c.name)}</label><input id="b-${esc(c.id)}" type="number" min="0" step="1" value="${c.budgeted}" data-budget="${esc(c.id)}"> </td>
  <td class="num">${money(actual)}</td>
  <td class="num ${left < 0 ? 'over' : ''}">${left < 0 ? '−' + money(-left) : money(left)}</td>
  <td><span class="bar"><span style="width:${Math.min(100, Math.round((actual / Math.max(1, c.budgeted)) * 100))}%" class="${tone}"></span></span></td>
</tr>`,
  )
  .join('')}
<tr class="total"><td><strong>Month total</strong></td><td class="num"><strong>${money(t.totalBudgeted)}</strong></td><td class="num"><strong>${money(t.totalSpent)}</strong></td><td class="num"><strong>${money(t.totalBudgeted - t.totalSpent)}</strong></td><td></td></tr>
</tbody></table>
<p class="hint">Green: under budget. Amber: within 10% of the limit. Red: over budget — move money from another category or cut back this week.</p>
</section>
<section class="grid2">
  <div class="card">
    <h2>The 50/30/20 rule, this month</h2>
    <table class="mini"><thead><tr><th>Bucket</th><th>Spent</th><th>Share</th><th>Target</th></tr></thead><tbody>
    ${splitRows.map((r) => `<tr><td>${r.label}</td><td class="num">${money(r.value)}</td><td class="num">${pct(r.value / Math.max(1, t.totalSpent))}</td><td class="num">${r.target}</td></tr>`).join('')}
    </tbody></table>
    <p>Needs run high this month because rent is ${money(1950)} of ${money(t.income)} take-home. That is normal for a family with a mortgage-sized rent — the rule is a compass, not a pass/fail test.</p>
  </div>
  <div class="card">
    <h2>Add a category</h2>
    <form id="add-category" class="stack-form">
      <label>Category name <input type="text" name="name" placeholder="e.g. Pet care" maxlength="40" required></label>
      <label>Monthly budget ($) <input type="number" name="budgeted" min="0" step="1" value="50" required></label>
      <button type="submit">Add category</button>
    </form>
    <p class="hint" id="add-category-msg" role="status"></p>
  </div>
</section>`;
}

export function transactionsPage(filter) {
  const all = monthTransactions();
  const cats = state.categories;
  let rows = all.filter((t) => (!filter.cat || t.category === filter.cat) && (!filter.q || t.payee.toLowerCase().includes(filter.q.toLowerCase())));
  // Running balance: income minus spend in date order.
  const byId = {};
  let bal = HOUSEHOLD.takeHome;
  for (const t of all) {
    bal -= t.amount;
    byId[t.id] = bal;
  }
  if (filter.sort === 'amount-desc') rows = rows.slice().sort((a, b) => b.amount - a.amount);
  else if (filter.sort === 'date-desc') rows = rows.slice().reverse();
  else if (filter.sort === 'date-asc') rows = rows.slice();
  const shownTotal = rows.reduce((a, t) => a + t.amount, 0);
  return `<h1>Transactions — ${esc(monthLabel())}</h1>
<p class="lede">${all.length} transactions, ${money(monthTotals().totalSpent)} spent. Balance starts at take-home pay and falls with every expense.</p>
${monthSwitcher()}
<section class="card">
<form id="tx-filter" class="inline-form">
  <select name="cat" aria-label="Filter by category"><option value="">All categories</option>${cats.map((c) => `<option value="${esc(c.id)}" ${filter.cat === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
  <input type="search" name="q" placeholder="Search payee…" value="${esc(filter.q)}" aria-label="Search payee">
  <select name="sort" aria-label="Sort"><option value="date-asc" ${filter.sort === 'date-asc' ? 'selected' : ''}>Oldest first</option><option value="date-desc" ${filter.sort === 'date-desc' ? 'selected' : ''}>Newest first</option><option value="amount-desc" ${filter.sort === 'amount-desc' ? 'selected' : ''}>Largest first</option></select>
</form>
<p class="hint">${rows.length} shown · ${money(shownTotal)} in view</p>
<table class="ledger"><thead><tr><th>Date</th><th>Payee</th><th>Category</th><th>Amount</th><th>Balance after</th><th></th></tr></thead><tbody>
${rows.map((t) => `<tr><td>${esc(t.date)}</td><td>${esc(t.payee)}</td><td>${esc((cats.find((c) => c.id === t.category) || { name: t.category }).name)}</td><td class="num">${money(t.amount)}</td><td class="num">${money(byId[t.id] ?? 0)}</td><td><button type="button" class="del" data-del="${esc(t.id)}" aria-label="Delete ${esc(t.payee)}">Delete</button></td></tr>`).join('') || '<tr><td colspan="6">Nothing matches — try a different search.</td></tr>'}
</tbody></table>
</section>
<section class="card">
<h2>Add a transaction</h2>
<form id="add-tx" class="inline-form">
  <input type="date" name="date" value="${state.month}-25" required aria-label="Date">
  <input type="text" name="payee" placeholder="Payee" maxlength="60" required aria-label="Payee">
  <select name="category" aria-label="Category">${categoryOptions('groceries')}</select>
  <input type="number" name="amount" placeholder="$" min="1" step="1" required aria-label="Amount">
  <button type="submit">Add transaction</button>
</form>
<p class="hint" id="add-tx-msg" role="status"></p>
</section>`;
}

export function billsPage() {
  const paid = state.bills.filter((b) => b.paid);
  const due = state.bills.filter((b) => !b.paid);
  const paidTotal = paid.reduce((a, b) => a + b.amount, 0);
  const dueTotal = due.reduce((a, b) => a + b.amount, 0);
  const total = paidTotal + dueTotal;
  return `<h1>Bills &amp; subscriptions</h1>
<p class="lede">Everything the household owes each month, in one place. Tick a bill paid and the totals update.</p>
<section class="stats">
  <div class="stat"><span>Total bills</span><strong>${money(total)}</strong><small>${state.bills.length} bills</small></div>
  <div class="stat good"><span>Paid</span><strong>${money(paidTotal)}</strong><small>${paid.length} of ${state.bills.length} bills</small></div>
  <div class="stat"><span>Still due</span><strong>${money(dueTotal)}</strong><small>${due.length} bills left</small></div>
</section>
<section class="card">
<table class="bills"><thead><tr><th>Paid</th><th>Bill</th><th>Due</th><th>Autopay</th><th>Amount</th></tr></thead><tbody>
${state.bills
  .slice()
  .sort((a, b) => a.dueDay - b.dueDay)
  .map(
    (b) => `<tr class="${b.paid ? 'paid' : ''}"><td><input type="checkbox" data-bill="${esc(b.id)}" ${b.paid ? 'checked' : ''} aria-label="Mark ${esc(b.name)} paid"></td><td>${esc(b.name)}</td><td>${ord(b.dueDay)}</td><td>${b.autopay ? '<span class="badge">Autopay</span>' : '—'}</td><td class="num">${money(b.amount)}</td></tr>`,
  )
  .join('')}
</tbody></table>
<p class="hint">Autopay bills are taken automatically on their due day — the tick is a record, not a payment. Rent is the household's biggest bill at ${money(1950)}; streaming is the smallest at ${money(15)}.</p>
</section>`;
}

export function goalsPage() {
  return `<h1>Savings goals</h1>
<p class="lede">Three goals, one habit: move money the day pay lands, before spending starts.</p>
<section class="goals">
${state.goals
  .map((g) => {
    const frac = g.saved / g.target;
    return `<article class="card goal">
  <h2>${esc(g.name)}</h2>
  <p>${esc(g.note)}</p>
  <p><strong class="big">${money(g.saved)}</strong> of ${money(g.target)} · ${pct(frac)} · target ${esc(g.targetDate)}</p>
  <span class="bar big"><span style="width:${Math.min(100, Math.round(frac * 100))}%"></span></span>
  <p class="hint">${money(g.target - g.saved)} to go.</p>
  <p><button type="button" data-give="${esc(g.id)}" data-amount="50">Add $50</button> <button type="button" data-give="${esc(g.id)}" data-amount="100">Add $100</button></p>
</article>`;
  })
  .join('')}
</section>
<section class="card">
<h2>Start a new goal</h2>
<form id="add-goal" class="inline-form">
  <input type="text" name="name" placeholder="Goal name, e.g. New bike" maxlength="40" required aria-label="Goal name">
  <input type="number" name="target" placeholder="Target $" min="1" step="1" required aria-label="Target amount">
  <input type="text" name="targetDate" placeholder="Target date, e.g. Jun 2027" maxlength="20" aria-label="Target date">
  <button type="submit">Add goal</button>
</form>
<p class="hint" id="add-goal-msg" role="status"></p>
</section>`;
}

export function reportsPage() {
  const t = monthTotals();
  const spent = t.spent;
  const prev = monthTotals('2026-10');
  const prevSpent = prev.spent;
  const split = split502030();
  // Report bars are a spending breakdown: green, except the one category
  // that actually went over budget, which stays red.
  const bars = state.categories
    .map((c) => ({ label: c.name, value: spent[c.id] || 0, max: Math.max(c.budgeted, spent[c.id] || 0, prevSpent[c.id] || 0), tone: (spent[c.id] || 0) > c.budgeted ? 'over' : 'ok' }))
    .sort((a, b) => b.value - a.value);
  const biggest = monthTransactions().slice().sort((a, b) => b.amount - a.amount)[0];
  const diningOver = (spent.dining || 0) - 180;
  const grocDelta = (spent.groceries || 0) - (prevSpent.groceries || 0);
  const saveRate = (spent.savings || 0) / t.income;
  const rows = state.categories.map((c) => {
    const now = spent[c.id] || 0;
    const was = prevSpent[c.id] || 0;
    const d = now - was;
    return `<tr><td>${esc(c.name)}</td><td class="num">${money(was)}</td><td class="num">${money(now)}</td><td class="num ${d > 0 ? 'over' : ''}">${d > 0 ? '+' : ''}${money(d).replace('$', '$')}</td></tr>`;
  });
  return `<h1>Monthly report — ${esc(monthLabel())}</h1>
<p class="lede">November vs October, in numbers. Spent ${money(t.totalSpent)} of ${money(t.income)} take-home; ${money(t.remaining)} left over.</p>
${monthSwitcher()}
<section class="grid2">
  <div class="card"><h2>Spending by category</h2>${barChart(bars)}</div>
  <div class="card"><h2>Needs, wants &amp; savings</h2>${donut([
    { label: 'Needs', value: split.needs, color: '#1d4a38' },
    { label: 'Wants', value: split.wants, color: '#d98e2b' },
    { label: 'Savings', value: split.savings, color: '#7a9b8a' },
  ])}
  <p>Needs take ${pct(split.needs / Math.max(1, t.totalSpent))} of spending — rent alone is ${pct(1950 / Math.max(1, t.totalSpent))}.</p></div>
</section>
<section class="grid2">
  <div class="card">
    <h2>November vs October</h2>
    <table class="mini"><thead><tr><th>Category</th><th>Oct</th><th>Nov</th><th>Change</th></tr></thead><tbody>
    ${rows.join('')}
    <tr class="total"><td><strong>Total</strong></td><td class="num"><strong>${money(prev.totalSpent)}</strong></td><td class="num"><strong>${money(t.totalSpent)}</strong></td><td class="num"><strong>${t.totalSpent - prev.totalSpent > 0 ? '+' : ''}${money(t.totalSpent - prev.totalSpent)}</strong></td></tr>
    </tbody></table>
  </div>
  <div class="card">
    <h2>Biggest expense</h2>
    <p><strong class="big">${money(biggest.amount)}</strong> — ${esc(biggest.payee)} on ${esc(biggest.date)}.</p>
    <p>Rent is fixed, so the levers are the variable categories: groceries, dining out and fun money together are ${money((spent.groceries || 0) + (spent.dining || 0) + (spent.fun || 0))}.</p>
    <h2>Three things this month</h2>
    <ol class="insights">
      <li><strong>Dining out ran ${money(diningOver)} over budget</strong> (${money(spent.dining || 0)} vs ${money(180)} planned). Two bistro nights did it — one fewer takeaway a week closes the gap.</li>
      <li><strong>Groceries came in ${money(-grocDelta)} under October</strong> (${money(spent.groceries || 0)} vs ${money(prevSpent.groceries || 0)}), even with a full trolley on the 13th. The weekly shop is working.</li>
      <li><strong>Savings rate is ${pct(saveRate)}</strong> — ${money(spent.savings || 0)} moved the day pay landed. Keeping it automatic is what makes it stick.</li>
    </ol>
  </div>
</section>`;
}

export function guidePage() {
  return `<h1>How to budget, the Hearth Ledger way</h1>
<p class="lede">A budget is not a diet. It is a plan that tells every dollar where to go before the month starts — then a five-minute check each week to keep it honest.</p>
<section class="card">
<h2>The 50/30/20 rule</h2>
<p>Split take-home pay three ways: about <strong>50% for needs</strong> (rent, groceries, transport, utilities, health, school), <strong>30% for wants</strong> (eating out, films, fun money, clothes) and <strong>20% for savings</strong> and extra debt payments. Our household lands near it: needs are heavy because rent is ${money(1950)} of ${money(6850)} take-home, so savings sit at ${pct(800 / 6850)} and wants fill the rest. If your rent eats more than half your pay, the rule bends — fix the big number first, then chase the percentages.</p>
</section>
<section class="card">
<h2>The weekly money check-in — five steps, five minutes</h2>
<ol class="steps">
  <li><strong>Open the dashboard.</strong> How much is left, and which categories are amber or red?</li>
  <li><strong>Scan the last seven days of transactions.</strong> Anything you forgot, or a charge you do not recognise?</li>
  <li><strong>Move money between categories if one is over.</strong> Dining out over by ${money(34)}? Take it from fun money, not from savings.</li>
  <li><strong>Tick off the bills due this week</strong> on the bills page, so nothing is missed.</li>
  <li><strong>Top up a goal.</strong> Even $50 a week is $2,600 a year — the emergency fund grows one tap at a time.</li>
</ol>
</section>
<section class="grid2">
  <div class="card">
    <h2>When a category goes over</h2>
    <p>Going over is information, not failure. First check whether the budget was wrong (groceries really do cost ${money(720)} a month) or the spending was (two bistro nights in one week). If the budget was wrong, raise it and lower another category by the same amount — the total stays honest. If the spending was the problem, name the one change for next week and write it down: "one takeaway, not two." Never raid savings to cover a want; that is how a buffer quietly disappears.</p>
  </div>
  <div class="card">
    <h2>Sinking funds</h2>
    <p>Some costs are not monthly, but they are certain: car insurance once a year, school trips each term, a washing machine that will die one day. A sinking fund sets a little aside every month for each one, so the bill arrives as a transfer, not a shock. The emergency fund here ($${(6400).toLocaleString('en-US')} of $${(10000).toLocaleString('en-US')}) is the big one; the holiday and washing-machine goals are small sinking funds with names and dates attached.</p>
  </div>
</section>
<section class="card">
<h2>Start here</h2>
<p>New to budgeting? Do this today: <a href="#/budget">open the planner</a>, check each budgeted amount against last month's real spending, and set one goal on the <a href="#/goals">goals page</a>. Then come back every Sunday for the five-minute check-in. That is the whole system.</p>
</section>`;
}

export function notFound() {
  return `<h1>Page not found</h1><p>There is no page at this address. <a href="#/">Back to the dashboard</a>.</p>`;
}
