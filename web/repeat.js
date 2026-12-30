(() => {
  'use strict';

  const labels = new Map([
    ['', 'Không lặp'],
    ['daily', 'Hằng ngày'],
    ['weekdays', 'Thứ Hai đến Thứ Sáu'],
    ['weekly', 'Hằng tuần'],
    ['monthly', 'Hằng tháng'],
    ['yearly', 'Hằng năm']
  ]);

  function label(code) {
    return labels.get(code) ?? labels.get('');
  }

  function options(current) {
    const selected = labels.has(current) ? current : '';
    return [...labels].map(([code, name]) =>
      `<option value="${code}"${code === selected ? ' selected' : ''}>${name}</option>`
    ).join('');
  }

  // These are calendar dates. Using UTC for arithmetic keeps the dates stable
  // across DST and offsets. The caller supplies today's local date.
  function parse(key) {
    if (typeof key !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(key)) return null;
    const date = new Date(`${key}T00:00:00Z`);
    return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === key ? date : null;
  }

  function dateKey(date) {
    return date.getUTCFullYear() <= 9999 ? date.toISOString().slice(0, 10) : '';
  }

  function inMonth(year, month, day) {
    const date = new Date(0);
    date.setUTCFullYear(year, month + 1, 0);
    date.setUTCDate(Math.min(day, date.getUTCDate()));
    return date;
  }

  function monthNumber(date) {
    return date.getUTCFullYear() * 12 + date.getUTCMonth();
  }

  function next(key, code, anchor, today = dayKey()) {
    const completed = parse(key);
    const localToday = parse(today);
    if (!completed || !localToday || !code || !labels.has(code)) return '';

    const base = parse(anchor) ?? completed;
    if (code === 'monthly') {
      let month = Math.max(monthNumber(completed) + 1, monthNumber(localToday));
      const day = base.getUTCDate();
      const candidate = inMonth(Math.floor(month / 12), month % 12, day);
      if (candidate > localToday) return dateKey(candidate);
      month += 1;
      return dateKey(inMonth(Math.floor(month / 12), month % 12, day));
    }
    if (code === 'yearly') {
      const year = Math.max(completed.getUTCFullYear() + 1, localToday.getUTCFullYear());
      const month = base.getUTCMonth();
      const day = base.getUTCDate();
      const candidate = inMonth(year, month, day);
      return dateKey(candidate > localToday ? candidate : inMonth(year + 1, month, day));
    }

    const limit = completed > localToday ? completed : localToday;
    const weekday = limit.getUTCDay();
    let days = 1;
    if (code === 'weekly') days = (completed.getUTCDay() - weekday + 7) % 7 || 7;
    if (code === 'weekdays') {
      if (weekday === 5) days = 3;
      if (weekday === 6) days = 2;
    }
    limit.setUTCDate(limit.getUTCDate() + days);
    return dateKey(limit);
  }

  function makeNext(task, now) {
    const anchor = parse(task.repeatAnchor) ? task.repeatAnchor : task.date;
    const date = next(task.date, task.repeat, anchor, dayKey(new Date(now)));
    if (!date) return null;
    const copy = {
      id: uid(),
      title: task.title,
      detail: task.detail,
      project: task.project,
      noteId: task.noteId,
      date,
      time: task.time,
      priority: task.priority,
      minutes: task.minutes,
      repeat: task.repeat,
      repeatAnchor: anchor,
      repeatPristine: true,
      steps: task.steps.map(step => ({ id: uid(), text: step.text, done: false })),
      done: false,
      doneAt: null,
      deleted: null,
      created: now,
      updated: now,
      order: -now
    };
    // Project links follow the project. Keep direct task links from older data.
    for (const key of ['links', 'linkIds']) {
      if (Array.isArray(task[key])) copy[key] = JSON.parse(JSON.stringify(task[key]));
    }
    return copy;
  }

  function untouched(task) {
    return task?.repeatPristine === true && !task.done && task.deleted == null &&
      task.created === task.updated && !task.repeatNextId &&
      D.timer?.taskId !== task.id && !D.sessions?.some(session => session.taskId === task.id);
  }

  function apply(task, done, now = Date.now()) {
    const tasks = D.tasks;
    if (!task || !tasks.includes(task) || task.deleted != null || task.done === done) {
      return { created: null, removed: null, rollback() {} };
    }

    const created = done && !task.repeatNextId ? makeNext(task, now) : null;
    let removed = null;
    let removedAt = -1;
    if (!done && task.repeatNextId) {
      const index = tasks.findIndex(row => row.id === task.repeatNextId);
      if (untouched(tasks[index])) {
        removedAt = index;
        removed = tasks[index];
      }
    }

    const after = { done, doneAt: done ? now : null, updated: now };
    if (task.repeatPristine === true) after.repeatPristine = false;
    // A kept or missing successor remains linked so reopening an earlier
    // occurrence cannot fork the series or replace an explicitly deleted one.
    if (created || removed) after.repeatNextId = created?.id;
    const before = Object.fromEntries(Object.keys(after).map(key => [key, task[key]]));
    const write = values => {
      for (const [key, value] of Object.entries(values)) {
        if (value === undefined) delete task[key];
        else task[key] = value;
      }
    };

    write(after);
    if (created) tasks.push(created);
    if (removed) tasks.splice(removedAt, 1);

    let pending = true;
    function rollback() {
      if (!pending) return;
      pending = false;
      if (D.tasks !== tasks || !tasks.includes(task) ||
          Object.entries(after).some(([key, value]) => task[key] !== value)) return;
      write(before);
      if (created) {
        const index = tasks.indexOf(created);
        if (index !== -1) tasks.splice(index, 1);
      }
      if (removed && !tasks.some(row => row.id === removed.id)) tasks.splice(removedAt, 0, removed);
    }

    return { created, removed, rollback };
  }

  window.Recurrence = Object.freeze({ options, label, next, apply });
})();
