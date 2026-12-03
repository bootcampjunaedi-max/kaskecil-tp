/* app.js — kerangka aplikasi: login, boot, sidebar, topbar, router hash, notifikasi, PWA */
'use strict';

const MENU = [
  { r: 'dashboard', l: 'Dashboard', i: 'grid' },
  { r: 'kas', l: 'Manajemen Kas', i: 'wallet' },
  { r: 'pengajuan', l: 'Pengajuan Pengeluaran', i: 'file' },
  { r: 'transaksi', l: 'Transaksi Kas Kecil', i: 'receipt' },
  { r: 'pengisian', l: 'Pengisian Dana', i: 'card' },
  { r: 'approval', l: 'Approval', i: 'checkC', roles: ['superadmin', 'bendahara_yayasan', 'kepala_sekolah'], cnt: true },
  { r: 'bukti', l: 'Bukti Transaksi', i: 'clip' },
  { r: 'rekonsiliasi', l: 'Rekonsiliasi Kas', i: 'clipCheck' },
  { r: 'buku', l: 'Buku Keuangan', i: 'book' },
  { r: 'akun', l: () => 'Daftar Akun Unit' + (App.sekolah() ? ' ' + App.sekolahSaya() : ''), i: 'list' },
  { r: 'laporan', l: 'Laporan', i: 'chart' },
  { sec: 'MASTER & SISTEM', roles: ['superadmin', 'bendahara_yayasan'] },
  { r: 'kategori', l: 'Kategori Pengeluaran', i: 'shapes', roles: ['superadmin', 'bendahara_yayasan'] },
  { r: 'unit', l: 'Sekolah / Unit', i: 'building', roles: ['superadmin', 'bendahara_yayasan'] },
  { r: 'pengguna', l: 'Pengguna & Hak Akses', i: 'users', roles: ['superadmin', 'bendahara_yayasan'] },
  { r: 'audit', l: 'Audit Trail', i: 'history', roles: ['superadmin', 'bendahara_yayasan'] },
  { r: 'pengaturan', l: 'Pengaturan', i: 'gear', roles: ['superadmin'] }
];

const App = {
  boot: null, me: null, kas: LS.getItem('kkd_kas') || 'ALL', route: '', page: null, params: {}, _raf: 0, installEv: null,

  is(...roles) { return !!this.me && roles.indexOf(this.me.Role) > -1; },
  keuangan() { return this.is('superadmin', 'bendahara_yayasan', 'bendahara_sekolah'); },   // operasional kas
  yayasan() { return this.is('superadmin', 'bendahara_yayasan'); },                         // lingkup semua sekolah
  sekolah() { return !this.yayasan(); },
  pemantau() { return true; },
  penyetuju() { return this.is('superadmin', 'bendahara_yayasan', 'kepala_sekolah'); },
  sekolahSaya() { return this.unitNama(this.me && this.me.UnitID); },
  set(k) { return this.boot ? this.boot.settings[k] : ''; },
  kasList(aktif) { return (this.boot ? this.boot.kas : []).filter(k => !aktif || k.Status === 'Aktif'); },
  kasById(id) { return this.kasList().find(k => k.KasID === id); },
  kasPilih() { if (this.kas !== 'ALL' && this.kasById(this.kas)) return this.kas; const a = this.kasList(true)[0]; return a ? a.KasID : ''; },
  promoSidebar() {
    const p = this.is('bendahara_sekolah') ? ['Langkah kecil,<br>kas tertib', 'Catat. Ajukan. Pertanggungjawabkan.', 'Buat Pengajuan', '#/pengajuan?baru=1']
      : this.is('kepala_sekolah') ? ['Setujui cepat,<br>sekolah lancar', 'Periksa antrean persetujuan Anda.', 'Buka Approval', '#/approval']
      : ['Pantau semua<br>sekolah', 'Kas, bank & rekap dalam satu tempat.', 'Buku Keuangan', '#/buku?tab=rekap'];
    return `<div class="sb-promo">${ILUS.tunas()}<b>${p[0]}</b><small>${p[1]}</small><button class="btn" data-act="go" data-href="${p[3]}">${p[2]} ${ic('aRight', 'sm')}</button></div>`;
  },
  label(m) { return !m ? '' : typeof m.l === 'function' ? m.l() : m.l; },
  kasEfektif() { if (this.kas !== 'ALL' || !this.sekolah()) return this.kas; const l = this.kasList(), t = l.filter(k => k.Metode !== 'Bank'); return l.length === 1 ? l[0].KasID : t.length === 1 ? t[0].KasID : this.kas; },
  unitNama(id) { const u = (this.boot ? this.boot.units : []).find(x => x.UnitID === id); return u ? u.Nama : ''; },
  userNama(id) { const u = (this.boot ? this.boot.users : []).find(x => x.UserID === id); return u ? u.Nama : ''; },
  katNama(id) { const k = (this.boot ? this.boot.kategori : []).find(x => x.KategoriID === id); return k ? k.Nama : ''; },

  start() {
    API.on('auth', msg => { if (this.me) { toast(msg || 'Sesi berakhir. Silakan masuk kembali.', 'warn'); this.keluar(true); } });
    API.on('sandi', () => this.layarGantiSandi());
    if (!API.siap()) return this.layarKonfig();
    window.addEventListener('hashchange', () => this.nav());
    if (API.token) {
      try { const b = JSON.parse(LS.getItem('kkd_boot') || 'null'); if (b && b.me) { this.terapkanBoot(b); this.shell(); this.nav(); } } catch (e) { }
      this.muatBoot(true);
    } else this.layarLogin();
    if ('serviceWorker' in navigator) window.addEventListener('load', () => {
      // Periksa pembaruan setiap kali dibuka; bila versi baru aktif, muat ulang sekali agar berkas terbaru langsung dipakai
      const lama = !!navigator.serviceWorker.controller;
      let sudah = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (lama && !sudah) { sudah = true; location.reload(); } });
      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => { });
    });
    window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); this.installEv = e; });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && this.me) { this.muatBoot(); Store.stale('dash', 'inbox', 'notif'); } });
    setInterval(() => { if (document.visibilityState === 'visible' && this.me && Date.now() - (this._aktif || 0) < 300000) this.muatBoot(); }, 60000);
    document.addEventListener('click', e => {
      const cp = $('#cariPop'); if (cp && !e.target.closest('.tb-search')) cp.classList.add('hide');
      if (!e.target.closest('#nfPop,#nfBtn') && $('#nfPop')) $('#nfPop').innerHTML = '';
      if (!e.target.closest('#mePop,#meBtn') && $('#mePop')) $('#mePop').innerHTML = '';
    });
    ['click', 'keydown'].forEach(ev => document.addEventListener(ev, () => { this._aktif = Date.now(); }, { passive: true }));
  },

  terapkanBoot(b) {
    this.boot = b; this.me = b.me;
    Store.init(b.me.UserID);
    if (this.kas !== 'ALL' && !b.kas.some(k => k.KasID === this.kas)) this.kas = 'ALL';
    if (this.kas === 'ALL' && !['superadmin', 'bendahara_yayasan'].includes(b.me.Role)) {   // sekolah: pilih kas tunai sekolahnya otomatis
      const tunai = b.kas.filter(k => k.Metode !== 'Bank'); if (b.kas.length === 1) this.kas = b.kas[0].KasID; else if (tunai.length === 1) this.kas = tunai[0].KasID;
    }
  },
  async muatBoot(awal) {
    const r = await API.call('boot');
    if (!r.success) { if (awal && !this.me && r.code !== 'AUTH') this.layarLogin(r.message); return; }
    const pertama = !this.me || this.me.UserID !== r.data.me.UserID;
    const lama = JSON.stringify(this.boot);
    this.terapkanBoot(r.data);
    try { LS.setItem('kkd_boot', JSON.stringify(r.data)); } catch (e) { }
    if (r.data.me.WajibGantiSandi) return this.layarGantiSandi();
    if (pertama || !$('.app')) { this.shell(); this.nav(); this.prefetch(); }
    else if (lama !== JSON.stringify(r.data)) { this.gambarSidebar(); this.gambarTopbar(); this.repaint(); }
  },
  /** Muat awal data yang sering dipakai (1 permintaan batch) agar pindah menu instan */
  prefetch() {
    const k = this.kas === 'ALL' ? 'ALL' : this.kas;
    Store.get('dash:' + k, 'dashboard.get', { KasID: k }, 20000);
    Store.get('pengajuan', 'pengajuan.list', {}, 20000);
    Store.get('notif', 'notif.list', {}, 20000);
    if (this.pemantau()) { Store.get('kasList', 'kas.list', {}, 20000); const kp = this.kasPilih(); if (kp) Store.get('trx:' + kp + '::', 'trx.list', { KasID: kp, dari: hariIni().slice(0, 7) + '-01', sampai: hariIni() }, 20000); }
    if (this.penyetuju()) Store.get('inbox', 'approval.inbox', {}, 20000);
  },

  // ---------------- Layar khusus ----------------
  layarKonfig() {
    $('#root').innerHTML = `<div class="login-wrap"><div class="card" style="max-width:560px"><div class="row" style="margin-bottom:12px">${ic('alert', 'lg')}<h2>Konfigurasi belum lengkap</h2></div>
      <p>Alamat server belum diisi. Buka berkas <code>js/config.js</code> lalu isi <b>GAS_URL</b> dengan URL Web App Apps Script yang berakhiran <code>/exec</code>, kemudian unggah ulang frontend.</p>
      <p class="muted small">Nilai saat ini: <code>${esc(API.url() || '(kosong)')}</code></p></div></div>`;
  },
  layarLogin(pesanAwal) {
    document.title = 'Masuk — Kas Kecil Digital';
    const ingat = LS.getItem('kkd_ingat') || '';
    $('#root').innerHTML = `<div class="login-wrap"><div class="login-card">
      <section class="login-hero" aria-hidden="false">
        <span class="deco d2"></span><span class="deco d1"></span><span class="deco d5">Rp</span><span class="login-ilus">${ILUS.dompet()}</span><span class="deco d3"></span><span class="deco d4"></span>
        <div class="brand"><span class="logo-box">${ic('wallet')}</span><div><b>Kas Kecil Digital</b><span>Sistem Pengelolaan Petty Cash</span></div></div>
        <div class="pitch"><h1>Kelola kas kecil lebih transparan</h1>
          <p>Pantau saldo real-time, percepat persetujuan reimbursement, dan audit setiap transaksi operasional dalam satu dasbor terpadu.</p></div>
        <div class="foot"><span class="hak-cipta">©2026 | Created by Junaedi, S.Kom</span><span>v${VERSI_APP}</span></div>
      </section>
      <section class="login-form">
        <h2>Masuk ke Akun Anda</h2>
        <p class="sub">Masukkan kredensial perusahaan Anda untuk mengakses portal kas kecil.</p>
        <div id="lgErr"></div>
        <form id="fLogin" novalidate>
          <div class="field"><label class="lbl" for="lgU">Email atau Username</label>
            <div class="inp-ic">${ic('user')}<input class="inp" id="lgU" name="username" autocomplete="username" value="${esc(ingat)}" placeholder="nama@organisasi.id" required></div></div>
          <div class="field"><label class="lbl" for="lgP"><span>Kata Sandi</span><button type="button" class="link" id="lupa">Lupa kata sandi?</button></label>
            <div class="inp-ic">${ic('lock')}<input class="inp" id="lgP" name="password" type="password" autocomplete="current-password" placeholder="••••••••" required>
            <button type="button" class="eye" id="lgEye" aria-label="Tampilkan kata sandi">${ic('eye')}</button></div></div>
          <label class="row" style="gap:10px;margin:6px 0 22px;font-size:15px;color:var(--ink-2)"><input type="checkbox" class="chk" id="lgIngat" ${ingat ? 'checked' : ''}> Ingat saya</label>
          <button class="btn primary" type="submit" id="lgBtn">Masuk ${ic('aRight')}</button>
        </form>
        <div class="help-box"><span>Butuh bantuan akses akun?</span><button class="link" id="bantuan">Hubungi Admin Finance</button></div>
      </section></div></div>`;
    const err = (judul, pesan) => { $('#lgErr').innerHTML = judul ? `<div class="alert-err" role="alert">${ic('alertC')}<div><b>${esc(judul)}</b>${esc(pesan)}</div><button class="x" aria-label="Tutup">${ic('x')}</button></div>` : ''; if (judul) $('#lgErr .x').onclick = () => err(); };
    if (pesanAwal) err('Tidak dapat memuat', pesanAwal);
    $('#lgEye').onclick = () => { const p = $('#lgP'); p.type = p.type === 'password' ? 'text' : 'password'; $('#lgEye').innerHTML = ic(p.type === 'password' ? 'eye' : 'eyeOff'); };
    const bantu = () => Modal.open({ title: 'Bantuan akses akun', body: `<p>Kata sandi tidak dapat dipulihkan sendiri demi keamanan. Hubungi <b>Admin Finance / Super Admin</b> untuk mereset kata sandi Anda — Anda akan menerima sandi sementara yang wajib diganti saat masuk.</p><p class="muted small">Akun terkunci sementara akan terbuka otomatis setelah 15 menit.</p>`, foot: '' });
    $('#lupa').onclick = bantu; $('#bantuan').onclick = bantu;
    (ingat ? $('#lgP') : $('#lgU')).focus();
    $('#fLogin').onsubmit = async e => {
      e.preventDefault();
      const u = $('#lgU').value.trim(), p = $('#lgP').value;
      if (!u || !p) return err('Data belum lengkap', 'Isi email/username dan kata sandi.');
      const btn = $('#lgBtn'); btn.disabled = true; btn.innerHTML = '<span class="spin"></span> Memeriksa…';
      const r = await API.call('auth.login', { username: u, password: p });
      btn.disabled = false; btn.innerHTML = 'Masuk ' + ic('aRight');
      if (!r.success) { err(r.code === 'LOCKED' ? 'Akun Terkunci Sementara' : 'Gagal Masuk atau Akun Terkunci', r.message); $('#lgP').value = ''; $('#lgP').focus(); return; }
      if ($('#lgIngat').checked) LS.setItem('kkd_ingat', u); else LS.removeItem('kkd_ingat');
      API.setToken(r.data.token);
      if (r.data.me.WajibGantiSandi) { this.me = r.data.me; return this.layarGantiSandi(); }
      $('#root').innerHTML = `<div class="login-wrap"><div class="row muted"><span class="spin" style="display:inline-block;width:18px;height:18px;border:2px solid var(--blue);border-right-color:transparent;border-radius:50%;animation:sp .7s linear infinite"></span> Menyiapkan ruang kerja…</div></div>`;
      if (!location.hash) location.hash = '#/dashboard';
      this.muatBoot(true);
    };
  },
  layarGantiSandi() {
    $('#root').innerHTML = `<div class="login-wrap"><div class="card" style="width:min(480px,100%);padding:32px">
      <div class="row" style="margin-bottom:6px"><span class="ki">${ic('key')}</span><h2 style="font-size:22px">Ganti kata sandi</h2></div>
      <p class="muted">Demi keamanan, ganti kata sandi sementara Anda sebelum melanjutkan. Minimal 8 karakter berisi huruf dan angka.</p>
      <form id="fGs" class="stack" style="margin-top:16px">
        <div class="fld"><label>Kata sandi saat ini</label><input class="inp" type="password" name="lama" autocomplete="current-password" required></div>
        <div class="fld"><label>Kata sandi baru</label><input class="inp" type="password" name="baru" autocomplete="new-password" required minlength="8"></div>
        <div class="fld"><label>Ulangi kata sandi baru</label><input class="inp" type="password" name="ulang" autocomplete="new-password" required></div>
        <button class="btn primary block" id="gsBtn">${ic('save')} Simpan & Lanjutkan</button>
        <button type="button" class="btn ghost block" id="gsOut">Keluar</button></form></div></div>`;
    $('#gsOut').onclick = () => this.keluar();
    $('#fGs').onsubmit = async e => {
      e.preventDefault(); const d = formData(e.target);
      if (d.baru !== d.ulang) return toast('Ulangi kata sandi baru tidak sama.', 'err');
      const r = await aksi($('#gsBtn'), 'auth.changePassword', { lama: d.lama, baru: d.baru });
      if (r) { API.setToken(r.token); this.me = null; if (!location.hash) location.hash = '#/dashboard'; this.muatBoot(true); }
    };
  },
  async keluar(diam) {
    if (!diam) API.call('auth.logout');
    API.setToken(''); Store.clear(); LS.removeItem('kkd_boot'); LS.removeItem('kkd_kas'); this.kas = 'ALL'; $('#toasts').innerHTML = ''; history.replaceState(null, '', location.pathname + '#/dashboard'); this.route = '';
    this.me = null; this.boot = null; this.page = null;
    this.layarLogin();
  },

  // ---------------- Kerangka ----------------
  shell() {
    $('#root').innerHTML = `<div class="app" id="app">
      <aside class="sidebar" id="sb" aria-label="Navigasi utama"></aside>
      <div class="main"><header class="topbar" id="tb"></header><main class="content" id="ct" tabindex="-1"></main></div></div>`;
    this.gambarSidebar(); this.gambarTopbar();
    const ct = $('#ct');
    ct.addEventListener('click', e => this.delegasi(e, 'act'));
    ['#sb', '#tb'].forEach(w => { const r = $(w); if (r) r.addEventListener('click', e => this.delegasi(e, 'act')); });   // tombol data-act di sidebar (kartu "Buat Pengajuan") & topbar
    ct.addEventListener('change', e => this.delegasi(e, 'chg'));
    ct.addEventListener('input', e => this.delegasi(e, 'inp'));
    ct.addEventListener('submit', e => { const f = e.target.closest('form[data-submit]'); if (f) { e.preventDefault(); this.jalankan(f.dataset.submit, f, e); } });
    $('#sb').addEventListener('click', e => { const a = e.target.closest('[data-go]'); if (a) { $('#app').classList.remove('nav-open'); } if (e.target.closest('#sbOut')) this.tanyaKeluar(); });
    $('#app').addEventListener('click', e => { if (e.target === $('#app') || (e.target.classList.contains('app') && $('#app').classList.contains('nav-open'))) $('#app').classList.remove('nav-open'); });
  },
  delegasi(e, tipe) {
    const el = e.target.closest('[data-' + tipe + ']');
    if (!el || !['#ct', '#sb', '#tb'].some(w => { const r = $(w); return r && r.contains(el); })) return;   // konten, sidebar & topbar (dialog punya pengendali sendiri)
    this.jalankan(el.dataset[tipe], el, e);
  },
  jalankan(nama, el, e) {
    const p = this.page, fn = (p && p.acts && p.acts[nama]) || Global[nama];
    if (fn) fn.call(p, el, e);
  },
  gambarSidebar() {
    const sb = $('#sb'); if (!sb) return;
    const n = this.boot ? this.boot.approvalMenunggu : 0;
    const items = MENU.filter(m => !m.roles || this.is(...m.roles));
    sb.innerHTML = `<div class="sb-brand"><span class="logo-box">${ic('wallet')}</span><span class="bn">Kas Kecil Digital<small>Tertib. Transparan. Akuntabel.</small></span></div><nav class="sb-nav">${items.map(m => m.sec ? `<div class="sb-sec">${m.sec}</div>` :
      `<a class="sb-link ${this.route === m.r ? 'on' : ''}" href="#/${m.r}" data-go="${m.r}">${ic(m.i)}<span>${esc(this.label(m))}</span>${m.cnt && n ? `<span class="cnt">${n}</span>` : ''}</a>`).join('')}</nav>
      ${this.promoSidebar()}
      <div class="sb-foot"><a class="sb-link" id="sbOut" role="button" tabindex="0">${ic('logout')}<span>Keluar</span></a></div>`;
  },
  gambarTopbar() {
    const tb = $('#tb'); if (!tb || !this.me) return;
    const kas = this.kasList();
    const judul = this.label(MENU.find(m => m.r === this.route)) || 'Workspace';
    tb.innerHTML = `<button class="icon-btn menu-btn" id="mnBtn" aria-label="Buka menu">${ic('menu')}</button>
      <div class="crumb">Kas Kecil Digital ${ic('right', 'sm')} <b>${esc(judul)}</b></div>
      <div class="tb-search">${ic('search')}<input id="cari" placeholder="Cari transaksi, pengajuan…" autocomplete="off" aria-label="Cari"><div class="search-pop hide" id="cariPop"></div></div>
      ${this.pemantau() && kas.length ? `<label class="kas-pick" title="Kas aktif">${ic('wallet', 'sm')}<select id="kasSel" aria-label="Pilih kas">${this.yayasan() || kas.length > 1 ? `<option value="ALL">Semua Kas${this.yayasan() ? '' : ' ' + esc(this.sekolahSaya())}</option>` : ''}${kas.map(k => `<option value="${esc(k.KasID)}" ${this.kas === k.KasID ? 'selected' : ''}>${esc(k.Kode + ': ' + k.Nama)}</option>`).join('')}</select></label>` : ''}
      <div class="tb-right"><div style="position:relative"><button class="icon-btn" id="nfBtn" aria-label="Notifikasi">${ic('bell')}${this.boot.notifBaru ? '<span class="dot"></span>' : ''}</button><div id="nfPop"></div></div>
      <div style="position:relative"><button class="me-btn" id="meBtn" aria-haspopup="true">${ava(this.me.Nama)}<div><b>${esc(this.me.Nama)}</b><small>${esc(this.me.RoleLabel)}${this.sekolah() && this.me.UnitID ? ' · ' + esc(this.sekolahSaya()) : ''}</small></div>${ic('down', 'sm')}</button><div id="mePop"></div></div></div>`;
    $('#mnBtn').onclick = () => $('#app').classList.toggle('nav-open');
    const ks = $('#kasSel'); if (ks) ks.onchange = () => { this.kas = ks.value; LS.setItem('kkd_kas', this.kas); this.repaint(); if (this.page && this.page.onKas) this.page.onKas(); };
    $('#nfBtn').onclick = e => { e.stopPropagation(); this.popNotif(); };
    $('#meBtn').onclick = e => { e.stopPropagation(); this.popMe(); };
    const ci = $('#cari'), cp = $('#cariPop');
    const cari = debounce(async () => {
      const q = ci.value.trim(); if (q.length < 2) { cp.classList.add('hide'); return; }
      cp.classList.remove('hide'); cp.innerHTML = `<div class="small muted" style="padding:10px">Mencari…</div>`;
      const r = await API.call('search', { q });
      if (!r.success) { cp.innerHTML = `<div class="small red" style="padding:10px">${esc(r.message)}</div>`; return; }
      cp.innerHTML = r.data.length ? r.data.map(x => `<a href="#/${x.route}?id=${encodeURIComponent(x.id)}"><span><b>${esc(x.judul)}</b> <span class="chip">${x.tipe}</span><br><span class="small muted">${esc(x.sub)}</span></span><span class="rp b">${rp(x.nominal)}</span></a>`).join('') : `<div class="small muted" style="padding:10px">Tidak ditemukan.</div>`;
    }, 280);
    ci.oninput = cari; ci.onfocus = cari;
    cp.onclick = () => { cp.classList.add('hide'); ci.value = ''; };
  },
  async popNotif() {
    const el = $('#nfPop'); if (el.innerHTML) { el.innerHTML = ''; return; }
    const gambar = d => {
      el.innerHTML = `<div class="pop notif-pop"><div class="nh"><b>Notifikasi</b>${d && d.baru ? `<button class="link small" id="nfAll">Tandai semua dibaca</button>` : ''}</div><div class="nl">${!d ? skel(4) : d.rows.length ? d.rows.slice(0, 30).map(n => `<a class="pi" style="align-items:flex-start;${n.Dibaca === 'ya' ? '' : 'background:#f5f8ff'}" data-nid="${esc(n.NotifID)}" href="${n.RefTipe === 'Pengajuan' ? '#/pengajuan?id=' + encodeURIComponent(n.RefID) : n.RefTipe === 'Pengisian' || n.RefTipe === 'Rekonsiliasi' ? '#/approval' : n.RefTipe === 'Kas' ? '#/kas' : '#/dashboard'}">
        <span class="ki ${n.Tipe === 'error' ? 'r' : n.Tipe === 'success' ? 'g' : n.Tipe === 'warning' || n.Tipe === 'pending' ? 'a' : ''}" style="width:30px;height:30px">${ic(n.Tipe === 'error' ? 'x' : n.Tipe === 'success' ? 'check' : n.Tipe === 'pending' ? 'hour' : 'bell', 'sm')}</span>
        <span style="min-width:0"><b style="display:block">${esc(n.Judul)}</b><span class="small muted">${esc(n.Pesan)}</span><span class="small muted" style="display:block">${relatif(n.Waktu)}</span></span></a>`).join('') : `<div class="empty">${ic('bell')}Belum ada notifikasi.</div>`}</div></div>`;
      const all = $('#nfAll'); if (all) all.onclick = async ev => { ev.stopPropagation(); await API.call('notif.read', { semua: true }); this.boot.notifBaru = 0; Store.stale('notif'); this.gambarTopbar(); };
      $$('[data-nid]', el).forEach(a => a.addEventListener('click', () => { API.call('notif.read', { NotifID: a.dataset.nid }).then(() => { Store.stale('notif'); this.muatBoot(); }); el.innerHTML = ''; }));
    };
    gambar(Store.peek('notif'));
    const d = await Store.load('notif', 'notif.list', {});
    if ($('#nfPop').innerHTML) gambar(d || Store.peek('notif'));
  },
  popMe() {
    const el = $('#mePop'); if (el.innerHTML) { el.innerHTML = ''; return; }
    el.innerHTML = `<div class="pop"><div style="padding:14px 16px;border-bottom:1px solid var(--line)"><b>${esc(this.me.Nama)}</b><div class="small muted">${esc(this.me.Email)}</div><div class="small muted">${esc(this.me.RoleLabel)}${this.me.UnitID ? ' · ' + esc(this.unitNama(this.me.UnitID)) : ''}</div></div>
      <a class="pi" id="mpProfil">${ic('user')} Profil saya</a><a class="pi" id="mpSandi">${ic('key')} Ganti kata sandi</a>
      ${this.installEv ? `<a class="pi" id="mpInstall">${ic('phone')} Pasang aplikasi</a>` : ''}<a class="pi" id="mpOut" style="color:var(--red)">${ic('logout')} Keluar</a></div>`;
    $('#mpProfil').onclick = () => { el.innerHTML = ''; Global.profil(); };
    $('#mpSandi').onclick = () => { el.innerHTML = ''; Global.gantiSandi(); };
    $('#mpOut').onclick = () => { el.innerHTML = ''; this.tanyaKeluar(); };
    const ins = $('#mpInstall'); if (ins) ins.onclick = async () => { el.innerHTML = ''; this.installEv.prompt(); await this.installEv.userChoice; this.installEv = null; };
  },
  async tanyaKeluar() { if (await Modal.confirm({ title: 'Keluar dari aplikasi?', msg: 'Anda perlu masuk kembali untuk mengakses kas kecil.', ok: 'Keluar', danger: true })) this.keluar(); },

  // ---------------- Router ----------------
  nav() {
    if (!this.me || !$('#ct')) return;
    const h = location.hash.replace(/^#\/?/, '') || 'dashboard';
    const [r, qs] = h.split('?');
    const m = MENU.find(x => x.r === r && (!x.roles || this.is(...x.roles)));
    const route = m && Pages[r] ? r : 'dashboard';
    if (route !== r) { location.replace('#/dashboard'); return; }
    this.params = Object.fromEntries(new URLSearchParams(qs || ''));
    const ganti = this.route !== route;
    this.route = route; this.page = Pages[route];
    document.title = this.label(m) + ' — Kas Kecil Digital';
    $$('.sb-link').forEach(a => a.classList.toggle('on', a.dataset.go === route));
    const cr = $('.crumb b'); if (cr) cr.textContent = this.label(m);
    const ct = $('#ct');
    this.page.view(ct, this.params, ganti);
    this.page.paint && this.page.paint();
    if (ganti) { ct.scrollTop = 0; window.scrollTo(0, 0); }
  },
  repaint() {
    if (this._raf) return;
    this._raf = requestAnimationFrame(() => { this._raf = 0; if (this.page && this.page.paint && $('#ct')) this.page.paint(); });
  },
  /** Setelah aksi tulis: tandai data terkait basi & segarkan boot (saldo, hitungan) */
  segarkan(...pre) { Store.stale('dash', 'kasList', ...pre); this.muatBoot(); }
};

// Aksi global (dipakai banyak halaman)
const Global = {
  lihatLamp(el) { lihatLampiran(el.dataset.id, el.dataset.nama); },
  go(el) { location.hash = el.dataset.href; },
  async segarKas(el) { if (el) el.disabled = true; Store.stale('kasList', 'dash'); await App.muatBoot(); App.nav(); toast(App.kasList(true).length ? 'Data kas dimuat ulang.' : 'Kas sekolah belum tersedia.', App.kasList(true).length ? 'ok' : 'warn'); },
  profil() {
    const me = App.me;
    const m = Modal.open({ title: 'Profil saya', body: `<form id="fPr" class="stack"><div class="row">${ava(me.Nama, 'lg')}<div><b>${esc(me.Nama)}</b><div class="small muted">${esc(me.Email)} · ${esc(me.RoleLabel)}</div></div></div>
      <div class="fld"><label>Nama lengkap</label><input class="inp" name="Nama" value="${esc(me.Nama)}" required></div>
      <div class="fld"><label>Nomor WhatsApp <small>(untuk notifikasi)</small></label><input class="inp" name="NoWA" value="${esc(me.NoWA || '')}" inputmode="tel" placeholder="08xxxxxxxxxx"></div></form>`,
      foot: `<button class="btn ghost" data-x2>Batal</button><button class="btn primary" id="prSave">${ic('save')} Simpan</button>` });
    m.$('[data-x2]').onclick = m.close;
    m.$('#prSave').onclick = async () => { const r = await aksi(m.$('#prSave'), 'auth.profile', formData(m.$('#fPr'))); if (r) { m.close(); App.muatBoot(); } };
  },
  gantiSandi() {
    const m = Modal.open({ title: 'Ganti kata sandi', body: `<form id="fGs2" class="stack"><div class="fld"><label>Kata sandi saat ini</label><input class="inp" type="password" name="lama" autocomplete="current-password"></div>
      <div class="fld"><label>Kata sandi baru</label><input class="inp" type="password" name="baru" autocomplete="new-password"><span class="hint">Minimal 8 karakter, berisi huruf dan angka. Sesi di perangkat lain akan dikeluarkan.</span></div>
      <div class="fld"><label>Ulangi kata sandi baru</label><input class="inp" type="password" name="ulang" autocomplete="new-password"></div></form>`,
      foot: `<button class="btn ghost" data-x2>Batal</button><button class="btn primary" id="gsS">${ic('save')} Simpan</button>` });
    m.$('[data-x2]').onclick = m.close;
    m.$('#gsS').onclick = async () => { const d = formData(m.$('#fGs2')); if (d.baru !== d.ulang) return toast('Ulangi kata sandi tidak sama.', 'err');
      const r = await aksi(m.$('#gsS'), 'auth.changePassword', { lama: d.lama, baru: d.baru }); if (r) { API.setToken(r.token); m.close(); } };
  }
};

document.addEventListener('DOMContentLoaded', () => App.start());
