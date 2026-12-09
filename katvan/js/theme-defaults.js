/* כתבן: theme colours until Otzaria sends its own (plugin.boot / theme.changed).
 * Kept in JS so the style sheets hold no raw colours. Set only when the host
 * has not already defined the variables. */
(function () {
  'use strict';
  var D = {
    '--color-primary': '#765A36',
    '--color-on-primary': '#FFFFFF',
    '--color-primary-container': '#FFDDB4',
    '--color-on-primary-container': '#2A1800',
    '--color-secondary': '#6E5B44',
    '--color-on-secondary': '#FFFFFF',
    '--color-secondary-container': '#F8DEC0',
    '--color-on-secondary-container': '#261906',
    '--color-tertiary': '#536442',
    '--color-on-tertiary': '#FFFFFF',
    '--color-tertiary-container': '#D6EABE',
    '--color-on-tertiary-container': '#111F05',
    '--color-surface': '#FFF8F4',
    '--color-on-surface': '#1F1B16',
    '--color-on-surface-variant': '#4F4539',
    '--color-surface-container-lowest': '#FFFFFF',
    '--color-surface-container-low': '#FBF2EA',
    '--color-surface-container': '#F5ECE4',
    '--color-surface-container-high': '#EFE6DE',
    '--color-surface-container-highest': '#EAE1D9',
    '--color-error': '#BA1A1A',
    '--color-on-error': '#FFFFFF',
    '--color-error-container': '#FFDAD6',
    '--color-on-error-container': '#410002',
    '--color-outline': '#817567',
    '--color-outline-variant': '#D3C4B4',
    '--color-inverse-surface': '#352F2A',
    '--color-on-inverse-surface': '#F9EFE7',
    '--color-shadow': '#000000',
    '--color-scrim': '#000000'
  };
  var root = document.documentElement, cs = getComputedStyle(root);
  if (cs.getPropertyValue('--color-primary').trim()) return;
  Object.keys(D).forEach(function (k) { root.style.setProperty(k, D[k]); });
})();
