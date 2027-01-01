const test = require('node:test');
const assert = require('node:assert/strict');

global.HabitModel = require('../model.js');
global.Coach = require('./coach.js');
const Learning = require('./learning.js');

function habitWithLateSetbacks() {
  const h = {name: 'Scroll', trigger: 'boredom', action: 'Walk', logs: {}, notes: {}};
  HabitModel.pastDays('2026-01-14').forEach((d, i) => {
    h.logs[d] = i % 2 ? 'win' : 'setback';
    h.notes[d] = {time: i % 2 ? '08:00' : '20:00'};
  });
  return h;
}

test('forecast returns null for incomplete habits and short histories', () => {
  assert.equal(Learning.forecast(null, '2026-01-14'), null);
  assert.equal(Learning.forecast({name: 'Read'}, '2026-01-14'), null);
  assert.equal(Learning.forecast({logs: {'2026-01-01': 'win'}, notes: {}}, '2026-01-14'), null);
});

test('forecast uses recorded times and habit defaults when notes omit trigger', () => {
  const h = habitWithLateSetbacks();
  assert.equal(Learning.forecast(h, '2026-01-14'), '20:00');
  Object.keys(h.logs).forEach(d => { h.logs[d] = 'win'; });
  assert.equal(Learning.forecast(h, '2026-01-14'), null);
});

test('observation and summary stay usable without a selected habit', () => {
  assert.equal(Learning.observation(null, '2026-01-14'), 'Choose a habit to begin.');
  assert.match(Learning.observation({name: 'Read', action: 'One page'}, '2026-01-14'), /Read/);
  assert.equal(Learning.summary([{name: 'Read'}], '2026-01-14'), '');
});
