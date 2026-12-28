/* Local progress store. Everything stays on the device (localStorage).
   Shape is versioned so a backup from an older build can still be read. */
(function (global) {
  'use strict';

  var KEY = 'mca.state.v1';

  function blank() {
    return {
      v: 1,
      createdAt: new Date().toISOString(),
      lessons: {},        // id -> {done:true, at:iso}
      quiz: {},           // lessonId -> {correct, total, at}
      measurements: [],   // {comp, learner, date, achieved, note}
      bookmarks: [],      // lesson ids
      last: null,         // {route, title, at}
      settings: { showAnswers: true }
    };
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return blank();
      var s = JSON.parse(raw);
      var b = blank();
      // tolerant merge so an old/partial backup never breaks the app
      for (var k in b) if (!(k in s)) s[k] = b[k];
      if (typeof s.lessons !== 'object' || s.lessons === null) s.lessons = {};
      if (typeof s.quiz !== 'object' || s.quiz === null) s.quiz = {};
      if (!Array.isArray(s.measurements)) s.measurements = [];
      if (!Array.isArray(s.bookmarks)) s.bookmarks = [];
      return s;
    } catch (e) {
      console.warn('state unreadable, starting fresh', e);
      return blank();
    }
  }

  var state = load();
  var listeners = [];

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('could not save state', e);
    }
    listeners.forEach(function (fn) { try { fn(state); } catch (e) {} });
  }

  function reset() {
    state = blank();
    save();
  }

  function importState(obj) {
    if (!obj || typeof obj !== 'object') throw new Error('ملف مش صالح');
    var b = blank();
    var merged = b;
    for (var k in b) if (k in obj) merged[k] = obj[k];
    if (typeof merged.lessons !== 'object' || merged.lessons === null) merged.lessons = {};
    if (!Array.isArray(merged.measurements)) merged.measurements = [];
    state = merged;
    save();
    return state;
  }

  function exportState() {
    return JSON.parse(JSON.stringify(state));
  }

  global.Store = {
    get: function () { return state; },
    save: save,
    reset: reset,
    importState: importState,
    exportState: exportState,
    onChange: function (fn) { listeners.push(fn); },
    key: KEY
  };
})(window);
