(function (root) {
  'use strict';
  const M = root.MHRV2 = root.MHRV2 || {};
  const memory = new Map();
  const prefix = 'mhr-review-v2-';
  const eventTypes = ['map', 'compare', 'investigate', 'brief', 'approve_review', 'close', 'hold'];
  let storage;
  try { storage = root.localStorage; } catch (_) { storage = null; }
  const empty = id => ({ version: 2, scenarioId: id, events: [] });
  const clone = value => JSON.parse(JSON.stringify(value));
  function write(id, log) {
    memory.set(id, clone(log));
    if (storage) { try { storage.setItem(prefix + id, JSON.stringify(log)); } catch (_) { storage = null; } }
  }
  function replay(id, log) {
    if (!log || log.version !== 2 || log.scenarioId !== id || !Array.isArray(log.events) || log.events.length > 200) throw new Error('Invalid investigation record.');
    return log.events.reduce((state, event) => {
      if (!event || typeof event !== 'object' || !eventTypes.includes(event.type)
        || (event.id !== undefined && typeof event.id !== 'string')
        || (event.reason !== undefined && typeof event.reason !== 'string')) throw new Error('Invalid investigation event.');
      return M.transition(state, event);
    }, M.createCase(id));
  }
  function read(id) {
    M.createCase(id);
    let log = memory.get(id) || empty(id);
    if (storage) {
      try {
        const raw = storage.getItem(prefix + id);
        try { log = raw === null ? empty(id) : JSON.parse(raw); } catch (_) { log = null; }
      } catch (_) { storage = null; }
    }
    try {
      const state = replay(id, log); memory.set(id, clone(log)); return { log, state };
    } catch (_) { log = empty(id); write(id, log); return { log, state: M.createCase(id) }; }
  }
  M.caseStore = {
    load(id) { return read(id).state; },
    saveEvent(id, event) {
      const current = read(id); const input = typeof event === 'string' ? { type: event } : event;
      if (!input || !eventTypes.includes(input.type)) throw new Error('Unknown investigation event.');
      const saved = { type: input.type };
      for (const key of ['id', 'reason']) if (input[key] !== undefined) saved[key] = input[key];
      const nextLog = { version: 2, scenarioId: id, events: [...current.log.events, saved] };
      const next = replay(id, nextLog);
      if (saved.id && current.state.processedEvents.includes(saved.id)) return current.state;
      write(id, nextLog); return next;
    },
    reset(id) { const state = M.createCase(id); write(id, empty(id)); return state; },
    get canPersist() { return Boolean(storage); }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
})(globalThis);
