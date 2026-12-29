/*
 * Device-local notebook repository.
 * No DOM dependencies: numbering, reads and writes can be tested independently.
 */
(function (root, factory) {
  const repository = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = repository;
  } else {
    root.MusingsLocal = repository;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createStore({ core, key, storage, locks, onChange = () => {} }) {
    function read() {
      const raw = storage().getItem(key);
      const data = raw === null ? { notes: [], days: {} } : JSON.parse(raw);
      if (!data || !Array.isArray(data.notes) || !data.days ||
          !data.notes.every(core.validNote)) {
        throw Error('Local notebook could not be read. Export or restore a backup before making changes.');
      }
      return data;
    }

    function write(data) {
      storage().setItem(key, JSON.stringify(data));
      onChange(data);
    }

    // Web Locks serialize same-origin writes across tabs where supported.
    function transaction(update) {
      const run = () => {
        const data = read();
        const result = update(data);
        write(data);
        return result;
      };
      return locks?.request
        ? locks.request(key, run)
        : Promise.resolve().then(run);
    }

    function create(input) {
      return transaction(data => {
        const existing = data.notes.find(note => note.id === input.id);
        if (existing) return existing;

        const prior = Math.max(
          data.days[input.date] || 0,
          ...data.notes.filter(note => note.date === input.date).map(note => note.seq)
        );
        const seq = core.nextSeq(prior);
        const note = core.newNote({ ...input, seq });
        if (input.imported) {
          const source = input.imported;
          Object.assign(note, {
            createdAt: source.createdAt,
            updatedAt: source.updatedAt,
            revisitCount: source.revisitCount,
            applyCount: source.applyCount,
            lastRevisitedAt: source.lastRevisitedAt || '',
            lastAppliedAt: source.lastAppliedAt || ''
          });
        }
        data.days[input.date] = seq;
        data.notes.push(note);
        return note;
      });
    }

    function change(id, update) {
      return transaction(data => {
        const index = data.notes.findIndex(note => note.id === id);
        if (index < 0) throw Error('This musing no longer exists.');
        const note = update(data.notes[index]);
        if (note) data.notes[index] = note;
        else data.notes.splice(index, 1);
        return note;
      });
    }

    return { read, write, create, change };
  }

  return { createStore };
});
