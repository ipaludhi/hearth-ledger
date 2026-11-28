// Hearth Ledger — router, render loop and event wiring. Hash routes only;
// the site is static files, no network, no build step.
//
//   #/                Dashboard
//   #/budget          Budget planner
//   #/transactions    Ledger
//   #/bills           Bills & subscriptions
//   #/goals           Savings goals
//   #/reports         Monthly report
//   #/guide           How to budget
//
// window.__shotReady is false while a page renders and true once it is on
// screen, so a screenshot script knows when to capture.

import { state, setMonth, addTransaction, deleteTransaction, setBudget, addCategory, toggleBill, contribute, addGoal, resetAll } from './state.js';
import { dashboard, budgetPage, transactionsPage, billsPage, goalsPage, reportsPage, guidePage, notFound } from './views.js';

const app = document.getElementById('app');
const filter = { cat: '', q: '', sort: 'date-asc' };

function route() {
  const hash = location.hash || '#/';
  if (hash === '#/' || hash === '#') return 'dashboard';
  const m = hash.match(/^#\/(budget|transactions|bills|goals|reports|guide)/);
  return m ? m[1] : 'missing';
}

function render() {
  window.__shotReady = false;
  const r = route();
  let html;
  let title;
  if (r === 'dashboard') { html = dashboard(); title = 'Hearth Ledger — Household budget'; }
  else if (r === 'budget') { html = budgetPage(); title = 'Budget planner | Hearth Ledger'; }
  else if (r === 'transactions') { html = transactionsPage(filter); title = 'Transactions | Hearth Ledger'; }
  else if (r === 'bills') { html = billsPage(); title = 'Bills & subscriptions | Hearth Ledger'; }
  else if (r === 'goals') { html = goalsPage(); title = 'Savings goals | Hearth Ledger'; }
  else if (r === 'reports') { html = reportsPage(); title = 'Monthly report | Hearth Ledger'; }
  else if (r === 'guide') { html = guidePage(); title = 'How to budget | Hearth Ledger'; }
  else { html = notFound(); title = 'Not found | Hearth Ledger'; }
  document.title = title;
  app.innerHTML = html;
  // Highlight the current page in the nav.
  for (const a of document.querySelectorAll('nav a')) {
    const href = a.getAttribute('href');
    a.classList.toggle('current', href === '#/' ? r === 'dashboard' : href === '#/' + r);
  }
  wire();
  window.scrollTo(0, 0);
  window.__shotReady = true;
}

function wire() {
  // Month switcher (dashboard, budget, transactions, reports).
  for (const b of app.querySelectorAll('[data-month]')) {
    b.addEventListener('click', () => {
      setMonth(b.getAttribute('data-month'));
      render();
    });
  }
  // Quick add on the dashboard.
  const quick = document.getElementById('quick-add');
  if (quick) {
    quick.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(quick);
      const t = addTransaction({ date: fd.get('date'), payee: fd.get('payee'), category: fd.get('category'), amount: fd.get('amount') });
      const msg = document.getElementById('quick-add-msg');
      if (t && msg) { msg.textContent = 'Added — ' + t.payee + ' (' + t.amount + ' dollars).'; quick.reset(); }
      render();
    });
  }
  // Budget edits: save on change, re-render so totals move.
  for (const input of app.querySelectorAll('[data-budget]')) {
    input.addEventListener('change', () => {
      setBudget(input.getAttribute('data-budget'), input.value);
      render();
    });
  }
  // Add a category.
  const addCat = document.getElementById('add-category');
  if (addCat) {
    addCat.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(addCat);
      const c = addCategory(fd.get('name'), fd.get('budgeted'));
      const msg = document.getElementById('add-category-msg');
      if (msg) msg.textContent = c ? 'Added category: ' + c.name + '.' : 'Give the category a name.';
      render();
    });
  }
  // Transaction filters re-render live; search waits for input.
  const txFilter = document.getElementById('tx-filter');
  if (txFilter) {
    txFilter.addEventListener('change', (e) => {
      const fd = new FormData(txFilter);
      filter.cat = fd.get('cat') || '';
      filter.sort = fd.get('sort') || 'date-asc';
      render();
    });
    const q = txFilter.querySelector('input[name="q"]');
    if (q) {
      q.addEventListener('input', () => {
        filter.q = q.value;
        const pos = q.selectionStart;
        render();
        const next = document.querySelector('#tx-filter input[name="q"]');
        if (next) { next.focus(); next.setSelectionRange(pos, pos); }
      });
    }
  }
  // Add a transaction.
  const addTx = document.getElementById('add-tx');
  if (addTx) {
    addTx.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(addTx);
      const t = addTransaction({ date: fd.get('date'), payee: fd.get('payee'), category: fd.get('category'), amount: fd.get('amount') });
      const msg = document.getElementById('add-tx-msg');
      if (msg) msg.textContent = t ? 'Added — ' + t.payee + '.' : 'Check the date, payee and amount.';
      render();
    });
  }
  // Delete a transaction row.
  for (const b of app.querySelectorAll('[data-del]')) {
    b.addEventListener('click', () => {
      deleteTransaction(b.getAttribute('data-del'));
      render();
    });
  }
  // Bill paid toggles.
  for (const box of app.querySelectorAll('[data-bill]')) {
    box.addEventListener('change', () => {
      toggleBill(box.getAttribute('data-bill'));
      render();
    });
  }
  // Goal contributions.
  for (const b of app.querySelectorAll('[data-give]')) {
    b.addEventListener('click', () => {
      contribute(b.getAttribute('data-give'), Number(b.getAttribute('data-amount')));
      render();
    });
  }
  // Add a goal.
  const addG = document.getElementById('add-goal');
  if (addG) {
    addG.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(addG);
      const g = addGoal(fd.get('name'), fd.get('target'), fd.get('targetDate'));
      const msg = document.getElementById('add-goal-msg');
      if (msg) msg.textContent = g ? 'Added goal: ' + g.name + '.' : 'Give the goal a name and a target.';
      render();
    });
  }
}

// Reset demo data (footer link): clears localStorage edits, back to seed.
const resetLink = document.getElementById('reset-demo');
if (resetLink) {
  resetLink.addEventListener('click', (e) => {
    e.preventDefault();
    resetAll();
    render();
  });
}

window.addEventListener('hashchange', render);
render();
