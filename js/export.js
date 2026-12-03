/* export.js — Ekspor laporan ke Excel (.xlsx), PDF, CSV, dan Print. Pustaka dimuat hanya saat dibutuhkan. */
'use strict';

const Ekspor = (() => {
  const muat = {};
  const skrip = src => muat[src] || (muat[src] = new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => { delete muat[src]; rej(new Error('Gagal memuat pustaka')); }; document.head.appendChild(s); }));
  const LIB = { xlsx: 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js', pdf: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js', at: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js' };
  const namaFile = (o, ext) => (o.judul || 'laporan').toLowerCase().replace(/[^a-z0-9]+/g, '-') + (o.dari ? '_' + o.dari : '_' + hariIni()) + (o.sampai ? '_' + o.sampai : '') + '.' + ext;
  const nilai = (c, r) => { const v = r[c.k]; if (c.t === 'rp' || c.t === 'num' || c.t === 'pct') return v === '' || v === undefined || v === null ? '' : Number(v); if (c.t === 'tgl') return tgl(v); return v == null ? '' : String(v); };
  const teks = (c, r) => { const v = r[c.k]; if (c.t === 'rp') return v === '' || v === undefined ? '' : rp(v); if (c.t === 'pct') return String(v).replace('.', ',') + '%'; return String(nilai(c, r)); };
  const kepala = o => [App.set('NAMA_ORG') || 'Kas Kecil Digital', o.judul, o.info || 'Periode: ' + (o.dari ? tgl(o.dari) : '-') + ' s/d ' + (o.sampai ? tgl(o.sampai) : '-'), 'Dibuat: ' + new Date().toLocaleString('id-ID') + ' oleh ' + App.me.Nama];
  const catat = (o, fmt) => API.call('laporan.logExport', { jenis: o.jenis, judul: o.judul, format: fmt, dari: o.dari, sampai: o.sampai, baris: o.rows.length });
  const unduh = (blob, nama) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); };

  function csv(o) {
    const q = s => { s = String(s == null ? '' : s); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const baris = kepala(o).map(q).concat(['', o.kolom.map(c => q(c.l)).join(',')]).concat(o.rows.map(r => o.kolom.map(c => q(nilai(c, r))).join(',')));
    unduh(new Blob(['﻿' + baris.join('\r\n')], { type: 'text/csv;charset=utf-8' }), namaFile(o, 'csv'));
  }
  async function xlsx(o) {
    await skrip(LIB.xlsx);
    const X = window.XLSX, aoa = kepala(o).map(x => [x]).concat([[], o.kolom.map(c => c.l)]).concat(o.rows.map(r => o.kolom.map(c => nilai(c, r))));
    const tot = o.kolom.map((c, i) => i === 0 ? 'TOTAL' : c.t === 'rp' && (c.jumlah !== undefined ? c.jumlah : !/Saldo|Batas/.test(c.k)) ? o.rows.reduce((s, r) => s + (Number(r[c.k]) || 0), 0) : '');
    if (o.kolom.some(c => c.t === 'rp')) aoa.push(tot);
    const ws = X.utils.aoa_to_sheet(aoa), h0 = 5;
    ws['!cols'] = o.kolom.map(c => ({ wch: Math.min(48, Math.max(c.l.length + 2, ...o.rows.slice(0, 200).map(r => teks(c, r).length + 1))) }));
    o.kolom.forEach((c, j) => { if (c.t !== 'rp') return; for (let i = h0 + 1; i < aoa.length; i++) { const ref = X.utils.encode_cell({ r: i, c: j }); if (ws[ref] && typeof ws[ref].v === 'number') ws[ref].z = '"Rp"#,##0;[Red]-"Rp"#,##0'; } });
    ws['!autofilter'] = { ref: X.utils.encode_range({ r: h0, c: 0 }, { r: aoa.length - 1, c: o.kolom.length - 1 }) };
    const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, (o.judul || 'Laporan').slice(0, 30).replace(/[\\/?*[\]:]/g, ''));
    X.writeFile(wb, namaFile(o, 'xlsx'));
  }
  async function pdf(o) {
    await skrip(LIB.pdf); await skrip(LIB.at);
    const doc = new window.jspdf.jsPDF({ orientation: o.kolom.length > 5 ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' }), K = kepala(o);
    doc.setFontSize(13); doc.setFont(undefined, 'bold'); doc.text(K[0], 14, 14); doc.setFontSize(11); doc.text(K[1], 14, 21);
    doc.setFont(undefined, 'normal'); doc.setFontSize(8.5); doc.setTextColor(90); doc.text(K[2] + '   •   ' + K[3], 14, 27);
    const kanan = {}; o.kolom.forEach((c, i) => { if (['rp', 'num', 'pct'].includes(c.t)) kanan[i] = { halign: 'right' }; });
    const foot = o.kolom.some(c => c.t === 'rp') ? [o.kolom.map((c, i) => i === 0 ? 'TOTAL' : c.t === 'rp' && (c.jumlah !== undefined ? c.jumlah : !/Saldo|Batas/.test(c.k)) ? rp(o.rows.reduce((s, r) => s + (Number(r[c.k]) || 0), 0)) : '')] : undefined;
    doc.autoTable({ startY: 31, head: [o.kolom.map(c => c.l)], body: o.rows.map(r => o.kolom.map(c => teks(c, r))), foot, showFoot: 'lastPage', styles: { fontSize: 8, cellPadding: 1.8 },
      headStyles: { fillColor: [15, 42, 74] }, footStyles: { fillColor: [234, 241, 255], textColor: 20 }, columnStyles: kanan, alternateRowStyles: { fillColor: [247, 249, 252] },
      didDrawPage: () => { const n = doc.internal.getNumberOfPages(); doc.setFontSize(7.5); doc.setTextColor(120); doc.text('Kas Kecil Digital • Halaman ' + n, 14, doc.internal.pageSize.getHeight() - 6); } });
    doc.save(namaFile(o, 'pdf'));
  }
  function cetakHTML(html) { $('#print-area').innerHTML = html; setTimeout(() => window.print(), 50); }
  function print(o) {
    const K = kepala(o);
    cetakHTML(`<h2 style="margin:0">${esc(K[0])}</h2><h3 style="margin:4px 0">${esc(K[1])}</h3><div style="margin-bottom:10px;color:#444">${esc(K[2])} • ${esc(K[3])}</div>
      <table><thead><tr>${o.kolom.map(c => `<th>${esc(c.l)}</th>`).join('')}</tr></thead><tbody>${o.rows.map(r => `<tr>${o.kolom.map(c => `<td class="${['rp', 'num', 'pct'].includes(c.t) ? 'r' : ''}">${esc(teks(c, r))}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
  }
  async function jalankan(fmt, o) {
    if (!o.rows.length && !await Modal.confirm({ title: 'Laporan kosong', msg: 'Tidak ada baris data pada filter ini. Tetap ekspor?' })) return;
    try {
      if (fmt === 'csv') csv(o); else if (fmt === 'xlsx') await xlsx(o); else if (fmt === 'pdf') await pdf(o); else print(o);
      catat(o, fmt); if (fmt !== 'print') toast('Laporan ' + fmt.toUpperCase() + ' diunduh.');
    } catch (e) {
      toast('Pustaka ekspor tidak dapat dimuat (offline?). Menggunakan ' + (fmt === 'xlsx' ? 'CSV' : 'Print') + '.', 'warn');
      if (fmt === 'xlsx') csv(o); else print(o); catat(o, fmt === 'xlsx' ? 'csv' : 'print');
    }
  }
  function pilih(o) {
    const m = Modal.open({ title: 'Ekspor ' + esc(o.judul), body: `<p class="muted" style="margin-top:0">${o.rows.length} baris akan diekspor. Waktu pembuatan & nama pengekspor dicantumkan dan tercatat di audit trail.</p>
      <div class="row"><button class="exp-btn x" data-f="xlsx">${ic('sheet', 'sm')} Excel (.xlsx)</button><button class="exp-btn p" data-f="pdf">${ic('pdf', 'sm')} PDF</button><button class="exp-btn c" data-f="csv">${ic('csv', 'sm')} CSV</button><button class="btn dark sm" data-f="print">${ic('print', 'sm')} Print</button></div>` });
    $('.mb', m.el).addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (b) { m.close(); jalankan(b.dataset.f, o); } });
  }
  return { jalankan, pilih, cetakHTML };
})();
