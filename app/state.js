// Hearth Ledger — state: seed data plus the household's own edits.
// Edits persist to localStorage; a fresh browser (the screenshot run) always
// renders the seed alone, so the site is never empty.

import { HOUSEHOLD, CATEGORIES, BILLS, GOALS, TRANSACTIONS } from './data.js';

const KEY = 'hearth-ledger-v1';

function clone(x) {
  return JSON.parse(JSON.stringify(x));
}

function loadOverrides() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveOverrides(o) {
  try {
    localStorage.setItem(KEY, JSON.stringify(o));
  } catch {
    // Storage full or blocked: the site still works in memory.
  }
}

// The working state. Overrides hold only what the household changed.
export const state = {
  month: HOUSEHOLD.month,
  categories: clone(CATEGORIES),
  bills: clone(BILLS),
  goals: clone(GOALS),
  transactions: clone(TRANSACTIONS),
  addedTransactions: [],
  _nextId: 1000,
};

export function resetState() {
  const o = loadOverrides();
  state.month = HOUSEHOLD.month;
  state.categories = clone(CATEGORIES);
  state.bills = clone(BILLS);
  state.goals = clone(GOALS);
  state.transactions = clone(TRANSACTIONS);
  state.addedTransactions = [];
  state.deletedIds = [];
  if (o) {
    if (Array.isArray(o.deletedIds)) state.deletedIds = o.deletedIds;
    if (Array.isArray(o.addedTransactions)) state.addedTransactions = o.addedTransactions;
    if (o.categories) {
      for (const c of o.categories) {
        const t = state.categories.find((x) => x.id === c.id);
        if (t) Object.assign(t, c);
        else state.categories.push(c);
      }
    }
    if (o.bills) for (const b of o.bills) {
      const t = state.bills.find((x) => x.id === b.id);
      if (t) Object.assign(t, b);
    }
    if (o.goals) for (const g of o.goals) {
      const t = state.goals.find((x) => x.id === g.id);
      if (t) Object.assign(t, g);
      else state.goals.push(g);
    }
  }
  state.transactions = state.transactions.concat(state.addedTransactions);
  state.transactions.forEach((t, i) => {
    if (!t.id) t.id = 's' + i;
  });
  if (state.deletedIds.length) {
    state.transactions = state.transactions.filter((t) => !state.deletedIds.includes(t.id));
  }
}

function persist() {
  saveOverrides({
    addedTransactions: state.addedTransactions,
    deletedIds: state.deletedIds || [],
    categories: state.categories,
    bills: state.bills,
    goals: state.goals,
  });
}

export function setMonth(id) {
  if (HOUSEHOLD.months.some((m) => m.id === id)) state.month = id;
}

export function monthLabel() {
  const m = HOUSEHOLD.months.find((x) => x.id === state.month);
  return m ? m.label : state.month;
}

export function monthTransactions() {
  return state.transactions
    .filter((t) => t.date.startsWith(state.month))
    .slice()
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

export function spentByCategory(month = state.month) {
  const sums = {};
  for (const c of state.categories) sums[c.id] = 0;
  for (const t of state.transactions) {
    if (t.date.startsWith(month) && t.category in sums) sums[t.category] += t.amount;
  }
  return sums;
}

export function monthTotals(month = state.month) {
  const spent = spentByCategory(month);
  const totalSpent = Object.values(spent).reduce((a, b) => a + b, 0);
  const totalBudgeted = state.categories.reduce((a, c) => a + c.budgeted, 0);
  const income = HOUSEHOLD.takeHome;
  return { spent, totalSpent, totalBudgeted, income, remaining: income - totalSpent };
}

export function split502030(month = state.month) {
  const spent = spentByCategory(month);
  const out = { needs: 0, wants: 0, savings: 0 };
  for (const c of state.categories) out[c.kind] += spent[c.id] || 0;
  return out;
}

export function addTransaction({ date, payee, category, amount }) {
  const t = { date, payee, category, amount: Math.round(Number(amount) || 0), id: 'u' + (state._nextId++) };
  if (!t.date || !t.payee || !(t.category in spentByCategory()) || t.amount <= 0) return null;
  state.addedTransactions.push(t);
  state.transactions.push(t);
  persist();
  return t;
}

export function deleteTransaction(id) {
  const i = state.transactions.findIndex((t) => t.id === id);
  if (i < 0) return false;
  state.transactions.splice(i, 1);
  const j = state.addedTransactions.findIndex((t) => t.id === id);
  if (j >= 0) state.addedTransactions.splice(j, 1);
  else {
    if (!state.deletedIds) state.deletedIds = [];
    state.deletedIds.push(id);
  }
  persist();
  return true;
}

export function setBudget(categoryId, amount) {
  const c = state.categories.find((x) => x.id === categoryId);
  if (!c) return false;
  const v = Math.max(0, Math.round(Number(amount) || 0));
  c.budgeted = v;
  persist();
  return true;
}

export function addCategory(name, budgeted) {
  const clean = String(name || '').trim().slice(0, 40);
  if (!clean) return null;
  const id = 'c' + Date.now().toString(36);
  const c = { id, name: clean, budgeted: Math.max(0, Math.round(Number(budgeted) || 0)), kind: 'wants' };
  state.categories.push(c);
  persist();
  return c;
}

export function toggleBill(id) {
  const b = state.bills.find((x) => x.id === id);
  if (!b) return false;
  b.paid = !b.paid;
  persist();
  return true;
}

export function contribute(goalId, amount) {
  const g = state.goals.find((x) => x.id === goalId);
  if (!g) return false;
  g.saved = Math.min(g.target, g.saved + amount);
  persist();
  return true;
}

export function addGoal(name, target, targetDate) {
  const clean = String(name || '').trim().slice(0, 40);
  const t = Math.max(1, Math.round(Number(target) || 0));
  if (!clean || !t) return null;
  const g = { id: 'g' + Date.now().toString(36), name: clean, saved: 0, target: t, targetDate: String(targetDate || '').slice(0, 20) || '—', note: 'A new goal, started this month.' };
  state.goals.push(g);
  persist();
  return g;
}

export function resetAll() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
  resetState();
}

resetState();
