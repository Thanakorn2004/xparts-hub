/* XParts Hub - admin panel (Thai-first). Same data flow as before: XPartsDB for content, /api/* for admins, upload, backup. */
(function () {
  var DB = window.XPartsDB, esc = DB.esc;
  var typeOptions = ['ATTACK', 'DEFENSE', 'STAMINA', 'BALANCE'];
  var myEmail = '', myRole = 'admin';
  var tabs = document.getElementById('admin-tabs');
  var root = document.getElementById('admin-root');
  var SEARCH_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';

  var GROUPS = [
    { title: 'ข้อมูลเบย์เบลด', items: ['beys', 'blades', 'ratchets', 'bits'] },
    { title: 'เนื้อหาบนเว็บ', items: ['about', 'rules', 'categories'] },
    { title: 'ระบบ', items: ['admins', 'backup'] }
  ];
  var SECTIONS = {
    beys: { col: 'beys', kind: 'full', th: 'เบย์เบลด', en: 'Beyblade', one: 'เบย์เบลด', help: 'เบย์เบลดที่ประกอบเสร็จแล้ว (Blade + Ratchet + Bit) เช่น Dran Sword 3-60F', hint: 'เช่น Dran Sword 3-60F', hasProductCode: true, hasColor: false, hasMetalCoat: false, hasSpin: true },
    blades: { col: 'blades', kind: 'full', th: 'ใบมีด', en: 'Blade', one: 'ใบมีด', help: 'ชิ้นส่วนบนสุดที่ใช้ปะทะคู่ต่อสู้', hint: 'เช่น Dran Sword', hasProductCode: true, hasColor: true, hasMetalCoat: true, hasSpin: true,
      partsCategoryOptions: ['Blade', 'Ratchet-Integrated Blade', 'Lock Chip', 'Main Blade', 'Over Blade', 'Metal Blade', 'Assist Blade'] },
    ratchets: { col: 'ratchets', kind: 'basic', th: 'แกนกลาง', en: 'Ratchet', one: 'แกนกลาง', help: 'ชิ้นส่วนตรงกลาง เช่น 3-60 (3 ก้าม สูง 6.0 มม.)', hint: 'เช่น 3-60', hasProductCode: true, hasColor: true },
    bits: { col: 'bits', kind: 'basic', th: 'ปลายแกน', en: 'Bit', one: 'ปลายแกน', help: 'ปลายล่างสุดที่สัมผัสพื้น เช่น Flat, Ball, Needle', hint: 'เช่น F (Flat)', hasProductCode: true, hasColor: true, hasType: true,
      partsCategoryOptions: ['Bit', 'Ratchet-Integrated Bit'] },
    categories: { col: 'categories', kind: 'name', th: 'สายการเล่น', en: 'Categories', one: 'สายการเล่น', help: 'ตัวเลือกประเภทที่ใช้ในแบบฟอร์ม เช่น ATTACK, DEFENSE (ปกติไม่ต้องแก้)', hint: 'เช่น ATTACK' },
    about: { col: 'about', kind: 'about-blocks', th: 'รู้จัก Beyblade X', en: 'About', help: 'จัดการเนื้อหาในหน้า "รู้จัก Beyblade X" แบ่งเป็นบล็อก แต่ละบล็อกมีการ์ดข้างใน' },
    rules: { col: 'rules', kind: 'rules-blocks', th: 'กติกา', en: 'Rules', help: 'จัดการเนื้อหาในหน้า "กติกา" การ์ดแต่ละใบต้องมีรูป และคะแนน (1-5)' },
    admins: { col: 'admins', kind: 'admins-custom', th: 'ผู้ดูแลระบบ', en: 'Admins', help: 'บัญชีที่เข้าจัดการระบบนี้ได้' },
    backup: { col: 'backup', kind: 'backup', th: 'สำรองข้อมูล', en: 'Backup', help: 'ดาวน์โหลดข้อมูลทั้งหมดเก็บไว้ หรือกู้คืนจากไฟล์เดิม' }
  };
  var current = SECTIONS.beys;
  var IMAGE_KINDS = { full: 1, basic: 1 };
  var seq = 0; // draws counter - ignores stale async renders after switching pages

  /* ---------- small UI helpers ---------- */
  function toast(msg, err) {
    var t = document.createElement('div');
    t.className = 'adm-toast' + (err ? ' err' : ''); t.textContent = msg;
    document.getElementById('toasts').appendChild(t);
    setTimeout(function () { t.remove(); }, err ? 5000 : 2800);
  }
  var lastFocus = null;
  function overlay(center) {
    var o = document.createElement('div'); o.className = 'adm-scrim' + (center ? ' center' : '');
    lastFocus = document.activeElement; document.body.appendChild(o);
    function key(e) { if (e.key === 'Escape') close(); }
    function close() { o.remove(); document.removeEventListener('keydown', key); if (lastFocus && lastFocus.focus) try { lastFocus.focus(); } catch (e) {} if (o.onclose) o.onclose(); }
    document.addEventListener('keydown', key);
    o.addEventListener('mousedown', function (e) { if (e.target === o) close(); });
    o.close = close;
    return o;
  }
  function openDrawer(title, body, submitText) {
    var o = overlay(false);
    o.innerHTML = '<div class="adm-drawer" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><div class="adm-drawer__head"><h2>' + esc(title) + '</h2>' +
      '<button type="button" class="adm-x" data-close aria-label="ปิด">&times;</button></div>' +
      '<form novalidate><div class="adm-drawer__body">' + body + '</div><div class="adm-drawer__foot">' +
      '<button type="button" class="btn btn--ghost" data-close>ยกเลิก</button><button type="submit" class="btn btn--accent">' + esc(submitText || 'บันทึก') + '</button></div></form></div>';
    o.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', o.close); });
    var first = o.querySelector('input:not([type=file]):not([type=hidden]),select,textarea'); if (first) first.focus();
    o.form = o.querySelector('form'); o.submitBtn = o.querySelector('[type=submit]');
    return o;
  }
  function confirmDialog(o) {
    return new Promise(function (resolve) {
      var ov = overlay(true), done = false;
      ov.innerHTML = '<div class="adm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="cd-t"><h2 id="cd-t">' + esc(o.title) + '</h2><p>' + esc(o.message || '') + '</p>' +
        (o.typed ? '<div class="adm-field"><label for="cd-in">พิมพ์คำว่า <b>' + esc(o.typed) + '</b> เพื่อยืนยัน</label><input id="cd-in" class="input" autocomplete="off"></div>' : '') +
        '<div class="acts"><button type="button" class="btn btn--ghost" data-no>ยกเลิก</button><button type="button" class="btn ' + (o.danger ? 'btn--danger' : 'btn--primary') + '" data-yes' + (o.typed ? ' disabled' : '') + '>' + esc(o.yes || 'ยืนยัน') + '</button></div></div>';
      var yes = ov.querySelector('[data-yes]');
      function fin(v) { if (done) return; done = true; resolve(v); ov.close(); }
      ov.onclose = function () { if (!done) { done = true; resolve(false); } };
      ov.querySelector('[data-no]').addEventListener('click', function () { fin(false); });
      yes.addEventListener('click', function () { fin(true); });
      var inp = ov.querySelector('#cd-in');
      if (inp) inp.addEventListener('input', function () { yes.disabled = inp.value.trim() !== o.typed; });
      (inp || ov.querySelector('[data-no]')).focus();
    });
  }
  function textDialog(o) { // replaces prompt()
    return new Promise(function (resolve) {
      var ov = overlay(true), done = false;
      ov.innerHTML = '<form class="adm-dialog" role="dialog" aria-modal="true" aria-labelledby="td-t"><h2 id="td-t">' + esc(o.title) + '</h2>' +
        (o.message ? '<p>' + esc(o.message) + '</p>' : '') + '<div class="adm-field">' + (o.password ? pwHtml('td-in', 'value', o.placeholder) : '<input id="td-in" class="input" maxlength="' + (o.max || 120) + '" value="' + esc(o.value || '') + '">') + '</div>' +
        '<p class="form-error" id="td-err" role="alert" hidden style="color:var(--danger);margin:8px 0 0"></p>' +
        '<div class="acts"><button type="button" class="btn btn--ghost" data-no>ยกเลิก</button><button class="btn btn--accent">' + esc(o.yes || 'บันทึก') + '</button></div></form>';
      var f = ov.querySelector('form'), inp = ov.querySelector('#td-in');
      function fin(v) { if (done) return; done = true; resolve(v); ov.close(); }
      ov.onclose = function () { if (!done) { done = true; resolve(null); } };
      wirePw(ov);
      ov.querySelector('[data-no]').addEventListener('click', function () { fin(null); });
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var v = inp.value;
        if (o.validate) { var m = o.validate(v); if (m) { var er = ov.querySelector('#td-err'); er.textContent = m; er.hidden = false; return; } }
        fin(v);
      });
      inp.focus(); inp.select && inp.select();
    });
  }
  function pwHtml(id, name, ph) {
    return '<div class="pwbox"><input id="' + id + '" name="' + name + '" type="password" class="input" autocomplete="new-password" minlength="6" placeholder="' + esc(ph || 'อย่างน้อย 6 ตัวอักษร') + '">' +
      '<button type="button" data-pw aria-label="แสดงรหัสผ่าน">แสดง</button></div>';
  }
  function wirePw(scope) {
    scope.querySelectorAll('[data-pw]').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = b.previousElementSibling, show = i.type === 'password';
        i.type = show ? 'text' : 'password'; b.textContent = show ? 'ซ่อน' : 'แสดง'; b.setAttribute('aria-label', show ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน');
      });
    });
  }
  function fileToDataUrl(file) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = rej; r.readAsDataURL(file); }); }
  function resolveImage(fileInput) {
    var file = fileInput && fileInput.files && fileInput.files[0];
    if (!file) return Promise.resolve('');
    if (window.XPartsAuth.serverMode) {
      var fd = new FormData(); fd.append('image', file);
      return fetch('/api/upload', { method: 'POST', body: fd }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (v) { if (!r.ok) throw new Error(v.error || 'อัปโหลดรูปไม่สำเร็จ (ไฟล์ใหญ่เกินไปหรือไม่ใช่รูปภาพ)'); return v.url; }); });
    }
    return fileToDataUrl(file);
  }
  function apiFetch(url, opts) {
    return fetch(url, opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (v) { if (!r.ok) throw new Error(v.error || ('คำขอล้มเหลว (HTTP ' + r.status + ')')); return v; });
    });
  }
  function busy(btn, on, txt) { if (!btn) return; if (on) { btn.dataset.t = btn.textContent; btn.textContent = txt || 'กำลังบันทึก…'; btn.disabled = true; } else { btn.textContent = btn.dataset.t || btn.textContent; btn.disabled = false; } }
  function previewable(input, img) { input.addEventListener('change', function () { var f = input.files && input.files[0]; if (f && img) { img.src = URL.createObjectURL(f); img.closest('.adm-preview').hidden = false; } }); }

  /* ---------- draft autosave (add forms only; never admins) ---------- */
  var DP = 'xparts_draft::';
  function restoreDraft(form, key) {
    var s; try { s = JSON.parse(localStorage.getItem(DP + key) || 'null'); } catch (e) { s = null; }
    if (!s) return false;
    Array.prototype.forEach.call(form.elements, function (el) { if (!el.name || el.type === 'file' || !(el.name in s)) return; if (el.type === 'checkbox') el.checked = !!s[el.name]; else el.value = s[el.name]; });
    return true;
  }
  function persistDraft(form, key) {
    var d = {}; Array.prototype.forEach.call(form.elements, function (el) { if (!el.name || el.type === 'file') return; d[el.name] = el.type === 'checkbox' ? el.checked : el.value; });
    try { localStorage.setItem(DP + key, JSON.stringify(d)); } catch (e) {}
  }
  function clearDraft(key) { try { localStorage.removeItem(DP + key); } catch (e) {} }

  /* ---------- navigation ---------- */
  function drawTabs() {
    tabs.innerHTML = GROUPS.map(function (g) {
      return '<div class="adm-group">' + esc(g.title) + '</div>' + g.items.map(function (k) {
        var s = SECTIONS[k];
        return '<button type="button" class="adm-nav" data-tab="' + k + '"' + (s === current ? ' aria-current="page"' : '') + '><span>' + esc(s.th) + '<small>' + esc(s.en) + '</small></span></button>';
      }).join('');
    }).join('');
  }
  function head(s, btnHtml) {
    return '<div class="adm-head"><div><h1>' + esc(s.th) + ' <span style="color:var(--muted);font-weight:500;font-size:.6em">(' + esc(s.en) + ')</span></h1><p>' + esc(s.help) + '</p></div>' + (btnHtml || '') + '</div>';
  }
  function skel() { return '<div class="adm-skel"></div><div class="adm-skel"></div><div class="adm-skel"></div>'; }
  function loadFail(msg, retry) {
    return '<div class="adm-empty"><h3>โหลดข้อมูลไม่สำเร็จ</h3><p>' + esc(msg || 'ตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง') + '</p><p style="margin-top:12px"><button type="button" class="btn btn--primary btn--sm" data-retry>ลองใหม่</button></p></div>';
  }

  /* =========================================================
     Generic list + drawer form (beys, blades, ratchets, bits, categories)
     ========================================================= */
  /* ---- multi-value widgets: tags (colors / codes), code picker, images ---- */
  var REQ = ' <span class="req" aria-hidden="true">*</span>';
  function jparse(v) { try { var a = JSON.parse(v || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function setHidden(inp, arr) { inp.value = JSON.stringify(arr); inp.dispatchEvent(new Event('input', { bubbles: true })); }
  function uploadFile(file) {
    if (window.XPartsAuth.serverMode) {
      var fd = new FormData(); fd.append('image', file);
      return fetch('/api/upload', { method: 'POST', body: fd }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (v) { if (!r.ok) throw new Error(v.error || 'อัปโหลดรูปไม่สำเร็จ (ไฟล์ใหญ่เกินไปหรือไม่ใช่รูปภาพ)'); return v.url; }); });
    }
    return fileToDataUrl(file);
  }
  function fld(id, label, inner, name, req, help) {
    return '<div class="adm-field" data-f="' + name + '"><label' + (id ? ' for="' + id + '"' : '') + '>' + label + (req ? REQ : '') + '</label>' + inner +
      (help ? '<p class="help">' + help + '</p>' : '') + '<p class="adm-err" data-err="' + name + '" role="alert" hidden></p></div>';
  }
  function tagsHtml(name, ph, metal) {
    return '<div class="adm-tags" data-tags="' + name + '"' + (metal ? ' data-hasmetal="1"' : '') + '><input type="hidden" name="' + name + '" value="[]">' + (metal ? '<input type="hidden" name="metalColors" value="[]">' : '') + '<div class="adm-tags__list"></div>' +
      '<div class="adm-tags__add"><input class="input" placeholder="' + esc(ph) + '" aria-label="' + esc(ph) + '" maxlength="40"><button type="button" class="btn btn--ghost btn--sm" data-tag-add>+ เพิ่ม</button></div></div>';
  }
  function initTags(wrap, upper) {
    var hid = wrap.querySelector('input[type=hidden]'), list = wrap.querySelector('.adm-tags__list'), inp = wrap.querySelector('.adm-tags__add input');
    var mhid = wrap.querySelector('input[name="metalColors"]');
    function draw() {
      var a = jparse(hid.value), m = mhid ? jparse(mhid.value) : [];
      list.innerHTML = a.length ? a.map(function (t, i) {
        return '<span class="adm-tag' + (mhid ? ' adm-tag--wide' : '') + '"><span>' + esc(t) + '</span>' +
          (mhid ? '<label class="adm-tag__metal"><input type="checkbox" data-metal="' + i + '"' + (m.indexOf(t) >= 0 ? ' checked' : '') + '> เมทัลโค้ท</label>' : '') +
          '<button type="button" data-rm="' + i + '" aria-label="ลบ ' + esc(t) + '">&times;</button></span>'; }).join('') : '<span class="adm-count">ยังไม่มี — พิมพ์แล้วกด Enter หรือ "+ เพิ่ม"</span>';
    }
    function add() {
      inp.value.split(',').forEach(function (v) { v = v.trim(); if (upper) v = v.toUpperCase(); var a = jparse(hid.value); if (v && a.indexOf(v) < 0) { a.push(v); setHidden(hid, a); } });
      inp.value = ''; draw(); inp.focus();
    }
    wrap.querySelector('[data-tag-add]').addEventListener('click', add);
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); add(); } });
    list.addEventListener('click', function (e) {
      var b = e.target.closest('[data-rm]'); if (!b) return;
      var a = jparse(hid.value), gone = a.splice(+b.getAttribute('data-rm'), 1)[0];
      if (mhid) setHidden(mhid, jparse(mhid.value).filter(function (c) { return c !== gone; }));
      setHidden(hid, a); draw();
    });
    list.addEventListener('change', function (e) {
      var c = e.target.closest('[data-metal]'); if (!c || !mhid) return;
      var name = jparse(hid.value)[+c.getAttribute('data-metal')], m = jparse(mhid.value).filter(function (z) { return z !== name; });
      if (c.checked) m.push(name);
      setHidden(mhid, m);
    });
    draw();
  }
  function codePickHtml() { return '<div class="adm-pickbox" data-codepick><input type="hidden" name="productCodes" value="[]"><div class="adm-picksel" aria-live="polite"></div><div class="searchbox adm-picksearch" hidden>' + SEARCH_ICON + '<input type="search" class="input" placeholder="ค้นหารหัสสินค้า หรือชื่อเบย์" aria-label="ค้นหารหัสสินค้า" autocomplete="off"></div><div class="adm-pickbox__list"></div></div>'; }
  function initCodePick(wrap, master, gotoBeys) {
    var hid = wrap.querySelector('input[type=hidden]'), list = wrap.querySelector('.adm-pickbox__list'), selBox = wrap.querySelector('.adm-picksel');
    var search = wrap.querySelector('.adm-picksearch'), sq = search.querySelector('input');
    var sel = jparse(hid.value), known = {}, items = [], q = '';
    master.forEach(function (m) { known[m.code.toUpperCase()] = 1; items.push(m); });
    sel.forEach(function (c) { if (!known[String(c).toUpperCase()]) items.push({ code: c, bey: '', stray: true }); });
    if (!items.length) { list.innerHTML = '<p class="adm-tip warn">ยังไม่มีรหัสสินค้าในหน้า "เบย์เบลด" — ไปเพิ่มรหัสที่หน้านั้นก่อน แล้วกลับมาเลือกที่นี่</p><button type="button" class="btn btn--ghost btn--sm" data-goto>ไปหน้าเบย์เบลด</button>'; list.querySelector('[data-goto]').addEventListener('click', gotoBeys); return; }
    search.hidden = false;
    function has(c) { return sel.some(function (z) { return z.toUpperCase() === c.toUpperCase(); }); }
    function put() { setHidden(hid, sel.slice()); }
    function drawSel() {
      selBox.innerHTML = sel.length
        ? '<span class="adm-picksel__t">เลือกแล้ว ' + sel.length + ' รหัส:</span> ' + sel.map(function (c, i) { return '<span class="adm-selchip"><b>' + esc(c) + '</b><button type="button" data-unsel="' + i + '" aria-label="เอา ' + esc(c) + ' ออก">×</button></span>'; }).join('')
        : '<span class="adm-picksel__t none">ยังไม่ได้เลือกรหัสสินค้า</span>';
    }
    function drawList() {
      var t = q.trim().toLowerCase();
      var shown = items.filter(function (m) { return !t || (m.code + ' ' + (m.bey || '')).toLowerCase().indexOf(t) >= 0; });
      list.innerHTML = shown.length ? shown.map(function (m) {
        return '<label class="adm-pick' + (has(m.code) ? ' on' : '') + '"><input type="checkbox" value="' + esc(m.code) + '"' + (has(m.code) ? ' checked' : '') + '><span><b>' + esc(m.code) + '</b>' + (m.bey ? ' <small>' + esc(m.bey) + '</small>' : '') + (m.stray ? ' <small>(ไม่มีในหน้าเบย์เบลดแล้ว)</small>' : '') + '</span></label>';
      }).join('') : '<p class="adm-tip">ไม่พบรหัสที่ค้นหา' + (sel.length ? ' (รหัสที่เลือกไว้ยังอยู่ ดูได้ด้านบน)' : '') + '</p>';
    }
    list.addEventListener('change', function (e) {
      var c = e.target.closest('input[type=checkbox]'); if (!c) return;
      if (c.checked) { if (!has(c.value)) sel.push(c.value); } else sel = sel.filter(function (z) { return z.toUpperCase() !== c.value.toUpperCase(); });
      c.closest('.adm-pick').classList.toggle('on', c.checked);
      put(); drawSel();
    });
    selBox.addEventListener('click', function (e) {
      var b = e.target.closest('[data-unsel]'); if (!b) return;
      sel.splice(+b.getAttribute('data-unsel'), 1); put(); drawSel(); drawList();
    });
    sq.addEventListener('input', function () { q = sq.value; drawList(); });
    sq.addEventListener('keydown', function (e) { if (e.key === 'Enter') e.preventDefault(); });
    drawSel(); drawList();
  }
  function imagesHtml() {
    return '<div class="adm-imgs" data-imgs><div class="adm-imgs__list"></div><label class="btn btn--ghost btn--sm adm-imgs__pick">+ เลือกรูปจากเครื่อง<input type="file" accept="image/*" multiple hidden></label></div>';
  }
  // opts.colors / opts.codes (functions) turn on the per-picture "which color / which code" selectors.
  function initImages(wrap, state, changed, max, opts) {
    opts = opts || {};
    var list = wrap.querySelector('.adm-imgs__list'), fi = wrap.querySelector('input[type=file]');
    function opt(arr, cur, ph) { return '<option value="">' + ph + '</option>' + arr.map(function (v) { return '<option value="' + esc(v) + '"' + (v === cur ? ' selected' : '') + '>' + esc(v) + '</option>'; }).join(''); }
    function tidy() {
      var cs = opts.colors ? opts.colors() : null, ps = opts.codes ? opts.codes() : null;
      state.forEach(function (it) {
        if (cs) { if (cs.indexOf(it.color) < 0) it.color = ''; if (!it.color && cs.length === 1) it.color = cs[0]; }
        if (ps) { var up = ps.map(function (z) { return z.toUpperCase(); }); if (up.indexOf(String(it.code || '').toUpperCase()) < 0) it.code = ''; if (!it.code && ps.length === 1) it.code = ps[0]; }
      });
    }
    function draw() {
      tidy();
      var cs = opts.colors ? opts.colors() : null, ps = opts.codes ? opts.codes() : null;
      list.innerHTML = state.length ? state.map(function (it, i) {
        return '<div class="adm-imgs__item"><img src="' + esc(it.url) + '" alt="รูปที่ ' + (i + 1) + '">' + (i === 0 ? '<span class="adm-imgs__cover">รูปปก</span>' : '') +
          (cs ? '<label class="adm-imgs__sel">สีของรูปนี้ *<select data-ic="' + i + '" class="select' + (it.color ? '' : ' need') + '">' + opt(cs, it.color, '— เลือกสี —') + '</select></label>' : '') +
          (ps ? '<label class="adm-imgs__sel">รหัสสินค้า *<select data-ik="' + i + '" class="select' + (it.code ? '' : ' need') + '">' + opt(ps, it.code, '— เลือกรหัส —') + '</select></label>' : '') +
          '<div class="adm-imgs__act">' + (i > 0 ? '<button type="button" data-cover="' + i + '">ตั้งเป็นรูปปก</button>' : '') + '<button type="button" data-del="' + i + '" class="danger">ลบ</button></div></div>';
      }).join('') : '<p class="adm-count">ยังไม่มีรูป</p>';
    }
    wrap._redraw = draw;
    fi.addEventListener('change', function () {
      Array.prototype.forEach.call(fi.files, function (f) {
        if (!/^image\//.test(f.type)) { toast('ไฟล์ "' + f.name + '" ไม่ใช่รูปภาพ', true); return; }
        var last = state[state.length - 1];
        if (max === 1) state.length = 0;
        else if (state.length >= 8) { toast('ใส่รูปได้สูงสุด 8 รูป', true); return; }
        state.push({ file: f, url: URL.createObjectURL(f), color: last ? last.color : '', code: last ? last.code : '' });
      });
      fi.value = ''; draw(); changed();
    });
    list.addEventListener('click', function (e) {
      var d = e.target.closest('[data-del]'), c = e.target.closest('[data-cover]');
      if (d) state.splice(+d.getAttribute('data-del'), 1);
      else if (c) state.unshift(state.splice(+c.getAttribute('data-cover'), 1)[0]);
      else return;
      draw(); changed();
    });
    list.addEventListener('change', function (e) {
      var sc = e.target.closest('[data-ic]'), sk = e.target.closest('[data-ik]');
      if (sc) { state[+sc.getAttribute('data-ic')].color = sc.value; sc.classList.toggle('need', !sc.value); }
      else if (sk) { state[+sk.getAttribute('data-ik')].code = sk.value; sk.classList.toggle('need', !sk.value); }
      else return;
      e.stopPropagation(); changed();
    });
    draw();
  }

  /* ---- form validation: every required field must be filled ---- */
  function validateForm(s, form, imgState) {
    var errs = {}, val = function (n) { return form.elements[n] ? String(form.elements[n].value || '').trim() : ''; };
    if (!val('name')) errs.name = 'กรุณากรอกชื่อ';
    if (s.kind === 'name') return errs;
    if ((s.kind === 'full' || s.hasType) && !val('type')) errs.type = 'กรุณาเลือกสไตล์การเล่น';
    if (s.partsCategoryOptions && !val('partsCategory')) errs.partsCategory = 'กรุณาเลือกหมวดชิ้นส่วน';
    if (!(Number(val('weight')) > 0)) errs.weight = 'กรุณากรอกน้ำหนัก (ตัวเลขมากกว่า 0)';
    if (s.hasSpin && val('partsCategory') !== 'Lock Chip' && !val('spin')) errs.spin = 'กรุณาเลือกทิศทางหมุน';
    if (s.col === 'beys') { if (!val('mainCode')) errs.mainCode = 'กรุณากรอกรหัสสินค้าหลักของกล่องนี้ เช่น BX-01'; }
    else if (!jparse(val('productCodes')).length) errs.productCodes = 'กรุณาเลือกรหัสสินค้าอย่างน้อย 1 รหัส';
    if (s.col !== 'beys' && !jparse(val('colors')).length) errs.colors = 'กรุณาเพิ่มสีอย่างน้อย 1 สี';
    if (!imgState.length) errs.images = 'กรุณาเพิ่มรูปภาพอย่างน้อย 1 รูป';
    else if (imgState.some(function (it) { return (s.col !== 'beys' && !it.color) || !it.code; })) errs.images = s.col === 'beys' ? 'กรุณาเลือก "รหัสสินค้า" ให้ครบทุกรูป (รูปแต่ละรูปต้องบอกว่ามาจากรหัสไหน)' : 'กรุณาเลือก "สี" และ "รหัสสินค้า" ให้ครบทุกรูป (รูปแต่ละรูปต้องบอกว่าเป็นสีอะไร มาจากรหัสไหน)';
    return errs;
  }
  function showErrs(scope, errs, focus) {
    var first = null;
    scope.querySelectorAll('[data-err]').forEach(function (p) {
      var m = errs[p.getAttribute('data-err')];
      p.hidden = !m; p.textContent = m || '';
      var field = p.closest('.adm-field'); if (field) field.classList.toggle('invalid', !!m);
      if (m && !first) first = field;
    });
    if (first && focus) {
      var t = first.querySelector('input:not([type=hidden]),select,textarea,button'); if (t) t.focus();
      first.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
    return Object.keys(errs).length;
  }

  // box page: main code first, then the extra codes (no duplicates)
  function allCodes(form, extras) {
    var m = form.elements.mainCode ? String(form.elements.mainCode.value || '').trim().toUpperCase() : '', out = [], seen = {};
    [m].concat(extras || []).forEach(function (c) { c = String(c || '').trim(); if (c && !seen[c.toUpperCase()]) { seen[c.toUpperCase()] = 1; out.push(c); } });
    return out;
  }

  function formBody(s) {
    var isBey = s.col === 'beys', out = '';
    var g1 = fld('f-name', 'ชื่อ (Name)', '<input id="f-name" name="name" maxlength="80" class="input" placeholder="' + esc(s.hint) + '">', 'name', true);
    if (s.kind === 'full' || s.hasType) g1 += fld('f-type', 'สไตล์การเล่น (Type)', '<select id="f-type" name="type" class="select"><option value="">— เลือกสไตล์ —</option>' + typeOptions.map(function (t) { return '<option value="' + esc(t) + '">' + esc(DB.typeLabel(t)) + '</option>'; }).join('') + '</select>', 'type', true);
    if (s.partsCategoryOptions) g1 += fld('f-parts', 'หมวดชิ้นส่วน (Parts)', '<select id="f-parts" name="partsCategory" class="select"><option value="">— เลือกหมวด —</option>' + s.partsCategoryOptions.map(function (c) { return '<option value="' + esc(c) + '">' + esc(DB.partsLabel(c)) + '</option>'; }).join('') + '</select>', 'partsCategory', true);
    out += '<fieldset class="adm-fs"><legend>ข้อมูลหลัก</legend>' + g1 + '</fieldset>';
    if (s.kind === 'full' || s.kind === 'basic') {
      var g2 = fld('f-weight', 'น้ำหนัก (Weight) หน่วยกรัม', '<input id="f-weight" name="weight" type="number" min="0" step="0.01" class="input" inputmode="decimal" placeholder="เช่น 35.2">', 'weight', true);
      if (s.hasSpin) g2 += '<div data-spin-field>' + fld('f-spin', 'ทิศทางหมุน (Spin)', '<select id="f-spin" name="spin" class="select"><option value="">— เลือก —</option><option value="Right">ขวา (Right)</option><option value="Left">ซ้าย (Left)</option></select>', 'spin', true) + '</div>';
      out += '<fieldset class="adm-fs"><legend>สเปก</legend>' + g2 + '</fieldset>';
      out += '<fieldset class="adm-fs"><legend>' + (isBey ? 'รหัสสินค้า (Product Code)' : 'รหัสสินค้า (Product Code) และสี') + '</legend>' +
        (isBey ? fld('f-main', 'รหัสสินค้าหลักของกล่อง (Main code)', '<input id="f-main" name="mainCode" maxlength="40" class="input" placeholder="เช่น BX-01" autocomplete="off" style="text-transform:uppercase">', 'mainCode', true, 'รหัสหลักที่ติดอยู่บนกล่องเบย์นี้ — จะแสดงเด่นๆ บนการ์ดและป๊อปอัป') : '') +
        fld('', isBey ? 'รหัสสินค้าอื่นของกล่องนี้ (ถ้ามี)' : 'รหัสสินค้า', isBey ? tagsHtml('productCodes', 'พิมพ์รหัสอื่น เช่น BX-01-2 แล้วกด Enter') : codePickHtml(), 'productCodes', !isBey,
          isBey ? 'ไม่บังคับ — รหัสทั้งหมด (หลัก + อื่นๆ) จะเป็นตัวเลือกให้ ใบมีด / แกนกลาง / ปลายแกน นำไปเลือก คลิกรหัสที่ชิ้นส่วนแล้วจะลิงก์มาที่กล่องนี้ — ลบรหัสแล้วจะถูกเอาออกจากชิ้นส่วนด้วย' : 'เลือกได้หลายรหัส (ชิ้นส่วนเดียวอยู่ได้หลายกล่อง) รายการรหัสมาจากหน้า "เบย์เบลด" ถ้าไม่มีรหัสที่ต้องการให้ไปเพิ่มที่หน้านั้นก่อน') +
        (isBey ? '' : fld('', 'สี (Color)', tagsHtml('colors', 'พิมพ์สี เช่น แดง แล้วกด Enter', !!s.hasMetalCoat), 'colors', true, 'ใส่ได้หลายสี' + (s.hasMetalCoat ? ' — ติ๊ก "เมทัลโค้ท" ที่สีที่มีเมทัลโค้ท' : ''))) + '</fieldset>';
      out += '<fieldset class="adm-fs"><legend>รูปภาพ</legend>' + fld('', 'รูปภาพ (ใส่ได้หลายรูป — หน้าเว็บจะสลับรูปให้อัตโนมัติ)', imagesHtml(), 'images', true, (isBey ? 'ใส่รหัสสินค้าด้านบนก่อน แล้วเลือกให้แต่ละรูปว่ามาจากรหัสไหน · รูปแรกคือรูปปก' : 'เพิ่มสีและรหัสสินค้าด้านบนก่อน แล้วเลือกให้แต่ละรูปว่าเป็นสีอะไร มาจากรหัสไหน · รูปแรกคือรูปปก')) + '</fieldset>';
      out += '<fieldset class="adm-fs"><legend>รายละเอียด</legend><div class="adm-field"><label for="f-desc">คำอธิบายเพิ่มเติม (ไม่บังคับ)</label><textarea id="f-desc" name="description" rows="3" maxlength="500" class="textarea"></textarea></div></fieldset>';
    }
    return '<p class="adm-tip">ช่องที่มีเครื่องหมาย <b>*</b> ต้องกรอกให้ครบจึงจะบันทึกได้</p>' + out;
  }
  function metaBadges(s, x) {
    var c = [], codes = DB.codesOf(x), colors = DB.colorsOf(x), imgs = DB.imgsOf(x);
    if ((s.kind === 'full' || s.hasType) && x.type) c.push(DB.typeBadge(x.type));
    if (x.weight) c.push('<span class="badge">' + esc(x.weight) + ' g</span>');
    if (x._bey && DB.mainOf(x)) c.push('<span class="badge badge--code">รหัสหลัก ' + esc(DB.mainOf(x)) + '</span>');
    var oc = x._bey ? DB.otherCodes(x) : codes;
    if (oc.length) c.push('<span class="badge">' + (x._bey ? 'รหัสอื่น ' : 'รหัส ') + esc(oc.slice(0, 3).join(', ')) + (oc.length > 3 ? ' +' + (oc.length - 3) : '') + '</span>');
    if (colors.length && !x._bey) c.push('<span class="badge">สี ' + esc(colors.map(function (cl) { return DB.metalOf(x).indexOf(cl) >= 0 ? cl + ' (เมทัลโค้ท)' : cl; }).join(', ')) + '</span>');
    if (imgs.length > 1) c.push('<span class="badge">' + imgs.length + ' รูป</span>');
    if (!imgs.length && s.kind !== 'name') c.push('<span class="badge badge--warn">ยังไม่มีรูป</span>');
    if (x.imported && !(x.weight > 0)) c.push('<span class="badge badge--warn">ยังไม่มีน้ำหนัก</span>');
    if (s.partsCategoryOptions && x.partsCategory) c.push('<span class="badge">' + esc(DB.partsLabel(x.partsCategory)) + '</span>');
    if (s.hasSpin && x.spin && x.partsCategory !== 'Lock Chip') c.push('<span class="badge">หมุน' + esc(DB.spinLabel(x.spin)) + '</span>');
    return c.join('');
  }
  function rowHtml(s, x) {
    var nm = x.name || 'ไม่ระบุชื่อ';
    var thumb = s.kind === 'name' ? '' : '<img class="adm-thumb" src="' + esc(DB.imgsOf(x)[0] || DB.placeholder) + '" onerror="this.src=window.XPartsDB.placeholder" alt="">';
    var b = metaBadges(s, x);
    return '<div class="adm-row">' + thumb + '<div class="adm-row__body"><div class="adm-row__name">' + esc(nm) + '</div>' +
      (x.description ? '<div class="adm-row__desc">' + esc(x.description) + '</div>' : '') + (b ? '<div class="adm-meta">' + b + '</div>' : '') + '</div>' +
      '<div class="adm-row__act"><button class="btn btn--ghost btn--sm" data-edit="' + x.id + '" aria-label="แก้ไข ' + esc(nm) + '">แก้ไข</button>' +
      '<button class="btn btn--ghost btn--sm" style="color:var(--danger)" data-delete="' + x.id + '" aria-label="ลบ ' + esc(nm) + '">ลบ</button></div></div>';
  }

  // Product codes belong to the boxed Beyblades. When a code is no longer used
  // by any Beyblade, take it off every blade / ratchet / bit that still lists it.
  function pruneCodes(removed) {
    removed = (removed || []).filter(Boolean);
    if (!removed.length) return Promise.resolve(0);
    return DB.col('beys').all().then(function (beys) {
      var still = {}; beys.forEach(function (b) { DB.codesOf(b).forEach(function (c) { still[c.toUpperCase()] = 1; }); });
      var gone = {}; removed.forEach(function (c) { if (!still[c.toUpperCase()]) gone[c.toUpperCase()] = 1; });
      if (!Object.keys(gone).length) return 0;
      var n = 0;
      return ['blades', 'ratchets', 'bits'].reduce(function (p, name) {
        return p.then(function () { return DB.col(name).all().then(function (rows) {
          return rows.reduce(function (pp, r) {
            var cs = DB.codesOf(r), keep = cs.filter(function (c) { return !gone[c.toUpperCase()]; });
            var gal = DB.galleryOf(r), gfix = gal.map(function (g) { return { url: g.url, color: g.color, code: g.code && gone[g.code.toUpperCase()] ? '' : g.code }; });
            var gchg = gfix.some(function (g, i) { return g.code !== gal[i].code; });
            if (keep.length === cs.length && !gchg) return pp;
            n++; var patch = { productCodes: keep }; if (gal.length) patch.gallery = gfix;
            return pp.then(function () { return DB.col(name).update(r.id, patch); });
          }, Promise.resolve());
        }); });
      }, Promise.resolve()).then(function () { return n; });
    });
  }

  function drawSection() {
    var s = current, my = ++seq, cache = [], q = '';
    root.innerHTML = head(s, '<button type="button" class="btn btn--accent" id="add-btn">+ เพิ่ม' + esc(s.one) + '</button>') +
      '<div class="adm-tools"><div class="searchbox">' + SEARCH_ICON + '<input id="adm-q" class="input" type="search" placeholder="ค้นหาชื่อ รหัส หรือสีใน' + esc(s.th) + '" aria-label="ค้นหา"></div><span class="adm-count" id="adm-count" role="status"></span></div>' +
      '<div class="adm-list" id="rows">' + skel() + '</div><div id="danger"></div>';
    var rowsEl = document.getElementById('rows');

    function matches(x) { if (!q) return true; var t = (String(x.name || '') + ' ' + DB.codesOf(x).join(' ') + ' ' + DB.colorsOf(x).join(' ')).toLowerCase(); return t.indexOf(q) >= 0; }
    function drawRows() {
      var shown = cache.filter(matches);
      document.getElementById('adm-count').textContent = cache.length ? (q ? 'พบ ' + shown.length + ' จาก ' + cache.length + ' รายการ' : 'ทั้งหมด ' + cache.length + ' รายการ') : '';
      rowsEl.innerHTML = shown.length ? shown.map(function (x) { return rowHtml(s, x); }).join('')
        : cache.length ? '<div class="adm-empty"><h3>ไม่พบรายการที่ค้นหา</h3><p>ลองพิมพ์คำอื่น</p></div>'
          : '<div class="adm-empty"><h3>ยังไม่มี' + esc(s.th) + '</h3><p>กดปุ่ม "+ เพิ่ม' + esc(s.one) + '" ด้านบนเพื่อเริ่มเพิ่มข้อมูล</p></div>';
      document.getElementById('danger').innerHTML = cache.length ? '<div class="adm-danger"><div><h3>พื้นที่อันตราย</h3><p>ลบ' + esc(s.th) + 'ทั้งหมด ' + cache.length + ' รายการ กู้คืนไม่ได้</p></div><button type="button" class="btn btn--danger btn--sm" id="delete-all">ลบทั้งหมด…</button></div>' : '';
    }
    function render() {
      return DB.col(s.col).all().then(function (rows) { if (my !== seq) return; cache = rows; drawRows(); })
        .catch(function () { if (my !== seq) return; rowsEl.innerHTML = loadFail(); });
    }
    document.getElementById('adm-q').addEventListener('input', function (e) { q = e.target.value.trim().toLowerCase(); drawRows(); });

    function openForm(x) {
      var needMaster = s.hasProductCode && s.col !== 'beys';
      (needMaster ? DB.col('beys').all().then(function (beys) {
        var seen = {}, m = [];
        beys.forEach(function (b) { DB.codesOf(b).forEach(function (c) { if (!seen[c.toUpperCase()]) { seen[c.toUpperCase()] = 1; m.push({ code: c, bey: b.name || '' }); } }); });
        return m;
      }) : Promise.resolve([])).catch(function () { return []; }).then(function (master) { buildForm(x, master); });
    }
    function buildForm(x, master) {
      var editing = x != null, key = 'section:' + s.col, liveCheck = false;
      var o = openDrawer((editing ? 'แก้ไข' : 'เพิ่ม') + s.one + (editing ? ': ' + (x.name || 'ไม่ระบุชื่อ') : 'ใหม่'), formBody(s), editing ? 'บันทึกการแก้ไข' : 'บันทึก');
      var form = o.form, imgState = [], oldCodes = editing ? DB.codesOf(x) : [];
      var spinField = form.querySelector('[data-spin-field]'), cat = form.querySelector('[name="partsCategory"]');
      function syncSpin() { if (!spinField) return; var lock = cat && cat.value === 'Lock Chip'; spinField.hidden = lock; if (lock) spinField.querySelector('select').value = ''; }
      if (cat) cat.addEventListener('change', syncSpin);
      if (editing) {
        Array.prototype.forEach.call(form.elements, function (el) {
          if (!el.name) return;
          if (el.name === 'productCodes') { el.value = JSON.stringify(s.col === 'beys' ? DB.otherCodes(x) : DB.codesOf(x)); return; }
          if (el.name === 'mainCode') { el.value = DB.mainOf(x); return; }
          if (el.name === 'colors') { el.value = JSON.stringify(DB.colorsOf(x)); return; }
          if (el.name === 'metalColors') { el.value = JSON.stringify(DB.metalOf(x).filter(function (c) { return DB.colorsOf(x).indexOf(c) >= 0; })); return; }
          if (el.type === 'checkbox') { el.checked = !!x[el.name]; return; }
          var v = x[el.name] == null ? '' : String(x[el.name]);
          if (el.tagName === 'SELECT' && v && !Array.prototype.some.call(el.options, function (op) { return op.value === v; })) { var op = document.createElement('option'); op.value = v; op.textContent = v; el.appendChild(op); }
          el.value = v; if (el.tagName === 'SELECT' && el.selectedIndex < 0) el.selectedIndex = 0;
        });
        DB.galleryOf(x).forEach(function (g) { imgState.push({ url: g.url, color: g.color, code: g.code }); });
      } else {
        if (restoreDraft(form, key)) { var tip = document.createElement('p'); tip.className = 'adm-tip warn'; tip.textContent = 'กู้คืนข้อมูลที่ค้างไว้จากครั้งก่อนให้แล้ว (รูปภาพต้องเลือกใหม่อีกครั้ง)'; o.querySelector('.adm-drawer__body').prepend(tip); }
        form.addEventListener('input', function () { persistDraft(form, key); }); form.addEventListener('change', function () { persistDraft(form, key); });
      }
      function recheck() { if (liveCheck) showErrs(form, validateForm(s, form, imgState), false); }
      form.querySelectorAll('[data-tags]').forEach(function (w) { initTags(w, w.getAttribute('data-tags') === 'productCodes'); });
      var cp = form.querySelector('[data-codepick]');
      if (cp) initCodePick(cp, master, function () { o.close(); current = SECTIONS.beys; drawTabs(); drawCurrent(); });
      var im = form.querySelector('[data-imgs]');
      var curList = function (n) {
        var el = form.elements[n], l = el ? jparse(el.value) : [];
        if (n === 'productCodes' && s.col === 'beys') return allCodes(form, l);
        return l;
      };
      if (im) initImages(im, imgState, recheck, 0, { colors: s.col === 'beys' ? null : function () { return curList('colors'); }, codes: function () { return curList('productCodes'); } });
      syncSpin();
      form.addEventListener('input', function (e) { if (e.target.name === 'mainCode') e.target.value = e.target.value.toUpperCase(); if (im && (e.target.name === 'colors' || e.target.name === 'productCodes' || e.target.name === 'mainCode')) im._redraw(); recheck(); }); form.addEventListener('change', recheck);
      var first = form.querySelector('input[name="name"]'); if (first) first.focus();
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var errs = validateForm(s, form, imgState);
        if (showErrs(form, errs, true)) { liveCheck = true; toast('กรอกข้อมูลยังไม่ครบ ' + Object.keys(errs).length + ' ช่อง — ดูข้อความสีแดงในแบบฟอร์ม', true); return; }
        var d = {}; new FormData(form).forEach(function (v, k) { if (k !== 'metalCoat') d[k] = v; });
        if ('metalColors' in d) d.metalColors = jparse(d.metalColors);
        if ('productCodes' in d) d.productCodes = jparse(d.productCodes);
        if (s.col === 'beys') { d.mainCode = String(d.mainCode || '').trim().toUpperCase(); d.productCodes = allCodes(form, d.productCodes); }
        if ('colors' in d) d.colors = jparse(d.colors);
        busy(o.submitBtn, true, 'กำลังบันทึก…');
        var gallery = [];
        imgState.reduce(function (p, it) { return p.then(function () { return (it.file ? uploadFile(it.file) : Promise.resolve(it.url)).then(function (u) { gallery.push({ url: u, color: it.color, code: it.code }); }); }); }, Promise.resolve()).then(function () {
          if ('productCodes' in d) d.gallery = gallery;
          return editing ? DB.col(s.col).update(x.id, d) : DB.col(s.col).add(d);
        }).then(function () {
          if (!editing) clearDraft(key);
          var removed = s.col === 'beys' ? oldCodes.filter(function (c) { return d.productCodes.map(function (z) { return z.toUpperCase(); }).indexOf(c.toUpperCase()) < 0; }) : [];
          return pruneCodes(removed).then(function (n) {
            o.close(); toast((editing ? 'บันทึกการแก้ไขแล้ว' : 'เพิ่มข้อมูลแล้ว — หน้าเว็บอัปเดตอัตโนมัติ') + (n ? ' · เอารหัสที่ลบออกจาก ' + n + ' ชิ้นส่วนแล้ว' : '')); render();
          });
        }).catch(function (err) { busy(o.submitBtn, false); toast(err.message || 'บันทึกไม่สำเร็จ', true); });
      });
    }
    document.getElementById('add-btn').addEventListener('click', function () { openForm(null); });
    root.onclick = function (e) {
      if (e.target.closest('[data-retry]')) { rowsEl.innerHTML = skel(); render(); return; }
      var ed = e.target.closest('[data-edit]');
      if (ed) { var it = cache.filter(function (x) { return String(x.id) === ed.getAttribute('data-edit'); })[0]; if (it) openForm(it); return; }
      var del = e.target.closest('[data-delete]');
      if (del) {
        var id = del.getAttribute('data-delete'), it2 = cache.filter(function (x) { return String(x.id) === id; })[0];
        confirmDialog({ title: 'ลบ "' + ((it2 && it2.name) || 'รายการนี้') + '" ใช่ไหม?', message: 'ข้อมูลนี้จะหายจากหน้าเว็บทันทีและกู้คืนไม่ได้' + (s.col === 'beys' ? ' รหัสสินค้าที่ไม่มีเบย์เบลดอื่นใช้อยู่ จะถูกเอาออกจากชิ้นส่วนด้วย' : ''), yes: 'ลบรายการนี้', danger: true }).then(function (ok) {
          if (ok) DB.col(s.col).remove(id).then(function () { return s.col === 'beys' && it2 ? pruneCodes(DB.codesOf(it2)) : 0; }).then(function () { toast('ลบแล้ว'); render(); }).catch(function (er) { toast(er.message || 'ลบไม่สำเร็จ', true); });
        });
        return;
      }
      if (e.target.closest('#delete-all')) {
        confirmDialog({ title: 'ลบ' + s.th + 'ทั้งหมด?', message: 'จะลบ ' + cache.length + ' รายการ และกู้คืนไม่ได้ (แนะนำให้ดาวน์โหลดข้อมูลสำรองก่อน)', typed: 'ลบทั้งหมด', yes: 'ลบทั้งหมด', danger: true }).then(function (ok) {
          if (!ok) return;
          var codes = []; if (s.col === 'beys') cache.forEach(function (b) { codes = codes.concat(DB.codesOf(b)); });
          DB.col(s.col).clear().then(function () { return pruneCodes(codes); }).then(function () { toast('ลบทั้งหมดแล้ว'); render(); }).catch(function (er) { toast(er.message || 'ลบไม่สำเร็จ', true); });
        });
      }
    };
    render();
  }

  /* =========================================================
     Block manager for ABOUT / RULES
     ========================================================= */
  function drawBlocks(cfg) {
    var s = current, my = ++seq, hasImg = cfg.cardNeedsImage || cfg.cardImageOptional;
    var sections = [], cards = [];
    root.innerHTML = head(s, '<button type="button" class="btn btn--accent" id="add-block">+ เพิ่มบล็อกใหม่</button>') +
      '<div class="adm-tip">บล็อก = หัวข้อใหญ่บนหน้าเว็บ (เช่น "กติกาพิเศษ") ภายในมีการ์ดหลายใบ เพิ่มการ์ดได้ที่ปุ่ม "+ เพิ่มการ์ด" ในแต่ละบล็อก</div><div id="blocks">' + skel() + '</div>';
    var wrap = document.getElementById('blocks');

    function cardRow(c) {
      var thumb = hasImg ? '<img class="adm-thumb" src="' + esc(c.image || DB.placeholder) + '" onerror="this.src=window.XPartsDB.placeholder" alt="">' : '';
      return '<div class="adm-row">' + thumb + '<div class="adm-row__body"><div class="adm-row__name">' + esc(c.name || 'ไม่ระบุชื่อ') + '</div>' +
        (cfg.cardNeedsImage ? '<div class="adm-meta"><span class="badge">คะแนน ' + esc(c.points == null || c.points === '' ? '-' : c.points) + '</span></div>' : '') +
        '<div class="adm-row__desc" style="-webkit-line-clamp:3">' + esc(c.description || '') + '</div></div>' +
        '<div class="adm-row__act"><button class="btn btn--ghost btn--sm" data-edit-card="' + c.id + '">แก้ไข</button><button class="btn btn--ghost btn--sm" style="color:var(--danger)" data-delete-card="' + c.id + '">ลบ</button></div></div>';
    }
    function draw() {
      wrap.innerHTML = sections.length ? sections.slice().reverse().map(function (sec) {
        var cs = cards.filter(function (c) { return String(c.sectionId) === String(sec.id); });
        return '<section class="blk"><div class="blk__head"><h3>' + esc(sec.name) + '</h3><span style="display:flex;gap:8px;flex-wrap:wrap">' +
          '<button class="btn btn--ghost btn--sm" data-add-card="' + sec.id + '">+ เพิ่มการ์ด</button>' +
          '<button class="btn btn--ghost btn--sm" data-rename="' + sec.id + '">เปลี่ยนชื่อบล็อก</button>' +
          '<button class="btn btn--ghost btn--sm" data-del-section="' + sec.id + '">ลบบล็อก</button></span></div>' +
          '<div class="blk__body">' + (cs.length ? cs.map(cardRow).join('') : '<div class="adm-empty" style="padding:22px"><p>ยังไม่มีการ์ดในบล็อกนี้ — กด "+ เพิ่มการ์ด"</p></div>') + '</div></section>';
      }).join('') : '<div class="adm-list"><div class="adm-empty"><h3>ยังไม่มีบล็อก</h3><p>กด "+ เพิ่มบล็อกใหม่" เพื่อสร้างหัวข้อแรก</p></div></div>';
    }
    function render() {
      return Promise.all([DB.col(cfg.sectionCol).all(), DB.col(cfg.cardCol).all()]).then(function (r) { if (my !== seq) return; sections = r[0]; cards = r[1]; draw(); })
        .catch(function () { if (my !== seq) return; wrap.innerHTML = '<div class="adm-list">' + loadFail() + '</div>'; });
    }
    function cardForm(sectionId, c) {
      var editing = !!c, key = 'blockcard:' + cfg.cardCol + ':' + sectionId, live = false, imgState = [];
      var body = '<p class="adm-tip">ช่องที่มีเครื่องหมาย <b>*</b> ต้องกรอกให้ครบจึงจะบันทึกได้</p><fieldset class="adm-fs"><legend>เนื้อหาการ์ด</legend>' +
        fld('c-name', 'หัวข้อ', '<input id="c-name" name="name" maxlength="80" class="input">', 'name', true) +
        (cfg.cardNeedsImage ? fld('c-pt', 'คะแนน (Point) 1-5', '<input id="c-pt" name="points" type="number" min="1" max="5" class="input">', 'points', true) : '') +
        fld('c-desc', 'เนื้อหา', '<textarea id="c-desc" name="description" rows="4" class="textarea"></textarea>', 'description', true) + '</fieldset>' +
        (hasImg ? '<fieldset class="adm-fs"><legend>รูปภาพ' + (cfg.cardNeedsImage ? '' : ' (ไม่บังคับ)') + '</legend>' + fld('', cfg.cardNeedsImage ? 'รูปภาพ' : 'รูปภาพ (ถ้ามี)', imagesHtml().replace(' multiple',''), 'images', !!cfg.cardNeedsImage, 'ใส่ได้ 1 รูป') + '</fieldset>' : '');
      var o = openDrawer(editing ? 'แก้ไขการ์ด' : 'เพิ่มการ์ดใหม่', body, editing ? 'บันทึกการแก้ไข' : 'เพิ่มการ์ด'), form = o.form;
      if (editing) {
        form.name.value = c.name || ''; form.description.value = c.description || ''; if (form.points) form.points.value = c.points == null ? '' : c.points;
        if (c.image) imgState.push({ url: c.image });
      } else {
        restoreDraft(form, key);
        form.addEventListener('input', function () { persistDraft(form, key); }); form.addEventListener('change', function () { persistDraft(form, key); });
      }
      function check() {
        var er = {};
        if (!form.name.value.trim()) er.name = 'กรุณากรอกหัวข้อ';
        if (!form.description.value.trim()) er.description = 'กรุณากรอกเนื้อหา';
        if (form.points) { var pv = Number(form.points.value); if (!(pv >= 1 && pv <= 5)) er.points = 'กรุณากรอกคะแนน 1-5'; }
        if (cfg.cardNeedsImage && !imgState.length) er.images = 'กรุณาเพิ่มรูปภาพ';
        return er;
      }
      function recheck() { if (live) showErrs(form, check(), false); }
      var im = form.querySelector('[data-imgs]');
      if (im) {
        initImages(im, imgState, recheck, 1); // single image per card: a new pick replaces the old one
      }
      form.addEventListener('input', recheck); form.addEventListener('change', recheck);
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var er = check();
        if (showErrs(form, er, true)) { live = true; toast('กรอกข้อมูลยังไม่ครบ ' + Object.keys(er).length + ' ช่อง', true); return; }
        var d = { name: form.name.value.trim(), description: form.description.value.trim() };
        if (form.points) d.points = form.points.value;
        busy(o.submitBtn, true, 'กำลังบันทึก…');
        var it = imgState[0], pr = it ? (it.file ? uploadFile(it.file) : Promise.resolve(it.url)) : Promise.resolve('');
        pr.then(function (url) {
          if (hasImg) d.image = url;
          if (editing) return DB.col(cfg.cardCol).update(c.id, d);
          d.sectionId = sectionId; return DB.col(cfg.cardCol).add(d);
        }).then(function () { if (!editing) clearDraft(key); o.close(); toast(editing ? 'บันทึกการแก้ไขแล้ว' : 'เพิ่มการ์ดแล้ว'); render(); })
          .catch(function (err) { busy(o.submitBtn, false); toast(err.message || 'บันทึกไม่สำเร็จ', true); });
      });
    }
    document.getElementById('add-block').addEventListener('click', function () {
      textDialog({ title: 'เพิ่มบล็อกใหม่', message: 'พิมพ์ข้อความที่จะแสดงเป็นหัวข้อใหญ่บนหน้าเว็บ', value: '', yes: 'เพิ่มบล็อก', validate: function (v) { return v.trim() ? '' : 'กรุณาพิมพ์ชื่อบล็อก'; } }).then(function (v) {
        if (v == null) return;
        DB.col(cfg.sectionCol).add({ name: v.trim() }).then(function () { toast('เพิ่มบล็อกแล้ว'); render(); }).catch(function (er) { toast(er.message || 'เพิ่มไม่สำเร็จ', true); });
      });
    });
    root.onclick = function (e) {
      if (e.target.closest('[data-retry]')) { wrap.innerHTML = skel(); render(); return; }
      var ac = e.target.closest('[data-add-card]'); if (ac) { cardForm(ac.getAttribute('data-add-card'), null); return; }
      var ec = e.target.closest('[data-edit-card]');
      if (ec) { var c = cards.filter(function (x) { return String(x.id) === ec.getAttribute('data-edit-card'); })[0]; if (c) cardForm(c.sectionId, c); return; }
      var rn = e.target.closest('[data-rename]');
      if (rn) {
        var sid = rn.getAttribute('data-rename'), sec = sections.filter(function (x) { return String(x.id) === sid; })[0];
        textDialog({ title: 'เปลี่ยนชื่อบล็อก', value: sec ? sec.name : '', validate: function (v) { return v.trim() ? '' : 'ชื่อบล็อกต้องไม่ว่าง'; } }).then(function (v) {
          if (v == null) return;
          DB.col(cfg.sectionCol).update(sid, { name: v.trim() }).then(function () { toast('เปลี่ยนชื่อแล้ว'); render(); }).catch(function (er) { toast(er.message || 'ไม่สำเร็จ', true); });
        });
        return;
      }
      var ds = e.target.closest('[data-del-section]');
      if (ds) {
        var id = ds.getAttribute('data-del-section'), sc = sections.filter(function (x) { return String(x.id) === id; })[0];
        var n = cards.filter(function (c2) { return String(c2.sectionId) === id; }).length;
        confirmDialog({ title: 'ลบบล็อก "' + (sc ? sc.name : '') + '" ใช่ไหม?', message: 'การ์ดข้างในอีก ' + n + ' ใบจะถูกลบไปด้วย และกู้คืนไม่ได้', yes: 'ลบบล็อกนี้', danger: true }).then(function (ok) {
          if (ok) DB.col(cfg.sectionCol).remove(id).then(function () { toast('ลบบล็อกแล้ว'); render(); }).catch(function (er) { toast(er.message || 'ลบไม่สำเร็จ', true); });
        });
        return;
      }
      var dc = e.target.closest('[data-delete-card]');
      if (dc) {
        var cid = dc.getAttribute('data-delete-card'), cc = cards.filter(function (x) { return String(x.id) === cid; })[0];
        confirmDialog({ title: 'ลบการ์ด "' + ((cc && cc.name) || '') + '" ใช่ไหม?', message: 'กู้คืนไม่ได้', yes: 'ลบการ์ด', danger: true }).then(function (ok) {
          if (ok) DB.col(cfg.cardCol).remove(cid).then(function () { toast('ลบการ์ดแล้ว'); render(); }).catch(function (er) { toast(er.message || 'ลบไม่สำเร็จ', true); });
        });
      }
    };
    render();
  }

  /* =========================================================
     Admins
     ========================================================= */
  function roleBadge(r) { return '<span class="badge ' + (r === 'super' ? 'badge--super' : 'badge--sub') + '">' + (r === 'super' ? 'แอดมินหลัก' : 'แอดมินรอง') + '</span>'; }
  function drawAdmins() {
    var s = current, my = ++seq;
    if (!window.XPartsAuth.serverMode) {
      root.innerHTML = head(s) + '<div class="adm-card"><h2>ต้องเปิดผ่านเซิร์ฟเวอร์</h2><p>การจัดการบัญชีผู้ดูแลต้องเชื่อมกับฐานข้อมูล ตอนนี้เปิดหน้านี้เป็นไฟล์โดยตรง จึงใช้ไม่ได้ วิธีแก้: รัน <code>npm start</code> แล้วเข้าที่ <code>http://localhost:3000</code></p></div>';
      return;
    }
    var isSuper = myRole === 'super', admins = [];
    root.innerHTML = head(s, isSuper ? '<button type="button" class="btn btn--accent" id="add-admin">+ เพิ่มผู้ดูแล</button>' : '') +
      (isSuper ? '' : '<div class="adm-tip warn">เฉพาะ "แอดมินหลัก" เท่านั้นที่เพิ่ม ลบ หรือแก้ไขบัญชีได้ คุณดูรายชื่อได้อย่างเดียว</div>') +
      '<div id="admin-box">' + skel() + '</div>';
    var box = document.getElementById('admin-box');

    function tableRow(a) {
      var self = a.email === myEmail, canView = !a.protected || self, canManage = !a.protected || self;
      var c = '<td><b>' + esc(a.email) + '</b>' + (self ? ' <span class="adm-count">(คุณ)</span>' : '') + '</td><td>' + roleBadge(a.role) + '</td>';
      if (isSuper) {
        c += '<td>' + (canView ? '<span data-pw-cell="' + esc(a.email) + '" style="font-family:monospace">••••••••</span> <button class="link-btn" data-view-pw="' + esc(a.email) + '">ดูรหัส</button>' : '<span class="adm-count">ซ่อนไว้</span>') + '</td>';
        var act = '';
        if (!self && canManage) act += '<button class="btn btn--ghost btn--sm" data-toggle-role="' + esc(a.email) + '" data-role="' + a.role + '">' + (a.role === 'super' ? 'ลดเป็นแอดมินรอง' : 'ตั้งเป็นแอดมินหลัก') + '</button>';
        if (canManage) act += '<button class="btn btn--ghost btn--sm" data-reset-pw="' + esc(a.email) + '">รีเซ็ตรหัสผ่าน</button>';
        if (!self && !a.protected) act += '<button class="btn btn--ghost btn--sm" style="color:var(--danger)" data-delete-admin="' + esc(a.email) + '">ลบ</button>';
        c += '<td><div class="acts">' + (act || '<span class="adm-count">แก้ไขได้เฉพาะเจ้าของบัญชี</span>') + '</div></td>';
      }
      return '<tr>' + c + '</tr>';
    }
    function render() {
      return apiFetch('/api/admins').then(function (rows) {
        if (my !== seq) return; admins = rows;
        box.innerHTML = '<p class="adm-count" style="margin-bottom:8px">ทั้งหมด ' + rows.length + ' บัญชี</p><div class="adm-tablewrap"><table class="adm-table"><thead><tr><th>อีเมล (Email)</th><th>ระดับ</th>' + (isSuper ? '<th>รหัสผ่าน</th><th>จัดการ</th>' : '') + '</tr></thead><tbody>' +
          (rows.length ? rows.map(tableRow).join('') : '<tr><td colspan="4" class="adm-empty">ยังไม่มีผู้ดูแล</td></tr>') + '</tbody></table></div>';
      }).catch(function (err) { if (my !== seq) return; box.innerHTML = '<div class="adm-list">' + loadFail(err.message) + '</div>'; });
    }
    var addBtn = document.getElementById('add-admin');
    if (addBtn) addBtn.addEventListener('click', function () {
      var o = openDrawer('เพิ่มผู้ดูแลใหม่', '<fieldset class="adm-fs"><legend>บัญชีใหม่</legend>' +
        '<div class="adm-field"><label for="a-email">อีเมล (Email)</label><input id="a-email" name="email" type="email" class="input" placeholder="admin2@example.com" autocomplete="off"></div>' +
        '<div class="adm-field"><label for="a-pw">รหัสผ่าน (Password)</label>' + pwHtml('a-pw', 'password') + '</div>' +
        '<div class="adm-field"><label for="a-role">ระดับ</label><select id="a-role" name="role" class="select"><option value="admin">แอดมินรอง — จัดการข้อมูลได้ แต่จัดการบัญชีไม่ได้</option><option value="super">แอดมินหลัก — ทำได้ทุกอย่าง รวมถึงจัดการบัญชี</option></select></div></fieldset>' +
        '<p class="adm-tip warn">ผู้ใช้ใหม่ล็อกอินด้วยอีเมลและรหัสผ่านนี้ได้ทันที</p>', 'สร้างบัญชี');
      wirePw(o);
      o.form.addEventListener('submit', function (e) {
        e.preventDefault();
        var f = o.form, em = f.email.value.trim(), pw = f.password.value;
        if (!/^\S+@\S+\.\S+$/.test(em)) { toast('กรุณากรอกอีเมลให้ถูกต้อง', true); f.email.focus(); return; }
        if (pw.length < 6) { toast('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร', true); f.password.focus(); return; }
        busy(o.submitBtn, true, 'กำลังสร้าง…');
        apiFetch('/api/admins', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: em, password: pw, role: f.role.value }) })
          .then(function () { o.close(); toast('สร้างผู้ดูแลใหม่แล้ว'); render(); })
          .catch(function (err) { busy(o.submitBtn, false); toast(err.message || 'สร้างไม่สำเร็จ', true); });
      });
    });
    root.onclick = function (e) {
      if (e.target.closest('[data-retry]')) { box.innerHTML = skel(); render(); return; }
      var vb = e.target.closest('[data-view-pw]');
      if (vb) {
        var em = vb.getAttribute('data-view-pw'), cell = Array.prototype.filter.call(root.querySelectorAll('[data-pw-cell]'), function (n) { return n.getAttribute('data-pw-cell') === em; })[0];
        if (vb.getAttribute('data-shown') === '1') { cell.textContent = '••••••••'; vb.textContent = 'ดูรหัส'; vb.setAttribute('data-shown', '0'); return; }
        apiFetch('/api/admins/' + encodeURIComponent(em) + '/password').then(function (v) { cell.textContent = v.password; vb.textContent = 'ซ่อน'; vb.setAttribute('data-shown', '1'); }).catch(function (er) { toast(er.message || 'ดูรหัสไม่สำเร็จ', true); });
        return;
      }
      var tg = e.target.closest('[data-toggle-role]');
      if (tg) {
        var email = tg.getAttribute('data-toggle-role'), nr = tg.getAttribute('data-role') === 'super' ? 'admin' : 'super';
        confirmDialog({ title: (nr === 'super' ? 'ตั้งเป็นแอดมินหลัก' : 'ลดเป็นแอดมินรอง') + '?', message: email, yes: 'ยืนยัน' }).then(function (ok) {
          if (ok) apiFetch('/api/admins/' + encodeURIComponent(email), { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role: nr }) }).then(function () { toast('เปลี่ยนระดับแล้ว'); render(); }).catch(function (er) { toast(er.message || 'ไม่สำเร็จ', true); });
        });
        return;
      }
      var rs = e.target.closest('[data-reset-pw]');
      if (rs) {
        var t = rs.getAttribute('data-reset-pw');
        textDialog({ title: 'ตั้งรหัสผ่านใหม่', message: 'สำหรับ ' + t, password: true, yes: 'เปลี่ยนรหัสผ่าน', validate: function (v) { return v.length < 6 ? 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร' : ''; } }).then(function (pw) {
          if (pw == null) return;
          apiFetch('/api/admins/' + encodeURIComponent(t), { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: pw }) }).then(function () { toast('เปลี่ยนรหัสผ่านของ ' + t + ' แล้ว'); }).catch(function (er) { toast(er.message || 'ไม่สำเร็จ', true); });
        });
        return;
      }
      var dl = e.target.closest('[data-delete-admin]');
      if (dl) {
        var de = dl.getAttribute('data-delete-admin');
        confirmDialog({ title: 'ลบผู้ดูแล ' + de + ' ใช่ไหม?', message: 'บัญชีนี้จะเข้าระบบไม่ได้อีก', yes: 'ลบบัญชี', danger: true }).then(function (ok) {
          if (ok) apiFetch('/api/admins/' + encodeURIComponent(de), { method: 'DELETE' }).then(function () { toast('ลบบัญชีแล้ว'); render(); }).catch(function (er) { toast(er.message || 'ลบไม่สำเร็จ', true); });
        });
      }
    };
    render();
  }

  /* =========================================================
     Backup / restore
     ========================================================= */
  function drawBackup() {
    var s = current; ++seq;
    if (!window.XPartsAuth.serverMode) { root.innerHTML = head(s) + '<div class="adm-card"><h2>ต้องเปิดผ่านเซิร์ฟเวอร์</h2><p>ฟีเจอร์สำรองข้อมูลใช้ได้เมื่อเปิดเว็บผ่านเซิร์ฟเวอร์เท่านั้น</p></div>'; return; }
    root.innerHTML = head(s) +
      '<div class="adm-card"><h2>1. ดาวน์โหลดข้อมูลสำรอง</h2><p>ได้ไฟล์ .json ที่รวมข้อมูลทุกหมวด (รูปภาพที่อัปโหลดไม่รวมในไฟล์) และบัญชีผู้ดูแลทั้งหมด (เฉพาะแอดมินหลัก — เก็บไฟล์นี้เป็นความลับ) ควรทำก่อนลบหรือแก้ข้อมูลจำนวนมาก</p><a class="btn btn--primary" href="/api/backup" download>ดาวน์โหลดไฟล์สำรอง</a></div>' +
      (myRole === 'super' ? '<div class="adm-card"><h2>2. กู้คืนจากไฟล์สำรอง</h2><div class="adm-tip warn">ข้อมูลหมวดที่อยู่ในไฟล์จะ<b>ถูกแทนที่ทั้งหมด</b> ส่วนบัญชีผู้ดูแลจะถูกเพิ่ม/อัปเดตตามอีเมล (ไม่ลบใคร)</div>' +
        '<label class="btn btn--ghost" style="cursor:pointer">เลือกไฟล์สำรอง…<input id="restore-file" type="file" accept=".json,application/json" hidden></label></div>' :
        '<div class="adm-tip warn">การกู้คืนข้อมูลทำได้เฉพาะแอดมินหลัก</div>') +
      (myRole === 'super' ? '<div class="adm-card"><h2>3. นำเข้ารายชื่อเบย์ Beyblade X</h2><p>เพิ่มเบย์สาย Attack และ Defense ที่มีรหัส BX / UX / CX (ชื่อ + สไตล์ + รหัสหลัก + ทิศหมุน) และ<b>แตกเป็นชิ้นส่วนแยก</b> ใบมีด / แกนกลาง / ปลายแกน พร้อมรหัสสินค้าที่ชิ้นส่วนนั้นอยู่ <b>โดยไม่ลบหรือแทนที่ข้อมูลเดิม</b> รายการที่มีอยู่แล้วจะถูกข้าม ทุกอย่างที่นำเข้ายังไม่มีน้ำหนัก/รูป/สี — เปิดแก้ไขแล้วกรอกเพิ่มทีหลัง</p><button type="button" class="btn btn--primary" id="import-beys">นำเข้ารายชื่อเบย์</button></div>' : '');
    var ib = document.getElementById('import-beys');
    if (ib) ib.addEventListener('click', function () {
      confirmDialog({ title: 'นำเข้ารายชื่อเบย์ Beyblade X ?', message: 'จะเพิ่มเบย์ประมาณ 86 รายการ และชิ้นส่วนแยก (ใบมีด แกนกลาง ปลายแกน) ข้ามที่มีอยู่แล้ว ข้อมูลเดิมไม่ถูกลบ', yes: 'นำเข้า' }).then(function (ok) {
        if (!ok) return; busy(ib, true, 'กำลังนำเข้า…');
        apiFetch('/api/import-beys', { method: 'POST' }).then(function (v) { busy(ib, false); toast('นำเข้าแล้ว: เบย์ ' + v.added + ' · ใบมีด ' + (v.blades ? v.blades.added : 0) + ' · แกนกลาง ' + (v.ratchets ? v.ratchets.added : 0) + ' · ปลายแกน ' + (v.bits ? v.bits.added : 0) + ' (ข้ามที่มีอยู่แล้ว)'); })
          .catch(function (er) { busy(ib, false); toast(er.message || 'นำเข้าไม่สำเร็จ', true); });
      });
    });
    var rf = document.getElementById('restore-file');
    if (rf) rf.addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
      f.text().then(function (t) {
        var data; try { data = JSON.parse(t); } catch (err) { toast('ไฟล์นี้ไม่ใช่ไฟล์สำรองที่ถูกต้อง (JSON)', true); return; }
        confirmDialog({ title: 'กู้คืนจากไฟล์ "' + f.name + '" ?', message: 'ข้อมูลหมวดที่อยู่ในไฟล์จะถูกแทนที่ทั้งหมด และกู้คืนไม่ได้', typed: 'กู้คืน', yes: 'กู้คืนข้อมูล', danger: true }).then(function (ok) {
          if (!ok) return;
          apiFetch('/api/restore', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
            .then(function (v) { toast('กู้คืนแล้ว: ' + (v.restored || []).join(', ')); }).catch(function (er) { toast(er.message || 'กู้คืนไม่สำเร็จ', true); });
        });
      });
    });
  }

  function drawCurrent() {
    root.onclick = null;
    var k = current.kind;
    if (k === 'about-blocks') drawBlocks({ sectionCol: 'about_sections', cardCol: 'about_cards', cardNeedsImage: false, cardImageOptional: true });
    else if (k === 'rules-blocks') drawBlocks({ sectionCol: 'rules_sections', cardCol: 'rules_cards', cardNeedsImage: true });
    else if (k === 'admins-custom') drawAdmins();
    else if (k === 'backup') drawBackup();
    else drawSection();
    document.title = current.th + ' | จัดการระบบ XParts Hub';
  }
  tabs.addEventListener('click', function (e) {
    var b = e.target.closest('[data-tab]'); if (!b) return;
    current = SECTIONS[b.getAttribute('data-tab')];
    drawTabs(); drawCurrent();
    document.getElementById('adm-side').classList.remove('open'); document.getElementById('menu-btn').setAttribute('aria-expanded', 'false');
    window.scrollTo(0, 0);
  });

  Promise.all([
    DB.col('categories').all().catch(function () { return []; }),
    window.XPartsAuth.me().catch(function () { return {}; })
  ]).then(function (r) {
    if (r[0].length) typeOptions = r[0].map(function (x) { return String(x.name).toUpperCase(); });
    myEmail = r[1].email || ''; myRole = r[1].role || 'admin';
    drawTabs(); drawCurrent();
  });
})();
