/* Avra language support for the apps with no build step.
   The original is packages/platform/i18n/standalone/avra-i18n.js. Each app has its own copy, so it
   works alone; a test there keeps the copies the same.

   The app is written in one language, `source`. `messages` holds the others, and each text is its own
   key: {es: {"Start": "Empezar"}}. A text with no translation stays in the source language. */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'avraverse.locale'; /* the same as packages/platform/i18n/locale.ts */
  var NAMES = { 'en-US': 'English (US)', 'en-GB': 'English (UK)', es: 'Español', it: 'Italiano', fr: 'Français', de: 'Deutsch', pt: 'Português', ko: '한국어', ja: '日本語' };
  var FALLBACK = 'en-US';

  /* The old single 'en' choice is now en-US; en-GB is UK spellings of the same texts. */
  function normalize(locale) { return locale === 'en' ? 'en-US' : locale; }
  var ATTRIBUTES = ['aria-label', 'title', 'placeholder'];

  /* The language chosen in the app or, until then, the device's; English when the app has neither. */
  function sharedProfileLocale(locales, storage) {
    try {
      var raw = storage().getItem('avraverse.profile');
      if (!raw && global.document) {
        var match = global.document.cookie.match(/(?:^|; )avraverse\.profile=([^;]*)/);
        if (match) raw = decodeURIComponent(match[1]);
      }
      var profile = raw ? JSON.parse(raw) : null;
      if (profile && profile.saved === true && locales.indexOf(normalize(profile.language)) !== -1) return normalize(profile.language);
    } catch (e) { /* Shared profile is optional. */ }
    return null;
  }

  function startLocale(locales, storage, preferred, source) {
    var shared = sharedProfileLocale(locales, storage);
    if (shared) return shared;
    try {
      var saved = normalize(storage().getItem(STORAGE_KEY));
      if (locales.indexOf(saved) !== -1) return saved;
    } catch (e) { /* Storage can be blocked; the device's language still works. */ }
    for (var i = 0; i < preferred.length; i++) {
      var tag = preferred[i].toLowerCase();
      var language = tag === 'en-gb' || tag.indexOf('en-gb-') === 0 ? 'en-GB' : normalize(tag.split('-')[0]);
      if (locales.indexOf(language) !== -1) return language;
    }
    return locales.indexOf(FALLBACK) !== -1 ? FALLBACK : source;
  }

  function saveLocale(storage, locale) {
    try { storage().setItem(STORAGE_KEY, locale); return true; } catch (e) { return false; }
  }

  function create(source, messages) {
    source = normalize(source);
    if (messages.en && !messages['en-US']) messages['en-US'] = messages.en;
    var locales = Object.keys(NAMES).filter(function (l) { return l === source || messages[l]; });
    var storage = function () { return global.localStorage; };
    var locale = startLocale(locales, storage, global.navigator.languages || [global.navigator.language || ''], source);
    /* The source language may still carry spelling variants (en-US colour -> color). */
    var texts = messages[locale] || {};

    function has(text) { return Object.prototype.hasOwnProperty.call(texts, text); }

    /* tr('Round {r} of {n}', {r: 1, n: 10}) */
    function tr(text, params) {
      return (has(text) ? texts[text] : text).replace(/\{(\w+)\}/g, function (whole, name) {
        return params && name in params ? String(params[name]) : whole;
      });
    }

    /* Content in one language, such as a Spanish exam, is marked translate="no" in the HTML. */
    function translatable(element) {
      var marked = element.closest('[translate]');
      return !marked || marked.getAttribute('translate') !== 'no';
    }

    /* Translates the texts and labels written in the HTML. Call it before the app adds its own. */
    function translatePage(root) {
      global.document.documentElement.lang = locale;
      if (locale === source && !messages[locale]) return;
      root.querySelectorAll('[translate="yes"]').forEach(function (element) { element.lang = locale; });
      var walker = global.document.createTreeWalker(root, 4 /* text */);
      for (var node = walker.nextNode(); node; node = walker.nextNode()) {
        if (/^(SCRIPT|STYLE)$/.test(node.parentNode.nodeName) || !translatable(node.parentNode)) continue;
        var key = node.data.trim().replace(/\s+/g, ' ');
        if (key && has(key)) node.data = node.data.match(/^\s*/)[0] + texts[key] + node.data.match(/\s*$/)[0];
      }
      root.querySelectorAll('[' + ATTRIBUTES.join('],[') + ']').forEach(function (element) {
        if (translatable(element)) ATTRIBUTES.forEach(function (name) {
          var value = element.getAttribute(name);
          if (value && has(value)) element.setAttribute(name, texts[value]);
        });
      });
    }

    /* Fills a <select> with the languages, each in its own words. A change opens the app again in it. */
    function bindSelect(select) {
      locales.forEach(function (l) {
        var option = global.document.createElement('option');
        option.value = option.lang = l;
        option.textContent = NAMES[l];
        select.appendChild(option);
      });
      select.value = locale;
      select.addEventListener('change', function () {
        if (saveLocale(storage, select.value)) global.location.reload();
      });
    }

    return { locale: locale, tr: tr, translatePage: translatePage, bindSelect: bindSelect };
  }

  global.AvraI18n = { create: create, NAMES: NAMES };
})(window);
