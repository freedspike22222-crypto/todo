// 画面の表示と操作。データ操作は todo-core.js(window.TodoCore)に任せる。
(function () {
  'use strict';

  const Core = window.TodoCore;
  const STORAGE_KEY = 'todo-app.v1';

  const EMPTY_MESSAGES = {
    all: 'まだやることはありません。上の入力欄から追加しましょう。',
    active: '未完了のやることはありません。',
    completed: '完了したやることはありません。',
  };

  const els = {
    form: document.getElementById('new-todo-form'),
    input: document.getElementById('new-todo'),
    toolbar: document.getElementById('toolbar'),
    toggleAll: document.getElementById('toggle-all'),
    list: document.getElementById('todo-list'),
    empty: document.getElementById('empty'),
    footer: document.getElementById('footer'),
    count: document.getElementById('count'),
    filterLinks: Array.from(document.querySelectorAll('[data-filter]')),
    clearCompleted: document.getElementById('clear-completed'),
    storageWarning: document.getElementById('storage-warning'),
  };

  const state = {
    todos: load(),
    filter: filterFromHash(),
    editingId: null,
  };

  // 再描画中に、作り直しで消える入力欄の focusout を「編集確定」と誤解しないための目印。
  let rendering = false;

  // ---- 保存と読み込み ----

  function load() {
    try {
      return Core.parseTodos(localStorage.getItem(STORAGE_KEY));
    } catch (e) {
      els.storageWarning.hidden = false;
      return [];
    }
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, Core.serializeTodos(state.todos));
      els.storageWarning.hidden = true;
    } catch (e) {
      els.storageWarning.hidden = false;
    }
  }

  function filterFromHash() {
    const name = location.hash.replace(/^#\/?/, '') || 'all';
    return Core.isValidFilter(name) ? name : 'all';
  }

  function update(nextTodos) {
    if (nextTodos === state.todos) return;
    state.todos = nextTodos;
    save();
    render();
  }

  // ---- 表示 ----

  function render() {
    rendering = true;
    try {
      renderNow();
    } finally {
      rendering = false;
    }
  }

  function renderNow() {
    const focus = captureFocus();
    const draft = captureDraft();

    if (state.editingId && !state.todos.some((t) => t.id === state.editingId)) {
      state.editingId = null;
    }

    const visible = Core.filterTodos(state.todos, state.filter);
    const hasTodos = state.todos.length > 0;
    const active = Core.countActive(state.todos);

    els.list.replaceChildren(...visible.map((t) => renderItem(t, draft)));

    els.empty.hidden = visible.length > 0;
    els.empty.textContent = hasTodos ? EMPTY_MESSAGES[state.filter] : EMPTY_MESSAGES.all;

    els.toolbar.hidden = !hasTodos;
    els.footer.hidden = !hasTodos;
    els.toggleAll.checked = hasTodos && active === 0;
    els.count.textContent = '残り ' + active + ' 件';
    els.clearCompleted.hidden = active === state.todos.length;

    for (const link of els.filterLinks) {
      const current = link.dataset.filter === state.filter;
      link.classList.toggle('selected', current);
      if (current) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    }

    restoreFocus(focus);
  }

  function renderItem(todo, draft) {
    const li = document.createElement('li');
    li.className = todo.done ? 'todo done' : 'todo';
    li.dataset.id = todo.id;

    const check = document.createElement('input');
    check.type = 'checkbox';
    check.className = 'todo-check';
    check.checked = todo.done;
    check.dataset.action = 'toggle';
    check.setAttribute('aria-label', todo.title);
    li.append(check);

    if (todo.id === state.editingId) {
      const edit = document.createElement('input');
      edit.type = 'text';
      edit.className = 'todo-edit';
      edit.value = draft !== null ? draft : todo.title;
      edit.maxLength = Core.MAX_TITLE_LENGTH;
      edit.dataset.action = 'edit-input';
      edit.setAttribute('aria-label', '「' + todo.title + '」を編集中');
      li.append(edit);
      return li;
    }

    const title = document.createElement('span');
    title.className = 'todo-title';
    title.textContent = todo.title;
    li.append(title);
    li.append(iconButton('edit', '✎', '「' + todo.title + '」を編集'));
    li.append(iconButton('delete', '×', '「' + todo.title + '」を削除'));
    return li;
  }

  function iconButton(action, symbol, label) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'icon-btn ' + action;
    button.dataset.action = action;
    button.textContent = symbol;
    button.setAttribute('aria-label', label);
    button.title = label;
    return button;
  }

  // 再描画で要素が作り直されても、キーボード操作の位置を見失わないようにする。
  function captureFocus() {
    const el = document.activeElement;
    if (!el || !els.list.contains(el)) return null;
    const li = el.closest('li[data-id]');
    if (!li) return null;
    return {
      id: li.dataset.id,
      action: el.dataset.action,
      index: Array.prototype.indexOf.call(els.list.children, li),
    };
  }

  function restoreFocus(prev) {
    if (state.editingId) {
      const input = els.list.querySelector('.todo-edit');
      if (input) {
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      }
      return;
    }
    if (!prev) return;

    let target = findControl(prev.id, prev.action);
    if (!target && prev.action === 'edit-input') {
      target = findControl(prev.id, 'edit');
    }
    if (!target) {
      // 項目が消えた(削除・絞り込み)ときは、同じ位置の項目へ移る。
      const items = els.list.children;
      const li = items[Math.min(prev.index, items.length - 1)];
      target = li
        ? li.querySelector('[data-action="' + prev.action + '"]') || li.querySelector('.todo-check')
        : els.input;
    }
    if (target) target.focus();
  }

  function findControl(id, action) {
    for (const li of els.list.children) {
      if (li.dataset.id === id) return li.querySelector('[data-action="' + action + '"]');
    }
    return null;
  }

  // 編集中に他のタブの変更で再描画しても、入力途中の文字を残す。
  function captureDraft() {
    const input = els.list.querySelector('.todo-edit');
    if (!input) return null;
    return input.closest('li').dataset.id === state.editingId ? input.value : null;
  }

  // ---- 編集 ----

  function idOf(el) {
    const li = el.closest('li[data-id]');
    return li ? li.dataset.id : null;
  }

  function startEdit(id) {
    state.editingId = id;
    render();
  }

  function finishEdit(id, value) {
    if (state.editingId !== id) return;
    state.editingId = null;
    update(Core.updateTitle(state.todos, id, value));
  }

  function cancelEdit() {
    state.editingId = null;
    render();
  }

  // ---- 操作 ----

  els.form.addEventListener('submit', (e) => {
    e.preventDefault();
    const next = Core.addTodo(state.todos, els.input.value);
    if (next !== state.todos) {
      els.input.value = '';
      update(next);
    }
    els.input.focus();
  });

  els.toggleAll.addEventListener('change', () => {
    update(Core.setAllDone(state.todos, els.toggleAll.checked));
  });

  els.clearCompleted.addEventListener('click', () => {
    update(Core.clearCompleted(state.todos));
    els.input.focus();
  });

  els.list.addEventListener('change', (e) => {
    if (e.target.dataset.action === 'toggle') {
      update(Core.toggleTodo(state.todos, idOf(e.target)));
    }
  });

  els.list.addEventListener('click', (e) => {
    const button = e.target.closest('button[data-action]');
    if (!button) return;
    const id = idOf(button);
    if (button.dataset.action === 'delete') {
      update(Core.removeTodo(state.todos, id));
    } else if (button.dataset.action === 'edit') {
      startEdit(id);
    }
  });

  els.list.addEventListener('dblclick', (e) => {
    if (e.target.classList.contains('todo-title')) startEdit(idOf(e.target));
  });

  els.list.addEventListener('keydown', (e) => {
    if (e.target.dataset.action !== 'edit-input') return;
    // 日本語入力の変換確定の Enter では保存しない。
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      finishEdit(idOf(e.target), e.target.value);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      cancelEdit();
    }
  });

  els.list.addEventListener('focusout', (e) => {
    if (rendering) return;
    if (e.target.dataset.action === 'edit-input') {
      finishEdit(idOf(e.target), e.target.value);
    }
  });

  window.addEventListener('hashchange', () => {
    state.filter = filterFromHash();
    render();
  });

  // 同じアプリを別のタブで開いて変更したときに、表示を合わせる。
  window.addEventListener('storage', (e) => {
    if (e.key !== null && e.key !== STORAGE_KEY) return;
    state.todos = Core.parseTodos(e.newValue);
    render();
  });

  render();
})();
