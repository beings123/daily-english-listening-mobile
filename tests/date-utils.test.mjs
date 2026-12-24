import test from 'node:test';
import assert from 'node:assert/strict';
import {
  START_DATE,
  addDays,
  dateSeries,
  dayKey,
  daysBetweenInclusive,
  dubsForDay,
  isAfterDay,
  isBeforeDay,
  isCheckedIn,
  localDate,
  minutesForDay,
  sameDay,
} from '../www/date-utils.mjs';

test('打卡起点为 2026-09-01，连续累计天数含首尾', () => {
  assert.equal(dayKey(START_DATE), '2026-09-01');
  assert.equal(daysBetweenInclusive(START_DATE, localDate(2026, 9, 1)), 1);
  assert.equal(daysBetweenInclusive(START_DATE, localDate(2026, 12, 25)), 116);
  assert.equal(isCheckedIn(localDate(2026, 8, 31), localDate(2026, 12, 25)), false);
  assert.equal(isCheckedIn(START_DATE, localDate(2026, 12, 25)), true);
  assert.equal(isCheckedIn(localDate(2026, 12, 25), localDate(2026, 12, 25)), true);
  assert.equal(isCheckedIn(localDate(2026, 12, 26), localDate(2026, 12, 25)), false);
});

test('本地日历加减跨月、跨年且不受 DST 小时变化影响', () => {
  const beforeDst = localDate(2026, 3, 7);
  assert.equal(dayKey(addDays(beforeDst, 1)), '2026-03-08');
  assert.equal(dayKey(addDays(beforeDst, 2)), '2026-03-09');
  assert.equal(daysBetweenInclusive(beforeDst, addDays(beforeDst, 2)), 3);
  assert.equal(dayKey(addDays(localDate(2026, 12, 31), 1)), '2027-01-01');
});

test('相同日期、先后比较以本地年月日为准', () => {
  assert.equal(sameDay(localDate(2026, 12, 25), localDate(2026, 12, 25)), true);
  assert.equal(isBeforeDay(localDate(2026, 12, 24), localDate(2026, 12, 25)), true);
  assert.equal(isAfterDay(localDate(2026, 12, 26), localDate(2026, 12, 25)), true);
});

test('图表序列包含本地今天且每天的演示数据稳定', () => {
  const today = localDate(2027, 1, 2);
  const series = dateSeries(today, 7);
  assert.equal(series.length, 7);
  assert.equal(dayKey(series[6].date), '2027-01-02');
  assert.equal(series[0].label, '12/27');
  assert.equal(series[6].full, '1月2日');
  assert.equal(minutesForDay(today), minutesForDay(localDate(2027, 1, 2)));
  assert.equal(dubsForDay(today), dubsForDay(localDate(2027, 1, 2)));
  assert.ok(series.every((item) => item.v >= 18 && item.v <= 35));
});
