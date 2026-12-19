/* Copyright (c) 2026 Julian W. Landaw | SPDX-License-Identifier: MIT */
(() => {
  const root = document.documentElement;
  const key = 'physio.theme';
  try {
    if (localStorage.getItem(key) === 'dark') root.dataset.theme = 'dark';
  } catch {
    // File URLs and private browsing can disable storage.
  }
  function syncButtons() {
    const dark = root.dataset.theme === 'dark';
    document.querySelectorAll('[data-theme-switch]').forEach((button) => {
      button.setAttribute('aria-pressed', String(dark));
      button.title = dark ? 'Use light mode' : 'Use dark mode';
    });
  }
  document.addEventListener('DOMContentLoaded', syncButtons);
  document.addEventListener('click', (event) => {
    if (!event.target.closest('[data-theme-switch]')) return;
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(key, root.dataset.theme);
    } catch {
      /* Still switch this page. */
    }
    syncButtons();
    document.dispatchEvent(new Event('physio:theme'));
  });
})();
