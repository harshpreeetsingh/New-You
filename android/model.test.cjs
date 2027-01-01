const test = require('node:test');
const assert = require('node:assert/strict');
const {localDay, pastDays, recap} = require('../model.js');

test('localDay formats a local calendar date', () => {
  assert.equal(localDay(new Date(2026, 0, 5, 23, 15)), '2026-01-05');
});

test('pastDays returns 14 local dates ending on the given day', () => {
  const days = pastDays('2026-03-01');
  assert.equal(days.length, 14);
  assert.equal(days[0], '2026-02-16');
  assert.equal(days.at(-1), '2026-03-01');
  assert.deepEqual(pastDays('not-a-date'), []);
});

test('recap counts wins and setbacks and ignores missing logs', () => {
  assert.equal(recap([{logs: {}}], '2026-01-01'), 'No check-ins for this date.');
  assert.equal(recap([{logs: {'2026-01-01': 'win'}}, {logs: {}}], '2026-01-01'),
    '1 win and 0 setbacks across 2 active habits.');
  assert.equal(recap([{logs: {'2026-01-01': 'setback'}}], '2026-01-01'),
    '0 wins and 1 setback across 1 active habit.');
  assert.equal(recap([null, {logs: null}], '2026-01-01'), 'No check-ins for this date.');
});
