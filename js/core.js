/* Penyimpanan browser yang aman: bila localStorage ditolak (mode privat / bingkai tertanam), pakai memori agar aplikasi tetap jalan. */
const LS = (() => {
  let asli = null; try { asli = window.localStorage; asli.setItem('__kkd', '1'); asli.removeItem('__kkd'); } catch (e) { asli = null; }
  const mem = {};
  return {
    getItem(k) { try { return asli ? asli.getItem(k) : (k in mem ? mem[k] : null); } catch (e) { return null; } },
    setItem(k, v) { try { if (asli) asli.setItem(k, String(v)); else mem[k] = String(v); } catch (e) { } },
    removeItem(k) { try { if (asli) asli.removeItem(k); else delete mem[k]; } catch (e) { } },
    keys() { try { return asli ? Object.keys(asli) : Object.keys(mem); } catch (e) { return []; } }
  };
})();
window.LS = LS;
/* core.js — utilitas, ikon, API (batch + dedupe + SWR cache), komponen UI, grafik SVG, unggah bukti */
'use strict';

// ================= Utilitas =================
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rp = n => { n = Math.round(Number(n) || 0); return (n < 0 ? '-Rp' : 'Rp') + Math.abs(n).toLocaleString('id-ID'); };
const rpS = n => { n = Number(n) || 0; const a = Math.abs(n), s = n < 0 ? '-' : '';
  if (a >= 1e9) return s + 'Rp' + (a / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + 'M';
  if (a >= 1e6) return s + 'Rp' + (a / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + 'Jt';
  if (a >= 1e3) return s + 'Rp' + (a / 1e3).toLocaleString('id-ID', { maximumFractionDigits: 0 }) + 'Rb';
  return s + 'Rp' + a; };
const angka = n => (Number(n) || 0).toLocaleString('id-ID');
const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const BLN_P = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const tgl = s => { s = String(s || ''); if (!/^\d{4}-\d{2}-\d{2}/.test(s)) return s || '-'; return +s.slice(8, 10) + ' ' + BLN[+s.slice(5, 7) - 1] + ' ' + s.slice(0, 4); };
const tglJam = s => { s = String(s || ''); return s.length > 10 ? tgl(s) + ', ' + s.slice(11, 16) : tgl(s); };
const bulanNama = ym => BLN_P[+ym.slice(5, 7) - 1] + ' ' + ym.slice(0, 4);
const hariIni = () => { const d = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4); return d.toISOString().slice(0, 10); };
const geserHari = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const relatif = s => { if (!s) return '';
  if (String(s).length === 10) { const h = hariIni(); return s === h ? 'Hari ini' : s === geserHari(h, -1) ? 'Kemarin' : tgl(s); } const t = new Date(String(s).length > 10 ? s : s + 'T00:00:00').getTime(), d = (Date.now() - t) / 1000;
  if (!isFinite(d)) return ''; if (d < 60) return 'baru saja'; if (d < 3600) return Math.floor(d / 60) + ' mnt lalu'; if (d < 86400) return Math.floor(d / 3600) + ' jam lalu';
  if (d < 172800) return 'Kemarin'; if (d < 604800) return Math.floor(d / 86400) + ' hari lalu'; return tgl(String(s).slice(0, 10)); };
const inisial = n => String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const WARNA_AVA = [['#DDEFE3', '#3730a3'], ['#dcfce7', '#166534'], ['#fef3c7', '#92400e'], ['#fee2e2', '#991b1b'], ['#e0f2fe', '#075985'], ['#f3e8ff', '#6b21a8'], ['#0F2A4A', '#fff']];
const ava = (n, cls) => { let h = 0; String(n).split('').forEach(c => { h = (h * 31 + c.charCodeAt(0)) >>> 0; }); const w = WARNA_AVA[h % WARNA_AVA.length];
  return `<span class="ava ${cls || ''}" style="background:${w[0]};color:${w[1]}">${esc(inisial(n))}</span>`; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const parseRp = v => Number(String(v || '').replace(/[^\d-]/g, '')) || 0;
const fmtInputRp = el => { const n = parseRp(el.value); el.value = n ? n.toLocaleString('id-ID') : ''; };

// ================= Ikon (SVG garis) =================
const ICON = {
  grid: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M12 10v8M14.5 11.5h-3.25a1.25 1.25 0 0 0 0 2.5h1.5a1.25 1.25 0 0 1 0 2.5H9.5"/>',
  receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6M16 12H8M13 16H8"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M15 15h4M17 13v4"/>',
  checkC: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  clip: '<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
  clipCheck: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
  chart: '<path d="M3 3v18h18"/><path d="M8 17V9M13 17V5M18 17v-4"/>',
  shapes: '<path d="M8.3 10a.7.7 0 0 1-.63-1.08L11.4 3a.7.7 0 0 1 1.2-.04L16.3 8.9a.7.7 0 0 1-.57 1.1Z"/><rect x="3" y="14" width="7" height="7" rx="1"/><circle cx="17.5" cy="17.5" r="3.5"/>',
  building: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  history: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5M12 7v5l4 2"/>',
  gear: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  down: '<path d="m6 9 6 6 6-6"/>', right: '<path d="m9 18 6-6-6-6"/>', up: '<path d="m18 15-6-6-6 6"/>', left: '<path d="m15 18-6-6 6-6"/>',
  plus: '<path d="M5 12h14M12 5v14"/>', plusC: '<circle cx="12" cy="12" r="10"/><path d="M8 12h8M12 8v8"/>',
  dl: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
  cloud: '<path d="M4 14.9A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 2.5 8.2"/><path d="M12 12v9M16 16l-4-4-4 4"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68M6.61 6.61A13.53 13.53 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61M2 2l20 20"/>',
  edit: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
  trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
  filter: '<path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z"/>',
  cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  aDown: '<path d="M12 5v14M19 12l-7 7-7-7"/>', aUp: '<path d="M12 19V5M5 12l7-7 7 7"/>', aRight: '<path d="M5 12h14M12 5l7 7-7 7"/>',
  aDL: '<path d="M17 7 7 17M17 17H7V7"/>', aUR: '<path d="M7 7h10v10M7 17 17 7"/>',
  print: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  swap: '<path d="m16 3 4 4-4 4M20 7H4M8 21l-4-4 4-4M4 17h16"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4M12 17h.01"/>',
  alertC: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
  shieldC: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/><circle cx="12" cy="16" r=".5"/>',
  user: '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
  send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  hour: '<path d="M5 22h14M5 2h14M17 22v-4.17a2 2 0 0 0-.59-1.42L12 12l-4.41 4.41A2 2 0 0 0 7 17.83V22M7 2v4.17a2 2 0 0 0 .59 1.42L12 12l4.41-4.41A2 2 0 0 0 17 6.17V2"/>',
  trend: '<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>', trendDown: '<path d="m22 17-8.5-8.5-5 5L2 7"/><path d="M16 17h6v-6"/>',
  piggy: '<path d="M19 5c-1.5 0-2.8 1.4-3 2-3.5-1.5-11-.3-11 5 0 1.8 0 3 2 4.5V20h4v-2h3v2h4v-4c1-.5 1.7-1 2-2h2v-4h-2c0-1-.5-1.5-1-2V5z"/><path d="M2 9v1c0 1.1.9 2 2 2h1M16 11h.01"/>',
  cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>',
  bank: '<path d="M3 22h18M6 18v-7M10 18v-7M14 18v-7M18 18v-7M12 2l8 5H4z"/>',
  calc: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M16 14v4M16 10h.01M12 10h.01M8 10h.01M12 14h.01M8 14h.01M12 18h.01M8 18h.01"/>',
  db: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>',
  msg: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  zoom: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3M11 8v6M8 11h6"/>',
  key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  fileX: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4M9.5 12.5l5 5M14.5 12.5l-5 5"/>',
  sheet: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18"/>',
  pdf: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4M8 13h1.5a1.5 1.5 0 0 1 0 3H8v-3zm0 3v2M13 13v5h1a2 2 0 0 0 0-5h-1"/>',
  csv: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M8 10H6v4h2M13 10h-2v2h2v2h-2M16 10l1.5 4 1.5-4"/>',
  phone: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  revisi: '<path d="M13 21h8M3 7h10M3 12h6M3 17h4"/><path d="M17.5 7.5 20 10l-6 6h-2.5v-2.5z"/>',
  book: '<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01" stroke-width="3"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>'
};
const ic = (n, cls) => `<svg class="i ${cls || ''}" viewBox="0 0 24 24" aria-hidden="true">${ICON[n] || ''}</svg>`;

// ================= Status → badge =================
const STATUS_CLS = {
  'Draft': 'st-draft', 'Diajukan': 'st-pending', 'Menunggu Approval': 'st-pending', 'Menunggu': 'st-pending', 'Revisi': 'st-revisi', 'Disetujui': 'st-approved',
  'Ditolak': 'st-rejected', 'Dibayar': 'st-paid', 'Selesai': 'st-done', 'Dibatalkan': 'st-cancel', 'Dana Diterima': 'st-done', 'Aktif': 'st-approved',
  'Nonaktif': 'st-draft', 'Terverifikasi': 'st-approved', 'Belum': 'st-pending', 'Belum Verifikasi': 'st-pending', 'Masuk': 'st-paid', 'Sah': 'st-approved',
  'Antri': 'st-pending', 'Terkirim': 'st-approved', 'Gagal': 'st-rejected', 'Berjalan': 'st-pending', 'Tunai': 'st-approved', 'Bank': 'st-paid', 'Transfer': 'st-paid',
  APPROVE: 'st-approved', REJECT: 'st-rejected', UPDATE: 'st-pending', CREATE: 'st-info', DISBURSE: 'st-paid', CANCEL: 'st-cancel', LOGIN: 'st-draft', LOGOUT: 'st-draft',
  LOGIN_GAGAL: 'st-rejected', FUNDING: 'st-approved', ADJUST: 'st-revisi', SETTING: 'st-navy', ROLE_CHANGE: 'st-navy', EXPORT: 'st-info', REVISE: 'st-revisi',
  RECONCILE: 'st-info', TRANSFER: 'st-paid', UPLOAD: 'st-info', VERIFY: 'st-approved', DELETE: 'st-rejected', PERIODE_KUNCI: 'st-navy', IMPORT: 'st-navy'
};
const LABEL_STATUS = { 'Menunggu Approval': 'Menunggu', 'Belum Verifikasi': 'Belum diverifikasi' };
const badge = s => `<span class="badge ${STATUS_CLS[s] || 'st-draft'}">${esc(LABEL_STATUS[s] || s)}</span>`;

// ================= Indikator memuat global =================
const Loader = (() => {
  let n = 0, t; const bar = () => $('#loadbar');
  return {
    on() { n++; clearTimeout(t); t = setTimeout(() => { if (n > 0) { bar().className = 'on'; } }, 120); },
    off() { n = Math.max(0, n - 1); if (!n) { clearTimeout(t); const b = bar(); if (b.className === 'on') { b.className = 'done'; setTimeout(() => { if (!n) b.className = ''; }, 600); } } }
  };
})();

// ================= API =================
const VERSI_APP = '1.2.0';   // samakan dengan APP_VERSION di Config.gs (backend) & VERSI di sw.js
/** Peringatan bila backend Apps Script belum di-deploy ulang dengan versi baru (penyebab umum "sudah diganti tapi belum berubah"). */
const CekVersi = {
  sudah: false,
  periksa(v) {
    if (!v || this.sudah || v === VERSI_APP) return;
    this.sudah = true;
    const el = document.createElement('div'); el.id = 'verBar';
    el.innerHTML = `<b>Backend masih versi ${esc(v)}</b>, aplikasi versi ${VERSI_APP}. Di Apps Script: <b>Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy</b>. <button type="button" aria-label="Tutup">×</button>`;
    el.querySelector('button').onclick = () => el.remove();
    document.body.appendChild(el);
  }
};
const API = (() => {
  const URL_ = () => (window.APP_CONFIG && window.APP_CONFIG.GAS_URL) || '';
  const READ = /^(boot|search|dashboard\.get|laporan\.get|setting\.get|periode\.list|approval\.inbox|wa\.(status|queue)|crm\.list|blast\.list|[a-z]+\.(list|get|mutasi|basis|saldo))$/;
  let token = LS.getItem('kkd_token') || '';
  let antre = [], tm = null, epoch = 0;
  const inflight = {};
  const handlers = { auth: () => { }, sandi: () => { } };

  async function kirim(body) {
    Loader.on();
    try {
      const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 45000);
      const r = await fetch(URL_(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), redirect: 'follow', signal: ctl.signal });
      clearTimeout(to);
      const txt = await r.text();
      try { const j = JSON.parse(txt); if (j && j.v) CekVersi.periksa(j.v); return j; } catch (e) { return { success: false, message: 'Server membalas tidak valid. Pastikan URL /exec benar dan akses Web App "Siapa saja".' }; }
    } catch (e) {
      return { success: false, message: navigator.onLine ? 'Tidak dapat terhubung ke server. Periksa URL backend / koneksi.' : 'Anda sedang offline. Periksa koneksi internet.', net: true };
    } finally { Loader.off(); }
  }
  function periksa(res) {
    if (res && res.code === 'AUTH') handlers.auth(res.message);
    if (res && res.code === 'GANTI_SANDI') handlers.sandi();
    return res;
  }
  function flush() {
    tm = null;
    const q = antre; antre = [];
    if (!q.length) return;
    if (q.length === 1) { kirim({ action: q[0].a, data: q[0].d, token }).then(r => q[0].res(periksa(r))); return; }
    kirim({ action: 'batch', data: { calls: q.map(x => ({ action: x.a, data: x.d })) }, token }).then(r => {
      if (r && r.success) q.forEach((x, i) => x.res(periksa(r.data.results[i])));
      else q.forEach(x => x.res(periksa(r)));
    });
  }
  function call(action, data) {
    data = data || {};
    if (!READ.test(action)) {                       // tulis: langsung, membatalkan berbagi permintaan baca
      epoch++;
      return kirim({ action, data, token }).then(periksa);
    }
    const k = epoch + '|' + action + '|' + JSON.stringify(data);
    if (inflight[k]) return inflight[k];             // permintaan kembar menumpang janji yang sama
    const p = new Promise(res => { antre.push({ a: action, d: data, res }); if (antre.length >= 12) flush(); else if (!tm) tm = setTimeout(flush, 0); });
    inflight[k] = p; p.finally(() => delete inflight[k]);
    return p;
  }
  return {
    call, on: (k, fn) => { handlers[k] = fn; },
    setToken(t) { token = t || ''; if (t) LS.setItem('kkd_token', t); else LS.removeItem('kkd_token'); },
    get token() { return token; },
    siap: () => /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(URL_()) && !/GANTI/.test(URL_()),
    url: URL_
  };
})();

// ================= Store: cache SWR (memori + localStorage) =================
const Store = (() => {
  let mem = {}, ns = '', simpanT;
  const inflight = {}, err = {};
  const persist = () => { clearTimeout(simpanT); simpanT = setTimeout(() => { try { LS.setItem('kkd_c_' + ns, JSON.stringify(mem)); } catch (e) { mem = {}; } }, 400); };
  return {
    init(user) { ns = user; try { mem = JSON.parse(LS.getItem('kkd_c_' + ns) || '{}'); } catch (e) { mem = {}; } Object.keys(mem).forEach(k => { mem[k].t = 0; }); },
    clear() { mem = {}; LS.keys().filter(k => k.indexOf('kkd_c_') === 0).forEach(k => LS.removeItem(k)); },
    peek(k) { return mem[k] ? mem[k].d : undefined; },
    put(k, d) { mem[k] = { d, s: JSON.stringify(d), t: Date.now() }; persist(); },
    err(k) { return err[k]; },
    /** Ambil data dari cache; bila basi/kosong → muat di latar dan gambar ulang saat berubah */
    get(k, action, params, ttl) {
      const c = mem[k];
      if (!c || Date.now() - c.t > (ttl || 30000)) this.load(k, action, params);
      return c ? c.d : undefined;
    },
    load(k, action, params) {
      if (inflight[k]) return inflight[k];
      const p = API.call(action, params).then(r => {
        delete inflight[k];
        if (!r || !r.success) { err[k] = (r && r.message) || 'Gagal memuat'; if (!mem[k]) App.repaint(); return null; }
        delete err[k];
        const s = JSON.stringify(r.data), lama = mem[k];
        mem[k] = { d: r.data, s, t: Date.now() };
        persist();
        if (!lama || lama.s !== s) App.repaint();
        return r.data;
      });
      inflight[k] = p;
      return p;
    },
    /** Tandai basi semua kunci berawalan tertentu → dimuat ulang saat dibutuhkan */
    stale(...pre) { Object.keys(mem).forEach(k => { if (pre.some(p => k.indexOf(p) === 0)) mem[k].t = 0; }); App.repaint(); }
  };
})();

// ================= Toast & modal =================
function toast(msg, tipe) {
  const el = document.createElement('div');
  el.className = 'toast ' + (tipe || 'ok');
  el.innerHTML = ic(tipe === 'err' ? 'alertC' : tipe === 'warn' ? 'alert' : 'checkC') + `<span>${esc(msg)}</span>`;
  const box = $('#toasts'); box.appendChild(el);
  while (box.children.length > 3) box.firstElementChild.remove();
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; setTimeout(() => el.remove(), 300); }, tipe === 'err' ? 5500 : 3200);
}

const Modal = {
  open({ title, body, foot, size, onClose, cls }) {
    const ov = document.createElement('div');
    ov.className = 'ovl';
    ov.innerHTML = `<div class="modal ${size || ''} ${cls || ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="mh"><h3>${title}</h3><button class="icon-btn" data-x aria-label="Tutup">${ic('x')}</button></div>
      <div class="mb">${body || ''}</div>${foot !== undefined ? `<div class="mf">${foot}</div>` : ''}</div>`;
    document.body.appendChild(ov);
    const fokusAwal = document.activeElement;
    const close = () => { ov.remove(); document.removeEventListener('keydown', esc_); if (onClose) onClose(); if (fokusAwal && fokusAwal.focus) fokusAwal.focus(); };
    const esc_ = e => { if (e.key === 'Escape' && document.body.lastElementChild === ov) close(); };
    document.addEventListener('keydown', esc_);
    ov.addEventListener('mousedown', e => { if (e.target === ov) close(); });
    $('[data-x]', ov).onclick = close;
    requestAnimationFrame(() => { if (ov.contains(document.activeElement)) return; const f = $('input:not([type=hidden]):not([readonly]),select,textarea', $('.mb', ov)); if (f) f.focus(); });
    return { el: ov, close, $: s => $(s, ov) };
  },
  /** Konfirmasi; bila input diberikan, mengembalikan teks (alasan) */
  confirm({ title, msg, ok, danger, input, ph, min }) {
    return new Promise(res => {
      let selesai = false;
      const m = Modal.open({
        title: esc(title || 'Konfirmasi'), size: '',
        body: `<p style="margin:0 0 ${input ? 14 : 0}px;color:var(--ink-2)">${msg || ''}</p>${input ? `<div class="fld"><label>${esc(input)}</label><textarea class="ta" data-in placeholder="${esc(ph || '')}"></textarea><span class="msg" data-msg></span></div>` : ''}`,
        foot: `<button class="btn ghost" data-no>Batal</button><button class="btn ${danger ? 'danger' : 'primary'}" data-ok>${esc(ok || 'Ya, lanjutkan')}</button>`,
        onClose: () => { if (!selesai) res(false); }
      });
      m.$('[data-no]').onclick = () => m.close();
      m.$('[data-ok]').onclick = () => {
        let v = true;
        if (input) { v = m.$('[data-in]').value.trim(); if (v.length < (min || 0)) { m.$('[data-msg]').textContent = 'Minimal ' + min + ' karakter.'; m.$('[data-in]').classList.add('err'); return; } }
        selesai = true; m.close(); res(v);
      };
    });
  }
};

/** Jalankan aksi tulis dengan tombol berputar + kunci idempotensi + toast */
async function aksi(btn, action, data, opt) {
  opt = opt || {};
  if (btn && btn.disabled) return null;
  const html = btn ? btn.innerHTML : '';
  if (btn) { btn.disabled = true; btn.innerHTML = `<span class="spin"></span>${esc(opt.busy || 'Memproses…')}`; }
  if (!data._idem) data._idem = uid();
  const r = await API.call(action, data);
  if (btn) { btn.disabled = false; btn.innerHTML = html; }
  if (r && r.success) { if (r.message && opt.toast !== false) toast(r.message); if (opt.stale) Store.stale(...opt.stale); return r.data === null ? true : r.data; }
  toast((r && r.message) || 'Gagal', 'err');
  return null;
}

// ================= Tabel (cari, urut, halaman) =================
const TV = {};
class TView {
  constructor(o) { this.o = o; this.q = ''; this.sk = o.sort || null; this.sd = o.dir || -1; this.pg = 1; this.per = o.per || 10; TV[o.id] = this; this.data = []; }
  set(rows) { this.data = rows || []; return this; }
  rows() {
    let r = this.data;
    if (this.q && this.o.text) { const q = this.q.toLowerCase(); r = r.filter(x => this.o.text(x).toLowerCase().indexOf(q) > -1); }
    if (this.sk) { const k = this.sk, d = this.sd; r = r.slice().sort((a, b) => { const x = a[k], y = b[k]; return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x || '').localeCompare(String(y || ''), 'id', { numeric: true, sensitivity: 'base' })) * d; }); }
    return r;
  }
  html() {
    const o = this.o, all = this.rows(), nPg = Math.max(1, Math.ceil(all.length / this.per));
    if (this.pg > nPg) this.pg = nPg;
    const rows = o.paged === false ? all : all.slice((this.pg - 1) * this.per, this.pg * this.per);
    const th = o.cols.map(c => `<th class="${c.r ? 'r' : ''} ${c.c ? 'c' : ''} ${c.sort ? 'sort' : ''}" ${c.sort ? `data-tv-sort="${o.id}" data-k="${c.k}"` : ''} ${c.w ? `style="width:${c.w}"` : ''}>${c.l}${c.sort && this.sk === c.k ? `<span class="ar">${this.sd > 0 ? '▲' : '▼'}</span>` : ''}</th>`).join('');
    const body = rows.length ? rows.map(r => `<tr class="${o.onRow ? 'clk' : ''} ${o.rowCls ? o.rowCls(r) : ''}" ${o.onRow ? `data-act="${o.onRow}" data-id="${esc(r[o.key])}"` : ''}>${o.cols.map(c => `<td class="${c.r ? 'r ' : ''}${c.c ? 'c ' : ''}${c.cls || ''}">${c.f ? c.f(r) : esc(r[c.k])}</td>`).join('')}</tr>`).join('')
      : `<tr><td colspan="${o.cols.length}"><div class="empty">${ic(o.emptyIc || 'search')}${esc(o.empty || 'Belum ada data.')}</div></td></tr>`;
    const foot = o.foot ? `<tfoot>${o.foot(all)}</tfoot>` : '';
    const pager = o.paged === false || all.length <= this.per ? (o.count ? `<div class="pager"><span class="muted">${o.count(all.length)}</span></div>` : '') : `<div class="pager"><span class="muted">Menampilkan ${(this.pg - 1) * this.per + 1}–${Math.min(this.pg * this.per, all.length)} dari ${all.length}</span><div class="pg">
      <button data-tv-pg="${o.id}" data-p="${this.pg - 1}" ${this.pg <= 1 ? 'disabled' : ''}>Sebelumnya</button>
      ${pagesNum(this.pg, nPg).map(p => p === '…' ? '<span class="muted" style="padding:8px 4px">…</span>' : `<button data-tv-pg="${o.id}" data-p="${p}" class="${p === this.pg ? 'on' : ''}">${p}</button>`).join('')}
      <button data-tv-pg="${o.id}" data-p="${this.pg + 1}" ${this.pg >= nPg ? 'disabled' : ''}>Berikutnya</button></div></div>`;
    return `<div class="tbl-wrap"><table class="tbl ${o.cls || ''}"><thead><tr>${th}</tr></thead><tbody>${body}</tbody>${foot}</table></div>${pager}`;
  }
  paint() { const el = document.getElementById('tv-' + this.o.id); if (el) el.innerHTML = this.html(); }
}
function pagesNum(p, n) { if (n <= 7) return Array.from({ length: n }, (_, i) => i + 1); const s = new Set([1, n, p, p - 1, p + 1]); const a = [...s].filter(x => x >= 1 && x <= n).sort((x, y) => x - y), out = []; a.forEach((x, i) => { if (i && x - a[i - 1] > 1) out.push('…'); out.push(x); }); return out; }
document.addEventListener('click', e => {
  const s = e.target.closest('[data-tv-sort]'); if (s) { const t = TV[s.dataset.tvSort], k = s.dataset.k; if (t.sk === k) t.sd = -t.sd; else { t.sk = k; t.sd = 1; } t.paint(); return; }
  const p = e.target.closest('[data-tv-pg]'); if (p && !p.disabled) { const t = TV[p.dataset.tvPg]; t.pg = +p.dataset.p; t.paint(); }
});
document.addEventListener('input', e => { const s = e.target.closest('[data-tv-q]'); if (s) { const t = TV[s.dataset.tvQ]; t.q = s.value; t.pg = 1; t.paint(); } });

// ================= Grafik SVG =================
const Chart = {
  bars(vals, labels, o) {
    o = o || {}; const W = o.w || 520, H = o.h || 200, pl = 62, pb = 26, pt = 10, n = vals.length, max = Math.max(100000, ...vals) * 1.1;
    const step = niceStep(max / 4), top = Math.ceil(max / step) * step, bw = (W - pl - 10) / n;
    let g = '';
    for (let v = 0; v <= top; v += step) { const y = pt + (H - pt - pb) * (1 - v / top); g += `<line x1="${pl}" x2="${W - 4}" y1="${y}" y2="${y}" stroke="#e6efe9" stroke-dasharray="3 4"/><text x="${pl - 6}" y="${y + 4}" text-anchor="end">${rpS(v).replace('Rp0', 'Rp0')}</text>`; }
    vals.forEach((v, i) => {
      const h = (H - pt - pb) * (v / top), x = pl + i * bw + bw * .2, w = bw * .6, y = H - pb - h, hi = o.hi === i;
      const warna = o.hi !== undefined ? (hi ? '#0E5A37' : 'url(#gBar)') : 'url(#gBar)';
      g += `<rect class="bar-r" x="${x}" y="${y}" width="${w}" height="${Math.max(h, v ? 3 : 0)}" rx="${Math.min(6, w / 2)}" fill="${warna}"><title>${labels[i]}: ${rp(v)}</title></rect>`;
      g += hi ? `<rect x="${x + w / 2 - 15}" y="${H - pb + 5}" width="30" height="17" rx="8.5" fill="#0E5A37"/><text x="${x + w / 2}" y="${H - 9}" text-anchor="middle" style="fill:#fff;font-weight:700">${labels[i]}</text>` : `<text x="${x + w / 2}" y="${H - 9}" text-anchor="middle">${labels[i]}</text>`;
      if (hi && v) { const tx = Math.min(Math.max(x + w / 2, pl + 48), W - 50), ty = Math.max(y - 40, 2); g += `<g class="bar-tip"><rect x="${tx - 48}" y="${ty}" width="96" height="32" rx="8" fill="#E3F3E8"/><text x="${tx}" y="${ty + 13}" text-anchor="middle" style="font-size:9.5px">${labels[i]}</text><text x="${tx}" y="${ty + 26}" text-anchor="middle" style="font-size:11px;font-weight:700;fill:#0E3B27">${rpS(v)}</text></g>`; }
    });
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label || 'Grafik')}"><defs><linearGradient id="gBar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4FB57F"/><stop offset="1" stop-color="#A9DDBE"/></linearGradient></defs>${g}</svg>`;
  },
  groups(rows, o) {
    o = o || {}; const W = o.w || 520, H = o.h || 220, pl = 8, pb = 26, pt = 10, n = Math.max(rows.length, 1);
    const max = Math.max(1, ...rows.map(r => Math.max(r.masuk, r.keluar))), bw = (W - pl * 2) / n;
    let g = '';
    rows.forEach((r, i) => {
      const x0 = pl + i * bw, w = Math.min(14, bw * .3);
      [['masuk', '#1E7A4E'], ['keluar', '#F59E0B']].forEach(([k, c], j) => { const h = (H - pt - pb) * r[k] / max; g += `<rect x="${x0 + bw / 2 - w - 1 + j * (w + 2)}" y="${H - pb - h}" width="${w}" height="${Math.max(h, 2)}" rx="2" fill="${r[k] ? c : '#e2e8f0'}"><title>${tgl(r.tgl)} ${k}: ${rp(r[k])}</title></rect>`; });
      if (n <= 16 || i % Math.ceil(n / 12) === 0) g += `<text x="${x0 + bw / 2}" y="${H - 8}" text-anchor="middle">${+r.tgl.slice(8, 10)} ${BLN[+r.tgl.slice(5, 7) - 1]}</text>`;
    });
    if (!rows.length) g = `<text x="${W / 2}" y="${H / 2}" text-anchor="middle">Belum ada transaksi pada periode ini</text>`;
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Tren arus kas">${g}</svg>`;
  },
  donut(seg, label, value) {
    const R = 72, r = 50, C = 2 * Math.PI * ((R + r) / 2), tot = seg.reduce((s, x) => s + x.nilai, 0) || 1, gap = seg.length > 1 ? 2.5 : 0;
    let off = 0, g = '';
    seg.forEach(s => { const len = C * s.nilai / tot; g += `<circle cx="80" cy="80" r="${(R + r) / 2}" fill="none" stroke="${s.c}" stroke-width="${R - r}" stroke-dasharray="${Math.max(len - gap, .5)} ${C - Math.max(len - gap, .5)}" stroke-dashoffset="${-off}" transform="rotate(-90 80 80)"><title>${esc(s.nama)}: ${rp(s.nilai)}</title></circle>`; off += len; });
    if (!seg.length) g = `<circle cx="80" cy="80" r="${(R + r) / 2}" fill="none" stroke="#e6efe9" stroke-width="${R - r}"/>`;
    return `<svg class="chart donut" viewBox="0 0 160 160" role="img" aria-label="Distribusi">${g}<text x="80" y="78" text-anchor="middle" style="font-size:14px;font-weight:800;fill:#0E2A1C">${esc(value)}</text><text x="80" y="95" text-anchor="middle" style="font-size:10px">${esc(label)}</text></svg>`;
  },
  spark(vals, warna) {
    vals = (vals || []).map(v => Number(v) || 0); if (vals.length < 2) vals = [0].concat(vals.length ? vals : [0]);
    const W = 140, H = 36, min = Math.min(...vals), max = Math.max(...vals), d = max - min || 1;
    const pts = vals.map((v, i) => `${(i / (vals.length - 1)) * W},${H - 4 - (H - 8) * (v - min) / d}`).join(' ');
    return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${warna || '#34d399'}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
  }
};
const PALET = ['#1E7A4E', '#3B9CF6', '#A78BFA', '#F59E0B', '#EC6A9C', '#A3B4AC', '#14B8A6', '#EF4444'];
function niceStep(x) { const p = Math.pow(10, Math.floor(Math.log10(x || 1))), n = x / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; }

// ================= Unggah bukti =================
const Unggah = {
  /** Kotak unggah: file langsung diunggah (TEMP) → mengembalikan objek dengan ids() */
  pasang(el, opt) {
    opt = opt || {};
    const st = { list: [], sibuk: 0 };
    el.innerHTML = `<div class="drop" tabindex="0" role="button" aria-label="Unggah bukti"><div class="ic">${ic('cloud')}</div><b>${esc(opt.judul || 'Klik untuk unggah atau seret file ke sini')}</b>
      <div class="small muted" style="margin-top:4px">Maksimal ${esc((App.boot && App.boot.settings.BUKTI_MAX_MB) || 5)}MB per file (JPG, PNG, atau PDF)</div>
      <input type="file" accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf" ${opt.single ? '' : 'multiple'} hidden></div><div class="files"></div>`;
    const drop = $('.drop', el), inp = $('input', el), files = $('.files', el);
    const gambar = () => { files.innerHTML = st.list.map((f, i) => `<div class="file">${ic(f.mime === 'application/pdf' ? 'pdf' : 'clip', 'sm')}<span class="nm">${esc(f.nama)}</span><span class="small muted">${f.ok ? Math.round(f.ukuran / 1024) + ' KB' : f.err ? '<span class="red">' + esc(f.err) + '</span>' : '<span class="spin" style="display:inline-block;width:12px;height:12px;border:2px solid var(--blue);border-right-color:transparent;border-radius:50%;animation:sp .7s linear infinite"></span>'}</span><button class="icon-btn" style="width:28px;height:28px" data-hapus="${i}" aria-label="Hapus">${ic('x', 'sm')}</button></div>`).join(''); };
    const proses = async fl => {
      for (const f of Array.from(fl)) {
        const item = { nama: f.name, mime: f.type, ukuran: f.size };
        if (opt.single) st.list = [];
        st.list.push(item); gambar();
        const max = (Number(App.boot.settings.BUKTI_MAX_MB) || 5) * 1048576;
        if (!/^(image\/(jpeg|png)|application\/pdf)$/.test(f.type)) { item.err = 'Format harus JPG/PNG/PDF'; gambar(); continue; }
        st.sibuk++;
        try {
          let data = await keBase64(f);
          if (f.type !== 'application/pdf' && f.size > 1200000) { const c = await kecilkan(f); if (c) { data = c.data; item.mime = c.mime; item.nama = f.name.replace(/\.\w+$/, '.jpg'); } }
          if (data.length * .75 > max) { item.err = 'Melebihi batas ukuran'; }
          else {
            const r = await API.call('bukti.upload', { nama: item.nama, mime: item.mime, data, RefTipe: opt.refTipe, RefID: opt.refId });
            if (r.success) { Object.assign(item, r.data, { ok: true, ukuran: r.data.Ukuran }); if (opt.onDone) opt.onDone(r.data); } else item.err = r.message;
          }
        } catch (e) { item.err = 'Gagal membaca file'; }
        st.sibuk--; gambar();
      }
    };
    drop.onclick = () => inp.click();
    drop.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inp.click(); } };
    inp.onchange = () => { proses(inp.files); inp.value = ''; };
    drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
    drop.ondragleave = () => drop.classList.remove('over');
    drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); proses(e.dataTransfer.files); };
    files.onclick = e => { const b = e.target.closest('[data-hapus]'); if (!b) return; const f = st.list[+b.dataset.hapus]; st.list.splice(+b.dataset.hapus, 1); gambar(); if (f && f.LampiranID && !opt.refId) API.call('bukti.delete', { LampiranID: f.LampiranID }); };
    return { ids: () => st.list.filter(f => f.ok).map(f => f.LampiranID), sibuk: () => st.sibuk > 0, reset: () => { st.list = []; gambar(); }, jumlah: () => st.list.filter(f => f.ok).length };
  }
};
function keBase64(f) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(f); }); }
function kecilkan(f) {
  return new Promise(res => {
    const img = new Image(), u = URL.createObjectURL(f);
    img.onload = () => { const s = Math.min(1, 1800 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res({ data: c.toDataURL('image/jpeg', .82).split(',')[1], mime: 'image/jpeg' }); };
    img.onerror = () => res(null); img.src = u;
  });
}
/** Buka lampiran (diambil lewat API setelah dicek hak akses) */
const _blobCache = {};
async function ambilLampiran(id) {
  if (_blobCache[id]) return _blobCache[id];
  const r = await API.call('bukti.get', { LampiranID: id });
  if (!r.success) { toast(r.message, 'err'); return null; }
  const bin = atob(r.data.data), arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([arr], { type: r.data.mime }));
  _blobCache[id] = { url, mime: r.data.mime, nama: r.data.nama };
  return _blobCache[id];
}
async function lihatLampiran(id, nama) {
  const m = Modal.open({ title: esc(nama || 'Lampiran'), size: 'lg', body: `<div class="empty"><span class="spin" style="display:inline-block;width:28px;height:28px;border:3px solid var(--blue);border-right-color:transparent;border-radius:50%;animation:sp .7s linear infinite"></span><p>Memuat lampiran…</p></div>` });
  const f = await ambilLampiran(id);
  if (!f) { m.close(); return; }
  $('.mb', m.el).innerHTML = f.mime === 'application/pdf' ? `<iframe src="${f.url}" style="width:100%;height:70vh;border:0;border-radius:8px" title="${esc(f.nama)}"></iframe>` : `<img src="${f.url}" alt="${esc(f.nama)}" style="max-width:100%;display:block;margin:auto;border-radius:8px">`;
  $('.modal', m.el).insertAdjacentHTML('beforeend', `<div class="mf"><a class="btn outline" href="${f.url}" download="${esc(f.nama)}">${ic('dl')} Unduh</a></div>`);
}
function daftarLampiran(list, opt) {
  if (!list || !list.length) return `<div class="small muted">Belum ada lampiran.</div>`;
  return `<div class="files">${list.map(l => `<div class="file">${ic(l.Mime === 'application/pdf' ? 'pdf' : 'clip', 'sm')}<span class="nm">${esc(l.NamaFile)}</span><span class="small muted">${Math.round((l.Ukuran || 0) / 1024)} KB</span>
    <button class="btn xs soft" data-act="lihatLamp" data-id="${esc(l.LampiranID)}" data-nama="${esc(l.NamaFile)}">${ic('eye', 'sm')} Lihat</button></div>`).join('')}</div>`;
}

// ================= Helper form =================
function formData(root) {
  const o = {};
  $$('[name]', root).forEach(el => {
    if (el.type === 'checkbox') o[el.name] = el.checked;
    else if (el.dataset.rp !== undefined) o[el.name] = parseRp(el.value);
    else o[el.name] = el.value.trim();
  });
  return o;
}
document.addEventListener('input', e => { if (e.target.matches('[data-rp]')) { const el = e.target, pos = el.value.length - el.selectionStart; fmtInputRp(el); try { el.setSelectionRange(el.value.length - pos, el.value.length - pos); } catch (x) { } } });
const opsi = (list, val, kosong) => (kosong !== undefined ? `<option value="">${esc(kosong)}</option>` : '') + list.map(x => `<option value="${esc(x[0])}" ${String(x[0]) === String(val) ? 'selected' : ''}>${esc(x[1])}</option>`).join('');
const kpi = (label, nilai, sub, ikon, kelas, extra) => `<div class="card kpi ${kelas || ''}"><div class="kh"><span class="kl">${label}</span>${ikon ? `<span class="ki ${extra || ''}">${ic(ikon)}</span>` : ''}</div><div class="kv">${nilai}</div>${sub ? `<div class="ks">${sub}</div>` : ''}</div>`;
const skel = (n, h) => Array.from({ length: n || 4 }, () => `<div class="skel" style="height:${h || 14}px;margin:12px 0"></div>`).join('');

// Registri halaman (diisi pages-a.js & pages-b.js)
const Pages = {};

// ================= Ilustrasi SVG (gaya referensi: daun, koin, dompet, bukit) =================
const ILUS = {
  daun: (x, y, s, r, c) => `<path transform="translate(${x} ${y}) rotate(${r}) scale(${s})" d="M0 0C10-14 30-16 40-12C34 2 16 10 0 0Z" fill="${c || '#3FA56C'}"/><path transform="translate(${x} ${y}) rotate(${r}) scale(${s})" d="M0 0C14-5 26-9 38-11" stroke="#1E7A4E" stroke-width="1.2" fill="none" opacity=".5"/>`,
  koin: (x, y, r) => `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="${r * .18}" rx="${r}" ry="${r * .96}" fill="#C98A1B"/><circle r="${r}" fill="#F6C343"/><circle r="${r * .7}" fill="none" stroke="#E0A526" stroke-width="${r * .12}"/><text y="${r * .36}" text-anchor="middle" style="font:800 ${r}px var(--f, sans-serif);fill:#B37813">Rp</text></g>`,
  tunas() {
    return `<svg class="ilus" viewBox="0 0 90 76" aria-hidden="true"><ellipse cx="44" cy="70" rx="30" ry="5" fill="#BFE0CB"/><path d="M44 70V36" stroke="#2F8A5A" stroke-width="3" stroke-linecap="round"/>
      ${this.daun(44, 46, .9, -150, '#3FA56C')}${this.daun(44, 40, 1, -30, '#58BE84')}${this.daun(44, 30, .6, -95, '#7DD3A0')}${this.koin(66, 62, 9)}</svg>`;
  },
  dompet() {
    return `<svg class="ilus" viewBox="0 0 220 160" aria-hidden="true">
      ${this.daun(40, 150, 1.4, -70, '#2E9A62')}${this.daun(52, 152, 1.2, -110, '#4DB57A')}${this.daun(196, 130, 1.3, -60, '#3FA56C')}${this.daun(206, 132, 1.1, -125, '#58BE84')}
      <rect x="92" y="34" width="86" height="54" rx="8" transform="rotate(-14 135 61)" fill="#F4F7F2"/><rect x="92" y="34" width="86" height="12" transform="rotate(-14 135 61)" fill="#3B9CF6" opacity=".85"/>
      <rect x="100" y="44" width="86" height="54" rx="8" transform="rotate(-6 143 71)" fill="#FFE6A8"/><rect x="112" y="76" width="22" height="14" rx="3" transform="rotate(-6 143 71)" fill="#E9B949"/>
      <rect x="72" y="72" width="128" height="80" rx="16" fill="#18603F"/><rect x="72" y="72" width="128" height="28" rx="14" fill="#1F7A4E"/>
      <rect x="160" y="100" width="44" height="30" rx="10" fill="#0E4B32"/><circle cx="176" cy="115" r="6" fill="#F6C343"/>
      ${this.koin(66, 140, 16)}${this.koin(198, 146, 12)}</svg>`;
  },
  grafik() {
    return `<svg class="ilus" viewBox="0 0 120 104" aria-hidden="true"><rect x="22" y="62" width="16" height="34" rx="4" fill="#58BE84"/><rect x="46" y="48" width="16" height="48" rx="4" fill="#3FA56C"/><rect x="70" y="30" width="16" height="66" rx="4" fill="#1E7A4E"/>
      <path d="M14 58L44 36L62 46L100 10" stroke="#1E7A4E" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M88 8h14v14" stroke="#1E7A4E" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      ${this.daun(20, 50, .7, -120, '#7DD3A0')}${this.koin(100, 84, 13)}</svg>`;
  },
  bukit() {
    return `<svg class="ilus" viewBox="0 0 330 70" preserveAspectRatio="none" aria-hidden="true"><circle cx="250" cy="34" r="22" fill="#FFE29A" opacity=".7"/>
      <path d="M0 52C60 30 110 40 170 50C230 60 280 34 330 40V70H0Z" fill="#9FD3B0"/><path d="M0 62C70 46 140 56 200 62C260 68 300 52 330 56V70H0Z" fill="#5DB585"/>
      <path d="M292 46V28" stroke="#2F8A5A" stroke-width="2.4"/>${this.daun(292, 34, .45, -150, '#2E9A62')}${this.daun(292, 30, .5, -35, '#3FA56C')}</svg>`;
  }
};
