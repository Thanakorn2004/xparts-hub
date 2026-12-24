/* XParts Hub - catalog list with live search, type chips (with counts), parts filter and sorting. */
window.initCatalog = function (colName, opts) {
  opts = opts || {};
  var DB = window.XPartsDB, esc = DB.esc;
  var toolbar = document.getElementById('catalog-toolbar');
  var grid = document.getElementById('catalog-grid');
  var params = new URLSearchParams(location.search);
  var state = {
    q: params.get('q') || '',
    type: params.get('type') ? params.get('type').toUpperCase() : 'ALL',
    parts: params.get('parts') || 'ALL',
    sort: 'new'
  };
  var types = ['ATTACK', 'DEFENSE', 'STAMINA', 'BALANCE'];
  var rows = [];
  var loaded = false;
  var SEARCH_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';

  function buildToolbar() {
    var partsSel = '';
    if (opts.partsFilter) {
      partsSel = '<div><label class="toolbar__label" for="cat-parts">หมวดชิ้นส่วน (Parts)</label>' +
        '<select id="cat-parts" class="select"><option value="ALL">ทั้งหมด</option>' +
        opts.partsFilter.map(function (p) { return '<option value="' + esc(p) + '">' + esc(DB.partsLabel(p)) + '</option>'; }).join('') + '</select></div>';
    }
    toolbar.innerHTML = '<div class="toolbar" role="search">' +
      '<div class="toolbar__row">' +
      '<div><label class="toolbar__label" for="cat-q">ค้นหาชื่อหรือรหัสสินค้า</label>' +
      '<div class="searchbox">' + SEARCH_ICON + '<input id="cat-q" class="input" type="search" placeholder="' + esc(opts.placeholder || 'พิมพ์เพื่อค้นหา เช่น Dran, 3-60, Flat') + '" autocomplete="off"></div></div>' +
      partsSel +
      '<div><label class="toolbar__label" for="cat-sort">เรียงตาม</label>' +
      '<select id="cat-sort" class="select"><option value="new">ใหม่ล่าสุด</option><option value="az">ชื่อ ก-ฮ / A-Z</option>' +
      '<option value="wasc">น้ำหนัก น้อย → มาก</option><option value="wdesc">น้ำหนัก มาก → น้อย</option></select></div>' +
      '</div>' +
      (opts.useFilter ? '<div><span class="toolbar__label" id="cat-type-label">สไตล์การเล่น (Type)</span><div id="cat-types" class="chips" role="group" aria-labelledby="cat-type-label"></div></div>' : '') +
      '</div>' +
      '<div class="result-bar"><p id="cat-count" role="status" aria-live="polite"></p><button type="button" id="cat-clear" class="link-btn" hidden>ล้างตัวกรองทั้งหมด</button></div>';
    var q = document.getElementById('cat-q');
    q.value = state.q;
    q.addEventListener('input', function () { state.q = q.value; sync(); draw(); });
    var ps = document.getElementById('cat-parts');
    if (ps) { ps.value = state.parts; ps.addEventListener('change', function () { state.parts = ps.value; sync(); draw(); }); }
    var so = document.getElementById('cat-sort');
    so.addEventListener('change', function () { state.sort = so.value; draw(); });
    document.getElementById('cat-clear').addEventListener('click', function () {
      state.q = ''; state.type = 'ALL'; state.parts = 'ALL';
      q.value = ''; if (ps) ps.value = 'ALL';
      sync(); draw();
    });
    var chipWrap = document.getElementById('cat-types');
    if (chipWrap) chipWrap.addEventListener('click', function (e) {
      var b = e.target.closest('[data-type]');
      if (!b) return;
      state.type = b.getAttribute('data-type');
      sync(); draw();
    });
  }

  function sync() {
    var p = new URLSearchParams();
    if (state.q.trim()) p.set('q', state.q.trim());
    if (state.type !== 'ALL') p.set('type', state.type);
    if (state.parts !== 'ALL') p.set('parts', state.parts);
    var qs = p.toString();
    try { history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '')); } catch (e) {}
  }

  function matchesQ(x) {
    var q = state.q.trim().toLowerCase();
    if (!q) return true;
    return String(x.name || '').toLowerCase().indexOf(q) >= 0 || String(x.productCode || '').toLowerCase().indexOf(q) >= 0;
  }
  function matchesParts(x) { return !opts.partsFilter || state.parts === 'ALL' || x.partsCategory === state.parts; }
  function matchesType(x) { return !opts.useFilter || state.type === 'ALL' || String(x.type).toUpperCase() === state.type; }

  function sorted(list) {
    var out = list.slice();
    if (state.sort === 'az') out.sort(function (a, b) { return String(a.name || '').localeCompare(String(b.name || ''), 'th'); });
    else if (state.sort === 'wasc' || state.sort === 'wdesc') {
      var dir = state.sort === 'wasc' ? 1 : -1;
      out.sort(function (a, b) {
        var wa = a.weight == null || a.weight === '' ? null : Number(a.weight), wb = b.weight == null || b.weight === '' ? null : Number(b.weight);
        if (wa == null && wb == null) return 0; if (wa == null) return 1; if (wb == null) return -1;
        return (wa - wb) * dir;
      });
    }
    return out;
  }

  function drawChips() {
    var wrap = document.getElementById('cat-types');
    if (!wrap) return;
    var base = rows.filter(function (x) { return matchesQ(x) && matchesParts(x); });
    var all = ['ALL'].concat(types);
    wrap.innerHTML = all.map(function (t) {
      var n = t === 'ALL' ? base.length : base.filter(function (x) { return String(x.type).toUpperCase() === t; }).length;
      return '<button type="button" class="chip" data-type="' + esc(t) + '" aria-pressed="' + (t === state.type) + '">' +
        esc(t === 'ALL' ? 'ทั้งหมด' : DB.typeLabel(t)) + ' <span class="chip__n">' + n + '</span></button>';
    }).join('');
  }

  function draw() {
    if (!loaded) return;
    drawChips();
    var shown = sorted(rows.filter(function (x) { return matchesQ(x) && matchesParts(x) && matchesType(x); }));
    var filtered = state.q.trim() || state.type !== 'ALL' || state.parts !== 'ALL';
    document.getElementById('cat-count').innerHTML = rows.length
      ? 'แสดง <b>' + shown.length + '</b> จากทั้งหมด ' + rows.length + ' รายการ'
      : 'ยังไม่มีรายการ';
    document.getElementById('cat-clear').hidden = !filtered;
    if (shown.length) grid.innerHTML = shown.map(function (x) { return DB.card(x, x.type); }).join('');
    else grid.innerHTML = rows.length
      ? DB.empty('ลองเปลี่ยนคำค้นหา หรือกด "ล้างตัวกรองทั้งหมด" เพื่อดูทุกรายการ', 'ไม่พบรายการที่ตรงกับที่ค้นหา')
      : DB.empty(opts.emptyMsg || 'ยังไม่มีข้อมูล — ผู้ดูแลเพิ่มได้จากหน้าระบบจัดการ');
  }

  // ?code=BX-01 (from a part's popup): show and open the box that owns that product code.
  var wantCode = colName === 'beys' ? (params.get('code') || '').trim() : '', jumped = false;
  function jumpToCode() {
    if (!wantCode || jumped) return; jumped = true;
    var up = wantCode.toUpperCase();
    var hit = rows.filter(function (x) { return DB.codesOf(x).some(function (c) { return c.toUpperCase() === up; }); })[0];
    var note = document.createElement('div'); note.className = 'note'; note.style.marginTop = '16px';
    if (!hit) { note.innerHTML = 'ไม่พบกล่องเบย์ที่มีรหัสสินค้า <b>' + esc(wantCode) + '</b> (ผู้ดูแลอาจลบรหัสนี้ไปแล้ว)'; toolbar.parentNode.insertBefore(note, toolbar); return; }
    var main = DB.mainOf(hit);
    note.innerHTML = 'รหัสสินค้า <b>' + esc(wantCode) + '</b> อยู่ในกล่อง <b>' + esc(hit.name) + '</b>' + (main ? ' (รหัสหลัก <b>' + esc(main) + '</b>)' : '') + ' · <a href="beyblades.html">ดูเบย์ทั้งหมด</a>';
    toolbar.parentNode.insertBefore(note, toolbar);
    state.q = ''; state.type = 'ALL'; draw();
    var el = grid.querySelector('[data-id="' + String(hit.id).replace(/"/g, '') + '"]');
    if (el) { el.classList.add('card--flash'); el.scrollIntoView({ block: 'center' }); setTimeout(function () { el.classList.remove('card--flash'); }, 3500); }
    DB.open(hit);
  }

  function load() {
    return DB.col(colName).all().then(function (r) { rows = r; loaded = true; draw(); jumpToCode(); })
      .catch(function () {
        grid.innerHTML = '<div class="empty"><h3>โหลดข้อมูลไม่สำเร็จ</h3><p>ตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง</p><p style="margin-top:14px"><button type="button" class="btn btn--primary btn--sm" id="retry-load">ลองใหม่</button></p></div>';
        var rb = document.getElementById('retry-load');
        if (rb) rb.addEventListener('click', function () { grid.innerHTML = DB.skeletons(6); load(); });
      });
  }

  buildToolbar();
  grid.innerHTML = DB.skeletons(6);
  if (opts.useFilter) {
    DB.col('categories').all().then(function (c) { if (c.length) types = c.map(function (x) { return String(x.name).toUpperCase(); }); draw(); }).catch(function () {});
  }
  load();
  window.addEventListener('xparts:changed', load);
  window.addEventListener('storage', load);
};
