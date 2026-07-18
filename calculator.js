const MS_PER_DAY = 24 * 60 * 60 * 1000;

function parseDate(dateString) {
  if (!dateString || typeof dateString !== 'string') {
    throw new Error('A date string is required');
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateString);
  if (!match) {
    throw new Error(`Invalid date: ${dateString}`);
  }
  const [, year, month, day] = match.map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function toDateString(date) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addDays(dateString, days) {
  const date = parseDate(dateString);
  date.setUTCDate(date.getUTCDate() + days);
  return toDateString(date);
}

function daysBetween(startDate, endDate) {
  return Math.round((parseDate(endDate) - parseDate(startDate)) / MS_PER_DAY);
}

function maxDate(a, b) {
  return parseDate(a) >= parseDate(b) ? a : b;
}

function periodDays(rentPeriod) {
  if (rentPeriod === 'weekly') return 7;
  if (rentPeriod === 'fortnightly') return 14;
  if (rentPeriod === 'monthly') return 30;
  throw new Error(`Unsupported rent period: ${rentPeriod}`);
}

function daysCoveredByPayment({ amount, rentAmount, rentPeriod }) {
  const paid = Number(amount);
  const rent = Number(rentAmount);
  if (!Number.isFinite(paid) || paid <= 0) return 0;
  if (!Number.isFinite(rent) || rent <= 0) return 0;
  return Math.floor((paid / rent) * periodDays(rentPeriod));
}

function formatDateLong(dateString) {
  return new Intl.DateTimeFormat('en-AU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parseDate(dateString));
}

function addPayment({ currentPaidUntil, paymentDate, amount, rentAmount, rentPeriod }) {
  const daysAdded = daysCoveredByPayment({ amount, rentAmount, rentPeriod });
  const previousPaidUntil = currentPaidUntil || paymentDate;
  const startFrom = maxDate(previousPaidUntil, paymentDate);
  const newPaidUntil = addDays(startFrom, daysAdded);
  return {
    daysAdded,
    previousPaidUntil,
    startFrom,
    newPaidUntil,
    summary: `$${Number(amount).toFixed(2)} covers ${daysAdded} rent day${daysAdded === 1 ? '' : 's'} — paid until ${formatDateLong(newPaidUntil)}.`,
  };
}

function paidStatusForDate(dateString, paidUntil) {
  if (!paidUntil) return 'unpaid';
  return parseDate(dateString) <= parseDate(paidUntil) ? 'paid' : 'unpaid';
}

function calendarMonth({ year, month, paidUntil }) {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const last = new Date(Date.UTC(year, month, 0));
  const cells = [];
  const startOffset = first.getUTCDay();

  for (let i = 0; i < startOffset; i += 1) {
    cells.push({ date: null, day: '', status: 'blank' });
  }

  for (let day = 1; day <= last.getUTCDate(); day += 1) {
    const date = new Date(Date.UTC(year, month - 1, day));
    const dateString = toDateString(date);
    cells.push({
      date: dateString,
      day,
      status: paidStatusForDate(dateString, paidUntil),
    });
  }

  while (cells.length % 7 !== 0) {
    cells.push({ date: null, day: '', status: 'blank' });
  }

  return cells;
}

function nextDueDate({ rentDueDate, paidUntil, rentPeriod }) {
  if (!rentDueDate) return '';
  const interval = periodDays(rentPeriod);
  let due = rentDueDate;
  const target = paidUntil || rentDueDate;
  while (parseDate(due) <= parseDate(target)) {
    due = addDays(due, interval);
  }
  return due;
}

function dailyRentAmount({ rentAmount, rentPeriod }) {
  const amount = Number(rentAmount);
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return amount / periodDays(rentPeriod);
}

function cycleLabel({ rentDueDate, rentPeriod }) {
  if (!rentDueDate) return '';
  const weekday = new Intl.DateTimeFormat('en-AU', { weekday: 'long', timeZone: 'UTC' }).format(parseDate(rentDueDate));
  if (rentPeriod === 'weekly') return `Rent is due every ${weekday}`;
  if (rentPeriod === 'fortnightly') return `Rent is due every second ${weekday}`;
  return `Rent cycle starts from ${formatDateLong(rentDueDate)}`;
}

function rentStatus({ today, paidUntil, rentAmount, rentPeriod, rentDueDate }) {
  if (!paidUntil) {
    return {
      status: 'not-set',
      daysAhead: 0,
      daysBehind: 0,
      nextDueDate: rentDueDate || '',
      approxCatchUpAmount: 0,
      message: 'Set your rent details to see where your rent stands today.',
    };
  }

  const nextDue = rentDueDate ? nextDueDate({ rentDueDate, paidUntil, rentPeriod }) : '';
  const dueInDays = nextDue ? daysBetween(today, nextDue) : null;
  const offset = daysBetween(today, paidUntil);

  if (offset > 0) {
    return {
      status: 'ahead',
      daysAhead: offset,
      daysBehind: 0,
      nextDueDate: nextDue,
      approxCatchUpAmount: 0,
      message: nextDue ? `You are paid ${offset} day${offset === 1 ? '' : 's'} ahead. Next rent due in ${dueInDays} day${dueInDays === 1 ? '' : 's'}.` : `You are paid ${offset} day${offset === 1 ? '' : 's'} ahead.`,
    };
  }

  if (offset === 0) {
    return {
      status: 'paid-today',
      daysAhead: 0,
      daysBehind: 0,
      nextDueDate: nextDue,
      approxCatchUpAmount: 0,
      message: nextDue ? `Rent is covered today. Next rent due in ${dueInDays} day${dueInDays === 1 ? '' : 's'}.` : 'Rent is covered today.',
    };
  }

  const daysBehind = Math.abs(offset);
  return {
    status: 'behind',
    daysAhead: 0,
    daysBehind,
    nextDueDate: nextDue,
    approxCatchUpAmount: Math.ceil(dailyRentAmount({ rentAmount, rentPeriod }) * daysBehind),
    message: `Behind by ${daysBehind} day${daysBehind === 1 ? '' : 's'}. Add a payment to catch up.`,
  };
}

const calculatorApi = {
  MS_PER_DAY,
  parseDate,
  toDateString,
  addDays,
  daysBetween,
  daysCoveredByPayment,
  addPayment,
  paidStatusForDate,
  calendarMonth,
  nextDueDate,
  dailyRentAmount,
  rentStatus,
  cycleLabel,
  formatDateLong,
};

if (typeof window !== 'undefined') {
  window.calculator = calculatorApi;
}

if (typeof module !== 'undefined') {
  module.exports = calculatorApi;
}
