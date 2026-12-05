// やることリストのデータ操作(画面に依存しない純粋な関数だけを置く)。
// ブラウザでは window.TodoCore として、Node.js では require() で使える。
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.TodoCore = api;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FILTERS = ['all', 'active', 'completed'];
  const MAX_TITLE_LENGTH = 200;

  function newId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }

  // 前後の空白を除き、長すぎる文字列を切り詰める。空なら null。
  function normalizeTitle(title) {
    if (typeof title !== 'string') return null;
    const trimmed = title.trim();
    if (trimmed === '') return null;
    return trimmed.slice(0, MAX_TITLE_LENGTH);
  }

  function addTodo(todos, title, options) {
    const normalized = normalizeTitle(title);
    if (normalized === null) return todos;
    const opts = options || {};
    const todo = {
      id: opts.id || newId(),
      title: normalized,
      done: false,
      createdAt: typeof opts.now === 'number' ? opts.now : Date.now(),
    };
    return todos.concat([todo]);
  }

  function toggleTodo(todos, id) {
    return todos.map((t) => (t.id === id ? Object.assign({}, t, { done: !t.done }) : t));
  }

  // 空のタイトルで更新したら削除する(一般的な TODO アプリの挙動)。
  function updateTitle(todos, id, title) {
    const normalized = normalizeTitle(title);
    if (normalized === null) return removeTodo(todos, id);
    return todos.map((t) => (t.id === id ? Object.assign({}, t, { title: normalized }) : t));
  }

  function removeTodo(todos, id) {
    return todos.filter((t) => t.id !== id);
  }

  function clearCompleted(todos) {
    return todos.filter((t) => !t.done);
  }

  function setAllDone(todos, done) {
    return todos.map((t) => (t.done === done ? t : Object.assign({}, t, { done: done })));
  }

  function filterTodos(todos, filter) {
    if (filter === 'active') return todos.filter((t) => !t.done);
    if (filter === 'completed') return todos.filter((t) => t.done);
    return todos;
  }

  function countActive(todos) {
    return todos.filter((t) => !t.done).length;
  }

  function isValidFilter(filter) {
    return FILTERS.indexOf(filter) !== -1;
  }

  // 保存データを読み込む。壊れたデータや不正な項目は読み飛ばす。
  function parseTodos(raw) {
    if (typeof raw !== 'string' || raw === '') return [];
    let data;
    try {
      data = JSON.parse(raw);
    } catch (e) {
      return [];
    }
    if (!Array.isArray(data)) return [];
    const seen = new Set();
    const result = [];
    for (const item of data) {
      if (!item || typeof item !== 'object') continue;
      if (typeof item.id !== 'string' || item.id === '' || seen.has(item.id)) continue;
      const title = normalizeTitle(item.title);
      if (title === null) continue;
      seen.add(item.id);
      result.push({
        id: item.id,
        title: title,
        done: item.done === true,
        createdAt: typeof item.createdAt === 'number' ? item.createdAt : 0,
      });
    }
    return result;
  }

  function serializeTodos(todos) {
    return JSON.stringify(todos);
  }

  return {
    FILTERS,
    MAX_TITLE_LENGTH,
    addTodo,
    toggleTodo,
    updateTitle,
    removeTodo,
    clearCompleted,
    setAllDone,
    filterTodos,
    countActive,
    isValidFilter,
    parseTodos,
    serializeTodos,
  };
});
