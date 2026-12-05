# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

A browser-only todo app (Japanese UI). Plain HTML/CSS/JavaScript: no build step, no dependencies. Opening `index.html` directly from disk (`file://`) must keep working, so do not switch to ES modules (`<script type="module">` is blocked on `file://`) or add anything that needs a server.

## Commands

- Run the app: open `index.html` in a browser.
- Tests: `npm test` (Node's built-in `node --test`; picks up `test/*.test.js`). Run one file: `node --test test/todo-core.test.js`.

## Architecture

- `todo-core.js`: pure, immutable data functions (add/toggle/edit/remove/filter, plus `parseTodos`, which validates data loaded from storage). It is wrapped so it works as `window.TodoCore` in the browser and via `require()` in Node. All logic that can be tested without a DOM goes here, with tests in `test/`.
- `app.js`: DOM layer. It holds a `state` object (`todos`, `filter`, `editingId`), and every change goes through `update()`, which saves and then re-renders the whole list. Re-rendering recreates elements, so `captureFocus`/`restoreFocus` keep keyboard focus in place, and the `rendering` flag stops `focusout` from the removed edit input being read as "commit edit".
- Storage: `localStorage` key `todo-app.v1`. If the stored format changes, use a new key or migrate in `parseTodos`.
- The filter is kept in the URL hash (`#/`, `#/active`, `#/completed`). The `storage` event keeps several open tabs in sync.
- When editing, Enter during Japanese IME composition (`isComposing` / keyCode 229) must not commit the edit.

## Repository

This is its own git repository, separate from the parent `C:\claude code` repo (which ignores `todo/`). Remote `origin` is the public GitHub repo `freedspike22222-crypto/todo` (branch `main`). GitHub Pages serves the repo root of `main` at https://freedspike22222-crypto.github.io/todo/, so every push to `main` deploys.

Also deployed to Vercel (project `todo` in team `abc-cdd1`, production URL https://todo-two-beta-83.vercel.app/), with no build step: the repo root is served. Vercel is not connected to the GitHub repo, so pushes do not deploy there; redeploy with `vercel deploy --prod` from this folder (`.vercel/` holds the project link and is gitignored). Git user name/email are set in the repo-local config only.
