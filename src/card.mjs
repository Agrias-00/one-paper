// Browser helpers: saved prep tray (localStorage), RFC 5545 .ics reminder, 960x640 referral memo PNG, Web Audio stamp SFX.

export const TRAY_STORAGE_KEY = 'one-paper-tray-v1';

export function loadTray(storage) {
  try {
    const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!store) return [];
    const raw = store.getItem(TRAY_STORAGE_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function saveTrayItem(item, storage) {
  try {
    const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!store) return [];
    const current = loadTray(store);
    const id = `${item.questionSlug}:${item.clinicName || item.hospitalName || 'memo'}`;
    const filtered = current.filter(x => x.id !== id);
    const next = [{ ...item, id, savedAt: new Date().toISOString().slice(0, 10) }, ...filtered].slice(0, 12);
    store.setItem(TRAY_STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}

export function removeTrayItem(id, storage) {
  try {
    const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!store) return [];
    const next = loadTray(store).filter(x => x.id !== id);
    store.setItem(TRAY_STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}

function escapeIcs(s) {
  return String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

function ymdCompact(dateStr) {
  return String(dateStr || '').replace(/[^0-9]/g, '').slice(0, 8);
}

export function buildPrepIcs({ visitDate, symptomLabel, hospitalName, clinicName }) {
  const base = ymdCompact(visitDate);
  if (base.length !== 8) throw new Error('Invalid visitDate (expected YYYY-MM-DD)');
  const dt = new Date(`${visitDate}T09:00:00Z`);
  if (Number.isNaN(dt.getTime())) throw new Error('Invalid visitDate');
  const prev = new Date(dt.getTime() - 86400 * 1000);
  const start = prev.toISOString().slice(0, 10).replace(/-/g, '');
  const end = dt.toISOString().slice(0, 10).replace(/-/g, '');
  const uid = `one-paper-${start}-${Math.random().toString(36).slice(2, 8)}@genrank-entry`;
  const summary = `요양급여의뢰서 챙기기 (${symptomLabel})`;
  const desc = [
    `목표 병원: ${hospitalName || '상급종합병원'}`,
    clinicName ? `1차 경유 후보: ${clinicName}` : '동네 1·2차 의원·병원에서 요양급여의뢰서를 먼저 발급받으세요.',
    '지참물: 요양급여의뢰서 원본, 신분증, 이전 검사 결과지',
    '출처: GenRank.com · 종이 한 장',
  ].join('\n');

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//one-paper//Korean Hospital Referral Prep//KO',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    `DTSTART;VALUE=DATE:${start}`,
    `DTEND;VALUE=DATE:${end}`,
    `SUMMARY:${escapeIcs(summary)}`,
    `DESCRIPTION:${escapeIcs(desc)}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

export function renderMemoCardPng({ symptomLabel, hospitalName, clinicName, weekLabel, savedKrwText }) {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');

  // Paper slip background
  ctx.fillStyle = '#f5f2ea';
  ctx.fillRect(0, 0, 960, 640);

  // Outer form frame
  ctx.strokeStyle = '#14262b';
  ctx.lineWidth = 4;
  ctx.strokeRect(32, 32, 896, 576);

  // Top header band
  ctx.fillStyle = '#14262b';
  ctx.fillRect(32, 32, 896, 86);
  ctx.fillStyle = '#f5f2ea';
  ctx.font = 'bold 34px Pretendard, "NanumGothic", sans-serif';
  ctx.fillText('요양급여의뢰서 발급 요청 메모', 64, 88);
  ctx.font = '20px Pretendard, "NanumGothic", sans-serif';
  ctx.fillStyle = '#d7e2df';
  ctx.fillText('종이 한 장 · 동네 의원 제출용', 670, 86);

  // Stamp badge
  ctx.save();
  ctx.translate(770, 200);
  ctx.rotate(-0.1);
  ctx.strokeStyle = '#b91c1c';
  ctx.lineWidth = 4;
  ctx.strokeRect(-118, -34, 236, 68);
  ctx.fillStyle = '#b91c1c';
  ctx.font = 'bold 26px Pretendard, "NanumGothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('의뢰서 지참 필수', 0, 9);
  ctx.restore();

  // Body lines
  ctx.textAlign = 'left';
  ctx.fillStyle = '#14262b';
  ctx.font = 'bold 24px Pretendard, "NanumGothic", sans-serif';
  ctx.fillText('1. 진료 희망 증상', 68, 184);
  ctx.font = '28px Pretendard, "NanumGothic", sans-serif';
  ctx.fillStyle = '#0d5c5c';
  ctx.fillText(symptomLabel || '외래 진료', 68, 224);

  ctx.fillStyle = '#14262b';
  ctx.font = 'bold 24px Pretendard, "NanumGothic", sans-serif';
  ctx.fillText('2. 의뢰 대상 병원 (제6기 상급종합병원)', 68, 286);
  ctx.font = '26px Pretendard, "NanumGothic", sans-serif';
  ctx.fillText(hospitalName || '상급종합병원', 68, 326);

  ctx.font = 'bold 24px Pretendard, "NanumGothic", sans-serif';
  ctx.fillText('3. 1차 경유 동네 병원 메모', 68, 388);
  ctx.font = '24px Pretendard, "NanumGothic", sans-serif';
  ctx.fillStyle = '#334145';
  ctx.fillText(clinicName || '방문 전 동네 1·2차 의원·병원에서 먼저 진료를 받으세요.', 68, 426);

  // Rule divider
  ctx.strokeStyle = '#c9c2b2';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(64, 468);
  ctx.lineTo(896, 468);
  ctx.stroke();

  // Checkboxes
  ctx.fillStyle = '#14262b';
  ctx.font = '22px Pretendard, "NanumGothic", sans-serif';
  ctx.fillText('☐ 의뢰서 원본 (유효기간 확인)    ☐ 신분증    ☐ 기존 검사 결과지·처방전', 68, 514);

  // Footer
  ctx.fillStyle = '#475559';
  ctx.font = '18px Pretendard, "NanumGothic", sans-serif';
  ctx.fillText(`${savedKrwText || '국민건강보험법 시행규칙 제2조 기준'}  |  ${weekLabel || ''}  |  출처: GenRank.com`, 68, 574);

  return canvas.toDataURL('image/png');
}

export function playStampSound(kind = 'reject', muted = false) {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (kind === 'reject') {
      // Short tactile rubber-stamp thud
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.14);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      osc.start(now);
      osc.stop(now + 0.18);
    } else {
      // Crisp quiet confirmation tick
      osc.type = 'sine';
      osc.frequency.setValueAtTime(kind === 'exception' ? 520 : 620, now);
      osc.frequency.exponentialRampToValueAtTime(kind === 'exception' ? 680 : 820, now + 0.08);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.start(now);
      osc.stop(now + 0.14);
    }
    setTimeout(() => ctx.close().catch(() => {}), 300);
  } catch {
    // Audio unavailable — silently skip
  }
}
