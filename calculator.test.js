const assert = require('assert');
const {
  daysCoveredByPayment,
  addPayment,
  paidStatusForDate,
  calendarMonth,
  formatDateLong,
} = require('./calculator');

function testDaysCoveredByPayment() {
  assert.strictEqual(daysCoveredByPayment({ amount: 700, rentAmount: 350, rentPeriod: 'weekly' }), 14);
  assert.strictEqual(daysCoveredByPayment({ amount: 1400, rentAmount: 1400, rentPeriod: 'monthly' }), 30);
  assert.strictEqual(daysCoveredByPayment({ amount: 500, rentAmount: 1000, rentPeriod: 'fortnightly' }), 7);
}

function testAddPaymentExtendsFromCurrentPaidUntil() {
  const result = addPayment({
    currentPaidUntil: '2026-08-10',
    paymentDate: '2026-08-05',
    amount: 700,
    rentAmount: 350,
    rentPeriod: 'weekly',
  });

  assert.strictEqual(result.daysAdded, 14);
  assert.strictEqual(result.previousPaidUntil, '2026-08-10');
  assert.strictEqual(result.newPaidUntil, '2026-08-24');
  assert.ok(result.summary.includes('paid until Monday 24 August 2026'));
}

function testAddPaymentStartsFromPaymentDateWhenBehind() {
  const result = addPayment({
    currentPaidUntil: '2026-08-01',
    paymentDate: '2026-08-10',
    amount: 350,
    rentAmount: 350,
    rentPeriod: 'weekly',
  });

  assert.strictEqual(result.startFrom, '2026-08-10');
  assert.strictEqual(result.newPaidUntil, '2026-08-17');
}

function testPaidStatusForDate() {
  assert.strictEqual(paidStatusForDate('2026-08-17', '2026-08-17'), 'paid');
  assert.strictEqual(paidStatusForDate('2026-08-18', '2026-08-17'), 'unpaid');
  assert.strictEqual(paidStatusForDate('2026-08-09', '2026-08-17'), 'paid');
}

function testCalendarMonthBuildsPaidAndUnpaidCells() {
  const cells = calendarMonth({ year: 2026, month: 8, paidUntil: '2026-08-17' });
  const realDays = cells.filter((cell) => cell.date);
  assert.strictEqual(realDays.length, 31);
  assert.strictEqual(realDays.find((cell) => cell.date === '2026-08-17').status, 'paid');
  assert.strictEqual(realDays.find((cell) => cell.date === '2026-08-18').status, 'unpaid');
  assert.strictEqual(cells.length % 7, 0);
}

function testFormatDateLong() {
  assert.strictEqual(formatDateLong('2026-08-24'), 'Monday 24 August 2026');
}

const tests = [
  testDaysCoveredByPayment,
  testAddPaymentExtendsFromCurrentPaidUntil,
  testAddPaymentStartsFromPaymentDateWhenBehind,
  testPaidStatusForDate,
  testCalendarMonthBuildsPaidAndUnpaidCells,
  testFormatDateLong,
];

for (const test of tests) {
  test();
}

console.log(`PASS ${tests.length} calculator tests`);
