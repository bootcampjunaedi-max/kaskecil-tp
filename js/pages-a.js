/* pages-a.js — Dashboard, Manajemen Kas, Pengajuan, Transaksi, Pengisian Dana, Approval, Bukti */
'use strict';

const ROLE_RANTAI = { kepala_sekolah: ['Kepala Sekolah', 'Persetujuan kebutuhan sekolah'], bendahara_yayasan: ['Bendahara Yayasan', 'Verifikasi & otorisasi yayasan'], superadmin: ['Super Admin', 'Otorisasi akhir'] };
/* Akun transaksi: pilihan diambil dari Daftar Akun Unit sekolah pemilik kas (dipakai di Input Transaksi & Bayar Pengajuan) */
const AkunPilih = {
  html(nama) { return `<div class="fld"><label>Akun transaksi</label><select class="sel" name="${nama || 'AkunID'}" data-akun><option value="">Memuat daftar akun…</option></select><span class="hint" data-akun-hint></span></div>`; },
  async isi(root, kasId, nilai, tutup) {
    const sel = root.querySelector('[data-akun]'), hint = root.querySelector('[data-akun-hint]'), k = App.kasById(kasId), u = k && k.UnitID;
    if (!sel) return;
    sel.disabled = true; sel.innerHTML = '<option value="">Memuat daftar akun…</option>';
    let d = null;
    try { d = u ? (Store.peek('akun:' + u) || await Store.load('akun:' + u, 'akun.list', { UnitID: u })) : null; } catch (e) { d = null; }
    const rows = d && d.rows ? d.rows : [], unit = d ? d.UnitNama : App.unitNama(u) || 'sekolah ini';
    sel.disabled = false;
    sel.innerHTML = rows.length ? `<option value="">— Pilih akun ${esc(unit)} —</option>` + rows.map(a => `<option value="${esc(a.AkunID)}" ${a.AkunID === nilai ? 'selected' : ''}>${esc(a.Kode)} — ${esc(a.Nama)}</option>`).join('')
      : '<option value="">Daftar akun belum diisi</option>';
    if (hint) hint.innerHTML = !u ? '' : rows.length ? `${rows.length} akun dari Daftar Akun Unit ${esc(unit)}` : `Daftar Akun Unit ${esc(unit)} masih kosong — <a href="#/akun">isi daftar akun</a> agar transaksi bisa diberi akun.`;
    const a = hint && hint.querySelector('a'); if (a && tutup) a.addEventListener('click', () => tutup());
  }
};
/* Halaman yang butuh kas: bila sekolah/akun belum punya kas aktif, tampilkan petunjuk yang jelas (bukan memuat tanpa henti) */
const KasKosong = {
  html(apa) {
    const sek = App.sekolah() ? App.sekolahSaya() : '', yys = App.yayasan();
    return `<div class="card kas-kosong"><div class="kk-ikon">${ic('wallet')}</div>
      <h3>${sek ? 'Sekolah ' + esc(sek) + ' belum memiliki kas aktif' : 'Belum ada kas aktif'}</h3>
      <p>${esc(apa)} membutuhkan kas tunai sekolah. ${yys ? 'Buat kas untuk setiap sekolah di <b>Manajemen Kas → Kas Baru</b>, pilih <b>Sekolah / unit pemilik kas</b> dan jenis <b>Kas Tunai</b>.'
        : 'Kas dibuat oleh <b>Bendahara Yayasan</b> di menu <b>Manajemen Kas → Kas Baru</b> dengan memilih sekolah <b>' + esc(sek || 'Anda') + '</b> dan jenis <b>Kas Tunai</b>. Setelah dibuat, tekan <b>Muat ulang</b>.'}</p>
      <div class="row" style="justify-content:center;gap:8px">${yys ? `<button class="btn primary" data-act="go" data-href="#/kas?baru=1">${ic('plus')} Buat Kas Baru</button>` : ''}
        <button class="btn ghost" data-act="segarKas">${ic('refresh')} Muat ulang</button></div></div>`;
  }
};
const labelRantai = r => (r || []).map(x => (ROLE_RANTAI[x] || [x])[0]).join(' → ');
const rantaiSet = k => { try { const a = JSON.parse(App.set(k)); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
function rantaiUntuk(n) {
  let L = []; try { L = JSON.parse(App.set('LIMITS')); } catch (e) { }
  for (const t of L) if (n >= t.min && (!t.max || n <= t.max)) return t.rantai;
  return L.length ? L[L.length - 1].rantai : [];
}
const optKategori = (v, semua) => opsi((App.boot.kategori || []).filter(k => semua || k.Status === 'Aktif').map(k => [k.KategoriID, k.Nama]), v, 'Pilih kategori');
const optUnit = (v, kosong) => opsi((App.boot.units || []).filter(u => u.Status === 'Aktif').map(u => [u.UnitID, u.Nama]), v, kosong === undefined ? 'Pilih unit' : kosong);
const optKas = (v, kosong) => opsi(App.kasList(true).map(k => [k.KasID, k.Kode + ' — ' + k.Nama]), v, kosong);
const optUser = (v, kosong, f) => opsi((App.boot.users || []).filter(u => u.Status === 'Aktif' && (!f || f(u))).map(u => [u.UserID, u.Nama + ' (' + (App.boot.roles[u.Role] || u.Role) + ')']), v, kosong === undefined ? '— Pilih —' : kosong);
const errBox = k => { const e = Store.err(k); return e ? `<div class="banner err">${ic('alertC')}<span>${esc(e)}</span></div>` : ''; };

// =====================================================================
// DASHBOARD
// =====================================================================
Pages.dashboard = {
  tutup: {}, sembunyi: LS.getItem('kkd_intip') === '1',
  view(el) { el.innerHTML = `<div id="dsAlert" class="stack"></div><div id="dsBody">${skel(8, 22)}</div>`; },
  paint() {
    const k = App.pemantau() ? App.kas : 'ALL', bln = this.bulan || window.__DEMO_BULAN || '', key = 'dash:' + k + ':' + bln;
    const d = Store.get(key, 'dashboard.get', { KasID: k, Bulan: bln }, 20000);
    if (!d) { $('#dsBody').innerHTML = errBox(key) || skel(8, 22); return; }
    if (!d.kpi) return this.paintPemohon(d);
    const P = d.peringatan, al = [];
    P.saldoMin.forEach(s => { if (!this.tutup['m' + s.KasID]) al.push(`<div class="banner warn">${ic('alert')}<span>Saldo ${esc(s.Nama)} mendekati batas minimum (<b>${rp(s.Saldo)}</b> · min ${rp(s.Min)})</span>${App.keuangan() ? `<button class="act" data-act="go" data-href="#/pengisian">Isi Dana ${ic('aRight', 'sm')}</button>` : ''}<button class="x" data-act="tutup" data-k="m${esc(s.KasID)}" aria-label="Tutup">${ic('x', 'sm')}</button></div>`); });
    if (P.melebihiLimit.length && !this.tutup.lim) al.push(`<div class="banner err">${ic('alertC')}<span>Ada <b>${P.melebihiLimit.length}</b> transaksi melebihi limit persetujuan bulan ini</span><button class="act" data-act="go" data-href="#/laporan?jenis=pengeluaran">Tinjau ${ic('aRight', 'sm')}</button><button class="x" data-act="tutup" data-k="lim">${ic('x', 'sm')}</button></div>`);
    if (P.tanpaBukti && !this.tutup.tb) al.push(`<div class="banner info">${ic('fileX')}<span><b>${P.tanpaBukti}</b> transaksi pengeluaran belum memiliki bukti</span><button class="act" data-act="go" data-href="#/bukti?tab=tanpa">Lengkapi ${ic('aRight', 'sm')}</button><button class="x" data-act="tutup" data-k="tb">${ic('x', 'sm')}</button></div>`);
    if (App.sekolah() && !App.kasList(true).length) al.unshift(`<div class="banner warn">${ic('wallet')}<span><b>Sekolah ${esc(App.sekolahSaya())} belum memiliki kas.</b> Pengisian dana, transaksi & rekonsiliasi baru bisa dipakai setelah Bendahara Yayasan membuat kas di <b>Manajemen Kas → Kas Baru</b> (pilih sekolah ${esc(App.sekolahSaya())}).</span><button class="act" data-act="segarKas">Muat ulang</button></div>`);
    if (App.yayasan()) { const yt = App.kasList(true).filter(k => !k.UnitID); if (yt.length) al.unshift(`<div class="banner warn">${ic('alert')}<span><b>${yt.length} kas belum dipilih sekolahnya</b> sehingga tidak terlihat oleh sekolah.</span><button class="act" data-act="go" data-href="#/kas">Perbaiki ${ic('aRight', 'sm')}</button></div>`); }
    $('#dsAlert').innerHTML = al.join('');
    const K = d.kpi, kasObj = App.kasById(k), kasNm = k === 'ALL' ? App.kasList(true).length + ' kas & rekening' : (kasObj || {}).Kode + ' • ' + (kasObj || {}).Nama;
    const kat = d.perKategori, totKat = kat.reduce((s, x) => s + x.nilai, 0);
    const seg = kat.slice(0, 5).map((x, i) => ({ nama: x.nama, nilai: x.nilai, c: PALET[i] }));
    if (kat.length > 5) seg.push({ nama: 'Lainnya', nilai: kat.slice(5).reduce((s, x) => s + x.nilai, 0), c: PALET[5] });
    const blnIdx = +d.bulan.slice(5, 7) - 1, ini = d.perBulan[blnIdx] || 0, lalu = blnIdx ? d.perBulan[blnIdx - 1] || 0 : 0;
    const tren = lalu && ini ? Math.round((ini - lalu) / lalu * 1000) / 10 : null;
    const opsiBln = []; for (let i = 0; i < 12; i++) { const t = new Date(); t.setDate(1); t.setMonth(t.getMonth() - i); const v = t.toISOString().slice(0, 7); opsiBln.push([v, i === 0 ? 'Bulan ini' : bulanNama(v)]); }
    const pilihBln = `<select class="chip-sel" data-chg="bulan" aria-label="Pilih bulan">${opsi(opsiBln, d.bulan)}</select>`;
    const jam = new Date().getHours(), salam = jam < 11 ? 'Selamat pagi' : jam < 15 ? 'Selamat siang' : jam < 18 ? 'Selamat sore' : 'Selamat malam';
    const waspada = P.saldoMin.length > 0, nama = esc(App.me.Nama.replace(/^(Drs?\.|Ir\.|Hj?\.|Dr\.)\s*/i, '').split(' ')[0]);
    const tempat = App.sekolah() ? 'Kas ' + esc(App.sekolahSaya()) : 'Kas yayasan & seluruh sekolah';
    const sembunyi = this.sembunyi;
    const AKSI = App.is('bendahara_sekolah') ? [['Buat Pengajuan', 'send', 'w-hijau', '#/pengajuan?baru=1'], ['Input Transaksi', 'plus', 'w-abu', '#/transaksi?baru=1'], ['Pengisian Dana', 'file', 'w-ungu', '#/pengisian'], ['Setor / Tarik', 'swap', 'w-biru', '#/buku?tab=bukubank'], ['Buku Kas', 'book', 'w-oranye', '#/buku']]
      : App.is('kepala_sekolah') ? [['Approval', 'checkC', 'w-hijau', '#/approval'], ['Pengajuan', 'file', 'w-abu', '#/pengajuan'], ['Buku Kas', 'book', 'w-ungu', '#/buku'], ['Rekapitulasi', 'layers', 'w-biru', '#/buku?tab=rekap'], ['Laporan', 'chart', 'w-oranye', '#/laporan']]
      : App.is('superadmin') ? [['Pengguna', 'users', 'w-hijau', '#/pengguna'], ['Sekolah', 'building', 'w-abu', '#/unit'], ['Pengaturan', 'gear', 'w-ungu', '#/pengaturan'], ['Rekapitulasi', 'layers', 'w-biru', '#/buku?tab=rekap'], ['Audit Trail', 'history', 'w-oranye', '#/audit']]
      : [['Approval', 'checkC', 'w-hijau', '#/approval'], ['Transaksi', 'receipt', 'w-abu', '#/transaksi'], ['Pengisian Dana', 'file', 'w-ungu', '#/pengisian'], ['Buku Bank', 'bank', 'w-biru', '#/buku?tab=bukubank'], ['Rekapitulasi', 'layers', 'w-oranye', '#/buku?tab=rekap']];
    const WK = ['w-hijau', 'w-biru', 'w-ungu', 'w-oranye', 'w-pink'];
    const ikonKat = n => /atk|tulis|kertas|cetak/i.test(n) ? 'file' : /transport|bbm|perjalanan/i.test(n) ? 'send' : /konsumsi|makan|snack/i.test(n) ? 'cash' : /pelihara|servis|perbaik/i.test(n) ? 'gear'
      : /bersih/i.test(n) ? 'shapes' : /kegiatan|lomba|acara/i.test(n) ? 'cal' : /operasional|kantor/i.test(n) ? 'building' : /perlengkap|alat|bahan/i.test(n) ? 'clip' : 'receipt';
    const pct = K.persenBln === null ? 0 : Math.min(100, K.persenBln), aman = K.persenBln === null || K.persenBln < 80;
    const ring = `<svg class="chart donut" viewBox="0 0 160 160" role="img" aria-label="Realisasi ${pct}%"><defs><linearGradient id="gRing" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1E7A4E"/><stop offset="1" stop-color="#3B9CF6"/></linearGradient></defs>
      <circle cx="80" cy="80" r="61" fill="none" stroke="#EAF2EC" stroke-width="20"/><circle cx="80" cy="80" r="61" fill="none" stroke="url(#gRing)" stroke-width="20" stroke-linecap="round" stroke-dasharray="${(2 * Math.PI * 61 * pct / 100).toFixed(1)} 999" transform="rotate(-90 80 80)"/>
      <text x="80" y="80" text-anchor="middle" style="font-size:24px;font-weight:800;fill:#0E2A1C">${K.persenBln === null ? '—' : String(K.persenBln).replace('.', ',') + '%'}</text><text x="80" y="98" text-anchor="middle" style="font-size:10px">Realisasi</text></svg>`;
    const kanan = `<div class="kol kanan">
        <div class="promo-kanan">${ILUS.grafik()}<h3><span style="color:#1E7A4E">${ic('book', 'sm')}</span> Buku Keuangan</h3><p>Buku Kas, Buku Bank & Rekapitulasi tersusun otomatis.</p><button class="btn" data-act="go" data-href="#/buku">Buka Buku ${ic('aRight', 'sm')}</button></div>
        <div class="card"><div class="kartu-h"><h3>Menunggu Proses</h3><button class="link" data-act="go" data-href="#/${App.penyetuju() ? 'approval' : 'pengajuan'}">Lihat Semua ${ic('aRight', 'sm')}</button></div>
          <div class="daftar-kanan">${(d.antrean || []).length ? d.antrean.map((p, i) => `<div class="it" data-act="go" data-href="#/pengajuan?id=${encodeURIComponent(p.PengajuanID)}"><span class="bulat ${p.Status === 'Disetujui' ? 'w-hijau' : WK[(i + 1) % 5]}">${ic(p.Status === 'Disetujui' ? 'cash' : 'hour', 'sm')}</span>
            <div><b>${esc(p.Keperluan)}</b><small>${esc(p.Sekolah ? p.Sekolah + ' • ' : '')}${p.Status === 'Disetujui' ? 'Siap dibayar' : 'Menunggu persetujuan'}</small></div><div class="r"><b>${rpS(p.Nominal)}</b><small>${relatif(p.Tanggal)}</small></div></div>`).join('')
            : `<div class="empty" style="padding:18px 0">${ic('checkC')}Tidak ada antrean. Semua beres!</div>`}</div></div>
        <div class="card"><div class="kartu-h"><h3>Aktivitas Terbaru</h3><button class="link" data-act="go" data-href="#/transaksi">Lihat Semua ${ic('aRight', 'sm')}</button></div>
          <div class="daftar-kanan">${d.terakhir.length ? d.terakhir.slice(0, 5).map((t, i) => `<div class="it" data-act="go" data-href="#/transaksi"><span class="bulat ${t.Arah === 'MASUK' ? 'w-hijau' : WK[(i + 1) % 5]}">${ic(t.Arah === 'MASUK' ? 'aDown' : ikonKat(t.Kategori || ''), 'sm')}</span>
            <div><b>${esc(t.Deskripsi || t.Kategori)}</b><small>${esc(t.Kategori || '')}</small></div><div class="r"><b class="${t.Arah === 'MASUK' ? 'green' : ''}">${t.Arah === 'MASUK' ? '+ ' : '- '}${rpS(t.Nominal)}</b><small>${esc(tgl(t.Tanggal))}</small></div></div>`).join('')
            : `<div class="empty" style="padding:18px 0">${ic('receipt')}Belum ada aktivitas.</div>`}</div></div>
        <div class="kutipan"><p>“Kas tertib hari ini, sekolah hebat esok hari.”</p>${ILUS.bukit()}</div></div>`;
    $('#dsBody').innerHTML = `<div class="dash"><div class="kol lebar">
      <div class="dash-atas"><div>
          <div class="hero"><span class="status ${waspada ? 'waspada' : ''}">${ic(waspada ? 'alert' : 'checkC', 'sm')} ${waspada ? 'Perlu diisi' : 'Sehat'}</span>
            <h2>${salam}, ${nama} <span class="sun">${ic(jam < 18 ? 'trend' : 'clock', 'sm')}</span></h2><p class="sub">${tempat} terpantau. Berikut ringkasan kas Anda hari ini.</p>
            <div class="lbl">Saldo Kas Saat Ini <button class="link" style="color:#CFEBDA" data-act="intip" aria-label="${sembunyi ? 'Tampilkan' : 'Sembunyikan'} saldo">${ic(sembunyi ? 'eyeOff' : 'eye', 'sm')}</button></div>
            <div class="saldo">${sembunyi ? 'Rp ••••••' : rp(K.saldo)}</div>
            <div class="tren">${tren === null ? `${esc(kasNm)}` : `<b class="${tren > 0 ? 'naik' : ''}">${tren > 0 ? '↑' : '↓'}&nbsp;${String(Math.abs(tren)).replace('.', ',')}%</b><span>pengeluaran vs. bulan sebelumnya</span>`}</div>${ILUS.dompet()}</div>
          <div class="aksi-cepat">${AKSI.map(a => `<button data-act="go" data-href="${a[3]}"><span class="bulat ${a[2]}">${ic(a[1])}</span>${a[0]}</button>`).join('')}</div></div>
        <div class="card"><div class="kartu-h"><h3>Ringkasan Pengeluaran</h3>${pilihBln}</div>
          <div class="donut-wrap">${Chart.donut(seg, 'Total keluar', rpS(totKat))}<div class="leg">${seg.length ? seg.map(s => `<div class="li"><span class="dot" style="background:${s.c}"></span><span>${esc(s.nama)}</span><span class="pc">${totKat ? Math.round(s.nilai / totKat * 100) : 0}%</span><b>${rpS(s.nilai)}</b></div>`).join('') : '<span class="muted">Belum ada pengeluaran bulan ini.</span>'}</div></div></div></div>
      ${d.perSekolah ? this.kartuSekolah(d.perSekolah) : ''}
      <div class="dash-atas">
        <div class="card"><div class="kartu-h"><h3>Pengeluaran per Bulan</h3><span class="chip-sel">${esc(d.tahun)}</span></div>${Chart.bars(d.perBulan, BLN, { hi: blnIdx, w: 400, h: 250, label: 'Pengeluaran per bulan' })}</div>
        <div class="card"><div class="kartu-h"><h3>Realisasi Dana <small class="muted" style="font-weight:500;font-size:12px">${esc(bulanNama(d.bulan))}</small></h3><button class="link" data-act="go" data-href="#/buku?tab=rekap">Rekap ${ic('aRight', 'sm')}</button></div>
          <div class="donut-wrap">${ring}<div class="leg">
            <div class="li"><span class="dot" style="background:#1E7A4E"></span><span>Dana awal periode</span><span></span><b>${rpS(K.danaAwal)}</b></div>
            <div class="li"><span class="dot" style="background:#3B9CF6"></span><span>Keluar bulan ini</span><span></span><b>${rpS(K.keluarBln)}</b></div>
            <div class="li"><span class="dot" style="background:#A78BFA"></span><span>Keluar hari ini</span><span></span><b>${rpS(K.keluarHari)}</b></div>
            <div class="li"><span class="dot" style="background:#F59E0B"></span><span>Pengisian dana</span><span></span><b>${rpS(K.fundBln)}</b></div>
            <div class="li"><span class="dot" style="background:#EC6A9C"></span><span>Menunggu approval</span><span></span><b>${K.menunggu} · ${rpS(K.nominalMenunggu)}</b></div></div></div>
          <div class="prog-oke ${aman ? '' : 'waspada'}"><span class="tro">${ic(aman ? 'checkC' : 'alert', 'sm')}</span><div><b>${aman ? 'Pengeluaran terkendali' : 'Pengeluaran mendekati dana awal'}</b>${K.persenBln === null ? 'Belum ada dana awal periode bulan ini.' : `Terpakai ${String(K.persenBln).replace('.', ',')}% dari dana awal periode ${esc(bulanNama(d.bulan))}.`}</div></div></div></div>
      <div class="dash-atas">
        <div class="card"><div class="kartu-h"><h3>Transaksi Terakhir</h3><button class="link" data-act="go" data-href="#/transaksi">Lihat Semua ${ic('aRight', 'sm')}</button></div>
          <div class="tbl-wrap"><table class="tbl plain compact trx-mini"><thead><tr><th>Tanggal</th><th>Keterangan</th><th class="r">Nominal</th></tr></thead><tbody>
          ${d.terakhir.length ? d.terakhir.map((t, i) => `<tr><td>${esc(tgl(t.Tanggal))}</td><td><span class="ket"><span class="ikon-trx ${t.Arah === 'MASUK' ? 'w-hijau' : WK[(i + 1) % 5]}">${ic(t.Arah === 'MASUK' ? 'aDown' : ikonKat(t.Kategori || ''), 'sm')}</span><span class="t" title="${esc(t.Deskripsi)}">${esc(t.Deskripsi)}</span></span></td><td class="rp b ${t.Arah === 'MASUK' ? 'green' : 'red'}">${t.Arah === 'MASUK' ? '+ ' : '- '}${rp(t.Nominal)}</td></tr>`).join('') : `<tr><td colspan="3"><div class="empty">Belum ada transaksi.</div></td></tr>`}</tbody></table></div></div>
        <div class="card"><div class="kartu-h"><h3>Kategori Teratas <small class="muted" style="font-weight:500;font-size:12px">${esc(bulanNama(d.bulan))}</small></h3><button class="link" data-act="go" data-href="#/laporan?jenis=kategori">Lihat Semua ${ic('aRight', 'sm')}</button></div>
          <div class="top-kat">${kat.length ? kat.slice(0, 5).map((x, i) => `<div class="it"><span class="bulat ${WK[i % 5]}">${ic(ikonKat(x.nama), 'sm')}</span><div><div class="nm">${esc(x.nama)}<span>${totKat ? Math.round(x.nilai / totKat * 100) : 0}%</span></div><div class="bar"><i style="width:${totKat ? Math.round(x.nilai / kat[0].nilai * 100) : 0}%;background:${PALET[i]}"></i></div></div><span class="val">${rpS(x.nilai)}</span></div>`).join('') : '<div class="empty">Belum ada pengeluaran bulan ini.</div>'}</div></div></div>
    </div>${kanan}</div>`;
  },
  kartuSekolah(list) {
    const max = Math.max(1, ...list.map(x => x.KeluarBln));
    return `<div class="card flush"><div class="row between" style="padding:18px 24px"><div><h3 style="font-size:18px">Ringkasan per Sekolah</h3><p class="muted small" style="margin:2px 0 0">Saldo kas kecil, realisasi bulan ini, dan antrean persetujuan tiap sekolah</p></div><button class="link" data-act="go" data-href="#/laporan?jenis=unit">Laporan per sekolah ${ic('aRight', 'sm')}</button></div>
      <div class="tbl-wrap"><table class="tbl sticky1"><thead><tr><th>Sekolah</th><th class="sek-kep">Kepala Sekolah</th><th class="r">Saldo Kas Tunai</th><th>Pengeluaran Bulan Ini</th><th class="c">Menunggu Approval</th><th>Status Saldo</th></tr></thead><tbody>
      ${list.map(x => { const w = !x.Kas ? 'draft' : x.Saldo < x.Min ? 'r' : x.Saldo < x.Min * 1.3 ? 'a' : 'g';
        return `<tr><td><span class="row nowrap" style="gap:10px"><span class="chip ${x.Kas ? 'blue' : ''}">${esc(x.Kode)}</span><b>${esc(x.Nama)}</b></span></td><td class="sek-kep">${esc(x.Kepala || '-')}</td><td class="rp b ${w === 'r' ? 'red' : ''}">${x.Kas ? rp(x.Saldo) + (x.Bank ? `<span class="sub" style="font-weight:500">Bank ${rpS(x.Bank)}</span>` : '') : '<span class="muted">belum ada kas</span>'}</td>
        <td style="min-width:200px"><div class="row nowrap" style="gap:10px"><div class="bar" style="flex:1"><i class="b" style="width:${Math.round(x.KeluarBln / max * 100)}%"></i></div><span class="num small b" style="min-width:90px;text-align:right">${rp(x.KeluarBln)}</span></div></td>
        <td class="c">${x.Menunggu ? `<span class="badge st-pending">${x.Menunggu} · ${rpS(x.NominalMenunggu)}</span>` : '<span class="muted">—</span>'}</td>
        <td>${!x.Kas ? '' : w === 'r' ? '<span class="badge st-rejected">Di bawah minimum</span>' : w === 'a' ? '<span class="badge st-pending">Mendekati minimum</span>' : '<span class="badge st-approved">Aman</span>'}</td></tr>`; }).join('')}</tbody></table></div></div>`;
  },
  kartuNotif(list) {
    const baru = list.filter(n => n.Dibaca !== 'ya').length;
    const icn = n => n.Tipe === 'success' ? ['check', 'g'] : n.Tipe === 'error' ? ['x', 'r'] : n.Tipe === 'info' ? ['cash', ''] : ['hour', 'a'];
    return `<div class="card"><div class="card-h"><div><h3>Notifikasi & Persetujuan</h3><p>Pembaruan status pengajuan terkini</p></div>${baru ? `<span class="badge st-pending">${baru} Baru</span>` : ''}</div>
      <div class="stack" style="gap:10px">${list.length ? list.slice(0, 5).map(n => { const c = icn(n); return `<div class="list-it" data-act="go" data-href="${n.RefTipe === 'Pengajuan' ? '#/pengajuan?id=' + encodeURIComponent(n.RefID) : '#/approval'}"><span class="ic" style="${c[1] === 'g' ? 'background:#d1fae5;color:#059669' : c[1] === 'r' ? 'background:#fee2e2;color:#dc2626' : c[1] === '' ? 'background:#D3EBDC;color:#17653F' : ''}">${ic(c[0], 'sm')}</span>
        <div style="flex:1;min-width:0"><b style="display:block">${esc(n.Judul)}</b><span class="small muted">${esc(n.Pesan)} • ${relatif(n.Waktu)}</span></div></div>`; }).join('') : `<div class="empty">${ic('bell')}Belum ada notifikasi.</div>`}</div></div>`;
  },
  paintPemohon(d) {
    $('#dsAlert').innerHTML = '';
    const h = d.pribadi.hitung, n = s => h[s] || 0;
    $('#dsBody').innerHTML = `<div class="ph"><div><div class="ey">Ringkasan Saya</div><h1>Halo, ${esc(App.me.Nama.split(' ')[0])} 👋</h1><p>Ajukan biaya operasional atau reimbursement dan pantau statusnya di sini.</p></div>
      <button class="btn primary" data-act="go" data-href="#/pengajuan?baru=1">${ic('plus')} Buat Pengajuan</button></div>
      <div class="grid g4 kpis" style="margin-top:20px">${kpi('Draft', n('Draft') + n('Revisi'), n('Revisi') ? n('Revisi') + ' perlu revisi' : 'Belum diajukan', 'file')}${kpi('Menunggu Approval', n('Menunggu Approval'), 'Sedang diproses', 'hour', '', 'a')}
      ${kpi('Disetujui', n('Disetujui'), 'Menunggu pembayaran', 'checkC', '', 'g')}${kpi('Dibayar / Selesai', n('Dibayar') + n('Selesai'), 'Nilai bulan ini ' + rp(d.pribadi.nominalBulan), 'cash')}</div>
      <div class="grid g-73" style="margin-top:16px"><div class="card"><div class="card-h"><div><h3>Pengajuan Terakhir Saya</h3></div><button class="link" data-act="go" data-href="#/pengajuan">Lihat Semua ${ic('aRight', 'sm')}</button></div>
        <div class="tbl-wrap"><table class="tbl plain compact"><tbody>${d.pribadi.terbaru.length ? d.pribadi.terbaru.map(p => `<tr class="clk" data-act="go" data-href="#/pengajuan?id=${encodeURIComponent(p.PengajuanID)}"><td class="b code">${esc(p.NoPengajuan)}</td><td>${esc(p.Keperluan)}</td><td class="rp b">${rp(p.Nominal)}</td><td class="r">${badge(p.Status)}</td></tr>`).join('') : `<tr><td><div class="empty">${ic('file')}Belum ada pengajuan. Klik "Buat Pengajuan" untuk memulai.</div></td></tr>`}</tbody></table></div></div>
      ${this.kartuNotif(d.notif)}</div>`;
  },
  acts: { bulan(el) { this.bulan = el.value === hariIni().slice(0, 7) ? '' : el.value; if (window.__DEMO_BULAN) window.__DEMO_BULAN = el.value; this.paint(); }, tutup(el) { this.tutup[el.dataset.k] = 1; this.paint(); }, intip() { this.sembunyi = !this.sembunyi; try { LS.setItem('kkd_intip', this.sembunyi ? '1' : ''); } catch (e) { } this.paint(); } },
  onKas() { }
};

// =====================================================================
// MANAJEMEN KAS
// =====================================================================
Pages.kas = {
  f: { q: '', unit: '', status: '' }, sel: null,
  view(el, q) {
    if (q && q.baru && App.yayasan()) setTimeout(() => { if (App.route === 'kas' && !$('.ovl')) this.form(); }, 150);
    el.innerHTML = `<div class="ph"><div><div class="ey">01 / Manajemen Akun Kas Kecil</div><h1>Daftar & Kontrol Akun Kas</h1></div><div class="card tight row" style="padding:12px 18px;border-radius:12px"><span class="dot g"></span> Total Likuiditas: <b class="rp" id="ksTot" style="font-size:18px">—</b></div></div>
      <div class="card tight"><div class="row"><div class="srch">${ic('search')}<input class="inp" placeholder="Cari kode kas, nama kas, atau pemegang…" data-inp="filter" data-f="q" value="${esc(this.f.q)}"></div>
        <select class="sel" style="width:auto" data-chg="filter" data-f="unit">${optUnit(this.f.unit, 'Semua Unit')}</select>
        <select class="sel" style="width:auto" data-chg="filter" data-f="status">${opsi([['Aktif', 'Aktif'], ['Nonaktif', 'Nonaktif']], this.f.status, 'Semua Status')}</select>
        ${App.yayasan() ? `<button class="btn primary" data-act="baru" style="margin-left:auto">${ic('plus')} Kas Baru</button>` : ''}</div></div>
      <div class="card flush" id="ksTbl">${skel(5, 30)}</div>
      <div class="grid g-37" id="ksBawah"></div>`;
  },
  paint() {
    const list = Store.get('kasList', 'kas.list', {}, 20000);
    if (!list) { $('#ksTbl').innerHTML = errBox('kasList') || skel(5, 30); return; }
    $('#ksTot').textContent = rp(list.filter(k => k.Status === 'Aktif').reduce((s, k) => s + (k.Saldo || 0), 0));
    const f = this.f, q = f.q.toLowerCase();
    const rows = list.filter(k => (!q || (k.Kode + ' ' + k.Nama + ' ' + k.PemegangNama).toLowerCase().includes(q)) && (!f.unit || k.UnitID === f.unit) && (!f.status || k.Status === f.status));
    if (!this.sel || !list.some(k => k.KasID === this.sel)) this.sel = (App.params.id && list.some(k => k.KasID === App.params.id)) ? App.params.id : (App.kas !== 'ALL' ? App.kas : (list[0] || {}).KasID);
    const kes = k => k.Saldo < k.BatasMin ? 'r' : k.Saldo < k.BatasMin * 1.3 ? 'a' : 'g';
    const yatim = list.filter(k => !k.UnitID && k.Status === 'Aktif');
    $('#ksTbl').innerHTML = (yatim.length && App.yayasan() ? `<div class="banner warn" style="margin:0 0 14px">${ic('alert')}<span><b>${yatim.length} kas belum dipilih sekolahnya</b> (${yatim.map(k => esc(k.Kode)).join(', ')}). Kas ini tidak terlihat oleh Bendahara & Kepala Sekolah. Klik kas → <b>Edit</b> → pilih <b>Sekolah / unit pemilik kas</b>.</span></div>` : '') + `<div class="tbl-wrap"><table class="tbl sticky1"><thead><tr><th>Kode</th><th>Nama Kas</th><th>Pemegang</th><th>Sekolah</th><th>Metode</th><th class="r">Saldo Awal</th><th class="r">Saldo Saat Ini</th><th>Batas Min / Max</th><th class="c">Status Aktif</th>${App.keuangan() ? '<th></th>' : ''}</tr></thead><tbody>
      ${rows.length ? rows.map(k => { const pct = k.BatasMax ? Math.min(100, Math.round(k.Saldo / k.BatasMax * 100)) : 0, w = kes(k);
        return `<tr class="clk ${k.KasID === this.sel ? 'sel' : ''}" data-act="pilih" data-id="${esc(k.KasID)}"><td style="white-space:nowrap"><a class="b" href="#/kas?id=${esc(k.KasID)}">${esc(k.Kode)}</a></td>
        <td><span class="row nowrap" style="gap:8px"><span class="dot ${w === 'g' ? 'b' : w}"></span><b>${esc(k.Nama)}</b></span></td><td>${esc(k.PemegangNama || '-')}</td><td>${k.UnitNama ? esc(k.UnitNama) : `<span class="badge st-rejected" title="Kas tanpa sekolah tidak terlihat oleh Bendahara & Kepala Sekolah">${ic('alert', 'sm')} Belum dipilih</span>`}</td>
        <td><span class="badge ${k.Metode === 'Bank' ? 'st-paid' : 'st-approved'}">${ic(k.Metode === 'Bank' ? 'bank' : 'cash', 'sm')} ${esc(k.Metode)}</span></td>
        <td class="rp">${rp(k.SaldoAwal)}</td><td class="rp b ${w === 'r' ? 'red' : ''}">${rp(k.Saldo)}</td>
        <td style="min-width:190px"><div class="row between small ${w === 'r' ? 'red' : 'muted'}" style="flex-wrap:nowrap"><span>Min<br>${rp(k.BatasMin)}</span><span>Max<br>${rp(k.BatasMax)}</span></div><div class="bar" style="margin-top:6px"><i class="${w === 'r' ? 'r' : w === 'a' ? 'a' : ''}" style="width:${pct}%"></i></div></td>
        <td class="c"><label class="switch" onclick="event.stopPropagation()"><input type="checkbox" ${k.Status === 'Aktif' ? 'checked' : ''} ${App.yayasan() ? '' : 'disabled'} data-chg="toggle" data-id="${esc(k.KasID)}" aria-label="Status ${esc(k.Kode)}"><span></span></label></td>
 ${App.yayasan() ? `<td><button class="btn xs ghost" data-act="edit" data-id="${esc(k.KasID)}">${ic('edit', 'sm')}</button></td>` : ''}</tr>`; }).join('') : `<tr><td colspan="10"><div class="empty">${ic('wallet')}Belum ada kas. ${App.keuangan() ? 'Klik "Kas Baru" untuk membuat.' : ''}</div></td></tr>`}</tbody></table></div>`;
    const k = list.find(x => x.KasID === this.sel);
    if (!k) { $('#ksBawah').innerHTML = ''; return; }
    const mk = 'mut:' + k.KasID, m = Store.get(mk, 'kas.mutasi', { KasID: k.KasID, dari: geserHari(hariIni(), -30), terbaru: true }, 20000);
    const tujuh = geserHari(hariIni(), -6), harian = [];
    for (let i = 6; i >= 0; i--) harian.push(geserHari(hariIni(), -i));
    let arus = 0; const net = harian.map(h => { const v = (m ? m.rows : []).filter(r => r.Tanggal === h).reduce((s, r) => s + r.Masuk - r.Keluar, 0); arus += v; return v; });
    let cum = 0; const seri = net.map(v => (cum += v));
    $('#ksBawah').innerHTML = `<div class="card dark"><div class="row between"><span class="eyebrow">Pratinjau Akun Terpilih</span><span style="color:#4edea3">${ic('wallet', 'lg')}</span></div>
      <h3 style="font-size:22px;line-height:30px;margin:8px 0 4px">${esc(k.Kode)} • ${esc(k.Nama)}</h3><div class="muted">Pemegang: ${esc(k.PemegangNama || '-')} • Metode: ${esc(k.Metode)}</div>
      <div class="muted" style="margin-top:24px">Saldo Saat Ini</div><div style="font-size:32px;line-height:40px;font-weight:700" class="num">${rp(k.Saldo)}</div>
      <div style="background:rgba(255,255,255,.07);border-radius:10px;padding:12px 14px;margin:18px 0;display:flex;justify-content:space-between;align-items:center;gap:8px"><div><div class="small muted">Arus Kas 7 Hari</div><b class="num" style="color:${arus < 0 ? '#fca5a5' : '#4edea3'};font-size:17px">${arus > 0 ? '+' : ''}${rp(arus)}</b></div>${Chart.spark(seri, arus < 0 ? '#34d399' : '#34d399')}</div>
      <div class="row">${App.yayasan() || (App.is('bendahara_sekolah') && App.kasList(true).length > 1) ? `<button class="btn primary" style="flex:1;justify-content:center" data-act="transfer">${ic('swap')} ${App.yayasan() ? 'Transfer Antar Kas' : 'Setor / Tarik Bank'}</button>` : ''}${App.keuangan() ? `<button class="btn ghost" style="background:rgba(255,255,255,.1);color:#fff;${App.yayasan() ? '' : 'flex:1;justify-content:center'}" data-act="go" data-href="#/rekonsiliasi">${ic('clipCheck')} Opname / Rekonsiliasi</button>` : ''}</div></div>
      <div class="card"><div class="card-h"><div><div class="ey small muted b" style="letter-spacing:.08em">MUTASI BUKU KAS SINGKAT</div><h3>5 Transaksi Terakhir</h3></div><button class="link" data-act="semua">Lihat Semua ${ic('aRight', 'sm')}</button></div>
        ${!m ? skel(5) : `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Tanggal</th><th>No. Referensi</th><th>Keterangan</th><th class="r">Nominal</th><th class="r">Saldo Akhir</th></tr></thead><tbody>
        ${m.rows.slice(0, 5).map(r => `<tr><td>${tgl(r.Tanggal)}</td><td class="code b">${esc(r.NoTransaksi)}</td><td>${esc(r.Deskripsi)}</td><td class="rp b ${r.Masuk ? 'green' : 'red'}">${r.Masuk ? '+' + rp(r.Masuk) : '-' + rp(r.Keluar)}</td><td class="rp b">${rp(r.Saldo)}</td></tr>`).join('') || `<tr><td colspan="5"><div class="empty">Belum ada mutasi 30 hari terakhir.</div></td></tr>`}</tbody></table></div>`}</div>`;
  },
  acts: {
    filter(el) { this.f[el.dataset.f] = el.value; this.paint(); },
    pilih(el, e) { if (e.target.closest('a,button,label')) return; this.sel = el.dataset.id; this.paint(); },
    semua() { location.hash = '#/transaksi?kas=' + encodeURIComponent(this.sel); },
    baru() { this.form(); }, edit(el, e) { e.stopPropagation(); this.form((Store.peek('kasList') || []).find(k => k.KasID === el.dataset.id)); },
    async toggle(el) {
      const k = (Store.peek('kasList') || []).find(x => x.KasID === el.dataset.id), mau = el.checked;
      el.checked = !mau;
      const ok = await Modal.confirm({ title: (mau ? 'Aktifkan' : 'Nonaktifkan') + ' ' + k.Kode + '?', msg: mau ? 'Kas dapat dipakai kembali untuk transaksi.' : 'Kas nonaktif tidak dapat dipakai untuk transaksi baru. Riwayat tetap tersimpan.', ok: mau ? 'Aktifkan' : 'Nonaktifkan', danger: !mau });
      if (!ok) return;
      if (await aksi(null, 'kas.toggle', { KasID: k.KasID })) App.segarkan('kasList');
    },
    transfer() {
      const list = App.kasList(true);
      const m = Modal.open({ title: 'Transfer Antar Kas', body: `<form class="form-grid" id="fTr"><div class="fld"><label>Dari kas</label><select class="sel" name="dari">${optKas(this.sel)}</select></div>
        <div class="fld"><label>Ke kas</label><select class="sel" name="ke">${optKas(list.filter(k => k.KasID !== this.sel)[0] ? list.filter(k => k.KasID !== this.sel)[0].KasID : '')}</select></div>
        <div class="fld"><label>Nominal</label><div class="rp-inp"><span>Rp</span><input class="inp" name="Nominal" data-rp inputmode="numeric"></div></div><div class="fld"><label>Tanggal</label><input class="inp" type="date" name="Tanggal" value="${hariIni()}" max="${hariIni()}"></div>
        <div class="fld full"><label>Keterangan</label><input class="inp" name="Deskripsi" placeholder="Kosongkan untuk keterangan otomatis (setor / tarik tunai)"></div></form>
        <div class="note" style="margin-top:14px">${ic('info', 'sm')}<span>Sistem membuat dua transaksi berpasangan (keluar & masuk) agar saldo kedua kas tetap konsisten.</span></div>`,
        foot: `<button class="btn ghost" data-tutup>Batal</button><button class="btn primary" id="trOk">${ic('swap')} Transfer</button>` });
      m.$('[data-tutup]').onclick = m.close;
      m.$('#trOk').onclick = async () => { if (await aksi(m.$('#trOk'), 'kas.transfer', formData(m.$('#fTr')))) { m.close(); App.segarkan('kasList', 'mut:', 'trx:', 'lap:'); } };
    }
  },
  form(k) {
    const baru = !k; k = k || { Metode: 'Tunai', BatasMin: Number(App.set('MIN_SALDO_DEFAULT')) || 0 };
    const m = Modal.open({ title: baru ? 'Kas Baru' : 'Ubah ' + esc(k.Kode), size: 'lg', body: `<form class="form-grid" id="fKas">
      <div class="fld"><label>Kode kas</label><input class="inp" name="Kode" value="${esc(k.Kode || 'KAS-' + String(App.kasList().length + 1).padStart(3, '0'))}" required></div>
      <div class="fld"><label>Nama kas</label><input class="inp" name="Nama" value="${esc(k.Nama || '')}" placeholder="Kas Operasional" required></div>
      <div class="fld"><label>Pemegang kas</label><select class="sel" name="PemegangUserID">${optUser(k.PemegangUserID)}</select></div>
      <div class="fld"><label>Sekolah / unit pemilik kas <span class="red">*</span></label><select class="sel" name="UnitID" required>${optUnit(k.UnitID, '— Pilih sekolah —')}</select><span class="hint">Wajib — menentukan sekolah yang bisa memakai kas ini.</span></div>
      <div class="fld"><label>Jenis <small>(Tunai → Buku Kas · Bank → Buku Bank)</small></label><div class="seg" id="segM"><button type="button" class="${k.Metode !== 'Bank' ? 'on' : ''}" data-v="Tunai">Kas Tunai</button><button type="button" class="${k.Metode === 'Bank' ? 'on' : ''}" data-v="Bank">Rekening Bank</button></div><input type="hidden" name="Metode" value="${esc(k.Metode)}"></div>
      ${baru ? `<div class="fld"><label>Saldo awal <small>(dicatat sebagai transaksi pembukaan)</small></label><div class="rp-inp"><span>Rp</span><input class="inp" name="SaldoAwal" data-rp inputmode="numeric"></div></div>` : `<div class="fld"><label>Saldo awal</label><input class="inp" readonly value="${rp(k.SaldoAwal)}"></div>`}
      <div class="fld"><label>Batas minimum</label><div class="rp-inp"><span>Rp</span><input class="inp" name="BatasMin" data-rp inputmode="numeric" value="${k.BatasMin ? angka(k.BatasMin) : ''}"></div></div>
      <div class="fld"><label>Batas maksimum</label><div class="rp-inp"><span>Rp</span><input class="inp" name="BatasMax" data-rp inputmode="numeric" value="${k.BatasMax ? angka(k.BatasMax) : ''}"></div></div>
      <div class="fld"><label>Dana tetap (imprest) <small>opsional</small></label><div class="rp-inp"><span>Rp</span><input class="inp" name="DanaTetap" data-rp inputmode="numeric" value="${k.DanaTetap ? angka(k.DanaTetap) : ''}"></div><span class="hint">Kosong = sama dengan batas maksimum.</span></div></form>`,
      foot: `<button class="btn ghost" data-tutup>Batal</button><button class="btn primary" id="kasOk">${ic('save')} Simpan</button>` });
    m.$('[data-tutup]').onclick = m.close;
    m.$('#segM').onclick = e => { const b = e.target.closest('button'); if (!b) return; $$('#segM button', m.el).forEach(x => x.classList.toggle('on', x === b)); m.$('[name=Metode]').value = b.dataset.v; };
    m.$('#kasOk').onclick = async () => { const d = formData(m.$('#fKas')); if (!d.UnitID) { toast('Pilih sekolah / unit pemilik kas.', 'warn'); m.$('[name=UnitID]').focus(); return; } if (!baru) d.KasID = k.KasID; const r = await aksi(m.$('#kasOk'), 'kas.save', d); if (r) { m.close(); this.sel = r.KasID; App.segarkan('kasList', 'mut:'); } };
  }
};

// =====================================================================
// PENGAJUAN
// =====================================================================
Pages.pengajuan = {
  tab: '', q: '', edit: null, items: [], up: null, idem: null,
  view(el, q, ganti) {
    const bisaAju = App.is('bendahara_sekolah');
    el.innerHTML = `<div class="ph"><div><div class="ey">01 / Pengeluaran <span>• Periode ${bulanNama(hariIni().slice(0, 7))}</span></div><h1>Pengajuan Pengeluaran</h1><p>Kelola pengajuan dana kas kecil, pantau status persetujuan, dan ajukan pengeluaran baru.</p></div>
      <div class="stack" style="align-items:flex-end"><div class="card tight row nowrap" style="padding:10px 16px"><div><div class="small muted">Total Diajukan</div><b class="rp" id="pjTot" style="font-size:18px">—</b></div><span id="pjSpark"></span></div>
      ${bisaAju ? `<button class="btn primary" data-act="buat">${ic('plus')} Buat Pengajuan</button>` : ''}</div></div>
      <div class="row between"><div class="tabs" id="pjTabs"></div><div class="srch" style="max-width:280px">${ic('search')}<input class="inp" placeholder="Cari nomor atau keperluan…" data-tv-q="pj" value="${esc(this.q)}"></div></div>
      <div class="card flush" id="tv-pj">${skel(6, 28)}</div>
      ${bisaAju ? `<div id="pjFormWrap"></div>` : ''}`;
    this.tv = new TView({ id: 'pj', key: 'PengajuanID', onRow: 'detail', per: 8, cls: 'sticky1', text: r => r.NoPengajuan + ' ' + r.Keperluan + ' ' + r.PemohonNama + ' ' + r.KategoriNama,
      cols: [{ k: 'NoPengajuan', l: 'Nomor', sort: true, f: r => `<b class="blue code">${esc(r.NoPengajuan)}</b>` }, { k: 'Tanggal', l: 'Tanggal', sort: true, f: r => tgl(r.Tanggal) },
        { k: 'UnitNama', l: 'Sekolah', sort: true, f: r => `<span class="chip blue">${esc(r.UnitNama)}</span>` }, { k: 'PemohonNama', l: 'Pemohon', sort: true, f: r => `<span class="row nowrap" style="gap:8px">${ava(r.PemohonNama, 'sm')}${esc(r.PemohonNama)}</span>` }, { k: 'KategoriNama', l: 'Kategori', sort: true },
        { k: 'Keperluan', l: 'Keperluan', f: r => `<span style="display:block;max-width:300px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(r.Keperluan)}">${esc(r.Keperluan)}</span>${r.Jenis === 'Reimbursement' ? '<span class="sub">Reimbursement</span>' : ''}` },
        { k: 'Nominal', l: 'Nominal', r: true, sort: true, cls: 'rp b', f: r => rp(r.Nominal) }, { k: 'Status', l: 'Status', sort: true, f: r => badge(r.Status) }], empty: 'Belum ada pengajuan.', emptyIc: 'file' });
    this.tv.q = this.q;
    if (bisaAju) this.gambarForm(q.baru ? null : this.edit);
    if (q.id) setTimeout(() => this.bukaDetail(q.id), 50);
    if (q.baru) setTimeout(() => $('#pjFormWrap') && $('#pjFormWrap').scrollIntoView({ behavior: 'smooth' }), 80);
  },
  paint() {
    const d = Store.get('pengajuan', 'pengajuan.list', {}, 20000);
    if (!d) { $('#tv-pj').innerHTML = errBox('pengajuan') || skel(6, 28); return; }
    const h = d.hitung, tabs = [['', 'Semua', d.jumlah], ['Draft', 'Draft', (h.Draft || 0) + (h.Revisi || 0)], ['Menunggu Approval', 'Menunggu', h['Menunggu Approval'] || 0], ['Disetujui', 'Disetujui', h.Disetujui || 0], ['Ditolak', 'Ditolak', h.Ditolak || 0], ['Dibayar', 'Dibayar', (h.Dibayar || 0) + (h.Selesai || 0)]];
    const warna = { Draft: 'st-draft', 'Menunggu Approval': 'st-pending', Disetujui: 'st-approved', Ditolak: 'st-rejected', Dibayar: 'st-paid' };
    $('#pjTabs').innerHTML = tabs.map(t => `<button class="tab ${this.tab === t[0] ? 'on' : ''}" data-act="tab" data-v="${esc(t[0])}">${t[1]} <span class="n ${this.tab === t[0] ? '' : warna[t[0]] || ''}">${t[2]}</span></button>`).join('');
    $('#pjTot').textContent = rp(d.totalDiajukan);
    const byM = {}; d.rows.forEach(p => { const k = String(p.Tanggal).slice(0, 7); byM[k] = (byM[k] || 0) + p.Nominal; });
    $('#pjSpark').innerHTML = Chart.spark(Object.keys(byM).sort().slice(-6).map(k => byM[k]), '#1E7A4E');
    const f = this.tab, rows = d.rows.filter(p => !f || p.Status === f || (f === 'Draft' && p.Status === 'Revisi') || (f === 'Dibayar' && p.Status === 'Selesai'));
    this.tv.set(rows).paint();
  },
  gambarForm(p) {
    const w = $('#pjFormWrap'); if (!w) return;
    this.edit = p || null; this.idem = uid();
    this.items = p && p.Items ? p.Items.map(i => ({ Uraian: i.Uraian, Qty: i.Qty, Harga: i.Harga })) : [];
    const me = App.me, unitBebas = false;
    w.innerHTML = `<div class="ph" style="margin:8px 0 14px"><div><div class="ey">02 / Formulir Pengajuan</div><h1 style="font-size:20px">${p ? 'Ubah Pengajuan ' + esc(p.NoPengajuan) : 'Buat Pengajuan Pengeluaran Baru'}</h1></div>${p ? `<button class="btn ghost sm" data-act="batalEdit">${ic('x', 'sm')} Batalkan ubah</button>` : ''}</div>
      ${p && p.Status === 'Revisi' ? `<div class="banner warn" style="margin-bottom:14px">${ic('revisi')}<span>Catatan revisi: ${esc(((p.Riwayat || []).filter(r => r.Keputusan === 'Revisi').pop() || {}).Catatan || '-')}</span></div>` : ''}
      <div class="grid g-73" style="align-items:start"><form class="card" id="fPj" data-submit="kirim" novalidate><div class="form-grid">
        <div class="fld"><label>Nomor Pengajuan (Otomatis)</label><input class="inp" readonly value="${esc(p ? p.NoPengajuan : 'REQ-' + hariIni().slice(0, 4) + '-xxxx (otomatis saat disimpan)')}"></div>
        <div class="fld"><label>Tanggal Pengajuan</label><input class="inp" type="date" readonly value="${esc(p ? p.Tanggal : hariIni())}"></div>
        <div class="fld"><label>Pemohon (Bendahara Sekolah)</label><input class="inp" readonly value="${esc(p ? p.PemohonNama : me.Nama)}"></div>
        <div class="fld"><label>Sekolah</label><select class="sel" name="UnitID" ${unitBebas ? '' : 'disabled'} data-chg="hitung">${optUnit(p ? p.UnitID : me.UnitID)}</select></div>
        <div class="fld"><label>Jenis Pengajuan</label><div class="seg" id="pjJenis"><button type="button" class="${!p || p.Jenis !== 'Reimbursement' ? 'on' : ''}" data-act="jenis" data-v="Pengeluaran">Pengeluaran</button><button type="button" class="${p && p.Jenis === 'Reimbursement' ? 'on' : ''}" data-act="jenis" data-v="Reimbursement">Reimbursement</button></div><input type="hidden" name="Jenis" value="${p && p.Jenis === 'Reimbursement' ? 'Reimbursement' : 'Pengeluaran'}"></div>
        <div class="fld"><label>Kategori Pengeluaran</label><select class="sel" name="KategoriID" data-chg="hitung">${optKategori(p ? p.KategoriID : '')}</select></div>
        <div class="fld"><label>Nominal Pengajuan</label><div class="rp-inp"><span>Rp</span><input class="inp" name="Nominal" data-rp inputmode="numeric" value="${p ? angka(p.Nominal) : ''}" data-inp="hitung"></div><span class="hint" id="pjNomHint"></span></div>
        <div class="fld"><label>Tanggal Kebutuhan</label><input class="inp" type="date" name="TglKebutuhan" value="${esc(p ? p.TglKebutuhan : '')}" min="${hariIni()}"></div>
        <div class="fld full"><label>Keperluan</label><textarea class="ta" name="Keperluan" placeholder="Jelaskan kebutuhan secara singkat dan jelas" data-inp="hitung">${esc(p ? p.Keperluan : '')}</textarea></div>
        <div class="fld full"><label>Rincian item <small>(opsional — nominal dihitung otomatis)</small></label><div id="pjItems"></div><button type="button" class="link small" data-act="tambahItem" style="margin-top:6px">${ic('plus', 'sm')} Tambah item</button></div>
        <div class="fld"><label>Vendor / Toko <small>(Opsional)</small></label><input class="inp" name="Vendor" value="${esc(p ? p.Vendor : '')}" placeholder="Contoh: CV Mitra Stationery"></div>
        <div class="fld"><label>Metode Pembayaran</label><div class="seg" id="pjMet"><button type="button" class="${!p || p.Metode !== 'Transfer' ? 'on' : ''}" data-act="metode" data-v="Tunai">Tunai</button><button type="button" class="${p && p.Metode === 'Transfer' ? 'on' : ''}" data-act="metode" data-v="Transfer">Transfer</button></div><input type="hidden" name="Metode" value="${p && p.Metode === 'Transfer' ? 'Transfer' : 'Tunai'}"></div>
        <div class="fld full"><label>Catatan Tambahan</label><input class="inp" name="Catatan" value="${esc(p ? p.Catatan : '')}" placeholder="Catatan untuk penyetuju…"></div>
        <div class="fld full"><label>Lampiran Bukti / Penawaran (JPG, PNG, PDF) <span id="pjLampWajib" class="small red"></span></label>${p && p.Lampiran && p.Lampiran.length ? daftarLampiran(p.Lampiran) : ''}<div id="pjUp"></div></div>
      </div></form>
      <div class="card dark" style="position:sticky;top:80px"><div class="eyebrow">Ringkasan Pengajuan</div><div class="row between" style="margin:10px 0 4px"><div style="font-size:30px;line-height:38px;font-weight:700" class="num" id="pjSumN">Rp0</div><span class="badge" style="background:rgba(255,255,255,.1);color:#fff" id="pjSumM">Tunai</span></div>
        <div class="small muted" id="pjSumSub">—</div>
        <div style="background:rgba(255,255,255,.06);border-radius:12px;padding:16px;margin:20px 0"><div class="row between" style="margin-bottom:14px"><b>Pratinjau Alur Approval</b><span class="small" style="color:#4edea3" id="pjTk"></span></div><div class="tl" id="pjRantai"></div></div>
        <button class="btn primary block" data-act="kirim" data-mode="ajukan" style="height:44px">${ic('send')} Ajukan</button>
        <button class="btn block" style="margin-top:10px;background:rgba(255,255,255,.1);color:#fff;height:44px" data-act="kirim" data-mode="draft">${ic('save')} Simpan Draft</button></div></div>`;
    this.up = Unggah.pasang($('#pjUp'), { refTipe: p ? 'Pengajuan' : undefined, refId: p ? p.PengajuanID : undefined });
    this.gambarItems(); this.hitung();
  },
  gambarItems() {
    const el = $('#pjItems'); if (!el) return;
    el.innerHTML = this.items.length ? `<div class="stack" style="gap:8px">${this.items.map((it, i) => `<div class="row nowrap"><input class="inp" style="flex:2" placeholder="Uraian" value="${esc(it.Uraian)}" data-inp="item" data-i="${i}" data-k="Uraian">
      <input class="inp" style="width:70px" type="number" min="1" value="${it.Qty}" data-inp="item" data-i="${i}" data-k="Qty" aria-label="Qty"><div class="rp-inp" style="flex:1"><span>Rp</span><input class="inp" data-rp inputmode="numeric" value="${it.Harga ? angka(it.Harga) : ''}" data-inp="item" data-i="${i}" data-k="Harga" aria-label="Harga"></div>
      <button type="button" class="icon-btn" data-act="hapusItem" data-i="${i}" aria-label="Hapus item">${ic('trash', 'sm')}</button></div>`).join('')}</div>` : '';
    const nom = $('#fPj [name=Nominal]'); if (nom) nom.readOnly = this.items.length > 0;
  },
  hitung() {
    const f = $('#fPj'); if (!f) return;
    const d = formData(f);
    let n = d.Nominal;
    if (this.items.length) { n = this.items.reduce((s, i) => s + (Number(i.Qty) || 1) * (Number(i.Harga) || 0), 0); $('[name=Nominal]', f).value = n ? angka(n) : ''; $('#pjNomHint').textContent = 'Jumlah dari ' + this.items.length + ' item'; } else $('#pjNomHint').textContent = '';
    $('#pjSumN').textContent = rp(n);
    $('#pjSumM').textContent = d.Metode;
    $('#pjSumSub').textContent = (this.edit ? this.edit.NoPengajuan : 'Pengajuan baru') + ' • ' + (App.unitNama(d.UnitID || App.me.UnitID) || 'Unit belum dipilih');
    const r = n > 0 ? rantaiUntuk(n) : [];
    $('#pjTk').textContent = r.length ? r.length + ' Tingkat' : '';
    $('#pjRantai').innerHTML = r.length ? r.map((x, i) => `<div class="it"><span class="n ${i === r.length - 1 && r.length > 1 ? 'b' : ''}">${i + 1}</span><div><b>${esc((ROLE_RANTAI[x] || [x])[0])}</b><div class="small muted">${esc((ROLE_RANTAI[x] || ['', ''])[1])}${x === 'pimpinan' ? '' : ''}</div></div></div>`).join('') : '<span class="small muted">Isi nominal untuk melihat alur persetujuan.</span>';
    $('#pjLampWajib').textContent = d.Jenis === 'Reimbursement' ? '— wajib untuk reimbursement' : '';
  },
  async bukaDetail(id) {
    let p = (Store.peek('pengajuan') || { rows: [] }).rows.find(x => x.PengajuanID === id);
    const m = Modal.open({ title: p ? esc(p.NoPengajuan) : 'Detail pengajuan', size: 'lg', body: skel(6, 20) });
    const r = await API.call('pengajuan.get', { PengajuanID: id });
    if (!r.success) { m.close(); return toast(r.message, 'err'); }
    p = r.data; this.detail = p; this.mDetail = m;
    const ri = p.Riwayat || [], tahap = p.Rantai || [];
    const st = i => { const a = ri.filter(x => x.Tahap === i + 1).pop(); if (p.Status === 'Ditolak' && a && a.Keputusan === 'Tolak') return ['no', 'x', 'Ditolak • ' + a.Nama]; if (a && a.Keputusan === 'Setuju' && (i < p.Tahap || ['Disetujui', 'Dibayar', 'Selesai'].includes(p.Status))) return ['ok', 'check', 'Disetujui • ' + a.Nama]; if (p.Status === 'Menunggu Approval' && i === p.Tahap) return ['now', 'hour', 'Menunggu']; return ['', 'clock', p.Status === 'Menunggu Approval' ? 'Menunggu Tahap ' + (i) : '—']; };
    $('.mh h3', m.el).innerHTML = `${esc(p.NoPengajuan)} ${badge(p.Status)}`;
    $('.mb', m.el).innerHTML = `<div class="row between" style="align-items:flex-start;margin-bottom:16px"><div style="min-width:0;flex:1"><h3 style="font-size:20px;line-height:28px">${esc(p.Keperluan)}</h3><div class="muted">Diajukan oleh ${esc(p.PemohonNama)} (${esc(p.UnitNama || '-')}) • ${tglJam(p.DiajukanPada || p.DibuatPada)}</div></div><div style="text-align:right"><div class="small muted">Total Pengajuan</div><div style="font-size:26px;font-weight:700" class="num">${rp(p.Nominal)}</div></div></div>
      ${tahap.length ? `<div class="small b muted" style="letter-spacing:.08em;margin-bottom:8px">RANTAI PERSETUJUAN</div><div class="chain" style="margin-bottom:18px">${tahap.map((x, i) => { const s = st(i); return `<div class="st"><span class="ic ${s[0]}">${ic(s[1], 'sm')}</span><div><b>${i + 1}. ${esc((ROLE_RANTAI[x] || [x])[0])}</b><small class="${s[0] === 'ok' ? 'green' : s[0] === 'now' ? 'amber' : s[0] === 'no' ? 'red' : ''}">${esc(s[2])}</small></div></div>`; }).join('')}</div>` : ''}
      <div class="grid g2" style="gap:12px 24px;margin-bottom:16px">${[['Jenis', p.Jenis], ['Kategori', p.KategoriNama], ['Tanggal kebutuhan', tgl(p.TglKebutuhan)], ['Vendor', p.Vendor || '-'], ['Metode', p.Metode], ['Catatan', p.Catatan || '-']].map(x => `<div><div class="small muted">${x[0]}</div><div class="b">${esc(x[1])}</div></div>`).join('')}</div>
      ${p.Items && p.Items.length ? `<div class="tbl-wrap" style="margin-bottom:16px"><table class="tbl compact"><thead><tr><th>Uraian</th><th class="r">Qty</th><th class="r">Harga</th><th class="r">Subtotal</th></tr></thead><tbody>${p.Items.map(i => `<tr><td>${esc(i.Uraian)}</td><td class="num">${i.Qty}</td><td class="rp">${rp(i.Harga)}</td><td class="rp b">${rp(i.Subtotal)}</td></tr>`).join('')}</tbody></table></div>` : ''}
      <div class="small b muted" style="letter-spacing:.08em;margin-bottom:8px">LAMPIRAN</div>${daftarLampiran(p.Lampiran)}
      ${ri.length ? `<div class="small b muted" style="letter-spacing:.08em;margin:18px 0 8px">RIWAYAT APPROVAL</div><div class="stack" style="gap:8px">${ri.map(a => `<div class="note"><span>${badge(a.Keputusan === 'Setuju' ? 'Disetujui' : a.Keputusan === 'Tolak' ? 'Ditolak' : 'Revisi')}</span><span><b>${esc(a.Nama)}</b> (${esc((ROLE_RANTAI[a.Peran] || [a.Peran])[0])}) • ${tglJam(a.Waktu)}${a.Catatan ? '<br>' + esc(a.Catatan) : ''}</span></div>`).join('')}</div>` : ''}
      ${p.Trx ? `<div class="banner info" style="margin-top:16px">${ic('receipt')}<span>Dibayar lewat transaksi <b>${esc(p.Trx.NoTransaksi)}</b> tanggal ${tgl(p.Trx.Tanggal)}</span></div>` : ''}
      ${p.AlasanBatal ? `<div class="banner err" style="margin-top:16px">${ic('ban')}<span>Dibatalkan: ${esc(p.AlasanBatal)}</span></div>` : ''}`;
    const b = p.bisa, tombol = [];
    if (b.batal) tombol.push(`<button class="btn ghost" data-d="batal">${ic('ban')} Batalkan</button>`);
    if (b.edit) tombol.push(`<button class="btn outline" data-d="edit">${ic('edit')} Ubah</button>`);
    if (b.setuju) tombol.push(`<button class="btn success" data-d="approval">${ic('checkC')} Proses Approval</button>`);
    if (b.bayar) tombol.push(`<button class="btn primary" data-d="bayar">${ic('cash')} Bayar</button>`);
    if (b.selesai) tombol.push(`<button class="btn success" data-d="selesai">${ic('check')} Tandai Selesai</button>`);
    $('.modal', m.el).insertAdjacentHTML('beforeend', `<div class="mf">${tombol.join('') || '<span class="muted small">Tidak ada aksi untuk status ini.</span>'}</div>`);
    $('.mb', m.el).addEventListener('click', e => { const l = e.target.closest('[data-act=lihatLamp]'); if (l) lihatLampiran(l.dataset.id, l.dataset.nama); });
    $('.mf', m.el).addEventListener('click', e => { const x = e.target.closest('[data-d]'); if (x) this.aksiDetail(x.dataset.d, x); });
  },
  async aksiDetail(a, btn) {
    const p = this.detail, m = this.mDetail;
    if (a === 'edit') { m.close(); this.gambarForm(p); $('#pjFormWrap').scrollIntoView({ behavior: 'smooth' }); return; }
    if (a === 'approval') { m.close(); location.hash = '#/approval?id=' + encodeURIComponent(p.PengajuanID); return; }
    if (a === 'batal') {
      const al = await Modal.confirm({ title: 'Batalkan ' + p.NoPengajuan + '?', msg: 'Pengajuan yang dibatalkan tidak dapat diproses lagi.', input: 'Alasan pembatalan', min: 5, ok: 'Batalkan pengajuan', danger: true });
      if (al && await aksi(btn, 'pengajuan.cancel', { PengajuanID: p.PengajuanID, alasan: al })) { m.close(); App.segarkan('pengajuan', 'inbox'); }
      return;
    }
    if (a === 'selesai') { if (await aksi(btn, 'pengajuan.finish', { PengajuanID: p.PengajuanID })) { m.close(); App.segarkan('pengajuan'); } return; }
    if (a === 'bayar') {
      m.close();
      const kasD = p.KasID || App.kasPilih(), k = App.kasById(kasD);
      const mb = Modal.open({ title: 'Bayar ' + esc(p.NoPengajuan), body: `<div class="sum-box" style="margin-bottom:16px"><div><div class="small muted">Nominal dibayar</div><b style="font-size:22px" class="num">${rp(p.Nominal)}</b></div><div class="small" style="text-align:right">${esc(p.PemohonNama)}<br>${esc(p.Vendor || '')}</div></div>
        <form class="form-grid" id="fBy"><div class="fld"><label>Kas sumber</label><select class="sel" name="KasID">${App.kasList(true).map(x => `<option value="${esc(x.KasID)}" ${x.KasID === kasD ? 'selected' : ''}>${esc(x.Kode + ' — ' + x.Nama + ' (' + rp(x.Saldo) + ')')}</option>`).join('')}</select></div>
        <div class="fld"><label>Tanggal bayar</label><input class="inp" type="date" name="Tanggal" value="${hariIni()}" max="${hariIni()}"></div>
        <div class="fld"><label>Metode</label><select class="sel" name="Metode">${opsi([['Tunai', 'Tunai'], ['Transfer', 'Transfer']], p.Metode)}</select></div>
        ${AkunPilih.html()}
        <div class="fld full"><label>No. bukti <small>(opsional)</small></label><input class="inp" name="NoBukti" placeholder="${esc(p.NoPengajuan)}"></div>
        <div class="fld full"><label>Bukti pembayaran ${App.set('BUKTI_WAJIB') === 'ya' && !(p.Lampiran || []).length ? '<span class="small red">— wajib</span>' : '<small>(opsional bila lampiran pengajuan sudah ada)</small>'}</label><div id="byUp"></div></div></form>
        ${k && k.Saldo < p.Nominal ? `<div class="banner err" style="margin-top:12px">${ic('alert')}<span>Saldo ${esc(k.Nama)} tidak cukup. Ajukan pengisian dana dulu.</span></div>` : ''}`,
        foot: `<button class="btn ghost" data-tutup>Batal</button><button class="btn success" id="byOk">${ic('cash')} Catat Pembayaran</button>` });
      const up = Unggah.pasang(mb.$('#byUp'));
      mb.$('[data-tutup]').onclick = mb.close;
      AkunPilih.isi(mb.el, mb.$('[name=KasID]').value, '', mb.close); mb.$('[name=KasID]').addEventListener('change', e => AkunPilih.isi(mb.el, e.target.value, '', mb.close));
      const idem = uid();
      mb.$('#byOk').onclick = async () => { if (up.sibuk()) return toast('Tunggu unggahan selesai.', 'warn'); const d = formData(mb.$('#fBy')); d.PengajuanID = p.PengajuanID; d.lampiran = up.ids(); d._idem = idem;
        if (await aksi(mb.$('#byOk'), 'pengajuan.pay', d)) { mb.close(); App.segarkan('pengajuan', 'trx:', 'mut:', 'basis:', 'bukti'); } };
    }
  },
  acts: {
    tab(el) { this.tab = el.dataset.v; this.tv.pg = 1; this.paint(); },
    detail(el) { this.bukaDetail(el.dataset.id); },
    buat() { if (this.edit) this.gambarForm(null); const w = $('#pjFormWrap'); if (w) { w.scrollIntoView({ behavior: 'smooth' }); setTimeout(() => { const k = $('#fPj [name=KategoriID]'); if (k) k.focus(); }, 400); } },
    batalEdit() { this.gambarForm(null); },
    hitung() { this.hitung(); },
    jenis(el) { $$('#pjJenis button').forEach(b => b.classList.toggle('on', b === el)); $('#fPj [name=Jenis]').value = el.dataset.v; this.hitung(); },
    metode(el) { $$('#pjMet button').forEach(b => b.classList.toggle('on', b === el)); $('#fPj [name=Metode]').value = el.dataset.v; this.hitung(); },
    tambahItem() { this.items.push({ Uraian: '', Qty: 1, Harga: 0 }); this.gambarItems(); this.hitung(); const a = $$('#pjItems [data-k=Uraian]'); if (a.length) a[a.length - 1].focus(); },
    hapusItem(el) { this.items.splice(+el.dataset.i, 1); this.gambarItems(); this.hitung(); },
    item(el) { const it = this.items[+el.dataset.i]; it[el.dataset.k] = el.dataset.k === 'Harga' ? parseRp(el.value) : el.dataset.k === 'Qty' ? Math.max(1, +el.value || 1) : el.value; this.hitung(); },
    async kirim(el) {
      const f = $('#fPj'), ajukan = el.dataset ? el.dataset.mode !== 'draft' : true;
      if (this.up.sibuk()) return toast('Tunggu unggahan lampiran selesai.', 'warn');
      const d = formData(f);
      if (!d.UnitID) d.UnitID = App.me.UnitID;
      d.items = this.items.filter(i => i.Uraian && i.Harga > 0);
      d.lampiran = this.up.ids(); d.ajukan = ajukan; d._idem = this.idem + (ajukan ? 'a' : 'd');
      if (this.edit) d.PengajuanID = this.edit.PengajuanID;
      if (ajukan) {
        const salah = []; $$('.err', f).forEach(x => x.classList.remove('err'));
        if (!d.KategoriID) salah.push('KategoriID'); if (!(d.Keperluan || '').trim() || d.Keperluan.length < 5) salah.push('Keperluan'); if (!(d.Nominal > 0)) salah.push('Nominal');
        if (salah.length) { salah.forEach(n => { const x = $('[name=' + n + ']', f); if (x) x.classList.add('err'); }); toast('Lengkapi kategori, keperluan, dan nominal.', 'err'); return; }
      }
      const btn = el.tagName === 'BUTTON' ? el : $('[data-mode=ajukan]');
      const r = await aksi(btn, 'pengajuan.save', d, { busy: ajukan ? 'Mengajukan…' : 'Menyimpan…' });
      if (r) { this.gambarForm(null); this.tab = ''; App.segarkan('pengajuan', 'inbox'); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    }
  }
};

// =====================================================================
// TRANSAKSI KAS KECIL
// =====================================================================
Pages.transaksi = {
  f: null,
  view(el, q) {
    if (!this.f) this.f = { dari: hariIni().slice(0, 7) + '-01', sampai: hariIni(), kat: '', unit: '', status: '' };
    if (q.kas) { App.kas = q.kas; LS.setItem('kkd_kas', q.kas); const s = $('#kasSel'); if (s) s.value = q.kas; }
    if (q.baru && App.keuangan()) setTimeout(() => { if (App.route === 'transaksi' && !$('.ovl')) this.acts.baru.call(this); }, 120);
    const f = this.f;
    el.innerHTML = `<div class="grid g4 kpis" id="trKpi">${skel(4, 60)}</div>
      <div class="card tight"><div class="row">
        <label class="kas-pick" style="background:var(--field)">${ic('cal', 'sm')}<input type="date" class="inp" style="border:0;background:none;height:36px;padding:0;width:128px" value="${f.dari}" data-chg="filter" data-f="dari" aria-label="Dari"></label>
        <label class="kas-pick" style="background:var(--field)">s/d<input type="date" class="inp" style="border:0;background:none;height:36px;padding:0;width:128px" value="${f.sampai}" data-chg="filter" data-f="sampai" aria-label="Sampai"></label>
        <select class="sel" style="width:auto;max-width:190px" data-chg="kas">${opsi([['ALL', 'Semua Kas']].concat(App.kasList().map(k => [k.KasID, k.Kode + ': ' + k.Nama])), App.kas)}</select>
        <select class="sel" style="width:auto;max-width:170px" data-chg="filter" data-f="kat">${optKategori(f.kat, true).replace('Pilih kategori', 'Semua Kategori')}</select>
        ${App.yayasan() ? `<select class="sel" style="width:auto;max-width:170px" data-chg="filter" data-f="unit">${optUnit(f.unit, 'Semua Sekolah')}</select>` : ''}
        <select class="sel" style="width:auto" data-chg="filter" data-f="status">${opsi([['Sah', 'Sah'], ['Dibatalkan', 'Dibatalkan'], ['Belum', 'Belum diverifikasi'], ['Terverifikasi', 'Terverifikasi']], f.status, 'Semua Status')}</select>
        <span style="margin-left:auto" class="row"><button class="btn soft" data-act="ekspor">${ic('dl')} Ekspor</button>${App.keuangan() ? `<button class="btn primary" data-act="baru">${ic('plus')} Transaksi</button>` : ''}</span></div></div>
      <div class="card flush"><div class="row between" style="padding:18px 24px"><div class="row"><h3 style="font-size:18px">Buku Kas Kecil</h3><span class="chip blue" id="trN">…</span></div><div class="srch" style="max-width:320px">${ic('search')}<input class="inp" placeholder="Cari no. transaksi atau keterangan…" data-tv-q="trx"></div></div><div id="tv-trx">${skel(8, 26)}</div></div>`;
    const tunggal = () => App.kas !== 'ALL';
    this.tv = new TView({ id: 'trx', key: 'TrxID', onRow: 'detail', per: 15, sort: null, cls: 'sticky1', text: r => r.NoTransaksi + ' ' + r.Deskripsi + ' ' + r.KategoriNama + ' ' + r.Penerima + ' ' + (r.AkunKode || '') + ' ' + (r.AkunNama || ''),
      rowCls: r => r.Status === 'Dibatalkan' ? 'muted' : '',
      cols: [{ k: 'Tanggal', l: 'Tanggal', sort: true, f: r => `<span style="white-space:nowrap">${tgl(r.Tanggal)}</span>` }, { k: 'NoTransaksi', l: 'No. Transaksi', sort: true, f: r => `<b class="blue code" style="${r.Status === 'Dibatalkan' ? 'text-decoration:line-through' : ''}">${esc(r.NoTransaksi)}</b>` },
        { k: 'Deskripsi', l: 'Keterangan', f: r => `<span style="display:block;max-width:300px">${esc(r.Deskripsi)}</span><span class="sub">${esc(r.UnitNama || r.KasKode)}${r.Lampiran ? ' · ' + ic('clip', 'sm') + r.Lampiran : ''}${r.Status === 'Dibatalkan' ? ' · <span class="red">Dibatalkan</span>' : r.Verifikasi !== 'Terverifikasi' ? ' · <span class="amber">belum diverifikasi</span>' : ''}</span>` },
        { k: 'KategoriNama', l: 'Akun / Kategori', sort: true, f: r => (r.AkunKode ? `<b class="small" title="${esc(r.AkunNama)}">${esc(r.AkunKode)}</b> <span class="small muted">${esc(r.AkunNama)}</span><br>` : '') + `<span class="chip">${esc(r.KategoriNama || r.JenisLabel)}</span>` },
        { k: 'Masuk', l: 'Masuk', r: true, cls: 'rp b green', f: r => r.Arah === 'MASUK' ? rp(r.Nominal) : '<span class="muted">-</span>' },
        { k: 'Keluar', l: 'Keluar', r: true, cls: 'rp b red', f: r => r.Arah === 'KELUAR' ? rp(r.Nominal) : '<span class="muted">-</span>' },
        { k: 'SaldoBerjalan', l: tunggal() ? 'Saldo Berjalan' : 'Kas', r: true, cls: 'rp b', f: r => tunggal() ? (r.SaldoBerjalan !== undefined ? rp(r.SaldoBerjalan) : '-') : esc(r.KasKode) }],
      foot: rows => { const R = this.data ? this.data.ringkas : {}; return `<tr><td colspan="4" class="r">TOTAL PERIODE INI</td><td class="rp green">${rp(R.masuk)}</td><td class="rp red">${rp(R.keluar)}</td><td class="rp">${R.saldoAkhir !== null && R.saldoAkhir !== undefined ? rp(R.saldoAkhir) : ''}</td></tr>`; },
      empty: 'Tidak ada transaksi pada filter ini.', emptyIc: 'receipt' });
    if (q.id) setTimeout(() => this.detail(q.id), 300);
  },
  key() { const f = this.f; return 'trx:' + App.kas + ':' + f.dari + ':' + f.sampai + ':' + f.kat + ':' + f.unit + ':' + f.status; },
  paint() {
    const f = this.f, k = this.key();
    const d = Store.get(k, 'trx.list', { KasID: App.kas, dari: f.dari, sampai: f.sampai, KategoriID: f.kat, UnitID: f.unit, Status: f.status }, 20000);
    if (!d) { $('#tv-trx').innerHTML = errBox(k) || skel(8, 26); return; }
    this.data = d; const R = d.ringkas, kas = App.kasById(App.kas);
    $('#trKpi').innerHTML = `${kpi('Saldo Awal Periode', R.saldoAwal !== null ? rp(R.saldoAwal) : '—', kas ? esc(kas.Kode + ' • ' + kas.Nama) : 'Pilih satu kas untuk saldo berjalan', 'wallet', 'up')}
      <div class="card kpi up"><div class="kh"><span class="kl">Total Masuk</span><span class="ki g">${ic('aDown')}</span></div><div class="kv green">${rp(R.masuk)}</div><div class="ks">${R.nMasuk} transaksi masuk</div></div>
      <div class="card kpi up"><div class="kh"><span class="kl">Total Keluar</span><span class="ki r">${ic('aUp')}</span></div><div class="kv red">${rp(R.keluar)}</div><div class="ks">${R.nKeluar} transaksi pengeluaran</div></div>
      <div class="card dark kpi up"><div class="kh"><span class="kl" style="color:#A9CDB8">Saldo Akhir</span><span class="ki d">${ic('piggy')}</span></div><div class="kv">${R.saldoAkhir !== null ? rp(R.saldoAkhir) : rp(R.masuk - R.keluar)}</div><div class="ks" style="color:#CFEBDA">${R.saldoAkhir !== null ? 'per ' + tgl(f.sampai) : 'Selisih masuk − keluar'}</div></div>`;
    $('#trN').textContent = d.rows.length + ' Transaksi';
    this.tv.set(d.rows).paint();
  },
  onKas() { const s = $('[data-chg=kas]'); if (s) s.value = App.kas; Pages.transaksi.view($('#ct'), {}); Pages.transaksi.paint(); },
  async detail(id) {
    const t = (this.data ? this.data.rows : []).find(x => x.TrxID === id);
    if (!t) return;
    const bisa = App.keuangan() && t.Status === 'Sah';
    const m = Modal.open({ title: `${esc(t.NoTransaksi)} ${badge(t.Status === 'Sah' ? (t.Verifikasi === 'Terverifikasi' ? 'Terverifikasi' : 'Belum Verifikasi') : 'Dibatalkan')}`, size: 'lg', body: `
      <div class="sum-box" style="margin-bottom:16px;background:${t.Arah === 'MASUK' ? '#ecfdf5' : '#fef2f2'}"><div><div class="small muted">${esc(t.JenisLabel)}</div><b style="font-size:24px" class="num ${t.Arah === 'MASUK' ? 'green' : 'red'}">${t.Arah === 'MASUK' ? '+' : '-'}${rp(t.Nominal)}</b></div><div style="text-align:right">${esc(t.KasKode)} — ${esc(t.KasNama)}<br><span class="small muted">${tgl(t.Tanggal)}</span></div></div>
      <div class="grid g2" style="gap:12px 24px">${[['Keterangan', t.Deskripsi], ['Kategori', t.KategoriNama || '-'], ['Unit', t.UnitNama || '-'], ['Penerima / Vendor', t.Penerima || '-'], ['Metode', t.Metode], ['No. bukti', t.NoBukti || '-'], ['Akun transaksi', t.AkunKode ? t.AkunKode + ' — ' + t.AkunNama : '-'], ['Penginput', t.Penginput + ' • ' + tglJam(t.DibuatPada)]].map(x => `<div><div class="small muted">${x[0]}</div><div class="b">${esc(x[1])}</div></div>`).join('')}</div>
      ${t.AlasanBatal ? `<div class="banner err" style="margin-top:14px">${ic('ban')}<span>Dibatalkan: ${esc(t.AlasanBatal)}</span></div>` : ''}
      <div class="small b muted" style="letter-spacing:.08em;margin:18px 0 8px">BUKTI TRANSAKSI</div><div id="tdLamp">${skel(2)}</div>${bisa ? '<div id="tdUp" style="margin-top:10px"></div>' : ''}`,
      foot: bisa ? `<button class="btn ghost" data-d="batal">${ic('ban')} Batalkan Transaksi</button><button class="btn ${t.Verifikasi === 'Terverifikasi' ? 'ghost' : 'success'}" data-d="verif">${ic('shieldC')} ${t.Verifikasi === 'Terverifikasi' ? 'Batalkan verifikasi' : 'Tandai terverifikasi'}</button>` : '' });
    const muatLamp = async () => { const r = await API.call('bukti.list', {}); const l = r.success ? r.data.rows.filter(x => x.RefID === t.TrxID || (t.PengajuanID && x.RefID === t.PengajuanID)) : []; const el = m.$('#tdLamp'); if (el) el.innerHTML = daftarLampiran(l); };
    muatLamp();
    if (bisa) Unggah.pasang(m.$('#tdUp'), { refTipe: 'Transaksi', refId: t.TrxID, judul: 'Tambah bukti transaksi', onDone: () => { muatLamp(); Store.stale('trx:', 'bukti'); } });
    $('.mb', m.el).addEventListener('click', e => { const l = e.target.closest('[data-act=lihatLamp]'); if (l) lihatLampiran(l.dataset.id, l.dataset.nama); });
    const mf = $('.mf', m.el); if (mf) mf.addEventListener('click', async e => {
      const b = e.target.closest('[data-d]'); if (!b) return;
      if (b.dataset.d === 'verif') { if (await aksi(b, 'trx.verify', { TrxID: t.TrxID })) { m.close(); App.segarkan('trx:'); } }
      if (b.dataset.d === 'batal') { const al = await Modal.confirm({ title: 'Batalkan ' + t.NoTransaksi + '?', msg: 'Transaksi tidak dihapus: statusnya menjadi <b>Dibatalkan</b> dan saldo dihitung ulang. Tindakan dicatat di audit trail.', input: 'Alasan pembatalan', min: 5, ok: 'Batalkan transaksi', danger: true });
        if (al && await aksi(b, 'trx.cancel', { TrxID: t.TrxID, alasan: al })) { m.close(); App.segarkan('trx:', 'mut:', 'pengajuan', 'basis:'); } }
    });
  },
  acts: {
    filter(el) { this.f[el.dataset.f] = el.value; this.tv.pg = 1; this.paint(); },
    kas(el) { App.kas = el.value; LS.setItem('kkd_kas', App.kas); const s = $('#kasSel'); if (s) s.value = App.kas; this.view($('#ct'), {}); this.paint(); },
    detail(el) { this.detail(el.dataset.id); },
    ekspor() { if (!this.data) return; const f = this.f; Ekspor.pilih({ judul: 'Buku Kas Kecil', jenis: 'transaksi', dari: f.dari, sampai: f.sampai,
      kolom: [{ k: 'Tanggal', l: 'Tanggal', t: 'tgl' }, { k: 'NoTransaksi', l: 'No. Transaksi' }, { k: 'Deskripsi', l: 'Keterangan' }, { k: 'Akun', l: 'Akun' }, { k: 'KategoriNama', l: 'Kategori' }, { k: 'UnitNama', l: 'Unit' }, { k: 'KasKode', l: 'Kas' }, { k: 'Masuk', l: 'Masuk', t: 'rp' }, { k: 'Keluar', l: 'Keluar', t: 'rp' }, { k: 'SaldoBerjalan', l: 'Saldo', t: 'rp' }, { k: 'Status', l: 'Status' }],
      rows: this.tv.rows().slice().reverse().map(r => Object.assign({}, r, { Akun: r.AkunKode ? r.AkunKode + ' — ' + r.AkunNama : '', Masuk: r.Arah === 'MASUK' ? r.Nominal : 0, Keluar: r.Arah === 'KELUAR' ? r.Nominal : 0, SaldoBerjalan: r.SaldoBerjalan === undefined ? '' : r.SaldoBerjalan })) }); },
    baru() {
      const lim = Number(App.set('LIMIT_TRX_LANGSUNG')) || 0, idem = uid();
      const m = Modal.open({ title: 'Input Transaksi Kas', size: 'lg', body: `<form class="form-grid" id="fTx">
        <div class="fld full"><div class="seg" id="txArah"><button type="button" class="on" data-v="KELUAR">${ic('aUp', 'sm')} Pengeluaran</button><button type="button" data-v="MASUK">${ic('aDown', 'sm')} Pemasukan lain</button></div><input type="hidden" name="Arah" value="KELUAR"></div>
        <div class="fld"><label>Nomor transaksi</label><input class="inp" readonly value="Otomatis (PC-${hariIni().slice(0, 4)}-xxxxxx)"></div><div class="fld"><label>Tanggal transaksi</label><input class="inp" type="date" name="Tanggal" value="${hariIni()}" max="${hariIni()}"></div>
        <div class="fld full"><label>Kas yang digunakan</label><select class="sel" name="KasID">${optKas(App.kasPilih())}</select></div>
        <div class="fld kel"><label>Kategori</label><select class="sel" name="KategoriID">${optKategori('')}</select></div>${AkunPilih.html()}
        <div class="fld"><label>Vendor / penerima</label><input class="inp" name="Penerima"></div><div class="fld"><label>Nominal</label><div class="rp-inp"><span>Rp</span><input class="inp" name="Nominal" data-rp inputmode="numeric"></div><span class="hint kel">${App.is('bendahara_sekolah') ? (lim ? 'Di atas ' + rp(lim) + ' wajib lewat Pengajuan & persetujuan Kepala Sekolah.' : 'Pengeluaran wajib lewat Pengajuan.') : ''}</span></div>
        <div class="fld full"><label>Keterangan</label><input class="inp" name="Deskripsi" placeholder="Mis. Pembelian materai & map arsip"></div>
        <div class="fld"><label>Metode pembayaran</label><select class="sel" name="Metode">${opsi([['Tunai', 'Tunai'], ['Transfer', 'Transfer']], 'Tunai')}</select></div><div class="fld"><label>No. bukti / nota</label><input class="inp" name="NoBukti"></div>
        <div class="fld full"><label>Upload bukti ${App.set('BUKTI_WAJIB') === 'ya' ? '<span class="small red kel">— wajib untuk pengeluaran</span>' : ''}</label><div id="txUp"></div></div></form>`,
        foot: `<button class="btn ghost" data-tutup>Batal</button><button class="btn primary" id="txOk">${ic('save')} Simpan Transaksi</button>` });
      const up = Unggah.pasang(m.$('#txUp'));
      m.$('[data-tutup]').onclick = m.close;
      AkunPilih.isi(m.el, m.$('[name=KasID]').value, '', m.close); m.$('[name=KasID]').addEventListener('change', e => AkunPilih.isi(m.el, e.target.value, '', m.close));
      m.$('#txArah').onclick = e => { const b = e.target.closest('button'); if (!b) return; $$('#txArah button', m.el).forEach(x => x.classList.toggle('on', x === b)); m.$('[name=Arah]').value = b.dataset.v; $$('.kel', m.el).forEach(x => x.classList.toggle('hide', b.dataset.v === 'MASUK')); };
      m.$('#txOk').onclick = async () => { if (up.sibuk()) return toast('Tunggu unggahan selesai.', 'warn'); const d = formData(m.$('#fTx')); d.lampiran = up.ids(); d._idem = idem;
        if (await aksi(m.$('#txOk'), 'trx.save', d)) { m.close(); App.segarkan('trx:', 'mut:', 'basis:', 'bukti'); } };
    }
  }
};

// =====================================================================
// PENGISIAN DANA (IMPREST)
// =====================================================================
Pages.pengisian = {
  sel: null, kasLalu: null, filt: '', up: null,
  view(el) {
    const kas = App.kasPilih(), k = App.kasById(kas);
    if (!kas) { el.innerHTML = `<div class="ph"><div><div class="ey">Sistem Dana Tetap (Imprest)</div><h1>Pengisian Dana Kas Kecil</h1></div></div>` + KasKosong.html('Pengisian dana dari yayasan'); return; }
    if (this.kasLalu !== kas) { this.sel = null; this.kasLalu = kas; }
    el.innerHTML = `<div class="ph"><div><div class="ey">Sistem Dana Tetap (Imprest) <span>• ${k ? esc(k.Kode + ': ' + k.Nama) : '-'}</span></div><h1>Pengisian Dana Kas Kecil</h1></div>
      <select class="sel" style="width:auto" data-chg="kas" aria-label="Kas">${optKas(kas)}</select></div>
      <div class="card" id="psAtas">${skel(6, 24)}</div>
      <div class="grid g-73" style="align-items:start"><div class="card" id="psBasis">${skel(6, 24)}</div><div class="card" id="psTerima"></div></div>
      <div class="card"><div class="card-h"><div><h3>Riwayat Pengisian Dana</h3><p>Daftar pengajuan dan realisasi pengisian kembali saldo kas kecil.</p></div><div class="pills" id="psChips"></div></div><div id="tv-psn">${skel(4, 24)}</div></div>`;
    this.tv = new TView({ id: 'psn', key: 'PengisianID', per: 8, cols: [{ k: 'NoPengisian', l: 'No. Pengisian', f: r => `<b class="blue code">${esc(r.NoPengisian)}</b>` }, { k: 'Tanggal', l: 'Tanggal Pengajuan', f: r => tgl(r.Tanggal) },
      { k: 'PeriodeAwal', l: 'Periode & Transaksi', f: r => `<b>${r.PeriodeAwal ? tgl(r.PeriodeAwal) + ' – ' + tgl(r.PeriodeAkhir) : 'Pengisian manual'}</b><span class="sub">${r.JumlahTrx} transaksi dibayar</span>` },
      { k: 'Nominal', l: 'Nominal Pengisian', r: true, cls: 'rp b', f: r => rp(r.Nominal) }, { k: 'Status', l: 'Status', f: r => badge(r.Status) },
      { k: 'x', l: 'Aksi', r: true, f: r => r.Lampiran ? `<button class="link small" data-act="buktiPsn" data-id="${esc(r.PengisianID)}">Lihat Bukti</button>` : `<span class="small muted">${esc(r.DiajukanNama)}</span>` }], empty: 'Belum ada riwayat pengisian.' });
  },
  paint() {
    const kas = App.kasPilih(); if (!kas || !$('#psAtas')) return;
    const b = Store.get('basis:' + kas, 'pengisian.basis', { KasID: kas }, 15000), h = Store.get('psn:' + kas, 'pengisian.list', { KasID: kas }, 15000);
    if (h) { const f = this.filt; $('#psChips').innerHTML = [['', 'Semua'], ['Diajukan', 'Diajukan'], ['Dana Diterima', 'Dana Diterima']].map(x => `<button class="pill ${f === x[0] ? 'on' : ''}" data-act="chip" data-v="${x[0]}">${x[1]}</button>`).join(''); this.tv.set(h.filter(r => !f || r.Status === f)).paint(); }
    if (!b) { $('#psAtas').innerHTML = errBox('basis:' + kas) || skel(6, 24); return; }
    if (!this.sel) { this.sel = new Set(); this.kenal = new Set(); }
    b.rows.forEach(r => { if (!this.kenal.has(r.TrxID)) { this.kenal.add(r.TrxID); this.sel.add(r.TrxID); } });   // transaksi baru otomatis terpilih
    [...this.sel].forEach(id => { if (!b.rows.some(r => r.TrxID === id)) this.sel.delete(id); });
    const totBasis = b.rows.reduce((s, r) => s + r.Nominal, 0), pilih = b.rows.filter(r => this.sel.has(r.TrxID)), totPilih = pilih.reduce((s, r) => s + r.Nominal, 0);
    const tetap = b.danaTetap || (b.saldo + totBasis), pSaldo = tetap ? Math.min(100, Math.round(b.saldo / tetap * 100)) : 0, aktif = b.aktif[0];
    const rantai = aktif ? (() => { try { return JSON.parse(aktif.Rantai || '[]'); } catch (e) { return []; } })() : rantaiSet('PENGISIAN_RANTAI');
    const langkah = [['Diajukan', 'Bendahara Sekolah']].concat(rantai.map(x => [(ROLE_RANTAI[x] || [x])[0], 'Persetujuan'])).concat([['Dana Diterima', 'Saldo kas bertambah']]);
    const tahapKe = !aktif ? 0 : aktif.Status === 'Diajukan' ? 1 + (Number(aktif.Tahap) || 0) : langkah.length - 1;
    $('#psAtas').innerHTML = `<div class="grid g4 kpis">${kpi('Dana Tetap (Imprest)', rp(tetap), 'Plafon maksimal kas kecil')}${kpi('Pengeluaran Periode', rp(totBasis), (tetap ? Math.round(totBasis / tetap * 100) : 0) + '% dari dana tetap terpakai')}
      ${kpi('Saldo Tersisa', rp(b.saldo), pSaldo + '% tersedia di kas')}<div class="card dark kpi"><div class="kh"><span class="kl">Jumlah Pengisian</span></div><div class="kv">${rp(aktif ? aktif.Nominal : totPilih)}</div><div class="ks" style="color:#4edea3">${aktif ? 'Permintaan ' + esc(aktif.NoPengisian) + ' ' + aktif.Status.toLowerCase() : 'Siap diajukan untuk pengisian'}</div></div></div>
      <div class="row between" style="margin:22px 0 8px"><b>Komposisi Dana Tetap</b><span class="small">${rp(b.saldo)} Tersisa + ${rp(totBasis)} Pengisian = ${rp(b.saldo + totBasis)}</span></div>
      <div class="bar lg" style="display:flex;background:#E6EFE9"><i style="width:${pSaldo}%;background:var(--navy);border-radius:99px 0 0 99px"></i><i class="b" style="width:${100 - pSaldo}%;border-radius:0 99px 99px 0"></i></div>
      <div class="row small" style="gap:20px;margin-top:8px"><span class="row" style="gap:6px"><span class="dot" style="background:var(--navy)"></span>Saldo Tersisa (${pSaldo}%)</span><span class="row" style="gap:6px"><span class="dot b"></span>Pengeluaran / Pengisian (${100 - pSaldo}%)</span></div>
      <div class="row between" style="margin:24px 0 10px"><b>Pelacak Status Pengisian</b>${badge(aktif ? (aktif.Status === 'Diajukan' ? 'Menunggu Approval' : 'Disetujui') : 'Draft')}</div>
      <div class="track" style="grid-template-columns:repeat(${langkah.length},minmax(0,1fr))">${langkah.map((s, i) => `<div class="s ${i < tahapKe ? 'ok' : i === tahapKe && aktif ? 'on' : ''}"><span class="n">${i < tahapKe ? ic('check', 'sm') : i + 1}</span><div><b>${s[0]}</b><small>${s[1]}</small></div></div>`).join('')}</div>`;
    const semua = b.rows.length && this.sel.size === b.rows.length;
    $('#psBasis').innerHTML = `<div class="card-h"><div><h3>Transaksi Dibayar (Dasar Pengisian)</h3><p>Pilih transaksi yang telah dibayar untuk dimasukkan ke dalam permintaan pengisian dana.</p></div><span class="chip blue">Terpilih: ${this.sel.size} transaksi</span></div>
      <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th style="width:40px"><input type="checkbox" class="chk" data-chg="semua" ${semua ? 'checked' : ''} ${aktif ? 'disabled' : ''} aria-label="Pilih semua"></th><th>ID Transaksi</th><th>Tanggal</th><th>Keterangan & Kategori</th><th class="r">Nominal</th></tr></thead><tbody>
      ${b.rows.length ? b.rows.map(r => `<tr><td><input type="checkbox" class="chk" data-chg="pilih" data-id="${esc(r.TrxID)}" ${this.sel.has(r.TrxID) ? 'checked' : ''} ${aktif ? 'disabled' : ''} aria-label="Pilih ${esc(r.NoTransaksi)}"></td><td class="blue code b">${esc(r.NoTransaksi)}</td><td>${tgl(r.Tanggal)}</td><td><b>${esc(r.Deskripsi)}</b><span class="sub">${esc(r.KategoriNama)}</span></td><td class="rp b">${rp(r.Nominal)}</td></tr>`).join('') : `<tr><td colspan="5"><div class="empty">${ic('checkC')}Semua pengeluaran sudah diklaim pengisian.</div></td></tr>`}</tbody></table></div>
      <div class="sum-box" style="margin-top:16px"><div><div class="small muted">Total Nominal Pengisian Terpilih</div><b style="font-size:20px" class="num">${rp(totPilih)}</b></div>
      ${App.keuangan() ? (aktif ? `<span class="small muted">Menunggu proses ${esc(aktif.NoPengisian)}</span>` : `<div class="row"><button class="btn ghost sm" data-act="manual">Nominal manual</button><button class="btn primary" data-act="buat" ${totPilih ? '' : 'disabled'}>${ic('plusC')} Buat Permintaan Pengisian</button></div>`) : ''}</div>`;
    const bisaTerima = App.keuangan() && aktif && aktif.Status === 'Disetujui';
    if (!this.up || this.upKas !== kas || !$('#psUp')) {
      $('#psTerima').innerHTML = `<div class="card-h"><div><h3>Bukti & Penerimaan Dana</h3><p>Unggah bukti transfer pengisian dana dan catat penerimaan ke kas.</p></div></div><div id="psUp"></div>
        <div style="background:#F3F8F4;border-radius:10px;padding:14px 16px;margin:14px 0" id="psInfo"></div>${(() => {
          const kk = App.kasList(true).find(x => x.KasID === kas) || {}, rek = App.keuangan() ? App.kasList(true).filter(x => x.Metode === 'Bank' && x.KasID !== kas && x.UnitID === kk.UnitID) : [];
          return rek.length && kk.Metode !== 'Bank' ? `<div class="fld" style="margin-bottom:14px"><label>Sumber dana</label><select class="sel" id="psSumber">${opsi([['', 'Kiriman yayasan / sumber lain']].concat(rek.map(x => [x.KasID, 'Tarik dari ' + x.Kode + ' — ' + x.Nama])), '')}</select><small class="muted">Bila diambil dari rekening sekolah, penarikan ikut tercatat di Buku Bank.</small></div>` : '';
        })()}<button class="btn success block" style="height:44px" data-act="terima" id="psBtn">${ic('checkC')} Catat Dana Diterima</button>`;
      this.up = App.keuangan() ? Unggah.pasang($('#psUp'), { judul: 'Unggah Bukti Pengisian' }) : null; this.upKas = kas;
      if (!App.keuangan()) $('#psUp').innerHTML = '<div class="note">' + ic('info', 'sm') + '<span>Pencatatan dana diterima dilakukan oleh Bendahara Sekolah / Yayasan.</span></div>';
    }
    const k = App.kasById(kas) || {};
    $('#psInfo').innerHTML = `<div class="row between small"><span class="muted">Rekening Tujuan</span><b>${esc(k.Kode || '')} (${esc(k.Metode || '')})</b></div><div class="row between" style="margin-top:6px"><span class="muted small">Nominal Diterima</span><b class="num" style="font-size:17px">${rp(aktif ? aktif.Nominal : 0)}</b></div>`;
    const btn = $('#psBtn'); btn.disabled = !bisaTerima; btn.title = bisaTerima ? '' : aktif ? 'Menunggu persetujuan ' + aktif.NoPengisian : 'Belum ada permintaan yang disetujui';
  },
  onKas() { this.view($('#ct')); this.paint(); },
  acts: {
    kas(el) { App.kas = el.value; LS.setItem('kkd_kas', App.kas); const s = $('#kasSel'); if (s) s.value = App.kas; this.view($('#ct')); this.paint(); },
    chip(el) { this.filt = el.dataset.v; this.paint(); },
    pilih(el) { if (el.checked) this.sel.add(el.dataset.id); else this.sel.delete(el.dataset.id); this.paint(); },
    semua(el) { const b = Store.peek('basis:' + App.kasPilih()); this.sel = new Set(el.checked && b ? b.rows.map(r => r.TrxID) : []); this.paint(); },
    async buat(el) {
      const kas = App.kasPilih(), b = Store.peek('basis:' + kas), ids = [...this.sel], tot = b.rows.filter(r => this.sel.has(r.TrxID)).reduce((s, r) => s + r.Nominal, 0);
      if (!await Modal.confirm({ title: 'Ajukan pengisian dana?', msg: `Permintaan pengisian <b>${rp(tot)}</b> untuk ${ids.length} transaksi akan dikirim untuk persetujuan: <b>${esc(labelRantai(rantaiSet('PENGISIAN_RANTAI')))}</b>.`, ok: 'Ajukan' })) return;
      if (await aksi(el, 'pengisian.create', { KasID: kas, trxIds: ids })) { this.sel = null; App.segarkan('basis:', 'psn:', 'inbox'); }
    },
    async manual(el) {
      const kas = App.kasPilih(), idem = uid();
      const m = Modal.open({ title: 'Pengisian nominal manual', body: `<form class="stack" id="fMn"><div class="fld"><label>Nominal</label><div class="rp-inp"><span>Rp</span><input class="inp" name="Nominal" data-rp inputmode="numeric"></div></div><div class="fld"><label>Alasan / dasar pengisian</label><textarea class="ta" name="Catatan" placeholder="Mis. penambahan dana untuk kegiatan akhir tahun"></textarea></div></form>`,
        foot: `<button class="btn ghost" data-tutup>Batal</button><button class="btn primary" id="mnOk">Ajukan</button>` });
      m.$('[data-tutup]').onclick = m.close;
      m.$('#mnOk').onclick = async () => { const d = formData(m.$('#fMn')); d.KasID = kas; d.trxIds = []; d._idem = idem; if (await aksi(m.$('#mnOk'), 'pengisian.create', d)) { m.close(); App.segarkan('basis:', 'psn:', 'inbox'); } };
    },
    async terima(el) {
      const kas = App.kasPilih(), b = Store.peek('basis:' + kas), a = b && b.aktif[0];
      if (!a) return;
      if (this.up && this.up.sibuk()) return toast('Tunggu unggahan selesai.', 'warn');
      const sb = $('#psSumber') ? $('#psSumber').value : '', rk = sb && App.kasList(true).find(x => x.KasID === sb);
      if (!await Modal.confirm({ title: 'Catat dana diterima?', msg: `Saldo kas akan bertambah <b>${rp(a.Nominal)}</b>.${rk ? ` Saldo <b>${esc(rk.Nama)}</b> berkurang dengan jumlah yang sama.` : ''} Pastikan dana benar-benar sudah diterima.`, ok: 'Catat Dana Diterima' })) return;
      if (await aksi(el, 'pengisian.receive', { PengisianID: a.PengisianID, SumberKasID: sb, lampiran: this.up ? this.up.ids() : [] })) { if (this.up) this.up.reset(); this.sel = null; App.segarkan('basis:', 'psn:', 'trx:', 'mut:', 'bukti', 'kasList', 'lap:'); }
    },
    async buktiPsn(el) { const r = await API.call('bukti.list', {}); const l = r.success ? r.data.rows.filter(x => x.RefID === el.dataset.id) : []; if (l[0]) lihatLampiran(l[0].LampiranID, l[0].NamaFile); else toast('Lampiran tidak ditemukan.', 'warn'); }
  }
};

// =====================================================================
// APPROVAL
// =====================================================================
Pages.approval = {
  sel: null, q: '', chip: '',
  view(el, q) {
    if (q.id) this.sel = q.id;
    el.innerHTML = `<div class="ph"><div><div class="ey">Antrean Persetujuan <span>• ${App.kas === 'ALL' ? 'Semua kas' : esc((App.kasById(App.kas) || {}).Kode + ': ' + (App.kasById(App.kas) || {}).Nama)}</span></div><h1>Inbox Persetujuan <span class="badge st-pending" id="apN">…</span></h1></div>
      <div class="row"><div class="card tight row nowrap"><span class="ki">${ic('cash')}</span><div><div class="small muted">Total Nominal Antrean</div><b class="num" id="apTot">—</b></div></div><div class="card tight row nowrap"><span class="ki g">${ic('clock')}</span><div><div class="small muted">Rata-rata SLA</div><b id="apSla">—</b></div></div></div></div>
      <div class="grid g-37" style="align-items:start"><div class="stack"><div class="card tight"><div class="srch" style="max-width:none">${ic('search')}<input class="inp" placeholder="Cari pemohon atau nomor…" data-inp="cari" value="${esc(this.q)}"></div>
        <div class="pills" style="margin-top:12px" id="apChips"></div></div><div class="stack" id="apList">${skel(4, 60)}</div></div><div id="apDetail"></div></div>`;
  },
  items() {
    const d = Store.peek('inbox'); if (!d) return [];
    const q = this.q.toLowerCase(), hari = hariIni();
    return d.items.filter(i => (!q || (i._no + ' ' + (i.PemohonNama || i.DiajukanNama || i.DibuatNama || '') + ' ' + (i.Keperluan || '')).toLowerCase().includes(q))
      && (!this.chip || (this.chip === 'p' ? i._nominal > 2000000 || (i.TglKebutuhan && i.TglKebutuhan <= geserHari(hari, 1)) : String(i._waktu).slice(0, 10) === hari)));
  },
  paint() {
    const d = Store.get('inbox', 'approval.inbox', {}, 15000);
    if (!d) { $('#apList').innerHTML = errBox('inbox') || skel(4, 60); return; }
    $('#apN').textContent = d.items.length + ' Menunggu';
    $('#apTot').textContent = rp(d.totalNominal);
    $('#apSla').textContent = d.slaJam === null ? '—' : String(d.slaJam).replace('.', ',') + ' Jam';
    $('#apChips').innerHTML = [['', 'Semua (' + d.items.length + ')'], ['p', 'Prioritas'], ['h', 'Hari Ini']].map(c => `<button class="pill dark ${this.chip === c[0] ? 'on' : ''}" data-act="chip" data-v="${c[0]}">${c[1]}</button>`).join('');
    const list = this.items();
    if (!list.some(i => i._id === this.sel)) this.sel = list[0] ? list[0]._id : null;
    $('#apList').innerHTML = list.length ? list.map(i => { const nama = i.PemohonNama || i.DiajukanNama || i.DibuatNama; return `<div class="inbox-it ${i._id === this.sel ? 'on' : ''}" data-act="pilih" data-id="${esc(i._id)}" tabindex="0">
      <div class="row between nowrap"><span class="row nowrap" style="gap:10px;min-width:0">${ava(nama)}<span style="min-width:0"><b style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(nama)}${i.PemohonID === App.me.UserID ? ' <span class="chip blue">Anda</span>' : ''}</b><span class="small muted">${esc(i._no)} • <b style="color:var(--blue)">${esc(i.SekolahNama || '-')}</b></span></span></span><b class="num" style="white-space:nowrap">${i._tipe === 'Rekonsiliasi' ? 'Selisih ' + rp(i._nominal) : rp(i._nominal)}</b></div>
      <div class="row between"><span class="chip">${esc(i._tipe === 'Pengajuan' ? i.KategoriNama : i._tipe)}</span><span class="small muted">• ${relatif(i._waktu)}</span>${badge('Menunggu')}</div></div>`; }).join('')
      : `<div class="card empty">${ic('checkC')}Tidak ada item yang menunggu persetujuan Anda. 🎉</div>`;
    const it = list.find(i => i._id === this.sel);
    $('#apDetail').innerHTML = it ? this.detail(it) : '';
    if (it) this.muatPratinjau(it);
  },
  detail(i) {
    const lamp = i.Lampiran || [];
    const atas = (judul, sub, nominal, label) => `<div class="card"><div class="row between" style="align-items:flex-start;gap:16px"><div class="row nowrap" style="align-items:flex-start;gap:14px;min-width:0">${ava(i.PemohonNama || i.DiajukanNama || i.DibuatNama, 'lg')}<div style="min-width:0"><div class="row"><b class="blue code">${esc(i._no)}</b>${badge('Menunggu')}</div><h3 style="font-size:21px;line-height:28px;margin:4px 0">${esc(judul)}</h3><div class="muted">${sub}</div></div></div>
      <div style="text-align:right"><div class="small muted">${label}</div><div style="font-size:28px;font-weight:700;white-space:nowrap" class="num">${rp(nominal)}</div></div></div>`;
    const st = k => { const a = (i.Riwayat || []).filter(r => r.Tahap === k + 1 && r.Keputusan === 'Setuju').pop(); return k < i.Tahap ? ['ok', 'check', 'Disetujui • ' + (a ? a.Nama : '')] : k === i.Tahap ? ['now', 'hour', 'Menunggu Anda'] : ['', 'clock', 'Menunggu Tahap ' + k]; };
    const rantaiHtml = `<div class="small b muted" style="letter-spacing:.08em;margin:20px 0 8px">RANTAI PERSETUJUAN · ${esc(i.SekolahNama || '')}</div><div class="chain">${(i.Rantai || []).map((x, k) => { const s = st(k); return `<div class="st"><span class="ic ${s[0]}">${ic(s[1], 'sm')}</span><div><b>${k + 1}. ${esc((ROLE_RANTAI[x] || [x])[0])}</b><small class="${s[0] === 'ok' ? 'green' : s[0] === 'now' ? 'amber' : ''}">${esc(s[2])}</small></div></div>`; }).join('')}</div>`;
    let isi = '';
    if (i._tipe === 'Pengajuan') {
      isi = atas(i.Keperluan, `Diajukan oleh ${esc(i.PemohonNama)} (Bendahara ${esc(i.UnitNama)}) • ${tglJam(i.DiajukanPada)}`, i.Nominal, 'Total Pengajuan') +
        `${rantaiHtml}
        <div class="grid g-73" style="margin-top:20px;gap:20px"><div><div class="small b muted" style="letter-spacing:.08em;margin-bottom:8px">RINCIAN PENGELUARAN</div><p style="margin:0 0 12px">${esc(i.Keperluan)}</p>
        ${(i.Items || []).map(t => `<div class="row between" style="background:#F5F9F6;border-radius:8px;padding:10px 14px;margin-bottom:6px"><span>${esc(t.Uraian)} (${t.Qty} ${t.Qty > 1 ? 'unit' : 'unit'})</span><b class="num">${rp(t.Subtotal)}</b></div>`).join('')}
        <div class="small muted" style="margin:10px 0">Kategori ${esc(i.KategoriNama)} • ${esc(i.Jenis)} • ${esc(i.Metode)}${i.Vendor ? ' • ' + esc(i.Vendor) : ''}${i.TglKebutuhan ? ' • dibutuhkan ' + tgl(i.TglKebutuhan) : ''}</div>
        ${i.Catatan ? `<div class="note">${ic('info', 'sm')}<span><b style="display:block">Catatan Pemohon</b>${esc(i.Catatan)}</span></div>` : ''}</div>
        <div><div class="small b muted" style="letter-spacing:.08em;margin-bottom:8px">PRATINJAU LAMPIRAN BUKTI</div>${lamp.length ? `<div class="preview-img" id="apPrev" data-act="lihatLamp" data-id="${esc(lamp[0].LampiranID)}" data-nama="${esc(lamp[0].NamaFile)}" style="cursor:zoom-in">${ic(lamp[0].Mime === 'application/pdf' ? 'pdf' : 'clip', 'lg')}<div class="cap"><span><b>${esc(lamp[0].NamaFile)}</b><br>${Math.round(lamp[0].Ukuran / 1024)} KB</span>${ic('zoom')}</div></div>${lamp.length > 1 ? `<div style="margin-top:8px">${daftarLampiran(lamp.slice(1))}</div>` : ''}` : '<div class="note">Tidak ada lampiran.</div>'}</div></div></div>`;
    } else if (i._tipe === 'Pengisian') {
      isi = atas('Pengisian Dana ' + i.KasNama, `Diajukan oleh ${esc(i.DiajukanNama)} • ${tgl(i.Tanggal)} • ${i.JumlahTrx} transaksi dasar`, i.Nominal, 'Nominal Pengisian') + rantaiHtml +
        `<div class="tbl-wrap" style="margin-top:18px"><table class="tbl compact"><thead><tr><th>Transaksi</th><th>Tanggal</th><th>Keterangan</th><th class="r">Nominal</th></tr></thead><tbody>${(i.Trx || []).map(t => `<tr><td class="code b">${esc(t.NoTransaksi)}</td><td>${tgl(t.Tanggal)}</td><td>${esc(t.Deskripsi)}<span class="sub">${esc(t.KategoriNama)}</span></td><td class="rp b">${rp(t.Nominal)}</td></tr>`).join('') || `<tr><td colspan="4">Pengisian manual: ${esc(i.Catatan)}</td></tr>`}</tbody></table></div>${lamp.length ? '<div style="margin-top:12px">' + daftarLampiran(lamp) + '</div>' : ''}</div>`;
    } else {
      const rinci = (() => { try { return JSON.parse(i.Rincian || '[]'); } catch (e) { return []; } })();
      isi = atas('Rekonsiliasi ' + i.KasNama, `Dibuat oleh ${esc(i.DibuatNama)} • tanggal opname ${tgl(i.Tanggal)}`, i.Selisih, 'Selisih (Fisik − Sistem)') + rantaiHtml +
        `<div class="grid g3" style="margin-top:18px">${kpi('Saldo Sistem', rp(i.SaldoSistem))}${kpi('Saldo Fisik', rp(i.SaldoFisik))}${kpi('Selisih', `<span class="${i.Selisih < 0 ? 'red' : i.Selisih > 0 ? 'amber' : 'green'}">${rp(i.Selisih)}</span>`)}</div>
        ${i.Alasan ? `<div class="note" style="margin-top:14px">${ic('info', 'sm')}<span><b style="display:block">Alasan Selisih</b>${esc(i.Alasan)}</span></div>` : ''}
        ${rinci.filter(r => r.jumlah).length ? `<div class="small muted" style="margin-top:12px">Rincian: ${rinci.filter(r => r.jumlah).map(r => rp(r.pecahan) + ' × ' + r.jumlah).join(' · ')}</div>` : ''}
        ${i.Selisih ? `<div class="banner warn" style="margin-top:14px">${ic('alert')}<span>Jika disetujui, sistem membuat transaksi <b>penyesuaian ${rp(i.Selisih)}</b> agar saldo sistem sama dengan saldo fisik.</span></div>` : ''}${lamp.length ? '<div style="margin-top:12px">' + daftarLampiran(lamp) + '</div>' : ''}</div>`;
    }
    const revisi = i._tipe === 'Pengajuan' && App.set('REVISI_AKTIF') === 'ya';
    return isi + `<div class="card actbar" style="margin-top:16px;box-shadow:var(--sh-h)"><span class="row muted">${ic('shieldC')} Tindakan dicatat dalam Audit Trail</span><div class="row">
      <button class="btn danger" data-act="putus" data-k="Tolak">${ic('x')} Tolak</button>${revisi ? `<button class="btn warn" data-act="putus" data-k="Revisi">${ic('revisi')} Minta Revisi</button>` : ''}<button class="btn success" data-act="putus" data-k="Setuju">${ic('check')} Setujui</button></div></div>`;
  },
  async muatPratinjau(i) {
    const l = (i.Lampiran || [])[0]; if (!l || l.Mime === 'application/pdf') return;
    const f = await ambilLampiran(l.LampiranID); const el = $('#apPrev');
    if (f && el && el.dataset.id === l.LampiranID) { el.style.backgroundImage = `url("${f.url}")`; const s = $('svg', el); if (s && s.parentNode === el) s.remove(); }
  },
  acts: {
    cari(el) { this.q = el.value; clearTimeout(this._tq); this._tq = setTimeout(() => this.paint(), 150); },
    cari: debounce(function (el) { Pages.approval.q = el.value; Pages.approval.paint(); }, 200),
    chip(el) { this.chip = el.dataset.v; this.paint(); },
    pilih(el) { this.sel = el.dataset.id; this.paint(); if (window.innerWidth < 1100) $('#apDetail').scrollIntoView({ behavior: 'smooth' }); },
    async putus(el) {
      const it = (Store.peek('inbox') || { items: [] }).items.find(i => i._id === this.sel); if (!it) return;
      const k = el.dataset.k;
      const v = await Modal.confirm({ title: (k === 'Setuju' ? 'Setujui ' : k === 'Tolak' ? 'Tolak ' : 'Minta revisi ') + it._no + '?', msg: k === 'Setuju' ? `Anda menyetujui <b>${esc(it._no)}</b> senilai <b>${rp(it._nominal)}</b>.` : k === 'Tolak' ? 'Penolakan wajib disertai alasan dan akan dikirim ke pemohon.' : 'Pengajuan dikembalikan ke pemohon untuk diperbaiki.',
        input: k === 'Setuju' ? 'Catatan (opsional)' : k === 'Tolak' ? 'Alasan penolakan' : 'Catatan revisi', min: k === 'Setuju' ? 0 : 5, ok: k === 'Setuju' ? 'Setujui' : k === 'Tolak' ? 'Tolak' : 'Kirim revisi', danger: k === 'Tolak' });
      if (v === false) return;
      if (await aksi(el, 'approval.decide', { tipe: it._tipe, id: it._id, keputusan: k, catatan: v === true ? '' : v })) { this.sel = null; App.segarkan('inbox', 'pengajuan', 'basis:', 'psn:', 'rekon'); }
    }
  }
};

// =====================================================================
// BUKTI TRANSAKSI
// =====================================================================
Pages.bukti = {
  tab: 'semua',
  view(el, q) {
    if (q.tab) this.tab = q.tab;
    el.innerHTML = `<div class="ph"><div><div class="ey">Dokumen Pendukung</div><h1>Bukti Transaksi</h1><p>Semua bukti tersimpan terproteksi di Google Drive pemilik aplikasi dan hanya dapat dibuka sesuai hak akses.</p></div></div>
      <div class="row between"><div class="tabs" id="bkTabs"></div><div class="srch" style="max-width:320px">${ic('search')}<input class="inp" placeholder="Cari nama file atau nomor…" data-tv-q="bk" data-tvq2="tb"></div></div>
      <div class="card flush" id="bkWrap">${skel(6, 26)}</div>`;
    this.tv = new TView({ id: 'bk', key: 'LampiranID', per: 12, text: r => r.NamaFile + ' ' + r.RefNo + ' ' + r.RefKet + ' ' + r.Pengunggah,
      cols: [{ k: 'NamaFile', l: 'File', sort: true, f: r => `<span class="row nowrap" style="gap:10px"><span class="ki ${r.Mime === 'application/pdf' ? 'r' : ''}" style="width:32px;height:32px">${ic(r.Mime === 'application/pdf' ? 'pdf' : 'clip', 'sm')}</span><span><b>${esc(r.NamaFile)}</b><span class="sub">${Math.round(r.Ukuran / 1024)} KB${r.Terkunci === 'ya' ? ' · ' + ic('lock', 'sm') + ' disahkan' : ''}</span></span></span>` },
        { k: 'RefNo', l: 'Dokumen', sort: true, f: r => `<b class="code">${esc(r.RefNo)}</b><span class="sub">${esc(r.RefTipe)} · ${esc(r.RefKet)}</span>` }, { k: 'RefNominal', l: 'Nominal', r: true, sort: true, cls: 'rp', f: r => rp(r.RefNominal) },
        { k: 'Pengunggah', l: 'Diunggah', sort: true, f: r => `${esc(r.Pengunggah)}<span class="sub">${tglJam(r.Waktu)}</span>` },
        { k: 'x', l: '', r: true, f: r => `<span class="row nowrap end"><button class="btn xs soft" data-act="lihatLamp" data-id="${esc(r.LampiranID)}" data-nama="${esc(r.NamaFile)}">${ic('eye', 'sm')} Lihat</button>${r.Terkunci !== 'ya' && (r.DiunggahOleh === App.me.UserID || App.keuangan()) ? `<button class="btn xs ghost" data-act="hapus" data-id="${esc(r.LampiranID)}" aria-label="Hapus">${ic('trash', 'sm')}</button>` : ''}</span>` }], empty: 'Belum ada bukti.', emptyIc: 'clip' });
    this.tv2 = new TView({ id: 'tb', key: 'TrxID', per: 12, text: r => r.NoTransaksi + ' ' + r.Deskripsi,
      cols: [{ k: 'Tanggal', l: 'Tanggal', sort: true, f: r => tgl(r.Tanggal) }, { k: 'NoTransaksi', l: 'No. Transaksi', f: r => `<b class="code">${esc(r.NoTransaksi)}</b>` }, { k: 'Deskripsi', l: 'Keterangan' }, { k: 'KasKode', l: 'Kas' },
        { k: 'Nominal', l: 'Nominal', r: true, cls: 'rp b', sort: true, f: r => rp(r.Nominal) }, { k: 'x', l: '', r: true, f: r => App.keuangan() ? `<button class="btn xs primary" data-act="unggah" data-id="${esc(r.TrxID)}" data-no="${esc(r.NoTransaksi)}">${ic('cloud', 'sm')} Unggah</button>` : '' }],
      empty: 'Semua transaksi sudah memiliki bukti. 👍', emptyIc: 'checkC' });
  },
  paint() {
    const d = Store.get('bukti', 'bukti.list', {}, 20000);
    $('#bkTabs').innerHTML = `<button class="tab ${this.tab === 'semua' ? 'on' : ''}" data-act="tab" data-v="semua">Semua Bukti <span class="n">${d ? d.rows.length : '…'}</span></button>${App.pemantau() ? `<button class="tab ${this.tab === 'tanpa' ? 'on' : ''}" data-act="tab" data-v="tanpa">Transaksi Tanpa Bukti <span class="n st-rejected">${d ? d.tanpaBukti.length : '…'}</span></button>` : ''}`;
    const inp = $('[data-tv-q]'); if (inp) inp.dataset.tvQ = this.tab === 'semua' ? 'bk' : 'tb';
    if (!d) { $('#bkWrap').innerHTML = errBox('bukti') || skel(6, 26); return; }
    $('#bkWrap').innerHTML = `<div id="tv-${this.tab === 'semua' ? 'bk' : 'tb'}"></div>`;
    if (this.tab === 'semua') this.tv.set(d.rows).paint(); else this.tv2.set(d.tanpaBukti).paint();
  },
  acts: {
    tab(el) { this.tab = el.dataset.v; this.paint(); },
    async hapus(el) { const al = await Modal.confirm({ title: 'Hapus lampiran?', msg: 'File akan dipindahkan ke sampah Google Drive. Tindakan dicatat di audit.', input: 'Alasan', min: 3, danger: true, ok: 'Hapus' });
      if (al && await aksi(el, 'bukti.delete', { LampiranID: el.dataset.id, alasan: al })) App.segarkan('bukti', 'trx:'); },
    unggah(el) {
      const m = Modal.open({ title: 'Unggah bukti ' + esc(el.dataset.no), body: '<div id="ubUp"></div>', foot: '<button class="btn primary" data-tutup>Selesai</button>' });
      m.$('[data-tutup]').onclick = m.close;
      Unggah.pasang(m.$('#ubUp'), { refTipe: 'Transaksi', refId: el.dataset.id, onDone: () => { toast('Bukti terunggah & transaksi terverifikasi.'); Store.stale('bukti', 'trx:', 'dash'); } });
    }
  }
};
