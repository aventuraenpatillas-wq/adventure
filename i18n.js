/* Español / English para las páginas públicas.
   Cada página define window.EN = { "texto en español": "English text" } antes de cargar este archivo.
   Traduce el texto, placeholder, aria-label, title y alt, también lo que se agrega después de cargar
   (tours editados en el panel, mensajes de los formularios). */
(function () {
  var EN = window.EN = window.EN || {};
  var RX = window.EN_RX || [];
  var ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
  var SKIP = /^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA)$/;
  var lang = 'es';
  try { lang = localStorage.getItem('lang') === 'en' ? 'en' : 'es'; } catch (e) {}
  var qs = /[?&]lang=(en|es)\b/.exec(location.search);
  if (qs) { lang = qs[1]; try { localStorage.setItem('lang', lang); } catch (e) {} }
  var orig = new WeakMap();
  var title0 = document.title;
  var md = document.querySelector('meta[name="description"]');
  var desc0 = md ? md.getAttribute('content') : '';

  function tr(s) {
    if (lang !== 'en' || s == null) return s;
    var t = String(s).trim();
    if (!t) return s;
    var e = EN[t];
    if (e === undefined) {
      for (var i = 0; i < RX.length; i++) {
        var m = RX[i][0].exec(t);
        if (m) { e = RX[i][1](m, tr); break; }
      }
    }
    if (e === undefined || e === null) return s;
    return String(s).replace(t, function () { return e; });
  }
  function skip(el) { return !el || SKIP.test(el.nodeName) || (el.closest && el.closest('[data-noi18n]')); }
  function doText(n) {
    if (skip(n.parentNode)) return;
    if (!orig.has(n)) orig.set(n, n.nodeValue);
    var v = tr(orig.get(n));
    if (n.nodeValue !== v) n.nodeValue = v;
  }
  function doEl(el) {
    if (skip(el)) return;
    for (var i = 0; i < ATTRS.length; i++) {
      var a = ATTRS[i];
      if (!el.hasAttribute(a)) continue;
      var k = 'data-es-' + a;
      if (!el.hasAttribute(k)) el.setAttribute(k, el.getAttribute(a));
      var v = tr(el.getAttribute(k));
      if (el.getAttribute(a) !== v) el.setAttribute(a, v);
    }
  }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1) return;
    doEl(root);
    var w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else doEl(n); }
  }

  var obs = new MutationObserver(function (list) {
    list.forEach(function (m) {
      if (m.type === 'characterData') { orig.set(m.target, m.target.nodeValue); doText(m.target); }
      else if (m.type === 'attributes') {
        var el = m.target, a = m.attributeName, v = el.getAttribute(a);
        if (v != null && v !== tr(el.getAttribute('data-es-' + a))) { el.setAttribute('data-es-' + a, v); }
        doEl(el);
      } else { [].forEach.call(m.addedNodes, walk); }
    });
    obs.takeRecords();
  });

  function apply(l) {
    lang = l === 'en' ? 'en' : 'es';
    document.documentElement.lang = lang;
    walk(document.body);
    document.title = lang === 'en' && window.TITLE_EN ? window.TITLE_EN : title0;
    if (md) md.setAttribute('content', lang === 'en' && window.DESC_EN ? window.DESC_EN : desc0);
    obs.takeRecords();
    try { document.dispatchEvent(new CustomEvent('langchange', { detail: lang })); } catch (e) {}
  }

  window.T = tr;
  window.getLang = function () { return lang; };
  window.setLang = function (l) { apply(l); try { localStorage.setItem('lang', lang); } catch (e) {} };
  window.toggleLang = function () {
    window.setLang(lang === 'en' ? 'es' : 'en');
    if (typeof window.cerrarMenu === 'function') { try { window.cerrarMenu(); } catch (e) {} }
    return false;
  };
  if (!EN['English']) EN['English'] = 'Español';
  apply(lang);
  obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
})();
