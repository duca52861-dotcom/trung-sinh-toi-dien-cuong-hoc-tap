'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../../web/repeat.js'), 'utf8');
const localStamp = key => new Date(`${key}T12:00:00`).valueOf();
const now = localStamp('2027-01-31');

function task(overrides = {}) {
  return {
    id: 'task-1', title: 'Đọc và ghi lại', detail: 'Chọn một đoạn.', project: 'project-1',
    noteId: 'note-1', date: '2027-01-31', time: '06:00', priority: 2, minutes: 20,
    repeat: 'monthly', done: false, doneAt: null, deleted: null, created: now - 2000,
    updated: now - 1000, order: -now + 2000,
    steps: [{ id: 'step-1', text: 'Đọc', done: true }, { id: 'step-2', text: 'Ghi', done: false }],
    ...overrides
  };
}

function setup(tasks = []) {
  const data = { tasks, sessions: [], timer: null };
  const ctx = vm.createContext({ window: {}, data, Date });
  vm.runInContext(`
    const D = data;
    let count = 0;
    const uid = () => 'new-' + ++count;
    const dayKey = (d = new Date()) => [d.getFullYear(), d.getMonth() + 1, d.getDate()]
      .map((part, i) => String(part).padStart(i ? 2 : 4, '0')).join('-');
  `, ctx);
  vm.runInContext(source, ctx);
  return { data, repeat: ctx.window.Recurrence };
}

test('shows one safely selected option for each supported cadence', () => {
  const { repeat } = setup();
  const choices = repeat.options('weekdays');
  assert.equal((choices.match(/<option /g) || []).length, 6);
  assert.equal((choices.match(/ selected/g) || []).length, 1);
  assert.match(choices, /<option value="weekdays" selected>Thứ Hai đến Thứ Sáu<\/option>/);
  assert.equal(repeat.options('"><script>'), repeat.options(''));
  assert.equal(repeat.label('daily'), 'Hằng ngày');
  assert.equal(repeat.label('__proto__'), 'Không lặp');
});

test('daily, weekday and weekly cycles skip missed dates and respect early completions', () => {
  const { repeat } = setup();
  const cases = [
    ['2027-01-31', 'daily', '2027-03-12', '2027-03-13'],
    ['2027-03-15', 'daily', '2027-03-12', '2027-03-16'],
    ['2027-03-12', 'weekdays', '2027-03-12', '2027-03-15'],
    ['2027-03-13', 'weekdays', '2027-03-13', '2027-03-15'],
    ['2027-03-12', 'weekdays', '2027-03-14', '2027-03-15'],
    ['2027-03-15', 'weekdays', '2027-03-15', '2027-03-16'],
    ['2027-01-06', 'weekly', '2027-03-10', '2027-03-17'],
    ['2027-01-06', 'weekly', '2027-03-09', '2027-03-10'],
    ['2027-03-17', 'weekly', '2027-03-12', '2027-03-24'],
    ['2027-12-31', 'daily', '2027-12-31', '2028-01-01']
  ];
  for (const [date, code, today, expected] of cases) {
    assert.equal(repeat.next(date, code, undefined, today), expected, `${date}, ${code}, ${today}`);
  }
});

test('monthly and yearly cycles remember their original day across short months', () => {
  const { repeat } = setup();
  const cases = [
    ['2027-01-31', 'monthly', undefined, '2027-01-31', '2027-02-28'],
    ['2027-02-28', 'monthly', '2027-01-31', '2027-02-28', '2027-03-31'],
    ['2027-02-28', 'monthly', '2027-01-31', '2027-04-29', '2027-04-30'],
    ['2027-02-28', 'monthly', '2027-01-31', '2027-04-30', '2027-05-31'],
    ['2027-12-31', 'monthly', undefined, '2027-12-31', '2028-01-31'],
    ['2028-01-31', 'monthly', undefined, '2028-01-31', '2028-02-29'],
    ['2028-02-29', 'yearly', '2028-02-29', '2028-02-29', '2029-02-28'],
    ['2029-02-28', 'yearly', '2028-02-29', '2032-02-28', '2032-02-29'],
    ['2029-02-28', 'yearly', '2028-02-29', '2032-02-29', '2033-02-28'],
    ['2096-02-29', 'yearly', undefined, '2100-01-01', '2100-02-28']
  ];
  for (const [date, code, anchor, today, expected] of cases) {
    assert.equal(repeat.next(date, code, anchor, today), expected, `${date}, ${code}, ${today}`);
  }
});

test('invalid dates, absent recurrence and year overflow have no next date', () => {
  const { repeat } = setup();
  assert.equal(repeat.next('2027-02-29', 'daily', null, '2027-02-01'), '');
  assert.equal(repeat.next('2027-03-01', 'daily', null, '2027-02-29'), '');
  assert.equal(repeat.next('2027-03-01', '__proto__', null, '2027-03-01'), '');
  assert.equal(repeat.next('2027-03-01', '', null, '2027-03-01'), '');
  assert.equal(repeat.next('', 'monthly', null, '2027-03-01'), '');
  assert.equal(repeat.next('9999-12-31', 'daily', null, '2027-03-01'), '');
  assert.equal(repeat.next('9999-12-31', 'monthly', null, '2027-03-01'), '');
  assert.equal(repeat.next('9999-12-31', 'yearly', null, '2027-03-01'), '');
});

test('completion uses the local close of day across clock changes', () => {
  for (const [local, next] of [['2027-03-13', '2027-03-14'], ['2027-11-06', '2027-11-07']]) {
    const first = task({ date: '2027-01-01', repeat: 'daily' });
    const { data, repeat } = setup([first]);
    const late = new Date(`${local}T23:59:59.999`).valueOf();
    assert.equal(repeat.apply(first, true, late).created.date, next);
    assert.equal(data.tasks.length, 2);
  }
});

test('creates a clean copy with independent steps, notes and links', () => {
  const original = task({
    result: 'Kết quả đã ghi', original: { priority: 'Gấp' }, parentId: 'external-task',
    attachmentIds: ['source'], links: [{ id: 'link-1', url: 'https://example.com/a' }],
    linkIds: ['link-1']
  });
  const { data, repeat } = setup([original]);
  const { created, removed } = repeat.apply(original, true, now);
  assert.equal(removed, null);
  assert.equal(original.done, true);
  assert.equal(original.doneAt, now);
  assert.equal(original.updated, now);
  assert.equal(original.repeatNextId, created.id);
  assert.equal(created.repeatAnchor, '2027-01-31');
  assert.equal(created.date, '2027-02-28');
  assert.equal(created.created, now);
  assert.equal(created.updated, now);
  assert.equal(created.order, -now);
  assert.equal(created.done, false);
  assert.equal(created.doneAt, null);
  assert.equal(created.deleted, null);
  assert.equal(created.repeatPristine, true);
  for (const key of ['title', 'detail', 'project', 'noteId', 'time', 'priority', 'minutes', 'repeat']) {
    assert.equal(created[key], original[key], key);
  }
  for (const key of ['result', 'original', 'parentId', 'attachmentIds', 'repeatNextId']) {
    assert.equal(Object.hasOwn(created, key), false, key);
  }
  assert.equal(JSON.stringify(created.links), JSON.stringify(original.links));
  assert.notEqual(created.links[0], original.links[0]);
  assert.equal(JSON.stringify(created.linkIds), JSON.stringify(original.linkIds));
  assert.equal(new Set([created.id, ...created.steps.map(step => step.id)]).size, 3);
  for (const [index, step] of created.steps.entries()) {
    assert.notEqual(step.id, original.steps[index].id);
    assert.equal(step.text, original.steps[index].text);
    assert.equal(step.done, false);
  }
  assert.equal(original.steps[0].done, true);
  assert.equal(data.tasks.length, 2);
  assert.equal(repeat.apply(original, true, now + 1).created, null);
  assert.equal(data.tasks.length, 2);
});

test('undo and re-completion replace only an untouched occurrence', () => {
  const first = task();
  const { data, repeat } = setup([first]);
  const { created } = repeat.apply(first, true, now);
  const undo = repeat.apply(first, false, now + 1);
  assert.equal(undo.removed, created);
  assert.equal(first.done, false);
  assert.equal(first.doneAt, null);
  assert.equal(Object.hasOwn(first, 'repeatNextId'), false);
  assert.deepEqual(data.tasks, [first]);
  const replacement = repeat.apply(first, true, now + 2).created;
  assert.notEqual(replacement.id, created.id);
  assert.equal(replacement.date, created.date);
  assert.deepEqual(data.tasks, [first, replacement]);
});

test('a saved and restored pending successor can still be removed by undo', () => {
  const first = task();
  const { data, repeat } = setup([first]);
  const secondId = repeat.apply(first, true, now).created.id;
  data.tasks = JSON.parse(JSON.stringify(data.tasks));
  const [restored, restoredNext] = data.tasks;
  assert.equal(restoredNext.id, secondId);
  assert.equal(repeat.apply(first, false, now + 1).removed, null);
  assert.equal(repeat.apply(restored, false, now + 2).removed, restoredNext);
  assert.deepEqual(data.tasks, [restored]);
});

test('reopening an occurrence keeps edited, trashed and restored successors', () => {
  const scenarios = [
    successor => Object.assign(successor, { title: 'Đã sửa', repeatPristine: false }),
    successor => Object.assign(successor, { date: '2027-03-02', updated: now + 1 }),
    successor => { successor.deleted = now + 1; },
    successor => { successor.deleted = null; successor.repeatPristine = false; }
  ];
  for (const change of scenarios) {
    const first = task();
    const { data, repeat } = setup([first]);
    const second = repeat.apply(first, true, now).created;
    change(second);
    assert.equal(repeat.apply(first, false, now + 2).removed, null);
    assert.equal(repeat.apply(first, true, now + 3).created, null);
    assert.deepEqual(data.tasks, [first, second]);
  }
});

test('restoring a trashed successor and completing its original will never duplicate it', () => {
  const first = task();
  const { data, repeat } = setup([first]);
  const second = repeat.apply(first, true, now).created;
  second.deleted = now + 1;
  second.repeatPristine = false;
  assert.equal(repeat.apply(first, false, now + 2).removed, null);
  assert.equal(repeat.apply(first, true, now + 3).created, null);
  second.deleted = null;
  assert.equal(repeat.apply(first, false, now + 4).removed, null);
  assert.equal(repeat.apply(first, true, now + 5).created, null);
  assert.deepEqual(data.tasks, [first, second]);
  data.tasks.splice(1, 1);
  repeat.apply(first, false, now + 6);
  assert.equal(repeat.apply(first, true, now + 7).created, null);
  assert.deepEqual(data.tasks, [first]);
});

test('an earlier reopen keeps a completed or reopened descendant and its own cadence', () => {
  const first = task();
  const { data, repeat } = setup([first]);
  const second = repeat.apply(first, true, now).created;
  const february = localStamp('2027-02-28');
  const third = repeat.apply(second, true, february).created;
  assert.equal(third.date, '2027-03-31');
  assert.equal(repeat.apply(first, false, february + 1).removed, null);
  assert.equal(repeat.apply(first, true, february + 2).created, null);
  assert.equal(repeat.apply(second, false, february + 3).removed, third);
  assert.equal(repeat.apply(first, false, february + 4).removed, null);
  assert.equal(repeat.apply(first, true, february + 5).created, null);
  assert.equal(repeat.apply(second, true, february + 6).created.date, third.date);
  assert.equal(data.tasks.length, 3);
});

test('preserves successors with running or recorded focus activity', () => {
  for (const active of [true, false]) {
    const first = task();
    const { data, repeat } = setup([first]);
    const second = repeat.apply(first, true, now).created;
    if (active) data.timer = { taskId: second.id };
    else data.sessions.push({ taskId: second.id });
    assert.equal(repeat.apply(first, false, now + 1).removed, null);
    assert.equal(repeat.apply(first, true, now + 2).created, null);
    assert.deepEqual(data.tasks, [first, second]);
  }
});

test('failed writes restore task state and the exact contents of the list', () => {
  const first = task();
  const unrelated = task({ id: 'unrelated' });
  const { data, repeat } = setup([unrelated, first]);
  const original = JSON.stringify(data);
  const failedComplete = repeat.apply(first, true, now);
  failedComplete.rollback();
  failedComplete.rollback();
  assert.equal(JSON.stringify(data), original);
  assert.equal(data.tasks[1], first);

  const { created } = repeat.apply(first, true, now + 1);
  const follower = task({ id: 'follower' });
  data.tasks.push(follower);
  const completed = JSON.stringify(data);
  const failedReopen = repeat.apply(first, false, now + 2);
  assert.deepEqual(data.tasks, [unrelated, first, follower]);
  failedReopen.rollback();
  assert.equal(JSON.stringify(data), completed);
  assert.deepEqual(data.tasks, [unrelated, first, created, follower]);

  const failedNext = repeat.apply(created, true, now + 3);
  assert.equal(created.repeatPristine, false);
  failedNext.rollback();
  assert.equal(JSON.stringify(data), completed);
});

test('old nonrecurring, unscheduled and trashed tasks require no data migration', () => {
  const old = task();
  delete old.repeat;
  const unscheduled = task({ id: 'unscheduled', date: '' });
  const trashed = task({ id: 'trashed', deleted: now });
  const { data, repeat } = setup([old, unscheduled, trashed]);
  assert.equal(repeat.apply(old, true, now).created, null);
  assert.equal(old.done, true);
  assert.equal(Object.hasOwn(old, 'repeat'), false);
  assert.equal(repeat.apply(unscheduled, true, now).created, null);
  assert.equal(unscheduled.done, true);
  assert.equal(repeat.apply(trashed, true, now).created, null);
  assert.equal(trashed.done, false);
  assert.equal(data.tasks.length, 3);
});
