// Orbit local store. The UI owns Vault.data and calls save() after each edit.
// The root object stays alive across startup, import and restore. Always await ready first.
(() => {
  'use strict';

  const defaults = () => ({
    version: 1,
    projects: [],
    tasks: [], notes: [], folders: [], links: [], sessions: [], timer: null, settings: {}
  });
  const data = defaults();
  const fields = Object.keys(data);
  const newID = () => crypto.randomUUID?.() ||
    Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
  const isObject = v => !!v && Object.getPrototypeOf(v) === Object.prototype;
  const isText = v => typeof v === 'string';
  const hasText = v => isText(v) && !!v.trim();
  const isID = v => isText(v) && /^[a-zA-Z0-9._:-]{1,180}$/.test(v) && !['__proto__', 'constructor', 'prototype'].includes(v);
  const isRef = v => v === '' || isID(v);
  const isStamp = v => Number.isSafeInteger(v) && v >= 0 && v <= 8640000000000000;
  const nullableStamp = v => v === null || isStamp(v);
  const isColor = v => isText(v) && /^#[0-9a-f]{6}$/i.test(v);
  const isTime = v => isText(v) && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v);
  const isDate = v => {
    if (!isText(v) || !/^\d{4}-\d\d-\d\d$/.test(v)) return false;
    const d = new Date(v + 'T00:00:00Z');
    return Number.isFinite(d.valueOf()) && d.toISOString().slice(0, 10) === v;
  };
  const isLink = v => {
    if (!hasText(v) || !/^https?:\/\//i.test(v)) return false;
    try {
      const url = new URL(v);
      return !!url.hostname && !url.username && !url.password;
    } catch { return false; }
  };
  const isImage = v => {
    if (!isText(v)) return false;
    const prefix = /^data:image\/(?:png|jpe?g|webp|gif|bmp|avif|heic|heif|tiff|x-icon);base64,/i.exec(v);
    if (!prefix) return false;
    const body = v.slice(prefix[0].length);
    return body.length > 0 && body.length % 4 === 0 && /^[a-zA-Z0-9+/]+={0,2}$/.test(body);
  };
  function check(ok, field) {
    if (!ok) throw new Error('Dữ liệu không hợp lệ (' + field + ').');
  }
  function checkJSON(value, depth = 0) {
    if (value === null || isText(value) || typeof value === 'boolean' || Number.isFinite(value)) return;
    check(depth < 32 && (isObject(value) || Array.isArray(value)), 'cấu trúc');
    for (const [key, child] of Object.entries(value)) {
      check(!/^(?:__proto__|constructor|prototype|password|api[_-]?key|aiAccessCode|access[_-]?token|refresh[_-]?token|authorization|secret)$/i.test(key), 'thuộc tính');
      checkJSON(child, depth + 1);
    }
  }
  function rows(list, field, valid) {
    check(Array.isArray(list), field);
    const seen = new Set();
    for (const row of list) {
      check(isObject(row) && isID(row.id) && !seen.has(row.id) && valid(row), field);
      seen.add(row.id);
    }
    return true;
  }
  function validate(model) {
    check(isObject(model) && model.version === 1 && Object.keys(model).every(k => fields.includes(k)), 'phiên bản');
    checkJSON(model);
    rows(model.projects, 'dự án', p => hasText(p.name) && isColor(p.color) && (p.archived === undefined || typeof p.archived === 'boolean'));
    rows(model.tasks, 'công việc', t =>
      (t.repeat === undefined || ['', 'daily','weekdays','weekly','monthly','yearly'].includes(t.repeat)) &&
      (t.repeatAnchor === undefined || t.repeatAnchor === '' || isDate(t.repeatAnchor)) &&
      (t.repeatNextId === undefined || (isID(t.repeatNextId) && t.repeatNextId !== t.id)) &&
      (t.repeatPristine === undefined || typeof t.repeatPristine === 'boolean') &&
      hasText(t.title) && isText(t.detail) && isRef(t.project) && isRef(t.noteId) &&
      (t.date === '' || isDate(t.date)) && (t.time === '' || isTime(t.time)) &&
      [0, 1, 2].includes(t.priority) && Number.isFinite(t.minutes) && t.minutes >= 0 &&
      typeof t.done === 'boolean' && nullableStamp(t.doneAt) && nullableStamp(t.deleted) &&
      isStamp(t.created) && isStamp(t.updated) && Number.isFinite(t.order) &&
      rows(t.steps, 'bước công việc', s => isText(s.text) && typeof s.done === 'boolean'));
    rows(model.folders, 'thư mục', f => hasText(f.name));
    rows(model.notes, 'ghi chú', n =>
      isText(n.title) && isText(n.text) && isRef(n.folder) && typeof n.pinned === 'boolean' &&
      (n.relatedNoteIds === undefined || (Array.isArray(n.relatedNoteIds) &&
        n.relatedNoteIds.every(id => isID(id) && id !== n.id) &&
        new Set(n.relatedNoteIds).size === n.relatedNoteIds.length)) &&
      isStamp(n.created) && isStamp(n.updated) && nullableStamp(n.deleted) &&
      rows(n.images, 'ảnh đính kèm', i => isText(i.name) && isImage(i.data)));
    rows(model.links, 'liên kết', l =>
      hasText(l.title) && isLink(l.url) && isText(l.detail) && isRef(l.project) && isStamp(l.created));
    rows(model.sessions, 'phiên tập trung', s =>
      isRef(s.taskId) && isText(s.title) && isStamp(s.started) && isStamp(s.ended) &&
      s.ended >= s.started && Number.isFinite(s.seconds) && s.seconds >= 0);
    check(model.timer === null || isObject(model.timer), 'đồng hồ');
    check(isObject(model.settings), 'cài đặt');
    return model;
  }
  // Remove retired assistant data once, including when restoring an older backup.
  // Keep user-written results and every step already added to the task.
  function migrateLocal(model) {
    let changed = false;
    for (const key of Object.keys(model.settings)) {
      if (/^buddy[A-Z]/.test(key) || ['voyageOn', 'voyageAuto', 'mapPreference'].includes(key)) {
        delete model.settings[key]; changed = true;
      }
    }
    for (const task of model.tasks) {
      const result = task.voyage?.answer;
      if (typeof result === 'string' && result.trim() && !task.result) task.result = result;
      for (const key of ['voyage', 'voyageOff', 'nova']) {
        if (Object.hasOwn(task, key)) { delete task[key]; changed = true; }
      }
    }
    return changed;
  }
  function install(next) {
    for (const key of Object.keys(data)) if (!fields.includes(key)) delete data[key];
    Object.assign(data, next);
  }

  // The revision and the document are always committed in one transaction.
  // A stale second window must never overwrite edits made in the first.
  let database;
  let revision = 0;
  let imported = null;
  const ready = new Promise((resolve, reject) => {
    const request = indexedDB.open('orbit-local-v1', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('vault');
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Hãy đóng các cửa sổ khác của ứng dụng và mở lại.'));
    request.onsuccess = () => {
      database = request.result;
      database.onversionchange = () => database.close();
      try {
        const tx = database.transaction('vault', 'readonly');
        const store = tx.objectStore('vault');
        const meta = store.get('meta');
        const snapshot = store.get('snapshot');
        tx.onabort = () => reject(tx.error || new Error('Không đọc được kho dữ liệu.'));
        tx.oncomplete = () => {
          try {
            if (meta.result !== undefined || snapshot.result !== undefined) {
              const m = meta.result;
              check(isObject(m) && Number.isSafeInteger(m.revision) && m.revision > 0 &&
                (m.imported === null || isID(m.imported)), 'phiên lưu');
              const next = validate(snapshot.result);
              revision = m.revision;
              imported = m.imported;
              if (migrateLocal(next)) {
                commit(next).then(() => { install(next); resolve(data); }, reject);
                return;
              }
              install(next);
            }
            resolve(data);
          } catch (error) { reject(error); }
        };
      } catch (error) { reject(error); }
    };
  });
  function commit(snapshot, seed = imported) {
    return new Promise((resolve, reject) => {
      let tx;
      try { tx = database.transaction('vault', 'readwrite', { durability: 'strict' }); }
      catch (error) {
        if (!(error instanceof TypeError)) throw error;
        tx = database.transaction('vault', 'readwrite');
      }
      const store = tx.objectStore('vault');
      const current = store.get('meta');
      let failure;
      tx.onabort = () => reject(failure || tx.error || new Error('Không lưu được dữ liệu.'));
      tx.oncomplete = () => {
        revision += 1;
        imported = seed;
        resolve(true);
      };
      current.onsuccess = () => {
        try {
          const m = current.result;
          if (revision === 0 ? m !== undefined : m?.revision !== revision) {
            throw new Error('Dữ liệu đã thay đổi ở cửa sổ khác. Mở lại ứng dụng trước khi sửa tiếp.');
          }
          store.put(snapshot, 'snapshot');
          store.put({ revision: revision + 1, imported: seed }, 'meta');
        } catch (error) {
          failure = error;
          tx.abort();
        }
      };
    });
  }
  // Each caller gets its own failure. A rejected operation cannot poison the queue.
  let tail = ready.catch(() => {});
  let saveFailure = null;
  let generation = 0;
  function enqueue(work) {
    const operation = tail.then(() => ready).then(work);
    tail = operation.then(() => {}, () => {});
    return operation;
  }
  function save() {
    let snapshot, invalid;
    const current = generation;
    try {
      validate(data);
      snapshot = typeof structuredClone === 'function' ? structuredClone(data) : JSON.parse(JSON.stringify(data));
    } catch (error) { invalid = error; }
    return enqueue(async () => {
      if (current !== generation) throw new Error('Kho dữ liệu vừa được thay thế. Hãy thử lại.');
      try {
        if (invalid) throw invalid;
        await commit(snapshot);
        saveFailure = null;
        return true;
      } catch (error) {
        saveFailure = error;
        throw error;
      }
    });
  }
  async function flush() {
    await ready;
    let active;
    do { active = tail; await active; } while (active !== tail);
    if (saveFailure) throw saveFailure;
    return true;
  }
  async function backup() {
    await flush();
    const content = JSON.stringify(validate(data), null, 2);
    const anchor = document.createElement('a');
    anchor.href = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
    anchor.download = 'Trung-sinh-toi-dien-cuong-hoc-tap-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json';
    document.body.append(anchor);
    try { anchor.click(); }
    finally {
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(anchor.href), 60000);
    }
    return true;
  }
  function notify() {
    window.dispatchEvent(new Event('orbit-restored'));
    return true;
  }
  async function replace(next, seed = imported) {
    validate(next);
    migrateLocal(next);
    await commit(next, seed);
    install(next);
    generation += 1;
    saveFailure = null;
    return notify();
  }
  function restore(file) {
    return enqueue(async () => {
      check(file && typeof file.text === 'function', 'tệp sao lưu');
      const raw = await file.text();
      let parsed;
      try { parsed = JSON.parse(raw.replace(/^\uFEFF/, '')); }
      catch { throw new Error('Không đọc được JSON trong tệp sao lưu.'); }
      return replace(parsed);
    });
  }

  // The one-time local transfer is a different format from an Orbit backup.
  // Map fields explicitly. In particular, never copy WORK OS settings or access codes.
  const text = value => isText(value) ? value : '';
  function stamp(value, fallback) {
    if (isStamp(value)) return value;
    if (!hasText(value)) return fallback;
    const time = /^\d+$/.test(value) ? Number(value) : Date.parse(value);
    return isStamp(time) ? time : fallback;
  }
  function localDate(raw) {
    const value = text(raw).trim();
    if (isDate(value)) return value;
    const parts = /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/.exec(value);
    if (!parts) return '';
    const date = [parts[3], parts[2].padStart(2, '0'), parts[1].padStart(2, '0')].join('-');
    return isDate(date) ? date : '';
  }
  function noteText(n) {
    if (hasText(n.text) || !hasText(n.html)) return text(n.text);
    // Template content remains inert. Neither remote sources nor handlers are activated.
    const template = document.createElement('template');
    template.innerHTML = n.html;
    const fragment = template.content;
    fragment.querySelectorAll('script,style,iframe,object,embed').forEach(el => el.remove());
    fragment.querySelectorAll('br,div,p,li,h1,h2,h3').forEach(el => el.after('\n'));
    return fragment.textContent.replace(/\n+$/, '');
  }
  function pick(record, keys) {
    const subset = {};
    for (const key of keys) {
      const value = record[key];
      if (isText(value) || Number.isFinite(value) || typeof value === 'boolean') subset[key] = value;
    }
    return subset;
  }
  function migrate(payload) {
    const source = payload.state;
    check(isObject(source) && Array.isArray(source.tasks) && Array.isArray(payload.notes) &&
      Array.isArray(payload.folders), 'bản chuyển cục bộ');
    check(Array.isArray(payload.files) && !payload.files.length &&
      !source.resources?.some(r => r.kind === 'file'), 'bản chuyển có tệp ngoài ghi chú');
    const now = Date.now();
    const next = defaults();
    const colors = ['#72AAFF', '#62D6B1', '#FFAE77'];
    const palette = {
      blue: '#72AAFF', violet: '#B79AFF', mint: '#62D6B1', green: '#62D6B1',
      amber: '#FFBE64', pink: '#F299CA', red: '#F88C8C', orange: '#FFAE77'
    };
    const project = (p, i) => ({
      id: p.id, name: p.name,
      color: isColor(p.color) ? p.color : palette[p.color] || colors[i % colors.length]
    });
    if (source.workspaces?.length) next.projects = source.workspaces.map(project);
    const projectIds = new Set(next.projects.map(p => p.id));
    for (const p of source.projects || []) {
      if (projectIds.has(p.id)) continue;
      next.projects.push({ ...project(p, next.projects.length), workspace: text(p.area) });
      projectIds.add(p.id);
    }
    const projectOf = item => [item.projectId, item.area].find(id => projectIds.has(id)) || next.projects[0]?.id || '';
    next.folders = payload.folders.map(f => ({ id: f.id, name: f.name }));
    next.notes = payload.notes.map(n => {
      const updated = stamp(n.updated, now);
      return {
        id: n.id, title: text(n.title), text: noteText(n), folder: text(n.folder), pinned: !!n.pinned,
        created: stamp(n.created || n.createdAt, updated), updated,
        deleted: stamp(n.deletedAt, null),
        images: (n.images || []).map(img => ({ id: img.id || newID(), name: text(img.name), data: img.data }))
      };
    });
    function addTask(t, trashed) {
      const created = stamp(t.createdAt, now);
      const done = t.status === 'Đã làm xong';
      const updated = stamp(t.updatedAt, stamp(t.completedAt, created));
      const date = localDate(t.deadline);
      const time = isTime(t.deadlineTime) ? t.deadlineTime : '';
      const original = pick(t, ['area', 'projectId', 'assignee', 'owner', 'type', 'received', 'deadline',
        'deadlineTime', 'status', 'priority', 'recurringType', 'recurringNext', 'reminderMinutes',
        'boardColumnId', 'archivedAt', 'trashGroupId', 'trashRootId']);
      if (Array.isArray(t.attachmentIds)) original.attachmentIds = t.attachmentIds.filter(isID);
      next.tasks.push({
        id: t.id, title: t.title, detail: text(t.note), project: projectOf(t), date, time,
        priority: ['Gấp', 'Cao'].includes(t.priority) ? 2 : t.priority === 'Thấp' ? 0 : 1,
        minutes: Number.isFinite(t.minutes) && t.minutes >= 0 ? t.minutes : 0,
        done, doneAt: done ? stamp(t.completedAt, updated) : null,
        created, updated, deleted: stamp(t.trashedAt || t.deletedAt || t.archivedAt, trashed ? now : null),
        order: next.tasks.length, steps: [], noteId: text(t.noteId), parentId: text(t.parentId), original
      });
    }
    source.tasks.forEach(t => addTask(t, false));
    (source.trashTasks || []).forEach(t => addTask(t, true));
    const resources = source.resources || source.links || [];
    next.links = resources.map(r => ({
      id: r.id, title: r.name || r.title || r.url, url: text(r.url).trim(),
      detail: text(r.description || r.purpose || r.note), project: projectOf(r),
      created: stamp(r.createdAt, now), pinned: !!r.pinned, category: text(r.category),
      tags: Array.isArray(r.tags) ? r.tags.filter(isText) : [], folderId: text(r.folderId)
    }));
    if (source.resourceFolders?.length) {
      next.settings.resourceFolders = source.resourceFolders.map(f => pick(f, ['id', 'name', 'area', 'parentId']));
    }
    return next;
  }
  function importSeed(payload) {
    return enqueue(async () => {
      check(isObject(payload) && payload.format === 'workos-local-1' && isID(payload.id), 'mã chuyển');
      if (imported === payload.id) return notify();
      if (revision || JSON.stringify(data) !== JSON.stringify(defaults())) {
        throw new Error('Ứng dụng đã có dữ liệu. Đã giữ nguyên kho hiện tại.');
      }
      return replace(migrate(payload), payload.id);
    });
  }
  window.Vault = Object.freeze({ ready, data, newID, save, flush, backup, restore, importSeed });
  window.orbitImportSeed = async payload => {
    await window.orbitReady;
    return importSeed(payload);
  };
})();
