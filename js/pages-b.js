/* pages-b.js — Rekonsiliasi, Laporan, Kategori, Unit, Pengguna, Audit Trail, Pengaturan */
'use strict';

// =====================================================================
// REKONSILIASI & OPNAME
// =====================================================================
Pages.rekonsiliasi = {
  tgl: null, hit: {}, up: null, idem: null,
  kunciDraft() { return 'kkd_opname_' + App.kasPilih() + '_' + this.tgl; },
  view(el) {
    if (!this.tgl) this.tgl = hariIni();
    try { this.hit = JSON.parse(LS.getItem(this.kunciDraft()) || '{}'); } catch (e) { this.hit = {}; }
    this.idem = uid();
    const pc = App.boot.pecahan || [100000, 50000, 20000, 10000, 5000, 2000, 1000, 500, 200, 100];
    const kas = App.kasPilih();
    if (!kas) { el.innerHTML = `<div class="ph"><div><div class="ey"><span class="badge st-info">OPNAME HARIAN</span></div><h1>Rekonsiliasi & Opname Kas</h1></div></div>` + KasKosong.html('Rekonsiliasi & opname'); return; }
    el.innerHTML = `<div class="ph"><div><div class="ey"><span class="badge st-info">OPNAME HARIAN</span><span>Periode Berjalan • ${bulanNama(hariIni().slice(0, 7))}</span></div><h1>Rekonsiliasi & Opname Kas Kecil</h1></div>
      <div class="row"><button class="btn outline" data-act="reset">${ic('refresh')} Reset Hitungan</button><button class="btn dark" data-act="cetak">${ic('print')} Cetak Berita Acara</button></div></div>
      <div class="grid g-37" style="align-items:start">
        <div class="card"><div class="row between" style="margin-bottom:16px"><div class="row nowrap"><span class="ki">${ic('bank')}</span><div><div class="small muted b">PANEL 01</div><b style="font-size:17px">Saldo Sistem</b></div></div><span class="chip">${ic('lock', 'sm')} Read-Only</span></div>
          <div class="stack"><div class="fld"><label>Tanggal Rekonsiliasi</label><input class="inp" type="date" value="${this.tgl}" max="${hariIni()}" data-chg="tanggal"></div><div class="fld"><label>Akun Kas Kecil</label><select class="sel" data-chg="kas">${optKas(kas)}</select></div></div>
          <div id="rkSis" style="margin-top:16px">${skel(5, 22)}</div></div>
        <div class="card"><div class="row between" style="margin-bottom:16px"><div class="row nowrap"><span class="ki">${ic('cash')}</span><div><div class="small muted b">PANEL 02</div><b style="font-size:17px">Saldo Fisik (Hitung Pecahan Rupiah)</b></div></div><button class="btn soft sm" data-act="cocok">${ic('calc', 'sm')} Simulasi Cocok</button></div>
          <div class="tbl-wrap"><table class="tbl compact pecahan"><thead><tr><th>Pecahan Uang</th><th>Jenis</th><th class="c">Jumlah (lembar/koin)</th><th class="r">Subtotal</th></tr></thead><tbody>
          ${pc.map(p => `<tr><td class="b">${rp(p)}</td><td><span class="badge ${p >= 1000 ? 'st-info' : 'st-pending'}">${p >= 1000 ? 'Kertas' : 'Logam'}</span></td><td class="c"><input class="inp" type="number" min="0" inputmode="numeric" data-inp="hit" data-p="${p}" value="${this.hit[p] || ''}" aria-label="Jumlah ${rp(p)}"></td><td class="rp b" id="sub${p}">${rp((this.hit[p] || 0) * p)}</td></tr>`).join('')}</tbody></table></div>
          <div class="sum-box" style="margin-top:14px"><span class="row b">${ic('calc')} Total Saldo Fisik</span><b class="num blue" style="font-size:26px" id="rkFis">Rp0</b></div></div></div>
      <div class="card"><div class="row between" style="margin-bottom:18px"><div class="row nowrap"><span class="ki g">${ic('clipCheck')}</span><div><div class="small muted b">RINGKASAN OPNAME</div><b style="font-size:17px">Hasil Rekonsiliasi Kas</b></div></div><div id="rkSel"></div></div>
        <div class="grid g2"><div class="fld"><label>Alasan Selisih</label><textarea class="ta" id="rkAlasan" rows="4" placeholder="Wajib diisi apabila terdapat selisih antara Saldo Sistem dan Saldo Fisik."></textarea><span class="hint">Wajib diisi apabila terdapat selisih antara Saldo Sistem dan Saldo Fisik.</span></div>
        <div class="fld"><label>Dokumen Pendukung (Berita Acara / Foto Kas)</label><div id="rkUp"></div></div></div>
        <div class="banner info" style="margin-top:16px;background:#F3F8F4;color:var(--ink-2)">${ic('info')}<span><b>Catatan Audit:</b> Tidak ada penyesuaian saldo otomatis tanpa otorisasi ${esc(labelRantai(rantaiSet('REKON_RANTAI')) || 'Kepala Sekolah')}.</span>${App.keuangan() ? `<button class="btn primary" style="margin-left:auto" data-act="ajukan">${ic('send')} Ajukan Approval</button>` : ''}</div></div>
      <div class="card flush"><div class="row between" style="padding:18px 24px"><div><h3 style="font-size:18px">Riwayat Rekonsiliasi Kas</h3><p class="muted small" style="margin:2px 0 0">Daftar opname kas dan status persetujuan audit</p></div><div class="srch" style="max-width:260px">${ic('search')}<input class="inp" placeholder="Cari ID atau petugas…" data-tv-q="rk"></div></div><div id="tv-rk">${skel(4, 24)}</div></div>`;
    this.up = Unggah.pasang($('#rkUp'), { judul: 'Klik untuk unggah PDF / JPG / PNG' });
    this.tv = new TView({ id: 'rk', key: 'RekonID', per: 8, text: r => r.NoRekon + ' ' + r.DibuatNama, cols: [{ k: 'NoRekon', l: 'ID Rekonsiliasi', f: r => `<b class="blue code">${esc(r.NoRekon)}</b>` }, { k: 'Tanggal', l: 'Tanggal', f: r => tgl(r.Tanggal) }, { k: 'KasKode', l: 'Akun Kas' },
      { k: 'SaldoSistem', l: 'Saldo Sistem', r: true, cls: 'rp', f: r => rp(r.SaldoSistem) }, { k: 'SaldoFisik', l: 'Saldo Fisik', r: true, cls: 'rp', f: r => rp(r.SaldoFisik) },
      { k: 'Selisih', l: 'Selisih', r: true, cls: 'rp b', f: r => `<span class="${r.Selisih < 0 ? 'red' : r.Selisih > 0 ? 'amber' : 'green'}">${rp(r.Selisih)}</span>` }, { k: 'Status', l: 'Status', f: r => badge(r.Status) },
      { k: 'x', l: 'Aksi', r: true, f: r => `<button class="icon-btn" data-act="lihat" data-id="${esc(r.RekonID)}" aria-label="Lihat">${ic('eye')}</button>` }], empty: 'Belum ada rekonsiliasi.' });
    this.hitung();
  },
  saldo() { const kas = App.kasPilih(); return kas ? Store.get('rsaldo:' + kas + ':' + this.tgl, 'rekon.saldo', { KasID: kas, Tanggal: this.tgl }, 15000) : null; },
  paint() {
    const kas = App.kasPilih(); if (!kas || !$('#rkSis')) return;
    const s = this.saldo(), h = Store.get('rekon:' + kas, 'rekon.list', { KasID: kas }, 15000);
    if (h) this.tv.set(h).paint();
    if (!s) { $('#rkSis').innerHTML = errBox('rsaldo:' + kas + ':' + this.tgl) || skel(5, 22); return; }
    const pct = s.plafon ? Math.max(0, Math.min(100, Math.round((s.plafon - s.saldoSistem) / s.plafon * 100))) : 0;
    $('#rkSis').innerHTML = `<div class="card dark" style="padding:20px"><div class="row between small"><span class="b" style="letter-spacing:.08em;color:#A9CDB8">SALDO TERCATAT SISTEM</span><span style="color:#4edea3"><span class="dot g"></span> Real-time Ledger</span></div>
      <div style="font-size:30px;line-height:40px;font-weight:700;margin:8px 0 14px" class="num">${rp(s.saldoSistem)}</div><div class="row between small"><span class="muted">Plafon Kas: ${rp(s.plafon)}</span><span style="color:#4edea3" class="b">${pct}% Terpakai</span></div><div class="bar" style="margin-top:8px;background:rgba(255,255,255,.15)"><i style="width:${pct}%;background:#4edea3"></i></div></div>
      <div style="background:#F3F8F4;border-radius:12px;padding:14px;margin-top:14px"><div class="small b" style="margin-bottom:10px">Mutasi Hari Itu (${tgl(this.tgl)})</div><div class="grid g2" style="gap:8px"><div class="card tight" style="box-shadow:none"><div class="small muted">Saldo Awal Hari</div><b class="num">${rp(s.awalHari)}</b></div><div class="card tight" style="box-shadow:none"><div class="small muted">Keluar Disetujui</div><b class="num red">-${rp(s.keluarHari)}</b></div></div>${s.masukHari ? `<div class="small green" style="margin-top:8px">Masuk hari itu: +${rp(s.masukHari)}</div>` : ''}</div>
      <div class="row nowrap" style="background:#F3F8F4;border-radius:12px;padding:12px 14px;margin-top:12px">${ava(s.pemegang)}<div style="flex:1;min-width:0"><b>${esc(s.pemegang)}</b><div class="small muted">Pemegang Kas (${esc((App.kasById(kas) || {}).Kode || '')}) • Terakhir opname: ${s.terakhir ? tgl(s.terakhir.Tanggal) : 'belum pernah'}</div></div>${ic('shieldC')}</div>`;
    this.hitung();
  },
  hitung() {
    const pc = App.boot.pecahan || [];
    const fis = pc.reduce((t, p) => t + (this.hit[p] || 0) * p, 0);
    const el = $('#rkFis'); if (!el) return; el.textContent = rp(fis);
    const s = Store.peek('rsaldo:' + App.kasPilih() + ':' + this.tgl), sel = s ? fis - s.saldoSistem : null;
    $('#rkSel').innerHTML = sel === null ? '' : `<div class="selisih ${sel < 0 ? 'neg' : sel > 0 ? 'pos' : 'nol'}">${ic(sel ? 'alert' : 'checkC', 'lg')}<div><div class="small b" style="letter-spacing:.06em">SELISIH (FISIK − SISTEM)</div><b class="num" style="font-size:26px">${sel > 0 ? '+' : ''}${rp(sel)}</b></div><span class="badge" style="background:rgba(255,255,255,.6);color:inherit">${sel < 0 ? 'Kurang (Shortage)' : sel > 0 ? 'Lebih (Overage)' : 'Sesuai'}</span></div>`;
    this.fisik = fis; this.selisih = sel;
  },
  onKas() { this.view($('#ct')); this.paint(); },
  acts: {
    hit(el) { const p = el.dataset.p; this.hit[p] = Math.max(0, Math.floor(+el.value || 0)); $('#sub' + p).textContent = rp(this.hit[p] * p); LS.setItem(this.kunciDraft(), JSON.stringify(this.hit)); this.hitung(); },
    tanggal(el) { this.tgl = el.value || hariIni(); this.view($('#ct')); this.paint(); },
    kas(el) { App.kas = el.value; LS.setItem('kkd_kas', App.kas); const s = $('#kasSel'); if (s) s.value = App.kas; this.view($('#ct')); this.paint(); },
    reset() { this.hit = {}; LS.removeItem(this.kunciDraft()); $$('[data-inp=hit]').forEach(i => { i.value = ''; $('#sub' + i.dataset.p).textContent = 'Rp0'; }); $('#rkAlasan').value = ''; this.hitung(); },
    cocok() {
      const s = Store.peek('rsaldo:' + App.kasPilih() + ':' + this.tgl); if (!s) return;
      let sisa = Math.max(0, s.saldoSistem); this.hit = {};
      (App.boot.pecahan || []).forEach(p => { const n = Math.floor(sisa / p); if (n) { this.hit[p] = n; sisa -= n * p; } });
      $$('[data-inp=hit]').forEach(i => { const p = i.dataset.p; i.value = this.hit[p] || ''; $('#sub' + p).textContent = rp((this.hit[p] || 0) * p); });
      this.hitung(); toast('Pecahan diisi otomatis sesuai saldo sistem. Sesuaikan dengan hasil hitung fisik.', 'warn');
    },
    async ajukan(el) {
      if (this.up.sibuk()) return toast('Tunggu unggahan selesai.', 'warn');
      const al = $('#rkAlasan').value.trim();
      if (this.selisih && al.length < 5) { $('#rkAlasan').classList.add('err'); return toast('Alasan selisih wajib diisi.', 'err'); }
      if (!this.fisik && !await Modal.confirm({ title: 'Saldo fisik Rp0?', msg: 'Anda belum mengisi hitungan pecahan. Lanjutkan dengan saldo fisik Rp0?' })) return;
      const r = await aksi(el, 'rekon.create', { KasID: App.kasPilih(), Tanggal: this.tgl, rincian: Object.keys(this.hit).map(p => ({ pecahan: +p, jenis: +p >= 1000 ? 'Kertas' : 'Logam', jumlah: this.hit[p] })), Alasan: al, lampiran: this.up.ids(), _idem: this.idem });
      if (r) { LS.removeItem(this.kunciDraft()); this.hit = {}; App.segarkan('rekon', 'rsaldo:', 'inbox'); this.view($('#ct')); this.paint(); }
    },
    lihat(el) {
      const r = (Store.peek('rekon:' + App.kasPilih()) || []).find(x => x.RekonID === el.dataset.id); if (!r) return;
      let rin = []; try { rin = JSON.parse(r.Rincian || '[]'); } catch (e) { }
      Modal.open({ title: esc(r.NoRekon) + ' ' + badge(r.Status), body: `<div class="grid g3">${kpi('Saldo Sistem', rp(r.SaldoSistem))}${kpi('Saldo Fisik', rp(r.SaldoFisik))}${kpi('Selisih', rp(r.Selisih))}</div>
        <p><b>Tanggal:</b> ${tgl(r.Tanggal)} • <b>Kas:</b> ${esc(r.KasKode)} • <b>Petugas:</b> ${esc(r.DibuatNama)}</p>${r.Alasan ? `<p><b>Alasan:</b> ${esc(r.Alasan)}</p>` : ''}
        ${rin.filter(x => x.jumlah).length ? `<table class="tbl compact"><tbody>${rin.filter(x => x.jumlah).map(x => `<tr><td>${rp(x.pecahan)}</td><td class="num">× ${x.jumlah}</td><td class="rp">${rp(x.pecahan * x.jumlah)}</td></tr>`).join('')}</tbody></table>` : ''}
        ${r.PenyesuaianTrxID ? `<div class="banner info" style="margin-top:12px">${ic('receipt')}<span>Penyesuaian saldo telah dicatat setelah disetujui.</span></div>` : ''}` });
    },
    cetak() {
      const s = Store.peek('rsaldo:' + App.kasPilih() + ':' + this.tgl) || {}, k = App.kasById(App.kasPilih()) || {}, pc = App.boot.pecahan || [];
      Ekspor.cetakHTML(`<h2 style="text-align:center;margin:0">BERITA ACARA PEMERIKSAAN KAS (OPNAME)</h2><p style="text-align:center;margin:4px 0 16px">${esc(App.set('NAMA_ORG'))}<br>${esc(App.set('ALAMAT_ORG'))}</p>
        <p>Pada hari ini, tanggal <b>${tgl(this.tgl)}</b>, telah dilakukan pemeriksaan fisik kas kecil <b>${esc(k.Kode + ' — ' + k.Nama)}</b> yang dipegang oleh <b>${esc(s.pemegang || '-')}</b> dengan hasil sebagai berikut:</p>
        <table><thead><tr><th>Pecahan</th><th>Jumlah</th><th class="r">Subtotal</th></tr></thead><tbody>${pc.map(p => `<tr><td>${rp(p)}</td><td>${this.hit[p] || 0}</td><td class="r">${rp((this.hit[p] || 0) * p)}</td></tr>`).join('')}
        <tr><th colspan="2">Total Saldo Fisik</th><th class="r">${rp(this.fisik)}</th></tr><tr><th colspan="2">Saldo Menurut Sistem</th><th class="r">${rp(s.saldoSistem)}</th></tr><tr><th colspan="2">Selisih (Fisik − Sistem)</th><th class="r">${rp(this.selisih || 0)}</th></tr></tbody></table>
        <p>Keterangan selisih: ${esc($('#rkAlasan').value || '-')}</p>
        <table style="margin-top:40px;border:0"><tr><td style="border:0;text-align:center;width:33%">Pemegang Kas<br><br><br><br>( ${esc(s.pemegang || '..................')} )</td><td style="border:0;text-align:center;width:33%">Pemeriksa<br><br><br><br>( ${esc(App.me.Nama)} )</td><td style="border:0;text-align:center">Mengetahui<br><br><br><br>( .................................. )</td></tr></table>
        <p style="font-size:9px;color:#666;margin-top:24px">Dicetak dari Kas Kecil Digital pada ${new Date().toLocaleString('id-ID')} oleh ${esc(App.me.Nama)}</p>`);
    }
  }
};

// =====================================================================
// LAPORAN
// =====================================================================
const JENIS_LAP = [['saldo', 'Saldo Kas', 'wallet'], ['pemasukan', 'Pemasukan', 'aDL'], ['pengeluaran', 'Pengeluaran', 'aUR'], ['mutasi', 'Mutasi', 'swap'], ['kategori', 'Per Kategori', 'shapes'], ['akun', 'Per Akun', 'list'], ['unit', 'Per Sekolah', 'building'],
  ['pengajuan', 'Pengajuan', 'file'], ['reimbursement', 'Reimbursement', 'receipt'], ['pengisian', 'Pengisian', 'card'], ['tanpabukti', 'Tanpa Bukti', 'fileX'], ['rekonsiliasi', 'Rekonsiliasi', 'clipCheck'], ['saldoakhir', 'Saldo Akhir', 'piggy'], ['audit', 'Audit', 'shield']];
Pages.laporan = {
  f: null,
  view(el, q) {
    const awal = hariIni().slice(0, 7) + '-01';
    if (!this.f) this.f = { jenis: App.pemantau() ? 'mutasi' : 'pengajuan', dari: awal, sampai: hariIni(), UnitID: '', Pemegang: '', KategoriID: '', JenisTrx: '', Status: '', Pemohon: '', Vendor: '', KasID: '' };
    if (q.jenis) this.f.jenis = q.jenis;
    if (!App.pemantau() && ['pengajuan', 'reimbursement'].indexOf(this.f.jenis) < 0) this.f.jenis = 'pengajuan';
    const f = this.f, bulan = []; for (let i = 0; i < 12; i++) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); bulan.push([d.toISOString().slice(0, 7), BLN_P[d.getMonth()] + ' ' + d.getFullYear()]); }
    const jenis = JENIS_LAP.filter(j => j[0] !== 'audit' || App.yayasan());
    el.innerHTML = `<div class="grid g-37" style="align-items:start"><form class="card stack" id="fLap" data-submit="terapkan" style="position:sticky;top:80px"><div class="row between"><b class="row" style="font-size:17px">${ic('sliders')} Filter Laporan</b><button type="button" class="link small" data-act="resetF">Reset</button></div>
        <div class="fld"><label>Rentang Tanggal</label><div class="row nowrap"><input class="inp" type="date" name="dari" value="${f.dari}"><input class="inp" type="date" name="sampai" value="${f.sampai}"></div></div>
        <div class="fld"><label>Bulan / Tahun</label><select class="sel" data-chg="bulan">${opsi(bulan, f.dari.slice(0, 7) === f.sampai.slice(0, 7) ? f.dari.slice(0, 7) : '', '— Pilih bulan —')}</select></div>
        ${App.pemantau() ? `<div class="fld"><label>Akun Kas</label><select class="sel" name="KasID">${opsi([['', 'Semua Kas']].concat(App.kasList().map(k => [k.KasID, k.Kode + ' — ' + k.Nama])), f.KasID)}</select></div>
        ${App.yayasan() ? `<div class="fld"><label>Sekolah</label><select class="sel" name="UnitID">${optUnit(f.UnitID, 'Semua Sekolah')}</select></div>` : `<div class="fld"><label>Sekolah</label><input class="inp" readonly value="${esc(App.sekolahSaya())}"></div>`}
        <div class="fld"><label>Pemegang Kas</label><select class="sel" name="Pemegang">${opsi([...new Set(App.kasList().map(k => k.PemegangUserID).filter(Boolean))].map(id => [id, App.userNama(id)]), f.Pemegang, 'Semua Pemegang Kas')}</select></div>` : ''}
        <div class="fld"><label>Kategori</label><select class="sel" name="KategoriID">${optKategori(f.KategoriID, true).replace('Pilih kategori', 'Semua Kategori')}</select></div>
        ${App.pemantau() ? `<div class="fld"><label>Jenis Transaksi</label><select class="sel" name="JenisTrx">${opsi(Object.entries(App.boot.jenisTrx).concat(App.boot.jenisPengeluaran.map(x => [x, '· ' + x])), f.JenisTrx, 'Semua Jenis')}</select></div>` : ''}
        <div class="fld"><label>Status</label><select class="sel" name="Status">${opsi(['Sah', 'Dibatalkan', 'Terverifikasi', 'Belum', 'Draft', 'Menunggu Approval', 'Disetujui', 'Ditolak', 'Dibayar', 'Selesai', 'Diajukan', 'Dana Diterima'].map(x => [x, x]), f.Status, 'Semua Status')}</select></div>
        ${App.pemantau() ? `<div class="fld"><label>Pemohon</label><input class="inp" name="Pemohon" value="${esc(f.Pemohon)}" placeholder="Nama bendahara sekolah…"></div>` : ''}
        <div class="fld"><label>Vendor / Penerima</label><input class="inp" name="Vendor" value="${esc(f.Vendor)}" placeholder="Nama vendor atau toko…"></div>
        <button class="btn primary block" style="height:44px">${ic('filter')} Terapkan Filter</button></form>
      <div class="stack" style="gap:16px"><div class="card"><div class="row between" style="align-items:flex-start"><div><div class="small b muted" style="letter-spacing:.08em">PUSAT PELAPORAN KAS KECIL</div><h1 style="font-size:24px;line-height:32px" id="lpJudul">Laporan</h1></div>
          <div class="row"><button class="exp-btn x" data-act="ekspor" data-fmt="xlsx">${ic('sheet', 'sm')} Excel (.xlsx)</button><button class="exp-btn p" data-act="ekspor" data-fmt="pdf">${ic('pdf', 'sm')} PDF</button><button class="exp-btn c" data-act="ekspor" data-fmt="csv">${ic('csv', 'sm')} CSV</button><button class="btn dark sm" data-act="ekspor" data-fmt="print">${ic('print', 'sm')} Print</button></div></div>
          <div class="tile-grid" style="margin-top:16px">${jenis.map(j => `<button class="tile ${f.jenis === j[0] ? 'on' : ''}" data-act="jenis" data-v="${j[0]}">${ic(j[2])}<span>${j[1]}</span></button>`).join('')}</div></div>
        <div id="lpIsi">${skel(8, 24)}</div></div></div>`;
  },
  key() { return 'lap:' + JSON.stringify(this.f); },
  paint() {
    const k = this.key(), d = Store.get(k, 'laporan.get', this.f, 30000);
    if (!d) { $('#lpIsi').innerHTML = errBox(k) || `<div class="card">${skel(8, 24)}</div>`; return; }
    $('#lpJudul').textContent = d.judul;
    const R = d.ringkas, kat = d.chart.kategori, tot = kat.reduce((s, x) => s + x.nilai, 0);
    const lebar = ['Deskripsi', 'Keperluan', 'Catatan', 'Alasan', 'Entitas'];
    this.tv = new TView({ id: 'lap', per: 20, text: r => Object.values(r).join(' '), cls: 'sticky1 lap', cols: d.kolom.map(c => ({ k: c.k, l: c.l, sort: true, r: ['rp', 'num', 'pct'].includes(c.t), cls: c.t === 'rp' ? 'rp' : lebar.includes(c.k) ? 'wrap' : '',
      f: r => c.t === 'rp' ? (r[c.k] === '' || r[c.k] === undefined ? '' : (['Masuk', 'Keluar'].includes(c.k) && !r[c.k]) ? '<span class="muted">-</span>' : rp(r[c.k])) : c.t === 'tgl' ? tgl(r[c.k]) : c.t === 'badge' ? badge(r[c.k]) : c.t === 'pct' ? String(r[c.k]).replace('.', ',') + '%' : c.t === 'num' ? angka(r[c.k]) : esc(r[c.k]) })),
      foot: d.kolom.some(c => c.t === 'rp') ? rows => `<tr>${d.kolom.map((c, i) => i === 0 ? `<td>Total Periode Berjalan</td>` : c.t === 'rp' && (c.jumlah !== undefined ? c.jumlah : !['Saldo', 'SaldoAkhir', 'SaldoAwal', 'BatasMin', 'SaldoSistem', 'SaldoFisik'].includes(c.k)) ? `<td class="rp">${rp(rows.reduce((s, r) => s + (Number(r[c.k]) || 0), 0))}</td>` : '<td></td>').join('')}</tr>` : null,
      empty: 'Tidak ada data untuk filter ini.' });
    this.tv.set(d.rows);
    $('#lpIsi').innerHTML = (App.pemantau() ? `<div class="grid g3">
      <div class="card kpi"><span class="kl">Total Pemasukan Periode</span><div class="kv green">${rp(R.masuk)}</div><div class="ks">${R.nMasuk} transaksi masuk</div></div>
      <div class="card kpi"><span class="kl">Total Pengeluaran Periode</span><div class="kv red">${rp(R.keluar)}</div><div class="ks">${R.nKeluar} transaksi operasional</div></div>
      <div class="card kpi"><span class="kl">Saldo Akhir Kas Kecil</span><div class="kv">${rp(R.saldoAkhir)}</div><div class="ks">Saldo awal: ${rp(R.saldoAwal)}</div></div></div>
      <div class="grid g-73"><div class="card"><div class="card-h"><div><h3>Tren Arus Kas Harian</h3><p>Perbandingan pemasukan & pengeluaran (${tgl(d.meta.dari)} – ${tgl(d.meta.sampai)})</p></div><div class="row small"><span class="row" style="gap:6px"><span class="dot b"></span>Pemasukan</span><span class="row" style="gap:6px"><span class="dot a"></span>Pengeluaran</span></div></div>${Chart.groups(d.chart.harian.slice(-31))}</div>
      <div class="card"><div class="card-h"><h3>Distribusi per Kategori</h3></div><div class="stack" style="gap:16px">${kat.length ? kat.slice(0, 6).map((x, i) => `<div><div class="row between nowrap"><span>${esc(x.nama)}</span><b class="num">${rp(x.nilai)} <span class="muted small">(${tot ? Math.round(x.nilai / tot * 100) : 0}%)</span></b></div><div class="bar" style="margin-top:6px"><i style="width:${tot ? x.nilai / tot * 100 : 0}%;background:${PALET[i % PALET.length]}"></i></div></div>`).join('') : '<span class="muted">Belum ada pengeluaran.</span>'}</div></div></div>` : '') +
      `<div class="card flush"><div class="row between" style="padding:18px 24px"><div><h3 style="font-size:18px">Pratinjau Data Laporan</h3><p class="muted small" style="margin:2px 0 0">${d.rows.length} baris sesuai filter aktif</p></div><div class="row"><span class="chip blue">Periode: ${tgl(d.meta.dari)} – ${tgl(d.meta.sampai)}</span><div class="srch" style="max-width:220px">${ic('search')}<input class="inp" placeholder="Cari…" data-tv-q="lap"></div></div></div>
        <div id="tv-lap">${this.tv.html()}</div><div class="row between small muted" style="padding:14px 24px;border-top:1px solid var(--line-2)"><span>Dibuat pada ${tglJam(d.meta.dibuat)} WIB oleh ${esc(d.meta.oleh)}</span><span>Format mata uang: IDR (Rp)</span></div></div>`;
  },
  acts: {
    jenis(el) { this.f.jenis = el.dataset.v; $$('.tile').forEach(t => t.classList.toggle('on', t === el)); this.paint(); },
    bulan(el) { if (!el.value) return; const [y, m] = el.value.split('-').map(Number); const akhir = new Date(y, m, 0).getDate(); $('#fLap [name=dari]').value = el.value + '-01'; $('#fLap [name=sampai]').value = el.value + '-' + String(akhir).padStart(2, '0'); },
    terapkan(form) { const d = formData(form); Object.assign(this.f, d); this.paint(); },
    resetF() { this.f = null; this.view($('#ct'), {}); this.paint(); },
    ekspor(el) {
      const d = Store.peek(this.key()); if (!d) return toast('Data laporan belum dimuat.', 'warn');
      Ekspor.jalankan(el.dataset.fmt, { judul: d.judul, jenis: d.jenis, dari: d.meta.dari, sampai: d.meta.sampai, kolom: d.kolom, rows: this.tv ? this.tv.rows() : d.rows, meta: d.meta, ringkas: d.ringkas });
    }
  }
};

// =====================================================================
// KATEGORI PENGELUARAN
// =====================================================================
Pages.kategori = {
  filt: '',
  view(el) {
    el.innerHTML = `<div class="grid g3" id="ktTop">${skel(3, 80)}</div><div class="card flush"><div class="tbl-tools"><div class="pills" id="ktChips"></div><div class="srch" style="margin-left:auto;max-width:360px">${ic('search')}<input class="inp" placeholder="Cari kode atau nama kategori…" data-tv-q="kt"></div>${App.yayasan() ? `<button class="btn primary" data-act="baru">${ic('plus')} Kategori</button>` : ''}</div><div id="tv-kt"></div></div>`;
    const sa = App.yayasan();
    this.tv = new TView({ id: 'kt', key: 'KategoriID', per: 15, sort: 'Kode', dir: 1, text: r => r.Kode + ' ' + r.Nama, cols: [{ k: 'Kode', l: 'Kode', sort: true, f: r => `<b class="blue code">${esc(r.Kode)}</b>` },
      { k: 'Nama', l: 'Nama Kategori', sort: true, f: r => sa ? `<button class="link" style="color:var(--ink)" data-act="ubah" data-id="${esc(r.KategoriID)}">${esc(r.Nama)}</button>` : `<b>${esc(r.Nama)}</b>` },
      { k: 'JumlahTrx', l: 'Jumlah Transaksi', r: true, sort: true, f: r => `<b class="num">${r.JumlahTrx}</b> <span class="muted small">transaksi</span>` },
      { k: 'Status', l: 'Status', c: true, f: r => `<span class="row nowrap" style="justify-content:center"><label class="switch"><input type="checkbox" ${r.Status === 'Aktif' ? 'checked' : ''} ${sa ? '' : 'disabled'} data-chg="toggle" data-id="${esc(r.KategoriID)}" aria-label="Status ${esc(r.Nama)}"><span></span></label>${badge(r.Status)}</span>` },
      { k: 'x', l: 'Aksi', r: true, f: r => !sa ? '' : r.JumlahTrx === 0 && r.Status !== 'Aktif' ? `<button class="btn xs" style="background:#fee2e2;color:#b91c1c" data-act="hapus" data-id="${esc(r.KategoriID)}">${ic('trash', 'sm')} Hapus</button>` : `<button class="btn xs warn" data-act="toggleBtn" data-id="${esc(r.KategoriID)}">${ic(r.Status === 'Aktif' ? 'ban' : 'checkC', 'sm')} ${r.Status === 'Aktif' ? 'Nonaktifkan' : 'Aktifkan'}</button>` }], empty: 'Belum ada kategori.' });
  },
  paint() {
    const d = Store.get('kategori', 'kategori.list', {}, 30000);
    if (!d) { $('#tv-kt').innerHTML = errBox('kategori') || skel(6, 26); return; }
    const akt = d.filter(k => k.Status === 'Aktif').length, top = d.slice().sort((a, b) => b.JumlahBulanIni - a.JumlahBulanIni), t1 = top[0] || {}, max = Math.max(1, ...top.slice(0, 5).map(k => k.JumlahBulanIni)), totBln = d.reduce((s, k) => s + k.JumlahBulanIni, 0);
    $('#ktTop').innerHTML = `<div class="card"><div class="row between" style="align-items:flex-start"><div><div class="small b muted" style="letter-spacing:.08em">MASTER DATA</div><h2 style="font-size:24px;line-height:32px;margin-top:6px">Kategori Pengeluaran</h2></div><span class="ki">${ic('shapes')}</span></div><div class="row between" style="margin-top:20px"><div><div style="font-size:30px;font-weight:700">${d.length}</div><span class="small"><b class="green">${akt} Aktif</b> • ${d.length - akt} Nonaktif</span></div><span class="badge st-approved">Terverifikasi</span></div></div>
      <div class="card"><div class="row between" style="align-items:flex-start"><div><div class="small b muted" style="letter-spacing:.08em">KATEGORI TERAKTIF</div><h3 style="font-size:20px;margin-top:6px">${esc(t1.Kode || '-')} • ${esc(t1.Nama || '-')}</h3></div><span class="ki g">${ic('trend')}</span></div><div class="row between" style="margin-top:26px"><b style="font-size:30px">${t1.JumlahBulanIni || 0}</b><span class="muted">Transaksi bulan ini</span></div><div class="bar" style="margin-top:8px"><i class="b" style="width:${totBln ? Math.round((t1.JumlahBulanIni || 0) / totBln * 100) : 0}%"></i></div></div>
      <div class="card dark"><div class="row between"><div><div class="small b muted" style="letter-spacing:.08em">DISTRIBUSI TRANSAKSI</div><b style="font-size:20px">Top 5 Kategori</b></div><b style="font-size:30px;color:#4edea3">${totBln}</b></div><div class="mini-bars" style="margin-top:16px">${top.slice(0, 5).map((k, i) => `<div class="${i === 0 ? 'top' : ''}"><span>${esc(k.Nama.slice(0, 3).toUpperCase())}</span><i style="height:${Math.max(8, k.JumlahBulanIni / max * 60)}px"></i></div>`).join('')}</div></div>`;
    $('#ktChips').innerHTML = [['', 'Semua'], ['Aktif', 'Aktif'], ['Nonaktif', 'Nonaktif']].map(x => `<button class="pill ${this.filt === x[0] ? 'on' : ''}" data-act="chip" data-v="${x[0]}">${x[1]}</button>`).join('');
    this.tv.set(d.filter(k => !this.filt || k.Status === this.filt)).paint();
  },
  form(k) {
    const m = Modal.open({ title: k ? 'Ubah kategori ' + esc(k.Kode) : 'Kategori baru', body: `<div class="fld"><label>Nama kategori</label><input class="inp" id="ktNm" value="${esc(k ? k.Nama : '')}" placeholder="Mis. Kurir & Pengiriman"></div>${k ? '' : '<p class="small muted">Kode dibuat otomatis (CAT-xxx).</p>'}`, foot: `<button class="btn ghost" data-tutup>Batal</button><button class="btn primary" id="ktOk">${ic('save')} Simpan</button>` });
    m.$('[data-tutup]').onclick = m.close;
    m.$('#ktOk').onclick = async () => { if (await aksi(m.$('#ktOk'), 'kategori.save', { KategoriID: k ? k.KategoriID : '', Nama: m.$('#ktNm').value })) { m.close(); App.segarkan('kategori'); } };
  },
  cari(id) { return (Store.peek('kategori') || []).find(k => k.KategoriID === id); },
  acts: {
    chip(el) { this.filt = el.dataset.v; this.paint(); }, baru() { this.form(); }, ubah(el) { this.form(this.cari(el.dataset.id)); },
    async toggle(el) { el.checked = !el.checked; this.acts.toggleBtn.call(this, el); },
    async toggleBtn(el) { const k = this.cari(el.dataset.id); if (k.Status === 'Aktif' && !await Modal.confirm({ title: 'Nonaktifkan ' + k.Nama + '?', msg: 'Kategori tidak bisa dipilih untuk transaksi baru. Data lama tetap utuh.', ok: 'Nonaktifkan', danger: true })) return;
      if (await aksi(el.tagName === 'BUTTON' ? el : null, 'kategori.toggle', { KategoriID: k.KategoriID })) App.segarkan('kategori'); },
    async hapus(el) { const k = this.cari(el.dataset.id); if (await Modal.confirm({ title: 'Hapus ' + k.Nama + '?', msg: 'Kategori belum pernah dipakai sehingga boleh dihapus permanen.', ok: 'Hapus', danger: true }) && await aksi(el, 'kategori.delete', { KategoriID: k.KategoriID })) App.segarkan('kategori'); }
  }
};

// =====================================================================
// UNIT / DEPARTEMEN
// =====================================================================
Pages.unit = {
  filt: '',
  view(el) {
    el.innerHTML = `<div class="grid" style="grid-template-columns:minmax(0,1.6fr) repeat(3,minmax(0,1fr))" id="unTop">${skel(1, 120)}</div><div class="card flush"><div class="tbl-tools"><div class="srch">${ic('search')}<input class="inp" placeholder="Cari kode, nama sekolah, atau kepala sekolah…" data-tv-q="un"></div><div class="tabs" id="unChips" style="box-shadow:none"></div>${App.is('superadmin') ? `<button class="btn primary" data-act="baru" style="margin-left:auto">${ic('plus')} Tambah Sekolah / Unit</button>` : ''}</div><div id="tv-un"></div></div>`;
    const sa = App.is('superadmin');
    this.tv = new TView({ id: 'un', key: 'UnitID', per: 10, sort: 'Kode', dir: 1, text: r => r.Kode + ' ' + r.Nama + ' ' + r.KepalaNama, count: n => 'Menampilkan ' + n + ' sekolah / unit', cols: [
      { k: 'Kode', l: 'Kode', sort: true, f: r => `<span class="chip ${r.Status === 'Aktif' ? 'blue' : ''}">${esc(r.Kode)}</span>` }, { k: 'Nama', l: 'Sekolah / Unit', sort: true, f: r => `<b>${esc(r.Nama)}</b><span class="sub">${esc(r.Deskripsi)}</span>` },
      { k: 'KepalaNama', l: 'Kepala Sekolah', f: r => r.KepalaNama ? `<span class="row nowrap" style="gap:8px">${ava(r.KepalaNama, 'sm')}${esc(r.KepalaNama)}</span>` : '<span class="muted">-</span>' },
      { k: 'JumlahPengguna', l: 'Jumlah Pengguna', r: true, sort: true, f: r => `<b>${r.JumlahPengguna}</b> <span class="muted small">org</span>` },
      { k: 'KasID', l: 'Kas Terkait', f: r => r.KasID ? `<span class="chip blue">${ic('wallet', 'sm')} ${esc((App.kasById(r.KasID) || {}).Kode || '-')}</span>` : '<span class="muted">-</span>' }, { k: 'Status', l: 'Status', f: r => badge(r.Status) },
      { k: 'x', l: '', r: true, f: r => sa ? `<span class="row nowrap end"><button class="btn xs ghost" data-act="ubah" data-id="${esc(r.UnitID)}">${ic('edit', 'sm')} Edit</button><button class="btn xs ${r.Status === 'Aktif' ? '' : 'success'}" style="${r.Status === 'Aktif' ? 'background:#fee2e2;color:#b91c1c' : ''}" data-act="toggle" data-id="${esc(r.UnitID)}">${ic(r.Status === 'Aktif' ? 'ban' : 'checkC', 'sm')} ${r.Status === 'Aktif' ? 'Nonaktifkan' : 'Aktifkan'}</button></span>` : '' }], empty: 'Belum ada unit kerja.', emptyIc: 'building' });
  },
  paint() {
    const d = Store.get('units', 'unit.list', {}, 30000);
    if (!d) { $('#tv-un').innerHTML = errBox('units') || skel(6, 26); return; }
    const akt = d.filter(u => u.Status === 'Aktif').length, kas = [...new Set(d.map(u => u.KasID).filter(Boolean))], nUser = (App.boot.users || []).length;
    $('#unTop').innerHTML = `<div class="card dark"><div class="row between"><div><div class="eyebrow">Master Data Organisasi</div><h2 style="font-size:24px;line-height:32px;margin:6px 0">Sekolah & Unit Yayasan</h2><div class="muted">TK, SD, SMP, SMA, SMK 1, SMK 2 dan kantor yayasan — kepala sekolah dan kas kecil masing-masing.</div></div><span class="ki d">${ic('building')}</span></div>
      <div class="row between" style="background:rgba(255,255,255,.07);border-radius:10px;padding:12px 14px;margin-top:16px"><span class="row">${ic('shieldC', 'sm')} Sinkronisasi Kas Aktif</span><b style="color:#4edea3">${kas.map(id => (App.kasById(id) || {}).Kode).filter(Boolean).join(' • ') || '-'}</b></div></div>
      ${kpi('Total Sekolah / Unit', d.length, `<span class="green b">${akt} Aktif</span> • ${d.length - akt} Nonaktif`, 'building', 'up')}${kpi('Total Pengguna', nUser, 'Tersebar di ' + d.length + ' sekolah / unit', 'users', 'up', 'g')}${kpi('Distribusi Kas', kas.length, 'Akun kas terhubung', 'wallet', 'up')}`;
    $('#unChips').innerHTML = [['', 'Semua'], ['Aktif', 'Aktif'], ['Nonaktif', 'Nonaktif']].map(x => `<button class="tab ${this.filt === x[0] ? 'on' : ''}" data-act="chip" data-v="${x[0]}">${x[1]}</button>`).join('');
    this.tv.set(d.filter(u => !this.filt || u.Status === this.filt)).paint();
  },
  form(u) {
    const m = Modal.open({ title: u ? 'Ubah ' + esc(u.Nama) : 'Tambah sekolah / unit', size: 'lg', body: `<form class="form-grid" id="fUn"><div class="fld"><label>Kode</label><input class="inp" name="Kode" value="${esc(u ? u.Kode : 'UNIT-' + String(((Store.peek('units') || []).length + 1)).padStart(2, '0'))}"></div>
      <div class="fld"><label>Nama sekolah / unit</label><input class="inp" name="Nama" value="${esc(u ? u.Nama : '')}"></div><div class="fld full"><label>Deskripsi</label><input class="inp" name="Deskripsi" value="${esc(u ? u.Deskripsi : '')}"></div>
      <div class="fld"><label>Kepala Sekolah <small>(penyetuju permintaan bendahara sekolah)</small></label><select class="sel" name="KepalaUserID">${optUser(u ? u.KepalaUserID : '', '— Belum ditentukan —', x => x.Role === 'kepala_sekolah')}</select></div>
      <div class="fld"><label>Kas terkait <small>(kas pembayar default)</small></label><select class="sel" name="KasID">${optKas(u ? u.KasID : '', '— Tidak ada —')}</select></div></form>`,
      foot: `<button class="btn ghost" data-tutup>Batal</button><button class="btn primary" id="unOk">${ic('save')} Simpan</button>` });
    m.$('[data-tutup]').onclick = m.close;
    m.$('#unOk').onclick = async () => { const d = formData(m.$('#fUn')); if (u) d.UnitID = u.UnitID; if (await aksi(m.$('#unOk'), 'unit.save', d)) { m.close(); App.segarkan('units'); } };
  },
  acts: {
    chip(el) { this.filt = el.dataset.v; this.paint(); }, baru() { this.form(); }, ubah(el) { this.form((Store.peek('units') || []).find(u => u.UnitID === el.dataset.id)); },
    async toggle(el) { const u = (Store.peek('units') || []).find(x => x.UnitID === el.dataset.id); if (u.Status === 'Aktif' && !await Modal.confirm({ title: 'Nonaktifkan ' + u.Nama + '?', msg: 'Sekolah/unit tidak bisa dipilih untuk pengguna & kas baru.', ok: 'Nonaktifkan', danger: true })) return; if (await aksi(el, 'unit.toggle', { UnitID: u.UnitID })) App.segarkan('units'); }
  }
};

// =====================================================================
// PENGGUNA & HAK AKSES
// =====================================================================
const MATRIKS = [['Dashboard & laporan', [1, 1, 's', 's']], ['Pengajuan pengeluaran', [0, 0, 1, 0]], ['Persetujuan pengajuan', ['k', 'k', 0, 's']], ['Bayar & input transaksi', [1, 1, 's', 0]],
  ['Pengisian dana: ajukan / setujui', ['k', 'y', 's', 's']], ['Rekonsiliasi: buat / setujui', [1, 1, 's', 's']], ['Kas, kategori', [1, 1, 0, 0]], ['Pengguna, sekolah, pengaturan', [1, 0, 0, 0]], ['Audit trail', [1, 1, 0, 0]]];
const MATRIKS_KET = { k: 'Sesuai rantai', s: 'Sekolah sendiri', y: 'Tahap yayasan' };
Pages.pengguna = {
  tab: 'user', fr: '', fu: '',
  view(el) {
    el.innerHTML = `<div class="ph"><div><div class="ey">01 / Sistem & Otorisasi <span><span class="dot g"></span> 4 Peran · 6 Sekolah</span></div><h1>Pengguna & Hak Akses</h1><p>Kelola akun pengguna, penugasan unit kerja, serta matriks otorisasi fitur kas kecil digital.</p></div><div class="tabs" id="usTabs"></div></div>
      <div class="grid g4 kpis" id="usKpi">${skel(4, 60)}</div><div id="usIsi"></div>`;
    const sa = App.is('superadmin');
    this.tv = new TView({ id: 'us', key: 'UserID', per: 10, text: r => r.Nama + ' ' + r.Email + ' ' + r.Username + ' ' + App.unitNama(r.UnitID), count: n => 'Menampilkan ' + n + ' pengguna', cols: [
      { k: 'Nama', l: 'Pengguna', sort: true, f: r => `<span class="row nowrap" style="gap:12px">${ava(r.Nama)}<span><b>${esc(r.Nama)}</b><span class="sub">${r.NIP ? 'NIP. ' + esc(r.NIP) : '@' + esc(r.Username)}</span></span></span>` }, { k: 'Email', l: 'Email', sort: true },
      { k: 'UnitID', l: 'Sekolah', f: r => r.UnitID ? `<span class="chip blue">${esc(App.unitNama(r.UnitID))}</span>` : '<span class="muted">Yayasan</span>' }, { k: 'Role', l: 'Role', sort: true, f: r => `<span class="badge ${r.Role === 'superadmin' ? 'st-navy' : r.Role === 'bendahara_yayasan' ? 'st-paid' : r.Role === 'bendahara_sekolah' ? 'st-pending' : 'st-approved'}">${esc(r.RoleLabel)}</span>` },
      { k: 'Status', l: 'Status', f: r => `<span class="row nowrap"><label class="switch g"><input type="checkbox" ${r.Status === 'Aktif' ? 'checked' : ''} ${sa && r.UserID !== App.me.UserID ? '' : 'disabled'} data-chg="toggle" data-id="${esc(r.UserID)}" aria-label="Status ${esc(r.Nama)}"><span></span></label>${r.Terkunci ? `<span class="badge st-rejected">${ic('lock', 'sm')} Terkunci</span>` : ''}</span>` },
      { k: 'LoginTerakhir', l: 'Login Terakhir', sort: true, f: r => r.LoginTerakhir ? relatif(r.LoginTerakhir).replace(/^(\d+ jam lalu|baru saja|\d+ mnt lalu)$/, m => 'Hari ini, ' + String(r.LoginTerakhir).slice(11, 16)) : '<span class="muted">Belum pernah</span>' },
      { k: 'x', l: 'Aksi', r: true, f: r => sa ? `<span class="row nowrap end"><button class="icon-btn" data-act="ubah" data-id="${esc(r.UserID)}" aria-label="Ubah">${ic('edit')}</button><button class="icon-btn" data-act="reset" data-id="${esc(r.UserID)}" aria-label="Reset sandi" title="Reset kata sandi">${ic('key')}</button></span>` : '' }], empty: 'Belum ada pengguna.', emptyIc: 'users' });
  },
  paint() {
    const d = Store.get('users', 'user.list', {}, 30000);
    $('#usTabs').innerHTML = `<button class="tab ${this.tab === 'user' ? 'on' : ''}" data-act="tab" data-v="user">${ic('users', 'sm')} Pengguna <span class="n">${d ? d.length : '…'}</span></button><button class="tab ${this.tab === 'mtx' ? 'on' : ''}" data-act="tab" data-v="mtx">${ic('shield', 'sm')} Matriks Hak Akses</button>`;
    if (!d) { $('#usIsi').innerHTML = errBox('users') || skel(6, 30); return; }
    const akt = d.filter(u => u.Status === 'Aktif').length, apr = d.filter(u => u.Role === 'kepala_sekolah' && u.Status === 'Aktif').length, bln = hariIni().slice(0, 7);
    $('#usKpi').innerHTML = `${kpi('Total Pengguna', d.length, `<span class="green">${ic('trend', 'sm')} +${d.filter(u => String(u.DibuatPada).slice(0, 7) === bln).length} bulan ini</span>`, 'users', 'up')}
      ${kpi('Akun Aktif', akt, (d.length ? Math.round(akt / d.length * 1000) / 10 : 0).toString().replace('.', ',') + '% dari total', 'shieldC', 'up', 'g')}${kpi('Kepala Sekolah', apr, 'Penyetuju permintaan bendahara sekolah', 'checkC', 'up', 'a')}
      <div class="card dark kpi up"><span class="kl" style="color:#A9CDB8">Keamanan Sesi</span><div class="kv" style="font-size:22px">${esc(App.set('SESI_JAM'))} jam</div><div class="ks" style="color:#4edea3">Kunci otomatis 15 menit setelah 5× gagal login</div></div>`;
    if (this.tab === 'mtx') { $('#usIsi').innerHTML = this.matriks(); return; }
    const roles = App.boot.roles;
    if (!$('#tv-us')) $('#usIsi').innerHTML = `<div class="card flush"><div class="tbl-tools"><div class="srch">${ic('search')}<input class="inp" placeholder="Cari nama, email, atau sekolah…" data-tv-q="us"></div>
      <select class="sel" style="width:auto" data-chg="fr">${opsi(Object.entries(roles), this.fr, 'Semua Role')}</select><select class="sel" style="width:auto" data-chg="fu">${optUnit(this.fu, 'Semua Sekolah')}</select>
      ${App.is('superadmin') ? `<button class="btn primary" data-act="baru" style="margin-left:auto">${ic('plus')} Tambah Pengguna</button>` : ''}</div><div id="tv-us"></div></div>
      <div class="card"><div class="row between"><div><div class="ey small" style="color:var(--blue);font-weight:600;letter-spacing:.08em">PRATINJAU TAB 2 <span class="chip">Read-Only</span></div><h3 style="font-size:20px;margin-top:4px">Ringkasan Matriks Hak Akses</h3></div><button class="btn soft" data-act="tab" data-v="mtx">Lihat Matriks Lengkap ${ic('aRight', 'sm')}</button></div>${this.matriks(4, true)}</div>`;
    this.tv.set(d.filter(u => (!this.fr || u.Role === this.fr) && (!this.fu || u.UnitID === this.fu))).paint();
  },
  matriks(n, polos) {
    const rows = MATRIKS.slice(0, n || MATRIKS.length), cols = ['Super Admin', 'Bendahara Yayasan', 'Bendahara Sekolah', 'Kepala Sekolah'];
    const t = `<div class="tbl-wrap" style="margin-top:14px"><table class="tbl mtx"><thead><tr><th>Fitur / Modul</th>${cols.map(c => `<th class="c" style="text-transform:none;letter-spacing:0">${c}</th>`).join('')}</tr></thead><tbody>
      ${rows.map(r => `<tr><td class="b">${r[0]}</td>${r[1].map(v => `<td class="c">${v === 1 ? ic('checkC') : v === 0 ? '<span class="no">—</span>' : `<span class="chip">${MATRIKS_KET[v]}</span>`}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    return polos ? t : `<div class="card">${t}<p class="small muted" style="margin:14px 0 0">${ic('shieldC', 'sm')} Hak akses diterapkan di backend (REST API), bukan hanya menyembunyikan tombol. Bendahara Sekolah & Kepala Sekolah hanya melihat data sekolahnya sendiri.</p></div>`;
  },
  form(u) {
    const m = Modal.open({ title: u ? 'Ubah pengguna' : 'Tambah pengguna', size: 'lg', body: `<form class="form-grid" id="fUs"><div class="fld"><label>Nama lengkap</label><input class="inp" name="Nama" value="${esc(u ? u.Nama : '')}"></div><div class="fld"><label>NIP <small>(opsional)</small></label><input class="inp" name="NIP" value="${esc(u ? u.NIP : '')}"></div>
      <div class="fld"><label>Email</label><input class="inp" type="email" name="Email" value="${esc(u ? u.Email : '')}"></div><div class="fld"><label>Username</label><input class="inp" name="Username" value="${esc(u ? u.Username : '')}" placeholder="huruf kecil, tanpa spasi"></div>
      <div class="fld"><label>Role</label><select class="sel" name="Role">${opsi(Object.entries(App.boot.roles), u ? u.Role : 'bendahara_sekolah')}</select></div><div class="fld"><label>Sekolah <small>(wajib untuk Bendahara Sekolah & Kepala Sekolah)</small></label><select class="sel" name="UnitID">${optUnit(u ? u.UnitID : '', '— Yayasan / tanpa sekolah —')}</select></div>
      <div class="fld"><label>No. WhatsApp <small>(notifikasi)</small></label><input class="inp" name="NoWA" value="${esc(u ? u.NoWA : '')}" inputmode="tel" placeholder="08xxxxxxxxxx"></div>
      ${u ? '' : '<div class="fld"><label>Kata sandi awal <small>(kosong = dibuat acak)</small></label><input class="inp" name="Sandi" autocomplete="new-password"></div>'}</form>
      <p class="small muted" style="margin-top:12px">${ic('info', 'sm')} Pengguna baru wajib mengganti kata sandi saat login pertama. Perubahan role langsung mencabut sesi pengguna tersebut.</p>`,
      foot: `<button class="btn ghost" data-tutup>Batal</button><button class="btn primary" id="usOk">${ic('save')} Simpan</button>` });
    m.$('[data-tutup]').onclick = m.close;
    m.$('#usOk').onclick = async () => { const d = formData(m.$('#fUs')); if (u) d.UserID = u.UserID; const r = await aksi(m.$('#usOk'), 'user.save', d); if (r) { m.close(); App.segarkan('users', 'units'); if (r.sandiAwal) this.tampilSandi(d.Nama, d.Username, r.sandiAwal); } };
  },
  tampilSandi(nama, user, sandi) {
    const m = Modal.open({ title: 'Kata sandi sementara', body: `<p>Berikan kredensial ini secara pribadi kepada <b>${esc(nama)}</b>. Sandi hanya ditampilkan sekali.</p><div class="small muted">Username / Email</div><div class="pw-box" style="font-size:15px;margin-bottom:10px">${esc(user)}</div><div class="small muted">Kata sandi</div><div class="pw-box">${esc(sandi)}</div>`,
      foot: `<button class="btn outline" id="cpPw">${ic('copy')} Salin</button><button class="btn primary" data-tutup>Selesai</button>` });
    m.$('[data-tutup]').onclick = m.close;
    m.$('#cpPw').onclick = () => { navigator.clipboard.writeText('Username: ' + user + '\nKata sandi sementara: ' + sandi + '\nAlamat: ' + location.origin + location.pathname).then(() => toast('Tersalin.')); };
  },
  acts: {
    tab(el) { this.tab = el.dataset.v; $('#usIsi').innerHTML = ''; this.paint(); },
    fr(el) { this.fr = el.value; this.paint(); }, fu(el) { this.fu = el.value; this.paint(); },
    baru() { this.form(); }, ubah(el) { this.form((Store.peek('users') || []).find(u => u.UserID === el.dataset.id)); },
    async toggle(el) { const u = (Store.peek('users') || []).find(x => x.UserID === el.dataset.id); el.checked = !el.checked;
      if (!await Modal.confirm({ title: (u.Status === 'Aktif' ? 'Nonaktifkan ' : 'Aktifkan ') + u.Nama + '?', msg: u.Status === 'Aktif' ? 'Pengguna langsung dikeluarkan dari semua perangkat dan tidak bisa login.' : 'Pengguna dapat login kembali.', ok: u.Status === 'Aktif' ? 'Nonaktifkan' : 'Aktifkan', danger: u.Status === 'Aktif' })) return;
      if (await aksi(null, 'user.toggle', { UserID: u.UserID })) App.segarkan('users'); },
    async reset(el) { const u = (Store.peek('users') || []).find(x => x.UserID === el.dataset.id);
      if (!await Modal.confirm({ title: 'Reset kata sandi ' + u.Nama + '?', msg: 'Sandi sementara baru akan dibuat, semua sesi pengguna dicabut, dan kunci akun dibuka.', ok: 'Reset sandi' })) return;
      const r = await aksi(el, 'user.resetPassword', { UserID: u.UserID }); if (r) { this.tampilSandi(u.Nama, u.Email, r.sandiAwal); App.segarkan('users'); } }
  }
};

// =====================================================================
// AUDIT TRAIL
// =====================================================================
const AKSI_AUDIT = ['LOGIN', 'LOGIN_GAGAL', 'LOGOUT', 'CREATE', 'UPDATE', 'APPROVE', 'REJECT', 'REVISE', 'DISBURSE', 'CANCEL', 'FUNDING', 'TRANSFER', 'RECONCILE', 'ADJUST', 'UPLOAD', 'VERIFY', 'DELETE', 'EXPORT', 'SETTING', 'ROLE_CHANGE', 'PERIODE_KUNCI', 'IMPORT', 'RESET_SANDI', 'GANTI_SANDI', 'ACTIVATE', 'DEACTIVATE', 'BLAST'];
Pages.audit = {
  f: { user: '', aksi: '', dari: '', sampai: '', q: '', hal: 1 }, buka: {},
  view(el) {
    const f = this.f;
    el.innerHTML = `<div class="ph"><div><h1>Audit Trail Sistem <span class="chip blue">${ic('lock', 'sm')} Log tidak dapat diubah</span></h1><p>Rekaman kronologis append-only seluruh aktivitas pengguna, perubahan data kas kecil, dan otorisasi sistem.</p></div><button class="btn primary" data-act="ekspor">${ic('dl')} Ekspor</button></div>
      <div class="grid g3" id="auKpi">${skel(3, 70)}</div>
      <div class="card"><form class="grid" style="grid-template-columns:repeat(4,minmax(0,1fr)) auto;align-items:end" data-submit="cari"><div class="fld"><label>Pengguna</label><select class="sel" name="user">${opsi((App.boot.users || []).map(u => [u.UserID, u.Nama]), f.user, 'Semua Pengguna')}</select></div>
        <div class="fld"><label>Jenis Aktivitas</label><select class="sel" name="aksi">${opsi(AKSI_AUDIT.map(a => [a, a]), f.aksi, 'Semua Aktivitas')}</select></div>
        <div class="fld"><label>Rentang Tanggal</label><div class="row nowrap"><input class="inp" type="date" name="dari" value="${f.dari}"><input class="inp" type="date" name="sampai" value="${f.sampai}"></div></div>
        <div class="fld"><label>Kata kunci</label><input class="inp" name="q" value="${esc(f.q)}" placeholder="ID, catatan…"></div><div class="row nowrap"><button class="btn primary">${ic('filter')}</button><button type="button" class="btn ghost" data-act="reset">Reset</button></div></form></div>
      <div class="card flush" id="auTbl">${skel(8, 26)}</div>`;
  },
  key() { return 'audit:' + JSON.stringify(this.f); },
  paint() {
    const k = this.key(), d = Store.get(k, 'audit.list', Object.assign({ per: 20 }, this.f), 15000);
    if (!d) { $('#auTbl').innerHTML = errBox(k) || skel(8, 26); return; }
    $('#auKpi').innerHTML = `<div class="card kpi up"><span class="kl">Total Log Tercatat</span><div class="kv">${angka(d.stat.total)}</div><div class="ks green">${ic('shieldC', 'sm')} Append-only, tanpa endpoint hapus</div></div>
      <div class="card kpi up"><span class="kl">Aktivitas Hari Ini</span><div class="kv">${angka(d.stat.hariIni)}</div><div class="ks">Dari ${angka(Math.min(d.stat.total, 5000))} log terbaru</div></div>
      <div class="card dark kpi up"><div class="kh"><span class="kl" style="color:#A9CDB8">Perubahan Sensitif</span><span class="ki d">${ic('shield')}</span></div><div class="kv">${angka(d.stat.sensitif)}</div><div class="ks" style="color:#4edea3">Approval, penyesuaian, pembatalan & pengaturan</div></div>`;
    const nPg = Math.max(1, Math.ceil(d.total / d.per)), hal = d.hal;
    $('#auTbl').innerHTML = `<div class="tbl-wrap"><table class="tbl"><thead><tr><th style="width:44px"></th><th>Waktu</th><th>Pengguna</th><th>Aktivitas</th><th>Entitas & ID</th><th>Catatan</th></tr></thead><tbody>
      ${d.rows.length ? d.rows.map(r => { const o = this.buka[r.AuditID]; return `<tr class="clk" data-act="buka" data-id="${esc(r.AuditID)}"><td><span class="icon-btn" style="width:30px;height:30px;background:var(--line-2)">${ic(o ? 'up' : 'down', 'sm')}</span></td><td style="white-space:nowrap"><b>${tgl(String(r.Waktu).slice(0, 10))}</b><span class="sub">${String(r.Waktu).slice(11, 19)} WIB</span></td><td><b>${esc(r.Nama)}</b><span class="sub">${esc(r.Role)}</span></td>
        <td>${badge(r.Aksi)}</td><td><span class="chip code">${esc(r.Entitas)} #${esc(r.EntitasID)}</span></td><td style="max-width:280px">${esc(r.Catatan)}</td></tr>${o ? `<tr><td colspan="6" style="background:#FAFCFA">${this.diff(r)}</td></tr>` : ''}`; }).join('') : `<tr><td colspan="6"><div class="empty">${ic('history')}Tidak ada log pada filter ini.</div></td></tr>`}</tbody></table></div>
      <div class="pager"><span class="muted">Menampilkan ${d.rows.length ? (hal - 1) * d.per + 1 : 0}–${(hal - 1) * d.per + d.rows.length} dari ${angka(d.total)} log aktivitas</span><div class="pg"><button data-act="hal" data-p="${hal - 1}" ${hal <= 1 ? 'disabled' : ''}>Sebelumnya</button>${pagesNum(hal, nPg).map(p => p === '…' ? '<span class="muted">…</span>' : `<button data-act="hal" data-p="${p}" class="${p === hal ? 'on' : ''}">${p}</button>`).join('')}<button data-act="hal" data-p="${hal + 1}" ${hal >= nPg ? 'disabled' : ''}>Berikutnya</button></div></div>`;
  },
  diff(r) {
    const p = s => { try { return s ? JSON.parse(s) : null; } catch (e) { return { nilai: s }; } };
    const a = p(r.Sebelum), b = p(r.Sesudah);
    if (!a && !b) return `<div class="small muted" style="padding:6px 8px">Tidak ada perubahan data terstruktur. Log ID: ${esc(r.AuditID)} · Sesi: ${esc(r.Sesi)}</div>`;
    const keys = [...new Set(Object.keys(a || {}).concat(Object.keys(b || {})))];
    const blok = (o, cls, judul) => `<div class="diff ${cls}"><div class="row between" style="margin-bottom:10px"><b class="row ${cls === 'a' ? 'red' : 'green'}">${ic(cls === 'a' ? 'ban' : 'plusC', 'sm')} ${judul}</b></div><div class="dr">${keys.map(k => `<span>${esc(k)}:</span><span ${cls === 'a' && o && b && String(o[k]) !== String(b[k]) ? 'style="text-decoration:line-through"' : ''}>${o && o[k] !== undefined ? esc(typeof o[k] === 'object' ? JSON.stringify(o[k]) : o[k]) : '—'}</span>`).join('')}</div></div>`;
    return `<div class="row between small muted" style="margin:4px 0 10px"><b class="row" style="color:var(--blue)">${ic('swap', 'sm')} PERBANDINGAN PERUBAHAN DATA (SIDE-BY-SIDE)</b><span>Log ID: ${esc(r.AuditID)}</span></div><div class="hist">${blok(a, 'a', 'Nilai Sebelum')}${blok(b, 'b', 'Nilai Sesudah')}</div>`;
  },
  acts: {
    cari(form) { Object.assign(this.f, formData(form), { hal: 1 }); this.paint(); },
    reset() { this.f = { user: '', aksi: '', dari: '', sampai: '', q: '', hal: 1 }; this.view($('#ct')); this.paint(); },
    hal(el) { if (el.disabled) return; this.f.hal = +el.dataset.p; this.paint(); window.scrollTo({ top: 0, behavior: 'smooth' }); },
    buka(el) { this.buka[el.dataset.id] = !this.buka[el.dataset.id]; this.paint(); },
    async ekspor(el) {
      el.disabled = true; let rows = [];
      for (let h = 1; h <= 10; h++) { const r = await API.call('audit.list', Object.assign({}, this.f, { per: 100, hal: h })); if (!r.success) break; rows = rows.concat(r.data.rows); if (rows.length >= r.data.total) break; }
      el.disabled = false;
      Ekspor.pilih({ judul: 'Audit Trail Sistem', jenis: 'audit', dari: this.f.dari, sampai: this.f.sampai, rows: rows.map(r => Object.assign({}, r, { Waktu: String(r.Waktu).replace('T', ' ') })),
        kolom: [{ k: 'Waktu', l: 'Waktu' }, { k: 'Nama', l: 'Pengguna' }, { k: 'Role', l: 'Role' }, { k: 'Aksi', l: 'Aktivitas' }, { k: 'Entitas', l: 'Entitas' }, { k: 'EntitasID', l: 'ID' }, { k: 'Sebelum', l: 'Sebelum' }, { k: 'Sesudah', l: 'Sesudah' }, { k: 'Catatan', l: 'Catatan' }] });
    }
  }
};

// =====================================================================
// PENGATURAN
// =====================================================================
const SEKSI_SET = [['umum', 'Umum', 'sliders'], ['limit', 'Limit & Approval', 'shieldC'], ['bukti', 'Bukti Transaksi', 'receipt'], ['saldo', 'Saldo', 'wallet'], ['periode', 'Periode Kas', 'cal'], ['notif', 'Notifikasi', 'bell'], ['keamanan', 'Keamanan', 'shield'], ['migrasi', 'Migrasi Data', 'db']];
const RANTAI_OPSI = [['kepala_sekolah', 'Kepala Sekolah'], ['kepala_sekolah,bendahara_yayasan', 'Kepala Sekolah → Bendahara Yayasan'], ['bendahara_yayasan', 'Bendahara Yayasan'], ['kepala_sekolah,bendahara_yayasan,superadmin', 'Kepala Sekolah → Bendahara Yayasan → Super Admin'], ['superadmin', 'Super Admin']];
const rantaiDari = v => { try { return JSON.parse(v).join(','); } catch (e) { return ''; } };
Pages.pengaturan = {
  sek: 'limit', draft: null, asli: null,
  view(el) {
    el.innerHTML = `<div class="ph"><div><div class="ey">Konfigurasi Sistem</div><h1>Pengaturan Aplikasi</h1><p>Kelola kebijakan limit persetujuan, batas saldo kas kecil, dan siklus periode akuntansi.</p></div><span class="chip green"><span class="dot g"></span> Sinkronisasi Otomatis Aktif</span></div>
      <div class="grid g-37" style="grid-template-columns:minmax(220px,.32fr) minmax(0,1fr);align-items:start"><div class="card tight" style="position:sticky;top:80px"><div class="small b muted" style="letter-spacing:.08em;padding:6px 12px">KATEGORI PENGATURAN</div><div class="set-nav" id="stNav"></div></div><div class="stack" style="gap:16px" id="stIsi">${skel(8, 24)}</div></div><div id="stBar"></div>`;
  },
  paint() {
    const d = Store.get('setting', 'setting.get', {}, 60000);
    $('#stNav').innerHTML = SEKSI_SET.map(s => `<button class="${this.sek === s[0] ? 'on' : ''}" data-act="sek" data-v="${s[0]}">${ic(s[2])} ${s[1]}</button>`).join('');
    if (!d) { $('#stIsi').innerHTML = errBox('setting') || skel(8, 24); return; }
    if (!this.draft || JSON.stringify(this.asli) !== JSON.stringify(d) && !this.kotor()) { this.asli = d; this.draft = JSON.parse(JSON.stringify(d)); }
    const sig = this.sek + (this.sek === 'periode' ? ':' + !!Store.peek('periode') : '');
    if ($('#stIsi').dataset.sek !== sig || !$('#stIsi').dataset.ok) { $('#stIsi').innerHTML = this['s_' + this.sek](this.draft); $('#stIsi').dataset.sek = sig; $('#stIsi').dataset.ok = '1'; if (this['a_' + this.sek]) this['a_' + this.sek](); }
    this.bar();
  },
  kotor() { if (!this.draft) return false; return Object.keys(this.asli).some(k => k[0] !== '_' && String(this.asli[k]) !== String(this.draft[k])); },
  bar() { $('#stBar').innerHTML = this.kotor() ? `<div class="savebar"><span class="dot a"></span><b>Ada perubahan belum disimpan</b><span class="muted" style="color:#A9CDB8">Pastikan matriks limit dan batas saldo sudah sesuai kebijakan.</span><span style="margin-left:auto" class="row"><button class="btn ghost" data-act="batal">Batal</button><button class="btn primary" data-act="simpan">${ic('save')} Simpan Perubahan</button></span></div>` : ''; },
  tog(k, label, sub) { return `<div class="row between nowrap" style="padding:12px 0;border-bottom:1px solid var(--line-2)"><div><b>${label}</b>${sub ? `<div class="small muted">${sub}</div>` : ''}</div><label class="switch"><input type="checkbox" data-chg="set" data-k="${k}" ${this.draft[k] === 'ya' ? 'checked' : ''}><span></span></label></div>`; },
  inp(k, label, tipe, hint) { const v = this.draft[k]; return `<div class="fld"><label>${label}</label>${tipe === 'rp' ? `<div class="rp-inp"><span>Rp</span><input class="inp" data-rp inputmode="numeric" data-inp="set" data-k="${k}" value="${Number(v) ? angka(v) : v}"></div>` : `<input class="inp" type="${tipe || 'text'}" data-inp="set" data-k="${k}" value="${esc(v)}">`}${hint ? `<span class="hint">${hint}</span>` : ''}</div>`; },
  s_umum(d) { return `<div class="card"><div class="card-h"><div><h3>Identitas & Umum</h3><p>Ditampilkan pada kop laporan dan notifikasi.</p></div></div><div class="form-grid">${this.inp('NAMA_ORG', 'Nama organisasi / lembaga')}${this.inp('ALAMAT_ORG', 'Alamat')}${this.inp('APP_URL', 'Alamat situs aplikasi', 'url', 'Dipakai sebagai tautan di pesan WhatsApp/email.')}${this.inp('SESI_JAM', 'Lama sesi login (jam)', 'number', '1–24 jam. Pengguna otomatis keluar setelahnya.')}</div></div>`; },
  s_limit(d) {
    let L = []; try { L = JSON.parse(d.LIMITS); } catch (e) { }
    this.L = L;
    return `<div class="card"><div class="row between" style="margin-bottom:18px"><div><h3 class="row" style="font-size:18px">Matriks Limit & Persetujuan <span class="badge st-approved">Aktif</span></h3><p class="muted" style="margin:4px 0 0">Rantai persetujuan pengajuan dari Bendahara Sekolah berdasarkan rentang nominal. Bawaan: semua nominal disetujui Kepala Sekolah.</p></div><button class="btn soft" data-act="tambahRentang">${ic('plus')} Tambah Rentang</button></div>
      <div class="lim-row" style="background:#EAF5EE;border:0;font-size:12px;font-weight:600;letter-spacing:.06em;color:var(--ink-2)"><span>TINGKAT</span><span>NOMINAL MINIMUM (RP)</span><span>NOMINAL MAKSIMUM (RP)</span><span>PEJABAT PENYETUJU</span><span>AKSI</span></div>
      <div class="stack" style="gap:8px;margin-top:8px" id="limRows">${L.map((t, i) => `<div class="lim-row"><span class="lim-n">${i + 1}</span><div class="rp-inp"><span>Rp</span><input class="inp" data-rp data-inp="lim" data-i="${i}" data-f="min" value="${angka(t.min)}"></div>
        <div class="rp-inp"><span>Rp</span><input class="inp" data-rp data-inp="lim" data-i="${i}" data-f="max" value="${t.max ? angka(t.max) : ''}" placeholder="Tanpa Batas Atas"></div>
        <select class="sel" data-chg="lim" data-i="${i}" data-f="rantai">${opsi(RANTAI_OPSI.concat(RANTAI_OPSI.some(o => o[0] === t.rantai.join(',')) ? [] : [[t.rantai.join(','), t.rantai.join(' → ')]]), t.rantai.join(','))}</select>
        <button class="icon-btn" data-act="hapusRentang" data-i="${i}" aria-label="Hapus tingkat">${ic('trash')}</button></div>`).join('')}</div>
      <div class="form-grid" style="margin-top:18px">${this.inp('LIMIT_TRX_LANGSUNG', 'Bendahara Sekolah: pengeluaran langsung tanpa pengajuan maksimal', 'rp', 'Di atas nilai ini wajib lewat Pengajuan & persetujuan Kepala Sekolah. 0 = semua wajib pengajuan.')}
        <div class="fld"><label>Rantai persetujuan pengisian dana</label><select class="sel" data-chg="setRantai" data-k="PENGISIAN_RANTAI">${opsi(RANTAI_OPSI, rantaiDari(d.PENGISIAN_RANTAI))}</select></div>
        <div class="fld"><label>Rantai persetujuan rekonsiliasi</label><select class="sel" data-chg="setRantai" data-k="REKON_RANTAI">${opsi(RANTAI_OPSI, rantaiDari(d.REKON_RANTAI))}</select></div></div>
      ${this.tog('REVISI_AKTIF', 'Izinkan "Minta Revisi"', 'Kepala Sekolah dapat mengembalikan pengajuan untuk diperbaiki bendahara sekolah.')}${this.tog('ADMIN_BOLEH_APPROVE', 'Super Admin boleh menyetujui semua tahap', 'Nonaktifkan untuk pemisahan tugas yang ketat.')}</div>
      <div class="grid g2">${this.kartuMin(d)}${this.kartuPeriode(d)}</div>`;
  },
  kartuMin(d) { const s = App.kasList(true).reduce((t, k) => t + (k.Saldo || 0), 0), min = Number(d.MIN_SALDO_DEFAULT) || 0;
    return `<div class="card"><div class="row between"><span class="ki">${ic('piggy')}</span><span class="badge st-pending">Peringatan Otomatis</span></div><h3 style="margin:14px 0 6px;font-size:17px">Batas Minimum Saldo Kas</h3><p class="muted" style="margin:0 0 14px">Sistem mengirim notifikasi pengisian ulang dana (top-up) apabila saldo kas menyentuh batas minimum masing-masing kas.</p>
      ${this.inp('MIN_SALDO_DEFAULT', 'Nominal minimum saldo (bawaan kas baru)', 'rp')}<div class="row between small" style="margin-top:10px"><span>Saldo saat ini: <b>${rp(s)}</b></span><span class="${s >= min ? 'green' : 'red'} b">${s >= min ? 'Aman' : 'Di bawah batas'}</span></div></div>`; },
  kartuPeriode(d) { return `<div class="card"><div class="row between"><span class="ki" style="background:var(--navy);color:#fff">${ic('lock')}</span><label class="switch"><input type="checkbox" data-chg="set" data-k="PERIODE_AUTO" ${d.PERIODE_AUTO === 'ya' ? 'checked' : ''}><span></span></label></div><h3 style="margin:14px 0 6px;font-size:17px">Tutup & Kunci Periode Kas</h3><p class="muted" style="margin:0 0 14px">Mencegah perubahan atau penambahan transaksi baru setelah tanggal tutup buku bulanan.</p>
      <div class="row between" style="background:#F3F8F4;border-radius:10px;padding:12px 14px"><div><b>Kunci s/d</b><div class="small muted">${d.PERIODE_KUNCI_SAMPAI ? tgl(d.PERIODE_KUNCI_SAMPAI) : 'Belum ada periode terkunci'}</div></div>${badge(d.PERIODE_KUNCI_SAMPAI ? 'Disetujui' : 'Draft').replace('Disetujui', 'Terkunci').replace('Draft', 'Terbuka')}</div>
      <div class="row between" style="margin-top:12px"><span class="small muted">Kunci otomatis bulan lalu setiap tanggal:</span><select class="sel" style="width:auto" data-chg="set" data-k="PERIODE_AUTO_TGL">${opsi(Array.from({ length: 28 }, (_, i) => [String(i + 1), 'Tanggal ' + (i + 1)]), d.PERIODE_AUTO_TGL)}</select></div></div>`; },
  s_bukti(d) { return `<div class="card"><div class="card-h"><div><h3>Bukti Transaksi</h3><p>Format JPG, PNG, PDF. Isi file divalidasi (bukan hanya ekstensi) dan disimpan privat di Google Drive.</p></div></div>${this.tog('BUKTI_WAJIB', 'Wajib lampiran bukti untuk pengeluaran', 'Berlaku untuk input transaksi, pembayaran pengajuan, dan penerimaan dana.')}
      <div class="form-grid" style="margin-top:14px">${this.inp('BUKTI_MIN_NOMINAL', 'Bukti wajib mulai nominal', 'rp', '0 = semua nominal.')}${this.inp('BUKTI_MAX_MB', 'Ukuran file maksimum (MB)', 'number', 'Gambar besar dikompres otomatis di perangkat sebelum diunggah.')}</div></div>`; },
  s_saldo(d) { return `<div class="grid g2">${this.kartuMin(d)}<div class="card"><h3 style="font-size:17px;margin-bottom:12px">Batas per Kas</h3><div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Kas</th><th class="r">Saldo</th><th class="r">Min</th><th class="r">Max</th></tr></thead><tbody>${App.kasList().map(k => `<tr><td><b>${esc(k.Kode)}</b><span class="sub">${esc(k.Nama)}</span></td><td class="rp ${k.Saldo < k.BatasMin ? 'red' : ''}">${rp(k.Saldo)}</td><td class="rp">${rp(k.BatasMin)}</td><td class="rp">${rp(k.BatasMax)}</td></tr>`).join('')}</tbody></table></div><button class="link small" style="margin-top:10px" data-act="go" data-href="#/kas">Ubah di Manajemen Kas ${ic('aRight', 'sm')}</button></div></div>`; },
  s_periode(d) { const p = Store.get('periode', 'periode.list', {}, 30000);
    return `${this.kartuPeriode(d)}<div class="card"><div class="card-h"><div><h3>Kunci Periode Manual</h3><p>Transaksi bertanggal sampai dengan tanggal kunci tidak dapat dibuat, diubah, atau dibatalkan (BR-14).</p></div></div>
      <div class="row"><input type="date" class="inp" style="width:auto" id="pkTgl" value="${esc(d.PERIODE_KUNCI_SAMPAI || geserHari(hariIni().slice(0, 7) + '-01', -1))}" max="${hariIni()}"><button class="btn dark" data-act="kunci">${ic('lock')} Kunci s/d tanggal ini</button>${d.PERIODE_KUNCI_SAMPAI ? `<button class="btn outline" data-act="bukaKunci">${ic('undo')} Buka kunci</button>` : ''}</div>
      <h4 style="margin:20px 0 8px">Riwayat</h4>${!p ? skel(3) : `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Waktu</th><th>Aksi</th><th>Sampai</th><th>Oleh</th><th>Catatan</th></tr></thead><tbody>${p.riwayat.map(r => `<tr><td>${tglJam(r.Waktu)}</td><td>${esc(r.Aksi)}</td><td>${esc(r.Sampai)}</td><td>${esc(r.Oleh)}</td><td>${esc(r.Catatan)}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">Belum ada.</td></tr>'}</tbody></table></div>`}</div>`; },
  s_notif(d) {
    const r = d._rahasia.FONNTE_TOKEN, M = d._matriks;
    return `<div class="card"><div class="card-h"><div><h3>Saluran Notifikasi</h3><p>Notifikasi dalam aplikasi selalu aktif. WhatsApp & email dikirim lewat antrean di latar (tidak memperlambat aplikasi).</p></div></div>
      ${this.tog('NOTIF_WA_AKTIF', 'WhatsApp (Fonnte)', 'Pastikan nomor WA pengguna terisi di profil/pengguna.')}${this.tog('NOTIF_EMAIL_AKTIF', 'Email', 'Dikirim dari akun Google pemilik aplikasi (kuota harian Gmail berlaku).')}
      <div class="fld" style="margin-top:16px"><label>Token Fonnte <small>(disimpan di Script Properties, tidak pernah dikirim ke browser)</small></label><div class="row nowrap"><input class="inp" type="password" id="tkFon" autocomplete="off" placeholder="${r.ada ? esc(r.samar) + ' (tersimpan)' : 'Tempel token dari dashboard Fonnte'}"><button class="btn primary" data-act="simpanToken">Simpan</button>${r.ada ? `<button class="btn ghost" data-act="hapusToken">Hapus</button>` : ''}</div></div>
      <div class="row" style="margin-top:14px"><input class="inp" style="max-width:220px" id="tesWa" placeholder="08xxxxxxxxxx" inputmode="tel"><button class="btn outline" data-act="tesWa">${ic('send')} Kirim tes</button><button class="btn ghost" data-act="statusWa">${ic('refresh')} Cek perangkat</button><span id="waStat" class="small muted"></span></div></div>
      <div class="card"><div class="card-h"><div><h3>Matriks Kejadian</h3><p>Pilih kejadian yang dikirim lewat WhatsApp dan/atau email.</p></div></div><div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Kejadian</th><th class="c">WhatsApp</th><th class="c">Email</th></tr></thead><tbody>
        ${d._events.map(e => `<tr><td>${esc(e.label)}</td>${['wa', 'email'].map(c => `<td class="c"><label class="switch"><input type="checkbox" data-chg="mtx" data-e="${e.kode}" data-c="${c}" ${(M[e.kode] || {})[c] ? 'checked' : ''}><span></span></label></td>`).join('')}</tr>`).join('')}</tbody></table></div></div>
      <div class="card"><div class="card-h"><div><h3>Antrean & Blast WhatsApp</h3><p>Diproses ±25 pesan/menit dengan jeda acak untuk melindungi nomor.</p></div><div class="row"><button class="btn ghost sm" data-act="antrean">${ic('refresh', 'sm')} Lihat antrean</button><button class="btn ghost sm" data-act="proses">${ic('send', 'sm')} Proses sekarang</button><button class="btn soft sm" data-act="crm">${ic('users', 'sm')} Kontak & Blast</button></div></div><div id="waQ" class="small muted">Trigger aktif: ${esc((d._trigger || []).join(', ') || 'belum ada — jalankan setupAppEnvironment()')}</div></div>`;
  },
  s_keamanan(d) { return `<div class="card"><div class="card-h"><div><h3>Keamanan Akun & Sesi</h3></div></div><div class="stack">
      <div class="note">${ic('shieldC', 'sm')}<span>Kata sandi disimpan sebagai <b>hash + salt</b> (HMAC-SHA256 iteratif). Token sesi ditandatangani HMAC dan berlaku ${esc(d.SESI_JAM)} jam. Akun terkunci 15 menit setelah 5 kali gagal login.</span></div>
      <div class="note">${ic('key', 'sm')}<span>Rahasia (secret sesi, token Fonnte, ID spreadsheet) hanya ada di <b>Script Properties</b> proyek Apps Script — tidak di kode frontend, spreadsheet, atau log.</span></div>
      <div class="note">${ic('refresh', 'sm')}<span>Untuk mengeluarkan semua pengguna sekaligus, jalankan fungsi <code>rotasiSecretSesi</code> dari editor Apps Script. Bila sandi Super Admin hilang, jalankan <code>resetSandiAdmin</code>.</span></div>
      <div class="row"><button class="btn outline" data-act="sandiSaya">${ic('key')} Ganti kata sandi saya</button></div></div></div>
      <div class="card"><div class="card-h"><h3>Trigger latar belakang</h3></div><div class="row">${['prosesAntrianNotif', 'jagaHangat', 'tugasHarian'].map(t => `<span class="badge ${(d._trigger || []).includes(t) ? 'st-approved' : 'st-rejected'}">${t}</span>`).join('')}</div><p class="small muted">Antrean notifikasi (1 menit), jaga-hangat cache (10 menit), dan tugas harian (kunci periode otomatis, bersih file sementara). Dipasang otomatis oleh <code>setupAppEnvironment()</code>.</p></div>`; },
  s_migrasi() { return `<div class="card"><div class="card-h"><div><h3>Migrasi / Import Data</h3><p>Spreadsheet sumber hanya <b>dibaca</b>. Jalankan <b>Pindai</b> dulu (tanpa menulis), lalu <b>Jalankan Import</b>. Aman diulang — data yang sama tidak menjadi ganda.</p></div></div>
      <form class="form-grid" id="fImp"><div class="fld full"><label>Mode</label><div class="seg" id="impMode"><button type="button" class="on" data-v="bukukas">Buku kas Excel/Sheets manual</button><button type="button" data-v="app">Database versi lama aplikasi ini</button></div><input type="hidden" name="mode" value="bukukas"></div>
      <div class="fld full"><label>URL atau ID Google Spreadsheet sumber</label><input class="inp" name="sumber" placeholder="https://docs.google.com/spreadsheets/d/…"><span class="hint">Harus dapat dibuka oleh akun Google pemilik aplikasi. File Excel: unggah ke Drive lalu "Simpan sebagai Google Spreadsheet".</span></div>
      <div class="fld imp-bk"><label>Kas tujuan</label><select class="sel" name="KasID">${optKas(App.kasPilih())}</select></div><div class="fld imp-bk"><label>Nama sheet <small>(kosong = sheet pertama)</small></label><input class="inp" name="sheet" placeholder="Buku Kas"></div>
      <div class="fld full imp-bk"><span class="hint">Kolom yang dikenali: <b>Tanggal</b> (dd/mm/yyyy atau yyyy-mm-dd), <b>Keterangan</b>, <b>Kategori</b>, <b>Masuk</b>, <b>Keluar</b>, Penerima, No Bukti. Baris "Saldo awal" dicatat sebagai transaksi pembukaan.</span></div>
      <div class="fld full imp-app hide"><label>Sheet yang diimpor</label><div class="row">${['Units', 'Kategori', 'Users', 'Kas', 'Pengajuan', 'PengajuanItem', 'Approval', 'Transaksi', 'Pengisian', 'Rekonsiliasi', 'Lampiran', 'Periode'].map(s => `<label class="chip"><input type="checkbox" class="chk" name="sh_${s}" checked> ${s}</label>`).join('')}</div><label class="row small" style="margin-top:8px"><input type="checkbox" class="chk" name="timpa"> Timpa data yang sudah ada (default: hanya status yang diperbarui)</label></div></form>
      <div class="row" style="margin-top:16px"><button class="btn outline" data-act="impor" data-dry="1">${ic('search')} Pindai (Dry-run)</button><button class="btn primary" data-act="impor" data-dry="0">${ic('db')} Jalankan Import</button></div><div id="impHasil" style="margin-top:16px"></div></div>`; },
  a_migrasi() { $('#impMode').onclick = e => { const b = e.target.closest('button'); if (!b) return; $$('#impMode button').forEach(x => x.classList.toggle('on', x === b)); $('#fImp [name=mode]').value = b.dataset.v; $$('.imp-bk').forEach(x => x.classList.toggle('hide', b.dataset.v !== 'bukukas')); $$('.imp-app').forEach(x => x.classList.toggle('hide', b.dataset.v !== 'app')); }; },
  ulang() { $('#stIsi').dataset.ok = ''; this.paint(); },
  acts: {
    sek(el) { this.sek = el.dataset.v; this.ulang(); },
    setRantai(el) { this.draft[el.dataset.k] = JSON.stringify(el.value.split(',')); this.bar(); },
    set(el) { this.draft[el.dataset.k] = el.type === 'checkbox' ? (el.checked ? 'ya' : 'tidak') : el.dataset.rp !== undefined ? String(parseRp(el.value)) : el.value; this.bar(); },
    lim(el) { const t = this.L[+el.dataset.i]; if (el.dataset.f === 'rantai') t.rantai = el.value.split(','); else t[el.dataset.f] = parseRp(el.value); this.draft.LIMITS = JSON.stringify(this.L); this.bar(); },
    tambahRentang() { const last = this.L[this.L.length - 1] || { max: 0 }; this.L.push({ min: (last.max || last.min || 0) + 1, max: 0, rantai: ['kepala_sekolah', 'bendahara_yayasan'] }); this.draft.LIMITS = JSON.stringify(this.L); this.ulang(); },
    hapusRentang(el) { if (this.L.length <= 1) return toast('Minimal satu tingkat.', 'warn'); this.L.splice(+el.dataset.i, 1); this.draft.LIMITS = JSON.stringify(this.L); this.ulang(); },
    mtx(el) { const M = this.draft._matriks; M[el.dataset.e] = M[el.dataset.e] || {}; M[el.dataset.e][el.dataset.c] = el.checked; this.draft.NOTIF_MATRIKS = JSON.stringify(M); this.bar(); },
    batal() { this.draft = JSON.parse(JSON.stringify(this.asli)); this.ulang(); },
    async simpan(el) { const s = {}; Object.keys(this.draft).forEach(k => { if (k[0] !== '_' && String(this.draft[k]) !== String(this.asli[k])) s[k] = this.draft[k]; });
      if (await aksi(el, 'setting.save', { settings: s })) { this.draft = null; Store.stale('setting'); App.muatBoot(); $('#stIsi').dataset.ok = ''; } },
    async kunci(el) { const v = $('#pkTgl').value; if (!v) return; if (!await Modal.confirm({ title: 'Kunci periode s/d ' + tgl(v) + '?', msg: 'Transaksi bertanggal sampai dengan tanggal ini tidak dapat diubah tanpa membuka kunci.', ok: 'Kunci periode' })) return;
      if (await aksi(el, 'periode.lock', { sampai: v, catatan: 'Tutup buku' })) { this.draft = null; Store.stale('setting', 'periode'); App.muatBoot(); $('#stIsi').dataset.ok = ''; } },
    async bukaKunci(el) { const al = await Modal.confirm({ title: 'Buka kunci periode?', msg: 'Membuka periode memungkinkan perubahan transaksi lama. Tindakan dicatat di audit.', input: 'Alasan membuka periode', min: 5, ok: 'Buka kunci', danger: true });
      if (al && await aksi(el, 'periode.lock', { sampai: '', catatan: al })) { this.draft = null; Store.stale('setting', 'periode'); App.muatBoot(); $('#stIsi').dataset.ok = ''; } },
    async simpanToken(el) { const v = $('#tkFon').value.trim(); if (!v) return toast('Tempel token terlebih dahulu.', 'warn'); if (await aksi(el, 'rahasia.simpan', { kunci: 'FONNTE_TOKEN', nilai: v })) { $('#tkFon').value = ''; this.draft = null; Store.stale('setting'); $('#stIsi').dataset.ok = ''; } },
    async hapusToken(el) { if (await Modal.confirm({ title: 'Hapus token Fonnte?', msg: 'Notifikasi WhatsApp berhenti terkirim.', danger: true, ok: 'Hapus' }) && await aksi(el, 'rahasia.simpan', { kunci: 'FONNTE_TOKEN', nilai: '__HAPUS__' })) { this.draft = null; Store.stale('setting'); $('#stIsi').dataset.ok = ''; } },
    async tesWa(el) { await aksi(el, 'wa.test', { nomor: $('#tesWa').value }); },
    async statusWa(el) { el.disabled = true; const r = await API.call('wa.status', {}); el.disabled = false; $('#waStat').textContent = r.success ? (r.data.ada ? 'Perangkat: ' + ((r.data.device || {}).status || '?') + ' · kuota ' + ((r.data.device || {}).kuota || '-') : 'Token belum diisi') : r.message; },
    async antrean() { const r = await API.call('wa.queue', {}); if (!r.success) return toast(r.message, 'err');
      $('#waQ').innerHTML = `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Waktu</th><th>Kanal</th><th>Tujuan</th><th>Kejadian</th><th>Status</th><th>Respon</th></tr></thead><tbody>${r.data.rows.map(x => `<tr><td>${tglJam(x.DibuatPada)}</td><td>${esc(x.Kanal)}</td><td>${esc(x.NamaPenerima)}</td><td>${esc(x.Event)}</td><td>${badge(x.Status)}</td><td class="small">${esc(x.Respon)}</td></tr>`).join('') || '<tr><td colspan="6">Antrean kosong.</td></tr>'}</tbody></table></div>`; },
    async proses(el) { await aksi(el, 'wa.process', {}); this.acts.antrean.call(this); },
    sandiSaya() { Global.gantiSandi(); },
    crm() { this.bukaCrm(); },
    async impor(el) {
      const d = formData($('#fImp')), dry = el.dataset.dry === '1';
      const sheets = Object.keys(d).filter(k => k.indexOf('sh_') === 0 && d[k]).map(k => k.slice(3));
      if (!d.sumber) return toast('Tempel URL/ID spreadsheet sumber.', 'warn');
      if (!dry && !await Modal.confirm({ title: 'Jalankan import?', msg: 'Data akan ditulis ke database aplikasi. Disarankan sudah menjalankan Pindai.', ok: 'Jalankan Import' })) return;
      const r = await aksi(el, 'import.run', { mode: d.mode, sumber: d.sumber, KasID: d.KasID, sheet: d.sheet, sheets, timpa: d.timpa, dryRun: dry }, { busy: dry ? 'Memindai…' : 'Mengimpor…' });
      if (!r) return;
      $('#impHasil').innerHTML = `<div class="banner ${dry ? 'info' : 'ok'}">${ic(dry ? 'search' : 'checkC')}<span>${dry ? 'Hasil pindai (belum ada yang ditulis)' : 'Import selesai'} dari <b>${esc(r.sumber.nama)}</b></span></div>
        <div class="tbl-wrap" style="margin-top:10px"><table class="tbl compact"><thead><tr><th>Data</th><th class="r">Di sumber</th><th class="r">Ditambah</th><th class="r">Diperbarui</th><th class="r">Dilewati</th></tr></thead><tbody>${Object.entries(r.laporan).map(([k, v]) => `<tr><td>${esc(k)}${v.catatan ? ' <span class="small muted">(' + esc(v.catatan) + ')</span>' : ''}</td><td class="num">${v.sumber}</td><td class="num green b">${v.ditambah}</td><td class="num">${v.diperbarui}</td><td class="num muted">${v.dilewati}</td></tr>`).join('')}</tbody></table></div>
        ${r.peringatan.length ? `<div class="banner warn" style="margin-top:10px;display:block">${r.peringatan.map(esc).join('<br>')}</div>` : ''}`;
      if (!dry) App.segarkan('trx:', 'pengajuan', 'kategori', 'units', 'users');
    }
  },
  async bukaCrm() {
    const m = Modal.open({ title: 'Kontak & Blast WhatsApp', size: 'xl', body: skel(6, 24) });
    const muat = async () => {
      const [k, b] = await Promise.all([API.call('crm.list', {}), API.call('blast.list', {})]);
      if (!k.success) { $('.mb', m.el).innerHTML = esc(k.message); return; }
      const seg = [...new Set(k.data.map(x => x.Segmen).concat(k.data.flatMap(x => String(x.Tag || '').split(',').map(s => s.trim()))).filter(Boolean))];
      $('.mb', m.el).innerHTML = `<div class="row between" style="margin-bottom:12px"><span class="muted">${k.data.length} kontak · ${k.data.filter(x => /^0?8\d{7,}/.test(x.NoWA) && x.OptOut !== 'ya').length} dapat dihubungi</span><button class="btn soft sm" id="crSync">${ic('refresh', 'sm')} Sinkron dari Pengguna</button></div>
        <div class="tbl-wrap" style="max-height:280px;overflow:auto"><table class="tbl compact"><thead><tr><th>Nama</th><th>No. WA</th><th>Segmen</th><th>Tag</th><th class="c">Opt-out</th><th class="r">Pesan</th></tr></thead><tbody>${k.data.map(x => `<tr><td>${esc(x.Nama)}</td><td>${esc(x.NoWA || '-')}</td><td>${esc(x.Segmen)}</td><td><input class="inp" style="height:30px" value="${esc(x.Tag)}" data-tag="${esc(x.KontakID)}"></td><td class="c"><input type="checkbox" class="chk" data-opt="${esc(x.KontakID)}" ${x.OptOut === 'ya' ? 'checked' : ''}></td><td class="num">${x.JumlahPesan}</td></tr>`).join('') || '<tr><td colspan="6">Belum ada kontak — klik Sinkron.</td></tr>'}</tbody></table></div>
        <h4 style="margin:18px 0 8px">Blast baru</h4><div class="form-grid"><div class="fld"><label>Judul</label><input class="inp" id="blJ" placeholder="Pengingat pelaporan bukti"></div><div class="fld"><label>Sasaran</label><select class="sel" id="blS">${opsi([['Semua', 'Semua kontak']].concat(seg.map(s => [s, s])), 'Semua')}</select></div>
        <div class="fld full"><label>Pesan <small>({nama} dan {org} diganti otomatis)</small></label><textarea class="ta" id="blP" placeholder="Halo {nama}, mohon segera unggah bukti transaksi bulan ini. — {org}"></textarea></div></div><button class="btn primary" id="blGo" style="margin-top:10px">${ic('send')} Jadwalkan Blast</button>
        ${b.success && b.data.length ? `<h4 style="margin:18px 0 8px">Riwayat blast</h4><table class="tbl compact"><tbody>${b.data.map(x => `<tr><td>${tglJam(x.Tanggal)}</td><td>${esc(x.Judul)}</td><td>${esc(x.Sasaran)}</td><td class="num">${x.Terkirim}/${x.Total}</td><td>${badge(x.Status)}</td></tr>`).join('')}</tbody></table>` : ''}`;
      m.$('#crSync').onclick = async e => { if (await aksi(e.currentTarget, 'crm.sync', {})) muat(); };
      $$('[data-tag],[data-opt]', m.el).forEach(inp => inp.onchange = () => { const id = inp.dataset.tag || inp.dataset.opt; aksi(null, 'crm.save', { KontakID: id, Tag: m.$('[data-tag="' + id + '"]').value, OptOut: m.$('[data-opt="' + id + '"]').checked }, { toast: false }); });
      m.$('#blGo').onclick = async e => { if (!await Modal.confirm({ title: 'Kirim blast?', msg: 'Pesan dijadwalkan ke semua kontak sasaran yang tidak opt-out.', ok: 'Jadwalkan' })) return; if (await aksi(e.currentTarget, 'blast.create', { judul: m.$('#blJ').value, pesan: m.$('#blP').value, sasaran: m.$('#blS').value })) muat(); };
    };
    muat();
  }
};

// ================= Buku Keuangan: Buku Kas · Buku Bank · Rekapitulasi =================
const BUKU_TAB = [['bukukas', 'Buku Kas', 'cash', 'Penerimaan & pengeluaran uang tunai'], ['bukubank', 'Buku Bank', 'bank', 'Transaksi melalui rekening bank'], ['rekap', 'Rekapitulasi', 'layers', 'Gabungan kas & bank']];
Pages.buku = {
  f: null,
  view(el, q) {
    const awal = window.__DEMO_AWAL || hariIni().slice(0, 7) + '-01';
    if (!this.f) this.f = { jenis: 'bukukas', dari: awal, sampai: hariIni(), UnitID: '', KasID: '' };
    if (q.tab && BUKU_TAB.some(t => t[0] === q.tab)) this.f.jenis = q.tab;
    const f = this.f, bulan = [];
    for (let i = 0; i < 12; i++) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); bulan.push([d.toISOString().slice(0, 7), BLN_P[d.getMonth()] + ' ' + d.getFullYear()]); }
    const tab = BUKU_TAB.find(t => t[0] === f.jenis);
    el.innerHTML = `<div class="ph"><div><div class="ey">Pembukuan <span>• ${App.sekolah() ? esc(App.sekolahSaya()) : 'Semua sekolah'}</span></div><h1>Buku Keuangan</h1><p>${esc(tab[3])}.</p></div>
      <div class="row">${App.keuangan() && f.jenis !== 'rekap' && this.bisaPindah() ? `<button class="btn ghost" data-act="pindah">${ic('swap')} Setor / Tarik Bank</button>` : ''}
        <button class="exp-btn x" data-act="ekspor" data-fmt="xlsx">${ic('sheet', 'sm')} Excel</button><button class="exp-btn p" data-act="ekspor" data-fmt="pdf">${ic('pdf', 'sm')} PDF</button></div></div>
      <div class="tabs" id="bkTabs" style="margin-bottom:16px">${BUKU_TAB.map(t => `<button class="tab ${f.jenis === t[0] ? 'on' : ''}" data-act="tab" data-v="${t[0]}">${ic(t[2], 'sm')} ${t[1]}</button>`).join('')}</div>
      <form class="card bk-filter" id="fBk" data-submit="terapkan">
        <div class="fld"><label>Bulan</label><select class="sel" data-chg="bulan">${opsi(bulan, f.dari.slice(0, 7) === f.sampai.slice(0, 7) && f.dari.slice(8) === '01' ? f.dari.slice(0, 7) : '', '— Rentang bebas —')}</select></div>
        <div class="fld"><label>Dari</label><input class="inp" type="date" name="dari" value="${f.dari}"></div>
        <div class="fld"><label>Sampai</label><input class="inp" type="date" name="sampai" value="${f.sampai}"></div>
        ${App.yayasan() ? `<div class="fld"><label>Sekolah</label><select class="sel" name="UnitID">${optUnit(f.UnitID, 'Semua Sekolah')}</select></div>` : ''}
        ${f.jenis !== 'rekap' ? `<div class="fld"><label>${f.jenis === 'bukubank' ? 'Rekening' : 'Kas'}</label><select class="sel" name="KasID">${opsi([['', f.jenis === 'bukubank' ? 'Semua rekening' : 'Semua kas tunai']].concat(this.daftarKas().map(k => [k.KasID, k.Kode + ' — ' + k.Nama])), f.KasID)}</select></div>` : ''}
        <div class="fld" style="align-self:end"><button class="btn primary" style="height:44px">${ic('filter')} Tampilkan</button></div></form>
      <div id="bkIsi" style="margin-top:16px">${skel(6, 24)}</div>`;
  },
  daftarKas() { const bank = this.f.jenis === 'bukubank'; return App.kasList(true).filter(k => (k.Metode === 'Bank') === bank && (!this.f.UnitID || k.UnitID === this.f.UnitID)); },
  bisaPindah() { return App.yayasan() || App.kasList(true).length > 1; },
  param() { const f = this.f; return { jenis: f.jenis, dari: f.dari, sampai: f.sampai, UnitID: f.UnitID, KasID: f.jenis === 'rekap' ? '' : f.KasID }; },
  key() { return 'lap:' + JSON.stringify(this.param()); },
  paint() {
    const k = this.key(), d = Store.get(k, 'laporan.get', this.param(), 30000), box = $('#bkIsi');
    if (!box) return;
    if (!d) { box.innerHTML = errBox(k) || `<div class="card">${skel(6, 24)}</div>`; return; }
    const rows = d.rows, rk = d.jenis === 'rekap', bank = d.jenis === 'bukubank';
    const jml = c => rows.reduce((s, r) => s + (Number(r[c]) || 0), 0);
    let kpi;
    if (rk) {
      const perBulan = d.kolom[0].l === 'Bulan', akhir = perBulan ? rows[rows.length - 1] || {} : null, awal = perBulan ? rows[0] || {} : null;
      const v = c => perBulan ? (Number((/Awal$/.test(c) ? awal : akhir)[c]) || 0) : jml(c);
      kpi = [['Saldo Kas Tunai', v('KasAkhir'), 'Awal ' + rp(v('KasAwal')), 'cash'], ['Saldo Rekening Bank', v('BankAkhir'), 'Awal ' + rp(v('BankAwal')), 'bank'],
        ['Total Penerimaan', jml('KasMasuk') + jml('BankMasuk'), 'Kas ' + rpS(jml('KasMasuk')) + ' · Bank ' + rpS(jml('BankMasuk')), 'aDL'], ['Total Saldo Akhir', v('TotalAkhir'), 'Kas + Bank per ' + tgl(d.meta.sampai), 'wallet']];
    } else {
      kpi = [['Saldo Awal', d.ringkas.saldoAwal, 'per ' + tgl(d.meta.dari), 'clock'], [bank ? 'Debet (Masuk)' : 'Penerimaan', jml('Penerimaan'), rows.filter(r => !r._baris && r.Penerimaan).length + ' transaksi', 'aDL'],
        [bank ? 'Kredit (Keluar)' : 'Pengeluaran', jml('Pengeluaran'), rows.filter(r => !r._baris && r.Pengeluaran).length + ' transaksi', 'aUR'], ['Saldo Akhir', d.ringkas.saldoAkhir, 'per ' + tgl(d.meta.sampai), 'wallet']];
    }
    const kosongBank = bank && !this.daftarKas().length;
    this.tv = new TView({ id: 'bk', per: 50, text: r => Object.values(r).join(' '), cls: 'sticky1 lap buku', rowCls: r => r._baris ? 'baris-saldo' : '',
      cols: d.kolom.map(c => ({ k: c.k, l: c.l, r: c.t === 'rp', cls: c.t === 'rp' ? 'rp' : c.k === 'Uraian' ? 'wrap' : '',
        f: r => c.t === 'rp' ? (r[c.k] === '' || r[c.k] === undefined ? '' : !r[c.k] && ['Penerimaan', 'Pengeluaran'].includes(c.k) ? '<span class="muted">-</span>' : rp(r[c.k])) : c.t === 'tgl' ? tgl(r[c.k]) : r._baris && c.k === 'Uraian' ? '<b>' + esc(r[c.k]) + '</b>' : esc(r[c.k] == null ? '' : r[c.k]) })),
      foot: rows => `<tr>${d.kolom.map((c, i) => i === 0 ? '<td><b>Jumlah</b></td>' : c.t === 'rp' && c.jumlah ? `<td class="rp"><b>${rp(rows.reduce((s, r) => s + (Number(r[c.k]) || 0), 0))}</b></td>` : '<td></td>').join('')}</tr>`,
      empty: kosongBank ? (App.yayasan() ? 'Belum ada rekening bank. Tambahkan di Manajemen Kas → Kas Baru → jenis Rekening Bank.' : 'Sekolah Anda belum memiliki rekening bank di aplikasi. Hubungi Bendahara Yayasan.') : 'Tidak ada transaksi pada periode ini.' });
    this.tv.set(rows);
    box.innerHTML = `<div class="grid g4 bk-kpi">${kpi.map((x, i) => `<div class="card kpi ${i === 3 ? 'dark' : ''}"><span class="kl">${ic(x[3], 'sm')} ${x[0]}</span><div class="kv ${i === 1 ? 'green' : i === 2 && !rk ? 'red' : ''}">${rp(x[1])}</div><div class="ks">${esc(x[2])}</div></div>`).join('')}</div>
      <div class="card flush" style="margin-top:16px"><div class="row between" style="padding:18px 24px"><div><h3 style="font-size:18px">${esc(d.judul)}</h3><p class="muted small" style="margin:2px 0 0">Periode ${tgl(d.meta.dari)} – ${tgl(d.meta.sampai)}${rk ? ' · ' + (d.kolom[0].l === 'Bulan' ? 'per bulan' : 'per sekolah') : ''}</p></div>
        ${rk ? '' : `<span class="chip ${bank ? 'blue' : ''}">${bank ? 'Rekening bank' : 'Kas tunai'}</span>`}</div>
        <div id="tv-bk">${this.tv.html()}</div>
        ${d.ringkas.catatan ? `<div class="note" style="margin:0 24px 18px">${ic('info', 'sm')}<span>${esc(d.ringkas.catatan)}</span></div>` : ''}</div>`;
  },
  acts: {
    tab(el) {
      const f = this.f, bulanIni = (window.__DEMO_AWAL || hariIni().slice(0, 7) + '-01');
      if (el.dataset.v === 'rekap' && f.dari === bulanIni) f.dari = window.__DEMO_AWAL || hariIni().slice(0, 4) + '-01-01';   // rekap: default awal tahun (per bulan)
      else if (f.jenis === 'rekap' && el.dataset.v !== 'rekap' && f.dari === (window.__DEMO_AWAL || hariIni().slice(0, 4) + '-01-01')) f.dari = bulanIni;
      f.jenis = el.dataset.v; f.KasID = ''; this.view($('#ct'), {}); this.paint();
    },
    bulan(el) { if (!el.value) return; const [y, m] = el.value.split('-').map(Number); $('#fBk [name=dari]').value = el.value + '-01'; $('#fBk [name=sampai]').value = el.value + '-' + String(new Date(y, m, 0).getDate()).padStart(2, '0'); },
    terapkan(form) { const d = formData(form); if (d.dari > d.sampai) return toast('Tanggal awal melewati tanggal akhir.', 'warn'); Object.assign(this.f, d); this.view($('#ct'), {}); this.paint(); },
    ekspor(el) {
      const d = Store.peek(this.key()); if (!d) return toast('Data belum dimuat.', 'warn');
      Ekspor.jalankan(el.dataset.fmt, { judul: d.judul, jenis: d.jenis, dari: d.meta.dari, sampai: d.meta.sampai, kolom: d.kolom, rows: d.rows, meta: d.meta, ringkas: d.ringkas });
    },
    pindah() {
      const list = App.kasList(true).filter(k => App.yayasan() || k.UnitID === App.me.UnitID), bank = list.filter(k => k.Metode === 'Bank'), tunai = list.filter(k => k.Metode !== 'Bank');
      if (!bank.length || !tunai.length) return toast('Perlu minimal satu kas tunai dan satu rekening bank.', 'warn');
      const opsiKas = (arr, v) => opsi(arr.map(k => [k.KasID, k.Kode + ' — ' + k.Nama + ' (' + rp(k.Saldo) + ')']), v);
      const m = Modal.open({ title: 'Setor / Tarik Bank', body: `<div class="seg" id="pdArah" style="margin-bottom:16px"><button type="button" class="on" data-v="tarik">Tarik tunai dari bank</button><button type="button" data-v="setor">Setor tunai ke bank</button></div>
        <form class="form-grid" id="fPd"><div class="fld"><label id="pdL1">Dari rekening</label><select class="sel" name="dari">${opsiKas(bank)}</select></div><div class="fld"><label id="pdL2">Ke kas tunai</label><select class="sel" name="ke">${opsiKas(tunai)}</select></div>
        <div class="fld"><label>Nominal</label><div class="rp-inp"><span>Rp</span><input class="inp" name="Nominal" data-rp inputmode="numeric" required></div></div><div class="fld"><label>Tanggal</label><input class="inp" type="date" name="Tanggal" value="${hariIni()}" max="${hariIni()}"></div>
        <div class="fld full"><label>Keterangan <small>(opsional)</small></label><input class="inp" name="Deskripsi" placeholder="Otomatis: Penarikan / Setoran tunai …"></div></form>
        <div class="note" style="margin-top:14px">${ic('info', 'sm')}<span>Tercatat di Buku Bank dan Buku Kas sekaligus (dua transaksi berpasangan).</span></div>`,
        foot: `<button class="btn ghost" data-tutup>Batal</button><button class="btn primary" id="pdOk">${ic('swap')} Simpan</button>` });
      m.$('[data-tutup]').onclick = m.close;
      m.$('#pdArah').onclick = e => { const b = e.target.closest('button'); if (!b || b.classList.contains('on')) return; $$('#pdArah button').forEach(x => x.classList.toggle('on', x === b));
        const tarik = b.dataset.v === 'tarik'; m.$('#pdL1').textContent = tarik ? 'Dari rekening' : 'Dari kas tunai'; m.$('#pdL2').textContent = tarik ? 'Ke kas tunai' : 'Ke rekening';
        m.$('[name=dari]').innerHTML = opsiKas(tarik ? bank : tunai); m.$('[name=ke]').innerHTML = opsiKas(tarik ? tunai : bank); };
      m.$('#pdOk').onclick = async () => { if (await aksi(m.$('#pdOk'), 'kas.transfer', formData(m.$('#fPd')))) { m.close(); App.segarkan('kasList', 'mut:', 'trx:', 'lap:', 'boot'); } };
    }
  }
};

// ================= Daftar Akun Unit (bagan akun milik tiap sekolah/unit) =================
Pages.akun = {
  unit: '', q: '',
  key() { return 'akun:' + (this.unit || App.me.UnitID || 'def'); },
  data() { return Store.get(this.key(), 'akun.list', { UnitID: this.unit }, 60000); },
  view(el) {
    if (!App.yayasan()) this.unit = App.me.UnitID;
    el.innerHTML = `<div class="ph"><div><div class="ey">Master Data <span id="akEy"></span></div><h1 id="akJudul">Daftar Akun Unit</h1><p>Kode akun, nama akun, dan keterangan yang dipakai sekolah/unit ini. Setiap unit memiliki daftar akunnya sendiri.</p></div>
      <div class="row" style="flex-wrap:wrap;gap:8px">
        ${App.yayasan() ? `<select class="sel" style="width:auto;min-width:170px" data-chg="unit" aria-label="Pilih unit">${optUnit(this.unit, '— Pilih unit —')}</select>` : ''}
        <span id="akAksi" class="row" style="gap:8px;flex-wrap:wrap"></span>
        <button class="exp-btn x" data-act="ekspor" data-fmt="xlsx">${ic('sheet', 'sm')} Excel</button><button class="exp-btn p" data-act="ekspor" data-fmt="pdf">${ic('pdf', 'sm')} PDF</button></div></div>
      <div class="card flush"><div class="tbl-tools"><div class="srch" style="max-width:380px">${ic('search')}<input class="inp" placeholder="Cari kode, nama, atau keterangan akun…" data-tv-q="ak"></div><span class="muted small" id="akJml" style="margin-left:auto"></span></div>
      <div id="tv-ak">${skel(6, 26)}</div></div>`;
    this.tv = new TView({ id: 'ak', key: 'AkunID', per: 25, sort: 'Kode', dir: 1, text: r => r.Kode + ' ' + r.Nama + ' ' + r.Keterangan,
      count: n => 'Menampilkan ' + n + ' akun', empty: 'Belum ada akun. Klik “Tambah Akun” atau “Tempel dari Excel”.',
      cols: [{ k: 'Kode', l: 'Kode Akun', sort: true, w: '160px', f: r => `<b class="blue code">${esc(r.Kode)}</b>` },
        { k: 'Nama', l: 'Nama Akun', sort: true, f: r => `<b>${esc(r.Nama)}</b>` },
        { k: 'Keterangan', l: 'Keterangan', cls: 'wrap', f: r => r.Keterangan ? esc(r.Keterangan) : '<span class="muted">—</span>' },
        { k: 'x', l: 'Aksi', r: true, w: '170px', f: r => this.bisa ? `<span class="row nowrap" style="gap:6px;justify-content:flex-end"><button class="btn xs ghost" data-act="ubah" data-id="${esc(r.AkunID)}">${ic('edit', 'sm')} Edit</button><button class="btn xs" style="background:#fee2e2;color:#b91c1c" data-act="hapus" data-id="${esc(r.AkunID)}" aria-label="Hapus ${esc(r.Kode)}">${ic('trash', 'sm')}</button></span>` : '' }] });
  },
  paint() {
    const d = this.data();
    if (!d) { $('#tv-ak').innerHTML = errBox(this.key()) || skel(6, 26); return; }
    if (!this.unit) this.unit = d.UnitID;
    this.bisa = d.bisaUbah; this.info = d;
    const judul = 'Daftar Akun Unit ' + d.UnitNama;
    $('#akJudul').textContent = judul; $('#akEy').textContent = '• ' + d.UnitNama; document.title = judul + ' — Kas Kecil Digital';
    $('#akAksi').innerHTML = d.bisaUbah ? `<button class="btn ghost" data-act="tempel">${ic('copy', 'sm')} Tempel dari Excel</button><button class="btn primary" data-act="baru">${ic('plus')} Tambah Akun</button>` : '';
    $('#akJml').textContent = d.rows.length + ' akun terdaftar';
    this.tv.set(d.rows).paint();
  },
  cari(id) { return ((this.info || {}).rows || []).find(a => a.AkunID === id); },
  form(a) {
    const u = this.info.UnitNama;
    const m = Modal.open({ title: a ? 'Ubah akun ' + esc(a.Kode) : 'Tambah akun — ' + esc(u), body: `<form class="form-grid" id="fAk" style="grid-template-columns:minmax(0,1fr) minmax(0,2fr)">
        <div class="fld"><label>Kode Akun</label><input class="inp" name="Kode" value="${esc(a ? a.Kode : '')}" placeholder="Mis. 5.1.02" maxlength="30" autocomplete="off" required></div>
        <div class="fld"><label>Nama Akun</label><input class="inp" name="Nama" value="${esc(a ? a.Nama : '')}" placeholder="Mis. Belanja Alat Tulis Kantor" maxlength="150" required></div>
        <div class="fld full"><label>Keterangan <small>(opsional)</small></label><textarea class="inp" name="Keterangan" rows="3" maxlength="500" placeholder="Mis. Kertas, tinta printer, map, spidol">${esc(a ? a.Keterangan : '')}</textarea></div></form>
        <p class="muted small" style="margin:10px 0 0">Kode akun harus unik di ${esc(u)}. Boleh memakai angka, huruf, titik, strip, atau garis miring.</p>`,
      foot: `<button class="btn ghost" data-tutup>Batal</button>${a ? '' : `<button class="btn soft" id="akLagi">Simpan &amp; Tambah Lagi</button>`}<button class="btn primary" id="akOk">${ic('check')} Simpan</button>` });
    m.$('[data-tutup]').onclick = m.close;
    setTimeout(() => { const i = m.$('[name=Kode]'); if (i && !a) i.focus(); }, 60);
    const simpan = async (btn, lagi) => {
      const v = formData(m.$('#fAk')); if (!v.Kode.trim() || !v.Nama.trim()) return toast('Kode dan nama akun wajib diisi.', 'warn');
      if (!await aksi(btn, 'akun.save', Object.assign(v, { AkunID: a ? a.AkunID : '', UnitID: this.unit }))) return;
      App.segarkan('akun:');
      if (lagi) { m.$('#fAk').reset(); m.$('[name=Kode]').focus(); } else m.close();
    };
    m.$('#akOk').onclick = () => simpan(m.$('#akOk'), false);
    if (!a) m.$('#akLagi').onclick = () => simpan(m.$('#akLagi'), true);
    m.$('#fAk').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); simpan(m.$('#akOk'), false); } });
  },
  urai(teks) {   // tempelan Excel: kolom dipisah Tab (atau ; ,) → [{Kode,Nama,Keterangan}]
    return teks.split(/\r?\n/).map(l => l.trim() ? (l.includes('\t') ? l.split('\t') : l.split(/;|,(?=(?:[^"]*"[^"]*")*[^"]*$)/)).map(x => x.trim().replace(/^"|"$/g, '')) : null).filter(Boolean)
      .filter((c, i) => !(i === 0 && /kode/i.test(c[0]) && /nama/i.test(c[1] || '')))
      .map(c => ({ Kode: c[0] || '', Nama: c[1] || '', Keterangan: c.slice(2).join(' ').trim() }));
  },
  acts: {
    unit(el) { this.unit = el.value; this.paint(); },
    baru() { this.form(); }, ubah(el) { this.form(this.cari(el.dataset.id)); },
    async hapus(el) {
      const a = this.cari(el.dataset.id);
      if (await Modal.confirm({ title: 'Hapus akun ' + a.Kode + '?', msg: `<b>${esc(a.Kode)} — ${esc(a.Nama)}</b> akan dihapus dari Daftar Akun Unit ${esc(this.info.UnitNama)}. Tindakan ini tercatat di Audit Trail.`, ok: 'Hapus', danger: true })
        && await aksi(el, 'akun.delete', { AkunID: a.AkunID, UnitID: this.unit })) App.segarkan('akun:');
    },
    tempel() {
      const u = this.info.UnitNama;
      const m = Modal.open({ title: 'Tempel daftar akun dari Excel — ' + esc(u), body: `<p class="muted" style="margin-top:0">Di Excel, blok tiga kolom <b>Kode Akun · Nama Akun · Keterangan</b>, salin (Ctrl+C), lalu tempel di bawah (Ctrl+V). Baris judul akan dilewati otomatis.</p>
        <textarea class="inp" id="akTeks" rows="9" style="font-family:var(--mono, monospace);font-size:13px" placeholder="5.1.01&#9;Belanja Pegawai&#9;Honor guru tidak tetap&#10;5.1.02&#9;Belanja ATK&#9;Kertas, tinta, map"></textarea>
        <label class="row" style="gap:8px;margin-top:10px;font-size:14px"><input type="checkbox" id="akTimpa"> Perbarui nama &amp; keterangan bila kode sudah ada</label>
        <div id="akPrev" style="margin-top:12px"></div>`,
        foot: `<button class="btn ghost" data-tutup>Batal</button><button class="btn soft" id="akCek">Periksa</button><button class="btn primary" id="akImp" disabled>${ic('plus')} Impor</button>` });
      m.$('[data-tutup]').onclick = m.close;
      let rows = [];
      const cek = async () => {
        rows = this.urai(m.$('#akTeks').value);
        if (!rows.length) { m.$('#akPrev').innerHTML = '<div class="note">Belum ada data yang ditempel.</div>'; m.$('#akImp').disabled = true; return; }
        const r = await API.call('akun.import', { UnitID: this.unit, rows, timpa: m.$('#akTimpa').checked, cek: true }).catch(e => ({ success: false, message: e.message }));
        if (!r.success) { m.$('#akPrev').innerHTML = `<div class="note warn">${esc(r.message)}</div>`; return; }
        const x = r.data;
        m.$('#akPrev').innerHTML = `<div class="row" style="gap:8px;flex-wrap:wrap"><span class="badge st-approved">${x.baru} akun baru</span>${x.ubah ? `<span class="badge st-pending">${x.ubah} diperbarui</span>` : ''}${x.lewat ? `<span class="badge st-draft">${x.lewat} dilewati (kode sudah ada)</span>` : ''}${x.salah.length ? `<span class="badge st-rejected">${x.salah.length} baris salah</span>` : ''}</div>
          ${x.salah.length ? `<ul class="small" style="color:#b91c1c;margin:8px 0 0;padding-left:18px">${x.salah.slice(0, 6).map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}
          <div class="tbl-wrap" style="max-height:200px;margin-top:10px"><table class="tbl"><thead><tr><th>Kode</th><th>Nama</th><th>Keterangan</th></tr></thead><tbody>${rows.slice(0, 50).map(a => `<tr><td><b>${esc(a.Kode)}</b></td><td>${esc(a.Nama)}</td><td>${esc(a.Keterangan)}</td></tr>`).join('')}</tbody></table></div>`;
        m.$('#akImp').disabled = !!x.salah.length || !(x.baru + x.ubah);
      };
      m.$('#akCek').onclick = cek; m.$('#akTimpa').onchange = () => rows.length && cek();
      m.$('#akTeks').addEventListener('paste', () => setTimeout(cek, 30));
      m.$('#akImp').onclick = async () => { if (await aksi(m.$('#akImp'), 'akun.import', { UnitID: this.unit, rows, timpa: m.$('#akTimpa').checked })) { m.close(); App.segarkan('akun:'); } };
    },
    ekspor(el) {
      const d = this.info; if (!d) return toast('Data belum dimuat.', 'warn');
      Ekspor.jalankan(el.dataset.fmt, { judul: 'Daftar Akun Unit ' + d.UnitNama, jenis: 'akun', info: 'Sekolah / Unit: ' + d.UnitNama + ' • ' + d.rows.length + ' akun',
        kolom: [{ k: 'No', l: 'No', t: 'num' }, { k: 'Kode', l: 'Kode Akun' }, { k: 'Nama', l: 'Nama Akun' }, { k: 'Keterangan', l: 'Keterangan' }],
        rows: d.rows.map((a, i) => ({ No: i + 1, Kode: a.Kode, Nama: a.Nama, Keterangan: a.Keterangan || '' })) });
    }
  }
};
