/* XParts Hub - shared data layer. Server API when hosted, localStorage fallback when opened as a file. */
window.XPartsDB = (function () {
  var useApi = location.protocol === 'http:' || location.protocol === 'https:';
  var PLACEHOLDER = 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">' +
    '<rect width="600" height="600" fill="#f1f4f8"/><circle cx="300" cy="300" r="170" fill="#0f172a"/>' +
    '<circle cx="300" cy="300" r="105" fill="#caff04"/>' +
    '<text x="300" y="328" text-anchor="middle" font-family="Arial Black, Arial" font-weight="900" font-size="90" fill="#0f172a">X</text></svg>');

  function fire() { window.dispatchEvent(new Event('xparts:changed')); }
  function sortDesc(rows) { return rows.slice().sort(function (a, b) { return Number(b.id) - Number(a.id); }); }
  function list(v) {
    if (typeof v === 'string') v = v.trim() ? [v] : [];
    var out = []; (Array.isArray(v) ? v : []).forEach(function (x) { var t = String(x == null ? '' : x).trim(); if (t && out.indexOf(t) < 0) out.push(t); });
    return out;
  }
  function gl(v) {
    var out = [], seen = {};
    (Array.isArray(v) ? v : []).forEach(function (g) {
      var u = String(g && g.url != null ? g.url : '').trim();
      if (!u || seen[u]) return; seen[u] = 1;
      out.push({ url: u, color: String(g.color || '').trim(), code: String(g.code || '').trim() });
    });
    return out;
  }
  function normalize(d) {
    var out = {
      name: String(d.name || '').trim(),
      type: d.type ? String(d.type).toUpperCase() : '',
      weight: d.weight === '' || d.weight == null ? null : Number(d.weight),
      image: d.image || '',
      description: String(d.description || '').trim()
    };
    // Pass these through only when the caller actually supplied them, so
    // collections that don't use them (beys, blades, categories...) stay clean.
    if (d.points !== undefined) out.points = d.points === '' || d.points == null ? null : Number(d.points);
    if (d.sectionId !== undefined) out.sectionId = d.sectionId === '' || d.sectionId == null ? null : Number(d.sectionId);
    if (d.productCodes !== undefined) { out.productCodes = list(d.productCodes); out.productCode = out.productCodes.join(', '); }
    else if (d.productCode !== undefined) out.productCode = String(d.productCode || '').trim();
    if (d.mainCode !== undefined) out.mainCode = String(d.mainCode || '').trim().toUpperCase();
    if (d.colors !== undefined) { out.colors = list(d.colors); out.color = out.colors.join(', '); }
    else if (d.color !== undefined) out.color = String(d.color || '').trim();
    if (d.images !== undefined) { out.images = list(d.images); out.image = out.images[0] || ''; }
    if (d.metalCoat !== undefined) out.metalCoat = !!d.metalCoat;
    if (d.partsCategory !== undefined) out.partsCategory = String(d.partsCategory || '').trim();
    if (d.spin !== undefined) out.spin = String(d.spin || '').trim();
    if (d.metalColors !== undefined) { out.metalColors = list(d.metalColors); out.metalCoat = out.metalColors.length > 0; }
    if (d.gallery !== undefined) { out.gallery = gl(d.gallery); out.images = out.gallery.map(function (g) { return g.url; }); out.image = out.images[0] || ''; }
    return out;
  }

  // For edits: normalize, then keep only the keys the caller actually passed,
  // so untouched fields (and the existing image) are left alone.
  function partial(d) {
    var full = normalize(d), out = {};
    Object.keys(d).forEach(function (k) { if (k in full && !(k === 'image' && d.image === undefined)) out[k] = full[k]; });
    if (d.images !== undefined) out.image = full.image;
    if (d.gallery !== undefined) { out.images = full.images; out.image = full.image; }
    if (d.metalColors !== undefined) out.metalCoat = full.metalCoat;
    if (d.productCodes !== undefined) out.productCode = full.productCode;
    if (d.colors !== undefined) out.color = full.color;
    return out;
  }

  function col(name) {
    var KEY = 'xparts_' + name + '_v1';
    function lsLoad() { try { var v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
    function tag(rows) { if (name === 'beys' && Array.isArray(rows)) rows.forEach(function (r) { r._bey = true; }); return rows; }
    function lsSave(r) { localStorage.setItem(KEY, JSON.stringify(r)); fire(); }

    if (useApi) return {
      all: function () { return fetch('/api/' + name).then(function (r) { return r.json(); }).then(sortDesc).then(tag); },
      add: function (d) { return fetch('/api/' + name, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(normalize(d)) }).then(function (r) { return r.json().then(function (v) { if (!r.ok) throw new Error(v.error || 'save failed'); fire(); return v; }); }); },
      update: function (id, d) { return fetch('/api/' + name + '/' + id, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(partial(d)) }).then(function (r) { return r.json().then(function (v) { if (!r.ok) throw new Error(v.error || 'save failed'); fire(); return v; }); }); },
      remove: function (id) { return fetch('/api/' + name + '/' + id, { method: 'DELETE' }).then(function () { fire(); }); },
      clear: function () { return fetch('/api/' + name, { method: 'DELETE' }).then(function () { fire(); }); }
    };
    return {
      all: function () { return Promise.resolve(tag(sortDesc(lsLoad()))); },
      add: function (d) { var rows = lsLoad(); var rec = normalize(d); rec.id = Date.now(); rec.createdAt = new Date().toISOString(); rows.push(rec); lsSave(rows); return Promise.resolve(rec); },
      update: function (id, d) {
        var rows = lsLoad(); var p = partial(d); var hit = null;
        rows.forEach(function (x) { if (String(x.id) === String(id)) { Object.keys(p).forEach(function (k) { x[k] = p[k]; }); x.updatedAt = new Date().toISOString(); hit = x; } });
        lsSave(rows); return Promise.resolve(hit);
      },
      remove: function (id) { lsSave(lsLoad().filter(function (x) { return String(x.id) !== String(id); })); return Promise.resolve(); },
      clear: function () { lsSave([]); return Promise.resolve(); }
    };
  }


  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---- Thai-first labels (English in brackets) ---- */
  var TYPE_TH = { ATTACK: 'โจมตี (Attack)', DEFENSE: 'ป้องกัน (Defense)', STAMINA: 'ทนทาน (Stamina)', BALANCE: 'สมดุล (Balance)' };
  function typeLabel(t) { var k = String(t || '').toUpperCase(); return TYPE_TH[k] || String(t || ''); }
  function typeBadge(t) {
    if (!t) return '';
    var k = String(t).toUpperCase();
    var cls = TYPE_TH[k] ? ' badge--' + k.toLowerCase() : '';
    return '<span class="badge' + cls + '">' + esc(typeLabel(t)) + '</span>';
  }
  var SPIN_TH = { Right: 'ขวา (Right)', Left: 'ซ้าย (Left)' };
  var PARTS_TH = {
    'Blade': 'ใบมีด (Blade)', 'Ratchet-Integrated Blade': 'ใบมีดรวมแกนกลาง (Ratchet-Integrated Blade)', 'Lock Chip': 'ล็อกชิป (Lock Chip)',
    'Main Blade': 'เมนเบลด (Main Blade)', 'Over Blade': 'โอเวอร์เบลด (Over Blade)', 'Metal Blade': 'เมทัลเบลด (Metal Blade)', 'Assist Blade': 'แอสซิสต์เบลด (Assist Blade)',
    'Bit': 'ปลายแกน (Bit)', 'Ratchet-Integrated Bit': 'ปลายแกนรวมแกนกลาง (Ratchet-Integrated Bit)'
  };
  function partsLabel(p) { return PARTS_TH[p] || p; }

  // Multi-value accessors that also understand old single-value records.
  function imgsOf(x) { var l = list(x && x.images && x.images.length ? x.images : (x && x.image ? [x.image] : [])); return l; }
  function colorsOf(x) { return list(x && x.colors && x.colors.length ? x.colors : (x && x.color ? [x.color] : [])); }
  function codesOf(x) { return list(x && x.productCodes && x.productCodes.length ? x.productCodes : (x && x.productCode ? [x.productCode] : [])); }

  // A boxed Beyblade's MAIN product code (old records: the first code). Parts have none.
  function mainOf(x) { return x && x._bey ? String((x.mainCode || codesOf(x)[0] || '')).toUpperCase() : ''; }
  function otherCodes(x) { var m = mainOf(x).toUpperCase(); return codesOf(x).filter(function (c) { return c.toUpperCase() !== m; }); }

  // Which colors carry Metal Coat (old records: a single Metal Coat tick meant every color).
  function metalOf(x) { return Array.isArray(x && x.metalColors) ? x.metalColors : (x && x.metalCoat ? colorsOf(x) : []); }
  // Pictures with the color + product code each one shows (old records: filled in when there is only one choice).
  function galleryOf(x) {
    if (x && Array.isArray(x.gallery) && x.gallery.length) return gl(x.gallery);
    var cs = colorsOf(x), ps = codesOf(x);
    return imgsOf(x).map(function (u) { return { url: u, color: cs.length === 1 ? cs[0] : '', code: ps.length === 1 ? ps[0] : '' }; });
  }

  var ICON_EMPTY = '<svg class="empty__icon" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28" fill="#0f172a"/><circle cx="32" cy="32" r="17" fill="#caff04"/><text x="32" y="40" text-anchor="middle" font-family="Arial" font-weight="900" font-size="22" fill="#0f172a">X</text></svg>';

  // Cards keep their record in a small registry so the popup can show everything.
  var REG = {}, regN = 0;
  function colorText(x, c) { return c + (metalOf(x).indexOf(c) >= 0 ? ' (เมทัลโค้ท)' : ''); }
  // same, but the Metal Coat word is marked with a metallic tag (HTML)
  function colorHtml(x, c) { return esc(c) + (metalOf(x).indexOf(c) >= 0 ? ' <span class="mc">เมทัลโค้ท</span>' : ''); }
  function capText(g) { return g ? [g.color ? 'สี ' + g.color : '', g.code ? 'รหัส ' + g.code : ''].filter(Boolean).join(' · ') : ''; }
  function card(x, badge) {
    var key = 'k' + (++regN); REG[key] = x;
    var rows = [];
    function add(label, val, raw) { if (val !== undefined && val !== null && String(val).trim() !== '') rows.push([label, val, raw]); }
    var codes = codesOf(x), colors = colorsOf(x), gal = galleryOf(x);
    add('น้ำหนัก (Weight)', x.weight ? x.weight + ' g' : '');
    if (x._bey) { add('รหัสสินค้าหลัก (Main code)', mainOf(x)); add('รหัสอื่นของกล่องนี้', otherCodes(x).join(', ')); }
    else add('รหัสสินค้า (Code)', codes.join(', '));
    if (!x._bey) add('สี (Color)', colors.map(function (c) { return colorHtml(x, c); }).join(', '), true);
    add('คะแนน (Points)', x.points);
    var details = rows.map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + (r[2] ? r[1] : esc(r[1])) + '</dd></div>'; }).join('');
    var b = badge || x.type;
    var tags = (x._bey && mainOf(x) ? '<span class="badge badge--code" title="รหัสสินค้าหลักของกล่องนี้">รหัสหลัก ' + esc(mainOf(x)) + '</span>' : '') + (b ? typeBadge(b) : '');
    var dots = gal.length > 1 ? '<span class="card__dots" aria-hidden="true">' + gal.map(function (_, i) { return '<i' + (i === 0 ? ' class="on"' : '') + '></i>'; }).join('') + '</span>' : '';
    var cap = capText(gal[0]);
    return '<article class="card card--click" data-k="' + key + '" data-id="' + esc(x.id) + '" tabindex="0" role="button" aria-label="ดูรายละเอียดของ ' + esc(x.name || 'รายการนี้') + '">' +
      '<div class="card__media"' + (gal.length > 1 ? ' data-imgs="' + esc(JSON.stringify(gal)) + '"' : '') + '><img src="' + esc((gal[0] && gal[0].url) || PLACEHOLDER) + '" onerror="this.src=window.XPartsDB.placeholder" loading="lazy" alt="' + esc(x.name || 'ไม่ระบุชื่อ') + '">' +
      dots + (cap ? '<span class="card__cap">' + esc(cap) + '</span>' : '') + '</div>' +
      '<div class="card__body">' + (tags ? '<div class="card__tags">' + tags + '</div>' : '') +
      '<h3 class="card__title">' + esc(x.name || 'ไม่ระบุชื่อ') + '</h3>' +
      (x.description ? '<p class="card__desc">' + esc(x.description) + '</p>' : '') +
      (details ? '<dl class="facts">' + details + '</dl>' : '') +
      '<span class="card__more">ดูรายละเอียดทั้งหมด ›</span></div></article>';
  }
  function empty(msg, title) {
    return '<div class="empty">' + ICON_EMPTY + '<h3>' + esc(title || 'ยังไม่มีข้อมูล') + '</h3><p>' + esc(msg || 'ยังไม่มีข้อมูลในระบบ') + '</p></div>';
  }
  function skeletons(n) {
    var s = ''; for (var i = 0; i < (n || 6); i++) s += '<div class="skeleton" aria-hidden="true"></div>';
    return s;
  }

  /* ---- auto-rotating pictures on cards with more than one image ---- */
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  setInterval(function () {
    if (reduce || document.hidden) return;
    var boxes = document.querySelectorAll('.card__media[data-imgs]');
    for (var i = 0; i < boxes.length; i++) {
      var box = boxes[i];
      if (box.matches(':hover')) continue;
      var list_; try { list_ = JSON.parse(box.getAttribute('data-imgs')); } catch (e) { continue; }
      var n = ((+box.getAttribute('data-i') || 0) + 1) % list_.length;
      box.setAttribute('data-i', n);
      var im = box.querySelector('img'); im.style.opacity = 0;
      (function (im, g, box) { setTimeout(function () { im.src = g.url; im.style.opacity = 1; var c = box.querySelector('.card__cap'); if (c) c.textContent = capText(g); }, 220); })(im, list_[n], box);
      var dots = box.querySelectorAll('.card__dots i');
      for (var d = 0; d < dots.length; d++) dots[d].className = d === n ? 'on' : '';
    }
  }, 3200);

  /* ---- detail popup: every picture says which color and product code it shows ---- */
  var beyCodes = null; // code -> bey name, loaded once for "which box is this part in"
  function loadBeyCodes() {
    if (beyCodes) return Promise.resolve(beyCodes);
    return col('beys').all().then(function (rows) {
      var m = {}; rows.forEach(function (b) { codesOf(b).forEach(function (c) { if (!m[c.toUpperCase()]) m[c.toUpperCase()] = { name: b.name, main: mainOf(b), isMain: c.toUpperCase() === mainOf(b).toUpperCase() }; }); });
      beyCodes = m; return m;
    }).catch(function () { return {}; });
  }
  window.addEventListener('xparts:changed', function () { beyCodes = null; });

  function openDetail(x) {
    var gal = galleryOf(x), colors = colorsOf(x), codes = codesOf(x), idx = 0, names = {};
    var ov = document.createElement('div'); ov.className = 'modal';
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'รายละเอียด ' + (x.name || ''));
    function row(l, v) { return v ? '<div class="modal__row"><dt>' + esc(l) + '</dt><dd>' + v + '</dd></div>' : ''; }
    var colorChips = colors.map(function (c) {
      var has = gal.some(function (g) { return g.color === c; });
      return '<button type="button" class="chip chip--pick" data-color="' + esc(c) + '"' + (has ? '' : ' disabled title="ยังไม่มีรูปสีนี้"') + '>' + colorHtml(x, c) + '</button>';
    }).join(' ');
    function codeChips() {
      return codes.map(function (c) {
        var has = gal.some(function (g) { return g.code && g.code.toUpperCase() === c.toUpperCase(); }), n = names[c.toUpperCase()];
        var star = x._bey && c.toUpperCase() === mainOf(x).toUpperCase() ? ' <small>★ หลัก</small>' : '';
        // on a part: the code itself is the link to the box that owns it
        if (!x._bey && n) return '<a class="chip chip--pick chip--box" href="beyblades.html?code=' + encodeURIComponent(c) + '" title="ไปที่กล่อง ' + esc(n.name) + (n.main ? ' (รหัสหลัก ' + esc(n.main) + ')' : '') + '">' + esc(c) + ' <small>· ' + esc(n.name) + '</small> <span aria-hidden="true">›</span></a>';
        return '<button type="button" class="chip chip--pick" data-code="' + esc(c) + '"' + (has ? '' : ' disabled title="ยังไม่มีรูปของรหัสนี้"') + '>' + esc(c) + star + '</button>';
      }).join(' ');
    }
    var gallery = gal.length
      ? '<div class="modal__stage"><img id="md-main" src="' + esc(gal[0].url) + '" alt="' + esc(x.name || '') + '">' +
        (gal.length > 1 ? '<button type="button" class="modal__nav prev" aria-label="รูปก่อนหน้า">‹</button><button type="button" class="modal__nav next" aria-label="รูปถัดไป">›</button><span class="modal__count" id="md-count"></span>' : '') + '</div>' +
        '<p class="modal__cap" id="md-cap" aria-live="polite"></p>' +
        (gal.length > 1 ? '<div class="modal__thumbs">' + gal.map(function (g, i) { return '<button type="button" data-i="' + i + '" aria-label="รูปที่ ' + (i + 1) + ' ' + esc(capText(g)) + '" title="' + esc(capText(g)) + '"><img src="' + esc(g.url) + '" alt=""></button>'; }).join('') + '</div>' : '')
      : '<div class="modal__stage"><img src="' + PLACEHOLDER + '" alt=""></div>';
    ov.innerHTML = '<div class="modal__panel"><button type="button" class="modal__close" aria-label="ปิด">&times;</button>' +
      '<div class="modal__gallery">' + gallery + '</div><div class="modal__info"><div class="card__tags">' + (x.type ? typeBadge(x.type) : '') + '</div>' +
      '<h2>' + esc(x.name || 'ไม่ระบุชื่อ') + '</h2>' + (x.description ? '<p class="modal__desc">' + esc(x.description) + '</p>' : '') +
      '<dl>' + row('น้ำหนัก (Weight)', x.weight ? esc(x.weight) + ' g' : '') +
      row('หมวดชิ้นส่วน (Parts)', x.partsCategory ? esc(partsLabel(x.partsCategory)) : '') +
      (x.partsCategory !== 'Lock Chip' ? row('ทิศทางหมุน (Spin)', x.spin ? esc(SPIN_TH[x.spin] || x.spin) : '') : '') +
      row('คะแนน (Points)', x.points != null && x.points !== '' ? esc(x.points) : '') +
      (x._bey ? '' : row('สีที่มี (' + colors.length + ') — กดเพื่อดูรูปสีนั้น', '<span id="md-colors">' + colorChips + '</span>')) +
      (x._bey ? row('รหัสสินค้าหลัก (Main code)', '<b class="modal__main">' + esc(mainOf(x)) + '</b>') : '') +
      row((x._bey ? 'รหัสสินค้าทั้งหมดของกล่องนี้ (' + codes.length + ') — กดเพื่อดูรูปของรหัสนั้น' : 'รหัสสินค้าที่มีชิ้นส่วนนี้อยู่ (' + codes.length + ') — กดที่รหัสเพื่อไปหน้ากล่อง'), '<span id="md-codes">' + codeChips() + '</span>') +
      '</dl></div></div>';
    function mark() {
      var g = gal[idx] || {};
      ov.querySelectorAll('[data-color]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-color') === g.color); });
      ov.querySelectorAll('[data-code]').forEach(function (b) { b.setAttribute('aria-pressed', !!g.code && b.getAttribute('data-code').toUpperCase() === g.code.toUpperCase()); });
    }
    function show(i) {
      if (!gal.length) return;
      idx = (i + gal.length) % gal.length;
      ov.querySelector('#md-main').src = gal[idx].url;
      var g = gal[idx], n = (names[(g.code || '').toUpperCase()] || {}).name;
      ov.querySelector('#md-cap').innerHTML = '<b>รูปนี้:</b> ' + (x._bey ? '' : (g.color ? 'สี ' + colorHtml(x, g.color) : 'ไม่ระบุสี') + ' · ') + (g.code ? 'รหัสสินค้า ' + esc(g.code) + (n && n !== x.name ? ' (' + esc(n) + ')' : '') : 'ไม่ระบุรหัส');
      var c = ov.querySelector('#md-count'); if (c) c.textContent = (idx + 1) + ' / ' + gal.length;
      ov.querySelectorAll('.modal__thumbs button').forEach(function (b, k) { b.setAttribute('aria-current', k === idx ? 'true' : 'false'); });
      mark();
    }
    function onKey(ev) {
      if (ev.key === 'Escape') close();
      else if (ev.key === 'ArrowLeft') show(idx - 1);
      else if (ev.key === 'ArrowRight') show(idx + 1);
    }
    var prevFocus = document.activeElement;
    function close() { ov.remove(); document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; if (prevFocus && prevFocus.focus) try { prevFocus.focus(); } catch (e) {} }
    function jump(pred) { for (var k = 1; k <= gal.length; k++) { var j = (idx + k) % gal.length; if (pred(gal[j])) return show(j); } if (pred(gal[idx])) show(idx); }
    ov.addEventListener('click', function (e) {
      if (e.target === ov || e.target.closest('.modal__close')) return close();
      if (e.target.closest('.prev')) return show(idx - 1);
      if (e.target.closest('.next')) return show(idx + 1);
      var t = e.target.closest('.modal__thumbs button'); if (t) return show(+t.getAttribute('data-i'));
      var cb = e.target.closest('[data-color]');
      if (cb && !cb.disabled) { var cc = cb.getAttribute('data-color'); return jump(function (g) { return g.color === cc; }); }
      var kb = e.target.closest('[data-code]');
      if (kb && !kb.disabled) { var kc = kb.getAttribute('data-code').toUpperCase(); return jump(function (g) { return (g.code || '').toUpperCase() === kc; }); }
    });
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    document.body.appendChild(ov);
    show(0); ov.querySelector('.modal__close').focus();
    // say which boxed Beyblade each code belongs to
    if (codes.length) loadBeyCodes().then(function (m) {
      if (!document.body.contains(ov)) return;
      names = m; ov.querySelector('#md-codes').innerHTML = codeChips(); show(idx);
    });
  }
  function activate(e) {
    var c = e.target.closest && e.target.closest('.card--click');
    if (!c) return;
    var x = REG[c.getAttribute('data-k')]; if (x) openDetail(x);
  }
  document.addEventListener('click', activate);
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('card--click')) { e.preventDefault(); activate(e); }
  });

  return { col: col, placeholder: PLACEHOLDER, esc: esc, card: card, empty: empty, skeletons: skeletons, list: list,
           typeLabel: typeLabel, typeBadge: typeBadge, partsLabel: partsLabel, spinLabel: function (s) { return SPIN_TH[s] || s; },
           imgsOf: imgsOf, colorsOf: colorsOf, codesOf: codesOf, galleryOf: galleryOf, metalOf: metalOf, colorHtml: colorHtml, mainOf: mainOf, otherCodes: otherCodes, open: openDetail };
})();
