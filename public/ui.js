/* XParts Hub - small shared UI behaviours for public pages. */
(function () {
  var header = document.getElementById('site-header');
  var burger = header && header.querySelector('.burger');
  if (burger) {
    burger.addEventListener('click', function () {
      var open = header.classList.toggle('open');
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'ปิดเมนู' : 'เปิดเมนู');
    });
  }
  // Admin link: "สำหรับผู้ดูแล" -> "จัดการระบบ" once logged in.
  if (window.XPartsAuth) {
    window.XPartsAuth.me().then(function () {
      document.querySelectorAll('[data-admin-link]').forEach(function (a) { a.textContent = 'จัดการระบบ'; a.href = 'admin.html'; });
    }).catch(function () {});
  }
})();
