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
    /* An explicit in-app choice wins over the shared profile (Fabio 2027-01-02:
       Workout language change reverted on reload). Shared profile is only the
       starting point until the user picks a language in an app. */
    try {
      var saved = normalize(storage().getItem(STORAGE_KEY));
      if (locales.indexOf(saved) !== -1) return saved;
    } catch (e) { /* Storage can be blocked; the device's language still works. */ }
    var shared = sharedProfileLocale(locales, storage);
    if (shared) return shared;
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

    /* In-app language bottom sheet, never a native <select> popup: Android clips those
       below the fold with no visible scroll, hiding the last languages (ko/ja).
       Replaces the given element with a button keeping its id/class; the sheet list
       scrolls inside max-height:min(80dvh,...). Default: save + reload (old bindSelect
       behaviour). Pass {value, onPick} for a picker that only reports the choice. */
    function bindSelect(element, opts) {
      opts = opts || {};
      var doc = global.document;
      if (!doc.getElementById('avra-lang-style')) {
        var style = doc.createElement('style');
        style.id = 'avra-lang-style';
        style.textContent = '.avra-lang-trigger{display:inline-flex;align-items:center;justify-content:space-between;gap:.5rem;min-height:44px;padding:.4rem .8rem;border:1px solid currentColor;border-radius:.75rem;background:var(--avra-surface,#fff);color:inherit;font:inherit;cursor:pointer}\n.avra-lang-backdrop{position:fixed;inset:0;z-index:1000;display:flex;align-items:flex-end;justify-content:center;background:rgb(0 0 0/.45)}\n.avra-lang-sheet{display:flex;flex-direction:column;width:min(100%,28rem);max-height:min(80dvh,36rem);padding:.5rem 1rem calc(.75rem + env(safe-area-inset-bottom,0px));border-radius:1.25rem 1.25rem 0 0;background:var(--avra-surface,#fff);color:var(--avra-ink,#111);font-family:var(--avra-font,inherit);box-shadow:0 -.5rem 2rem rgb(0 0 0/.3)}\n.avra-lang-handle{width:2.75rem;height:.3rem;margin:.25rem auto .5rem;border-radius:999px;background:currentColor;opacity:.35}\n.avra-lang-title{margin:0 0 .5rem;font-weight:700;text-align:center}\n.avra-lang-list{overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;scrollbar-width:thin;padding-bottom:env(safe-area-inset-bottom,0px)}\n.avra-lang-list::-webkit-scrollbar{width:6px}\n.avra-lang-list::-webkit-scrollbar-thumb{border-radius:999px;background:rgb(127 127 127/.6)}\n.avra-lang-option{display:flex;align-items:center;justify-content:space-between;width:100%;min-height:52px;padding:.6rem .8rem;border:0;border-bottom:1px solid rgb(127 127 127/.25);background:transparent;color:inherit;font:inherit;font-size:1.05rem;text-align:start;cursor:pointer}\n.avra-lang-option[aria-selected="true"]{font-weight:700}\n.avra-lang-check{min-width:1.5rem;text-align:center}';
        doc.head.appendChild(style);
      }
      var button = doc.createElement('button');
      button.type = 'button';
      if (element.id) button.id = element.id;
      button.className = ('avra-lang-trigger ' + (element.className || '')).trim();
      var label = opts.label || element.getAttribute('aria-label') || 'Language';
      var value = normalize(opts.value || element.value || locale);
      if (locales.indexOf(value) === -1) value = locale;
      function paint() {
        button.value = value;
        button.dataset.value = value;
        button.lang = value;
        button.setAttribute('aria-label', label + ': ' + NAMES[value]);
        button.innerHTML = '';
        var name = doc.createElement('span'); name.textContent = NAMES[value];
        var chevron = doc.createElement('span'); chevron.textContent = '\u25be'; chevron.setAttribute('aria-hidden', 'true');
        button.appendChild(name); button.appendChild(chevron);
      }
      button.setAttribute('aria-haspopup', 'dialog');
      button.setAttribute('aria-expanded', 'false');
      paint();
      /* Apps that set .value from outside dispatch this to repaint the button. */
      button.addEventListener('avra:refresh', function () {
        var next = normalize(button.value);
        if (locales.indexOf(next) !== -1) { value = next; paint(); }
      });
      button.addEventListener('click', function () {
        var backdrop = doc.createElement('div'); backdrop.className = 'avra-lang-backdrop';
        var sheet = doc.createElement('section'); sheet.className = 'avra-lang-sheet';
        sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-label', label);
        var handle = doc.createElement('div'); handle.className = 'avra-lang-handle'; handle.setAttribute('aria-hidden', 'true');
        var title = doc.createElement('p'); title.className = 'avra-lang-title'; title.textContent = label;
        var list = doc.createElement('div'); list.className = 'avra-lang-list';
        list.setAttribute('role', 'listbox'); list.setAttribute('aria-label', label);
        function close() {
          backdrop.remove();
          button.setAttribute('aria-expanded', 'false');
          doc.removeEventListener('keydown', onKey, true);
          button.focus();
        }
        function onKey(event) { if (event.key === 'Escape') { event.preventDefault(); close(); } }
        var buttons = locales.map(function (l) {
          var option = doc.createElement('button');
          option.type = 'button'; option.className = 'avra-lang-option'; option.dataset.value = l; option.lang = l;
          option.setAttribute('role', 'option'); option.setAttribute('aria-selected', String(l === value));
          var name = doc.createElement('span'); name.textContent = NAMES[l];
          var check = doc.createElement('span'); check.className = 'avra-lang-check'; check.setAttribute('aria-hidden', 'true');
          check.textContent = l === value ? '\u2713' : '';
          option.appendChild(name); option.appendChild(check);
          option.addEventListener('click', function () {
            value = l; paint(); close();
            if (opts.onPick) opts.onPick(value);
            else if (saveLocale(storage, value)) global.location.reload();
          });
          list.appendChild(option);
          return option;
        });
        sheet.appendChild(handle); sheet.appendChild(title); sheet.appendChild(list);
        backdrop.appendChild(sheet);
        backdrop.addEventListener('click', function (event) { if (event.target === backdrop) close(); });
        doc.addEventListener('keydown', onKey, true);
        doc.body.appendChild(backdrop);
        button.setAttribute('aria-expanded', 'true');
        var selected = buttons[locales.indexOf(value)] || buttons[0];
        if (selected) selected.focus();
      });
      if (element.parentNode) element.parentNode.replaceChild(button, element);
      return button;
    }

    return { locale: locale, tr: tr, translatePage: translatePage, bindSelect: bindSelect };
  }

  global.AvraI18n = { create: create, NAMES: NAMES };
})(window);
