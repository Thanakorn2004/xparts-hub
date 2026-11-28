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
    if (d.productCode !== undefined) out.productCode = String(d.productCode || '').trim();
    if (d.color !== undefined) out.color = String(d.color || '').trim();
    if (d.metalCoat !== undefined) out.metalCoat = !!d.metalCoat;
    if (d.partsCategory !== undefined) out.partsCategory = String(d.partsCategory || '').trim();
    if (d.spin !== undefined) out.spin = String(d.spin || '').trim();
    return out;
  }

  // For edits: normalize, then keep only the keys the caller actually passed,
  // so untouched fields (and the existing image) are left alone.
  function partial(d) {
    var full = normalize(d), out = {};
    Object.keys(d).forEach(function (k) { if (k in full && !(k === 'image' && d.image === undefined)) out[k] = full[k]; });
    return out;
  }

  function col(name) {
    var KEY = 'xparts_' + name + '_v1';
    function lsLoad() { try { var v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
    function lsSave(r) { localStorage.setItem(KEY, JSON.stringify(r)); fire(); }

    if (useApi) return {
      all: function () { return fetch('/api/' + name).then(function (r) { return r.json(); }).then(sortDesc); },
      add: function (d) { return fetch('/api/' + name, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(normalize(d)) }).then(function (r) { return r.json().then(function (v) { if (!r.ok) throw new Error(v.error || 'save failed'); fire(); return v; }); }); },
      update: function (id, d) { return fetch('/api/' + name + '/' + id, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(partial(d)) }).then(function (r) { return r.json().then(function (v) { if (!r.ok) throw new Error(v.error || 'save failed'); fire(); return v; }); }); },
      remove: function (id) { return fetch('/api/' + name + '/' + id, { method: 'DELETE' }).then(function () { fire(); }); },
      clear: function () { return fetch('/api/' + name, { method: 'DELETE' }).then(function () { fire(); }); }
    };
    return {
      all: function () { return Promise.resolve(sortDesc(lsLoad())); },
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

  var ICON_EMPTY = '<svg class="empty__icon" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28" fill="#0f172a"/><circle cx="32" cy="32" r="17" fill="#caff04"/><text x="32" y="40" text-anchor="middle" font-family="Arial" font-weight="900" font-size="22" fill="#0f172a">X</text></svg>';

  // Standard catalog card: image on top (never cropped), then the important
  // facts first, the rest in a compact labelled list.
  function card(x, badge) {
    var rows = [];
    function add(label, val) { if (val !== undefined && val !== null && String(val).trim() !== '') rows.push([label, val]); }
    add('น้ำหนัก (Weight)', x.weight ? x.weight + ' g' : '');
    add('รหัสสินค้า (Product Code)', x.productCode);
    add('สี (Color)', x.color);
    add('หมวดชิ้นส่วน (Parts)', x.partsCategory ? partsLabel(x.partsCategory) : '');
    if (x.partsCategory !== 'Lock Chip') add('ทิศทางหมุน (Spin)', x.spin ? (SPIN_TH[x.spin] || x.spin) : '');
    add('คะแนน (Points)', x.points);
    var details = rows.map(function (r) {
      return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>';
    }).join('');
    var b = badge || x.type;
    var hasImg = !!x.image;
    var tags = (b ? typeBadge(b) : '') + (x.metalCoat ? '<span class="badge badge--metal">เมทัลโค้ท (Metal Coat)</span>' : '');
    return '<article class="card">' +
      '<div class="card__media"><img src="' + esc(x.image || PLACEHOLDER) + '" onerror="this.src=window.XPartsDB.placeholder" loading="lazy" ' +
      (hasImg ? 'data-zoom="1" tabindex="0" role="button" aria-label="ดูรูปเต็มของ ' + esc(x.name || 'รายการนี้') + '" ' : '') +
      'alt="' + esc(x.name || 'ไม่ระบุชื่อ') + '">' + (hasImg ? '<span class="zoom-hint">แตะเพื่อดูรูปเต็ม</span>' : '') + '</div>' +
      '<div class="card__body">' + (tags ? '<div class="card__tags">' + tags + '</div>' : '') +
      '<h3 class="card__title">' + esc(x.name || 'ไม่ระบุชื่อ') + '</h3>' +
      (x.description ? '<p class="card__desc">' + esc(x.description) + '</p>' : '') +
      (details ? '<dl class="facts">' + details + '</dl>' : '') +
      '</div></article>';
  }
  function empty(msg, title) {
    return '<div class="empty">' + ICON_EMPTY + '<h3>' + esc(title || 'ยังไม่มีข้อมูล') + '</h3><p>' + esc(msg || 'ยังไม่มีข้อมูลในระบบ') + '</p></div>';
  }
  function skeletons(n) {
    var s = ''; for (var i = 0; i < (n || 6); i++) s += '<div class="skeleton" aria-hidden="true"></div>';
    return s;
  }

  // Click (or Enter on) a picture to see it full size (click / Esc to close).
  function openZoom(src) {
    var ov = document.createElement('div');
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'รูปภาพขยาย');
    ov.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,.92);display:flex;align-items:center;justify-content:center;padding:16px;cursor:zoom-out';
    ov.innerHTML = '<img src="' + esc(src) + '" style="max-width:100%;max-height:100%;object-fit:contain;background:#fff;border-radius:12px" alt="">' +
      '<button type="button" aria-label="ปิด" style="position:absolute;top:12px;right:16px;width:48px;height:48px;border-radius:50%;border:0;background:#fff;color:#0f172a;font:700 26px Arial;cursor:pointer">&times;</button>';
    function onKey(ev) { if (ev.key === 'Escape') close(); }
    function close() { ov.remove(); document.removeEventListener('keydown', onKey); }
    ov.addEventListener('click', close);
    document.addEventListener('keydown', onKey);
    document.body.appendChild(ov);
    ov.querySelector('button').focus();
  }
  document.addEventListener('click', function (e) {
    var img = e.target.closest && e.target.closest('img[data-zoom]');
    if (!img || img.getAttribute('src') === PLACEHOLDER) return;
    openZoom(img.getAttribute('src'));
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var img = e.target.closest && e.target.closest('img[data-zoom]');
    if (!img || img.getAttribute('src') === PLACEHOLDER) return;
    e.preventDefault(); openZoom(img.getAttribute('src'));
  });

  return { col: col, placeholder: PLACEHOLDER, esc: esc, card: card, empty: empty, skeletons: skeletons,
           typeLabel: typeLabel, typeBadge: typeBadge, partsLabel: partsLabel, spinLabel: function (s) { return SPIN_TH[s] || s; } };
})();
