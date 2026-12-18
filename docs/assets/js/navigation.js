/* Copyright (c) 2026 Julian W. Landaw | SPDX-License-Identifier: MIT */
(() => {
  const button = document.querySelector('.navbar-toggler');
  const menu = document.getElementById(button.getAttribute('aria-controls'));
  function show(open) {
    button.setAttribute('aria-expanded', String(open));
    menu.classList.toggle('show', open);
  }
  button.addEventListener('click', () => show(!menu.classList.contains('show')));
  menu.addEventListener('click', (event) => {
    if (event.target.closest('a')) show(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menu.classList.contains('show')) {
      show(false);
      button.focus();
    }
  });
})();
