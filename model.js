'use strict';
const SchoolModel = (() => {
  const participates = status => status === 'participated' || status === 'winner';
  const coverage = (n, total) => total ? Math.round(100 * n / total) : 0;
  const object = x => !!x && typeof x === 'object' && !Array.isArray(x);
  function check(ok) { if (!ok) throw new Error('Некорректные данные'); }
  const validId = id => typeof id === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(id)
    && !(id in Object.prototype);
  function fields(row, strings, numbers = [], flags = []) {
    check(object(row));
    for (const k of strings) check(!(k in row) || typeof row[k] === 'string');
    for (const k of numbers) check(!(k in row) || (Number.isSafeInteger(row[k]) && row[k] >= 0));
    for (const k of flags) check(!(k in row) || typeof row[k] === 'boolean');
  }
  function records(rows, label) {
    check(Array.isArray(rows));
    const ids = new Set();
    for (const row of rows) {
      check(object(row) && validId(row.id) && !ids.has(row.id));
      ids.add(row.id);
      check(typeof row[label] === 'string' && row[label].trim());
      if ('customFields' in row) {
        check(Array.isArray(row.customFields));
        for (const f of row.customFields) {
          check(object(f) && typeof f.name === 'string' && f.name.trim() &&
            f.name.length <= 60 && typeof f.value === 'string' && f.value.length <= 200);
        }
      }
    }
  }
  // Validate first. Preserve the original fields, including optional extensions.
  function validate(d) {
    check(object(d) && object(d.parts));
    records(d.schools, 'name');
    records(d.events, 'name');
    const tasks = d.tasks === undefined ? [] : d.tasks;
    records(tasks, 'text');
    for (const t of tasks) fields(t, ['due'], [], ['done']);
    for (const s of d.schools)
      fields(s, ['contactName','contactPhone','territory'], ['siteCount','sitePlan'], ['archived']);
    for (const e of d.events) {
      fields(e, ['level','type','start','end','deadline','note','project','status'], ['planReg'], ['archived']);
      check(['','planned','active','done','cancelled'].includes(e.status || ''));
    }
    for (const [eventId, marks] of Object.entries(d.parts)) {
      check(validId(eventId) && object(marks));
      for (const [schoolId, mark] of Object.entries(marks)) {
        check(validId(schoolId));
        fields(mark, ['note','status'], ['plan','count','attended'], ['reported']);
        check(['none','applied','participated','winner'].includes(mark.status ?? 'none'));
      }
    }
    return { schools: d.schools, events: d.events, parts: d.parts, tasks };
  }
  function fromBackup(d) {
    check(object(d) && (d.app === undefined || d.app === 'dvizhenie-pervye') &&
      (d.version === undefined || d.version === 1));
    return validate(d.parts === undefined ? {...d, parts: {}} : d);
  }
  // Unlike JSON.stringify alone this also compares jsonb documents after key reordering.
  function canonical(value) {
    if (Array.isArray(value)) return value.map(canonical);
    if (!object(value)) return value;
    return Object.fromEntries(Object.keys(value).sort().map(k => [k,canonical(value[k])]));
  }
  const equal = (a,b) => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
  return { participates, coverage, validate, fromBackup, equal };
})();
