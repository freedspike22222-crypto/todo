'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('../todo-core.js');

function sample() {
  return [
    { id: 'a', title: '牛乳を買う', done: false, createdAt: 1 },
    { id: 'b', title: 'レポートを書く', done: true, createdAt: 2 },
    { id: 'c', title: 'ジムに行く', done: false, createdAt: 3 },
  ];
}

test('addTodo: 前後の空白を除いて末尾に追加する', () => {
  const todos = Core.addTodo([], '  牛乳を買う  ', { id: 'x', now: 100 });
  assert.deepEqual(todos, [{ id: 'x', title: '牛乳を買う', done: false, createdAt: 100 }]);
});

test('addTodo: 空や空白だけなら何もしない(同じ配列を返す)', () => {
  const before = sample();
  assert.equal(Core.addTodo(before, ''), before);
  assert.equal(Core.addTodo(before, '   \n\t'), before);
  assert.equal(Core.addTodo(before, null), before);
});

test('addTodo: 元の配列を変更しない', () => {
  const before = sample();
  const snapshot = JSON.stringify(before);
  Core.addTodo(before, '新しい項目');
  assert.equal(JSON.stringify(before), snapshot);
});

test('addTodo: 長すぎるタイトルは切り詰める', () => {
  const todos = Core.addTodo([], 'あ'.repeat(500));
  assert.equal(todos[0].title.length, Core.MAX_TITLE_LENGTH);
});

test('addTodo: id を指定しなければ重複しない id を振る', () => {
  let todos = [];
  for (let i = 0; i < 50; i++) todos = Core.addTodo(todos, 'item ' + i);
  assert.equal(new Set(todos.map((t) => t.id)).size, 50);
});

test('toggleTodo: 指定した項目だけ完了/未完了を切り替える', () => {
  const before = sample();
  const after = Core.toggleTodo(before, 'a');
  assert.equal(after[0].done, true);
  assert.equal(after[1], before[1]);
  assert.equal(before[0].done, false);
  assert.equal(Core.toggleTodo(after, 'a')[0].done, false);
});

test('updateTitle: タイトルを書き換える', () => {
  const after = Core.updateTitle(sample(), 'a', '  牛乳と卵を買う ');
  assert.equal(after[0].title, '牛乳と卵を買う');
  assert.equal(after.length, 3);
});

test('updateTitle: 空にしたら項目を削除する', () => {
  const after = Core.updateTitle(sample(), 'b', '   ');
  assert.deepEqual(after.map((t) => t.id), ['a', 'c']);
});

test('removeTodo: 指定した項目を削除する', () => {
  assert.deepEqual(Core.removeTodo(sample(), 'c').map((t) => t.id), ['a', 'b']);
  assert.equal(Core.removeTodo(sample(), 'nope').length, 3);
});

test('clearCompleted: 完了済みだけを削除する', () => {
  assert.deepEqual(Core.clearCompleted(sample()).map((t) => t.id), ['a', 'c']);
});

test('setAllDone: すべてを完了/未完了にする', () => {
  const before = sample();
  const allDone = Core.setAllDone(before, true);
  assert.ok(allDone.every((t) => t.done));
  assert.equal(allDone[1], before[1], '変わらない項目はそのまま使う');
  assert.ok(Core.setAllDone(allDone, false).every((t) => !t.done));
});

test('filterTodos: 絞り込み', () => {
  const todos = sample();
  assert.deepEqual(Core.filterTodos(todos, 'all').map((t) => t.id), ['a', 'b', 'c']);
  assert.deepEqual(Core.filterTodos(todos, 'active').map((t) => t.id), ['a', 'c']);
  assert.deepEqual(Core.filterTodos(todos, 'completed').map((t) => t.id), ['b']);
  assert.deepEqual(Core.filterTodos(todos, 'unknown').map((t) => t.id), ['a', 'b', 'c']);
});

test('countActive: 未完了の件数', () => {
  assert.equal(Core.countActive(sample()), 2);
  assert.equal(Core.countActive([]), 0);
});

test('isValidFilter', () => {
  assert.ok(Core.isValidFilter('all'));
  assert.ok(Core.isValidFilter('active'));
  assert.ok(Core.isValidFilter('completed'));
  assert.ok(!Core.isValidFilter('done'));
  assert.ok(!Core.isValidFilter(''));
});

test('parseTodos: 保存データがない・壊れているときは空', () => {
  assert.deepEqual(Core.parseTodos(null), []);
  assert.deepEqual(Core.parseTodos(''), []);
  assert.deepEqual(Core.parseTodos('{壊れた JSON'), []);
  assert.deepEqual(Core.parseTodos('{"id":"a"}'), []);
});

test('parseTodos: 不正な項目や重複した id は読み飛ばす', () => {
  const raw = JSON.stringify([
    { id: 'a', title: 'OK', done: true, createdAt: 5 },
    { id: 'a', title: '重複', done: false },
    { id: '', title: 'id が空' },
    { id: 3, title: 'id が数値' },
    { id: 'b', title: '   ' },
    { id: 'c', title: 'done が文字列', done: 'yes' },
    null,
    'text',
  ]);
  assert.deepEqual(Core.parseTodos(raw), [
    { id: 'a', title: 'OK', done: true, createdAt: 5 },
    { id: 'c', title: 'done が文字列', done: false, createdAt: 0 },
  ]);
});

test('serializeTodos → parseTodos で元に戻る', () => {
  const todos = sample();
  assert.deepEqual(Core.parseTodos(Core.serializeTodos(todos)), todos);
});
