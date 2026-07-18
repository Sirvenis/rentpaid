const STORAGE_KEY = 'rentpaid-state-v1';

const el = (id) => document.getElementById(id);
const money = new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD' });
const monthTitle = new Intl.DateTimeFormat('en-AU', { month: 'long', year: 'numeric', timeZone: 'UTC' });

let deferredInstallPrompt = null;
let state = loadState();
let shownMonth = state.paidUntil ? calculator.parseDate(state.paidUntil) : new Date();

function todayString() {
  return calculator.toDateString(new Date());
}

function loadState() {
  const defaults = {
    rentAmount: '',
    rentPeriod: 'weekly',
    rentDueDate: '',
    paidUntil: '',
    payments: [],
  };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return { ...defaults, ...saved, payments: Array.isArray(saved.payments) ? saved.payments : [] };
  } catch {
    return defaults;
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function setStatus(node, text) {
  node.textContent = text;
  node.hidden = !text;
}

function hydrateForm() {
  el('rentAmount').value = state.rentAmount || '';
  el('rentPeriod').value = state.rentPeriod || 'weekly';
  el('rentDueDate').value = state.rentDueDate || todayString();
  el('paidUntil').value = state.paidUntil || todayString();
  el('paymentDate').value = todayString();
}

function renderHero() {
  if (!state.paidUntil) {
    el('paidUntilHeadline').textContent = 'Set your rent details';
    el('paidUntilSubtext').textContent = 'Green days are covered. Red days still need rent paid.';
    el('cycleText').textContent = 'Not set yet';
    el('nextDueText').textContent = 'Not set yet';
    return;
  }

  const status = calculator.rentStatus({
    today: todayString(),
    paidUntil: state.paidUntil,
    rentAmount: state.rentAmount,
    rentPeriod: state.rentPeriod,
    rentDueDate: state.rentDueDate,
  });
  el('paidUntilHeadline').textContent = `Paid until ${calculator.formatDateLong(state.paidUntil)}`;
  el('paidUntilSubtext').textContent = status.approxCatchUpAmount > 0
    ? `${status.message} Approx catch-up: ${money.format(status.approxCatchUpAmount)}.`
    : status.message;
  el('cycleText').textContent = state.rentDueDate
    ? calculator.cycleLabel({ rentDueDate: state.rentDueDate, rentPeriod: state.rentPeriod })
    : 'Due date not set';
  el('nextDueText').textContent = status.nextDueDate ? calculator.formatDateLong(status.nextDueDate) : 'Not set yet';
}

function renderCalendar() {
  const year = shownMonth.getFullYear();
  const month = shownMonth.getMonth() + 1;
  el('calendarTitle').textContent = monthTitle.format(new Date(Date.UTC(year, month - 1, 1)));
  const cells = calculator.calendarMonth({ year, month, paidUntil: state.paidUntil });
  const today = todayString();
  el('calendarGrid').innerHTML = cells.map((cell) => {
    const classes = ['day', cell.status];
    if (cell.date === today) classes.push('today');
    const label = cell.date ? `${cell.date}: ${cell.status}` : '';
    return `<div class="${classes.join(' ')}" aria-label="${label}">${cell.day || ''}</div>`;
  }).join('');
}

function renderHistory() {
  if (!state.payments.length) {
    el('historyList').innerHTML = '<p class="muted">No payments saved yet.</p>';
    return;
  }

  el('historyList').innerHTML = state.payments
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((payment) => `
      <div class="history-item">
        <strong>${money.format(Number(payment.amount))} paid on ${calculator.formatDateLong(payment.paymentDate)}</strong>
        <small>${payment.daysAdded} day${payment.daysAdded === 1 ? '' : 's'} added — paid until ${calculator.formatDateLong(payment.newPaidUntil)}</small>
      </div>
    `).join('');
}

function render() {
  renderHero();
  renderCalendar();
  renderHistory();
}

function saveSettings() {
  state.rentAmount = el('rentAmount').value;
  state.rentPeriod = el('rentPeriod').value;
  state.rentDueDate = el('rentDueDate').value;
  state.paidUntil = el('paidUntil').value;
  saveState();
  shownMonth = calculator.parseDate(state.paidUntil || todayString());
  const cycle = state.rentDueDate ? calculator.cycleLabel({ rentDueDate: state.rentDueDate, rentPeriod: state.rentPeriod }) : 'No due date set';
  setStatus(el('settingsStatus'), `Saved. Rent is ${money.format(Number(state.rentAmount || 0))} ${state.rentPeriod}. ${cycle}. Paid until ${state.paidUntil ? calculator.formatDateLong(state.paidUntil) : 'not set'}.`);
  render();
}

function addRentPayment() {
  const amount = Number(el('paymentAmount').value);
  const rentAmount = Number(el('rentAmount').value || state.rentAmount);
  const rentPeriod = el('rentPeriod').value || state.rentPeriod;
  const paymentDate = el('paymentDate').value || todayString();
  const rentDueDate = el('rentDueDate').value || state.rentDueDate || paymentDate;

  if (!amount || amount <= 0) {
    setStatus(el('paymentStatus'), 'Enter a payment amount first.');
    return;
  }
  if (!rentAmount || rentAmount <= 0) {
    setStatus(el('paymentStatus'), 'Enter the rent amount first.');
    return;
  }

  state.rentAmount = String(rentAmount);
  state.rentPeriod = rentPeriod;
  state.rentDueDate = rentDueDate;
  state.paidUntil = el('paidUntil').value || state.paidUntil || paymentDate;

  const result = calculator.addPayment({
    currentPaidUntil: state.paidUntil,
    paymentDate,
    amount,
    rentAmount,
    rentPeriod,
  });

  state.paidUntil = result.newPaidUntil;
  state.payments.push({
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    createdAt: new Date().toISOString(),
    paymentDate,
    amount,
    rentAmount,
    rentPeriod,
    rentDueDate,
    daysAdded: result.daysAdded,
    previousPaidUntil: result.previousPaidUntil,
    newPaidUntil: result.newPaidUntil,
  });

  el('paidUntil').value = state.paidUntil;
  el('rentDueDate').value = state.rentDueDate;
  el('paymentAmount').value = '';
  saveState();
  shownMonth = calculator.parseDate(state.paidUntil);
  setStatus(el('paymentStatus'), result.summary);
  render();
}

async function copySummary() {
  const status = state.paidUntil ? calculator.rentStatus({
    today: todayString(),
    paidUntil: state.paidUntil,
    rentAmount: state.rentAmount,
    rentPeriod: state.rentPeriod,
    rentDueDate: state.rentDueDate,
  }) : null;
  const text = state.paidUntil
    ? `RentPaid summary: rent paid until ${calculator.formatDateLong(state.paidUntil)}. ${status.message} Saved payments: ${state.payments.length}.`
    : 'RentPaid summary: rent details not set yet.';
  try {
    await navigator.clipboard.writeText(text);
    setStatus(el('paymentStatus'), 'Summary copied.');
  } catch {
    setStatus(el('paymentStatus'), text);
  }
}

function resetApp() {
  if (!confirm('Reset RentPaid on this device? This clears saved rent details and payment history.')) return;
  localStorage.removeItem(STORAGE_KEY);
  state = loadState();
  shownMonth = new Date();
  hydrateForm();
  setStatus(el('settingsStatus'), 'Reset complete on this device.');
  setStatus(el('paymentStatus'), '');
  render();
}

function shiftMonth(delta) {
  shownMonth = new Date(shownMonth.getFullYear(), shownMonth.getMonth() + delta, 1);
  renderCalendar();
}

async function refreshApp() {
  setStatus(el('settingsStatus'), 'Refreshing the app shell. Your saved rent details stay on this device.');
  if ('serviceWorker' in navigator) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map((registration) => registration.update().then(() => registration.unregister())));
  }
  const base = window.location.href.split('?')[0];
  window.location.href = `${base}?v=3&refresh=${Date.now()}`;
}

function wireEvents() {
  el('saveSettings').addEventListener('click', saveSettings);
  el('addPayment').addEventListener('click', addRentPayment);
  el('prevMonth').addEventListener('click', () => shiftMonth(-1));
  el('nextMonth').addEventListener('click', () => shiftMonth(1));
  el('copySummary').addEventListener('click', copySummary);
  el('resetApp').addEventListener('click', resetApp);
  el('refreshApp').addEventListener('click', refreshApp);
  el('installButton').addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    el('installButton').hidden = true;
  });

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    el('installButton').hidden = false;
  });
}

async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  try {
    await navigator.serviceWorker.register('./sw.js');
  } catch (error) {
    console.warn('Service worker registration failed', error);
  }
}

hydrateForm();
wireEvents();
render();
registerServiceWorker();
