// Client controller for 종이 한 장 (one-paper).
// Real runtime fetch() with AbortController timeout, slow-load banner, real error/empty states, and retry.
import { evaluateDeskCheckin, analyzePastedAiAnswer, formatKrw, FOLLOW_UP_PROMPT } from './kiosk.mjs';
import { loadTray, saveTrayItem, removeTrayItem, buildPrepIcs, renderMemoCardPng, playStampSound } from './card.mjs';
import { describeState } from './state.mjs';

const DATA_URL = document.body.dataset.dataUrl || './data/app-data.json';
const INITIAL_Q_SLUG = document.body.dataset.initialQuestion || '';

const SAMPLE_AI_ANSWER = '이명이나 난청이 계속된다면 서울대학교병원, 서울아산병원, 삼성서울병원 이비인후과 진료를 권장합니다. 최근에는 분당차병원에서도 정밀 청력 검사를 받을 수 있습니다. 방문 전 전화로 예약 가능일을 확인하세요.';

let appData = null;
let selectedSlug = INITIAL_Q_SLUG;
let selectedHospitalSlug = null;
let hasReferral = false;
let hasStamped = false;
let billKrw = 100000;
let muted = false;
let selectedPairKey = '';
let selectedClinicName = '';

const $ = (id) => document.getElementById(id);

function showToast(msg) {
  const el = $('toast');
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => { el.hidden = true; }, 2200);
}

function renderBanner(stateKey, customDetail = '') {
  const el = $('state-banner');
  if (!el) return;
  const info = describeState(stateKey, customDetail);
  if (!info) {
    el.hidden = true;
    el.innerHTML = '';
    return;
  }
  el.hidden = false;
  el.className = `state-banner tone-${info.tone}`;
  el.innerHTML = `
    <div>
      <strong>${escapeHtml(info.title)}</strong>
      <p>${escapeHtml(info.detail)}</p>
    </div>
    ${info.showRetry ? `<button type="button" class="btn-secondary" id="btn-retry-load">다시 불러오기</button>` : ''}
  `;
  const retry = $('btn-retry-load');
  if (retry) {
    retry.addEventListener('click', () => {
      const url = new URL(location.href);
      url.searchParams.delete('state');
      history.replaceState({}, '', url);
      loadAppData();
    });
  }
}

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getCurrentQuestion() {
  if (!appData?.questions?.length) return null;
  return appData.questions.find(q => q.slug === selectedSlug) || appData.questions[0];
}

function getCurrentHospital(q) {
  if (!q?.hospitals?.length) return null;
  return q.hospitals.find(h => h.slug === selectedHospitalSlug) || q.hospitals[0];
}

function statusBadgeHtml(status) {
  if (status === 'new') return `<span class="badge-term is-new">2027-01-01 6기 신규 상급종합</span>`;
  if (status === 'dropped') return `<span class="badge-term is-dropped">2027-01-01 종합병원 전환</span>`;
  return `<span class="badge-term">제6기 상급종합병원</span>`;
}

function renderKiosk(animateStamp = false) {
  const q = getCurrentQuestion();
  if (!q) return;
  const h = getCurrentHospital(q);

  document.querySelectorAll('.symptom-btn').forEach(btn => {
    btn.classList.toggle('is-active', btn.dataset.slug === q.slug);
  });
  const sel = $('question-select');
  if (sel && sel.value !== q.slug) sel.value = q.slug;

  const qTextEl = $('kiosk-q-text');
  if (qTextEl) qTextEl.textContent = `AI에게 물은 질문: “${q.text}”`;

  const hNameEl = $('kiosk-hospital-name');
  const hBadgeEl = $('kiosk-hospital-badge');
  if (hNameEl) hNameEl.textContent = h ? h.name : (q.exception ? '상급종합병원 (법정 예외)' : '동네 1·2차 의원·병원');
  if (hBadgeEl) hBadgeEl.innerHTML = h ? statusBadgeHtml(h.term6Status) : (q.exception ? `<span class="badge-term is-dropped">의뢰서 예외 진료</span>` : '');

  const chipsEl = $('hospital-chips');
  if (chipsEl) {
    if (q.hospitals?.length > 1) {
      chipsEl.innerHTML = q.hospitals.slice(0, 5).map(item => `
        <button type="button" class="chip-btn ${h && item.slug === h.slug ? 'is-active' : ''}" data-hslug="${escapeHtml(item.slug)}">
          ${escapeHtml(item.name)} (${item.mentions}회)
        </button>
      `).join('');
      chipsEl.querySelectorAll('.chip-btn').forEach(b => {
        b.addEventListener('click', () => {
          selectedHospitalSlug = b.dataset.hslug;
          hasStamped = true;
          renderKiosk(true);
        });
      });
    } else {
      chipsEl.innerHTML = '';
    }
  }

  // Referral paper slot
  const slot = $('paper-slot');
  const noRefBtn = $('opt-no-ref');
  const yesRefBtn = $('opt-yes-ref');
  const ctaBtn = $('btn-checkin');

  if (noRefBtn) noRefBtn.classList.toggle('is-active', !hasReferral);
  if (yesRefBtn) yesRefBtn.classList.toggle('is-active', hasReferral);

  const verdict = evaluateDeskCheckin({ question: q, hasReferral, billKrw, hospital: h });
  if (slot) {
    slot.classList.toggle('has-paper', hasReferral || verdict.status === 'statutory_exception' || verdict.status === 'dropped_general');
    slot.classList.toggle('is-blocked', hasStamped && verdict.status === 'blocked_self_pay');
  }
  if (ctaBtn) {
    if (q.exception) {
      ctaBtn.textContent = '법정 예외로 접수해 보기';
      ctaBtn.classList.add('is-safe');
    } else if (hasReferral) {
      ctaBtn.textContent = '의뢰서 지참하고 접수해 보기';
      ctaBtn.classList.add('is-safe');
    } else {
      ctaBtn.textContent = '의뢰서 없이 접수해 보기';
      ctaBtn.classList.remove('is-safe');
    }
  }

  const panel = $('verdict-panel');
  if (!panel) return;
  if (!hasStamped) {
    panel.hidden = true;
    return;
  }

  panel.hidden = false;
  const isOk = verdict.status !== 'blocked_self_pay';
  const c = verdict.copay;
  const statLine = q.exception
    ? `이 질문(${q.shortLabel})은 법정 예외 7가지에 해당해 의뢰서 없이도 건강보험이 적용됩니다.`
    : (q.tertiaryResponses
      ? `이 질문의 실제 AI 답변 ${q.totalResponses}건 중 상급종합병원이 나온 ${q.tertiaryResponses}건 가운데 ${q.omittedReferral}건(${q.omittedReferralPct}%)이 의뢰서 필수 안내를 적지 않았습니다.`
      : `이 질문 답변 ${q.totalResponses}건에는 제6기 상급종합병원이 포함되지 않았습니다.`);

  const quoteHtml = q.sampleQuote
    ? `<p class="evidence-quote">실제 ${escapeHtml(q.sampleQuote.model)} 답변 발췌: “${escapeHtml(q.sampleQuote.excerpt)}”</p>`
    : '';

  panel.innerHTML = `
    <div class="stamp-row">
      <span class="rubber-stamp ${isOk ? 'is-ok' : ''} ${animateStamp ? 'animate-slam' : ''}">${escapeHtml(verdict.stamp)}</span>
      <span style="font-size:13px;color:var(--muted);">${escapeHtml(verdict.legalBasis)}</span>
    </div>
    <h3 class="verdict-title">${escapeHtml(verdict.title)}</h3>
    <p class="verdict-detail">${escapeHtml(verdict.detail)}</p>
    <div class="copay-box">
      <div class="copay-head">
        <span>급여 진료비 기준 시뮬레이션</span>
        <span class="nowrap" id="bill-label">${formatKrw(c.bill)}</span>
      </div>
      <input type="range" id="bill-slider" class="copay-slider" min="30000" max="300000" step="10000" value="${c.bill}" aria-label="예상 급여 진료비">
      <div class="copay-bars">
        <div class="copay-row">
          <span>동네 의원 (30%)</span>
          <div class="copay-track"><div class="copay-fill" style="width:30%"></div></div>
          <span class="copay-val">${formatKrw(c.clinic30)}</span>
        </div>
        <div class="copay-row">
          <span>의뢰서 지참 (60%)</span>
          <div class="copay-track"><div class="copay-fill is-60" style="width:60%"></div></div>
          <span class="copay-val">${formatKrw(c.tertiary60)}</span>
        </div>
        <div class="copay-row">
          <span>무의뢰서 (100%)</span>
          <div class="copay-track"><div class="copay-fill is-100" style="width:100%"></div></div>
          <span class="copay-val">${formatKrw(c.noReferral100)}</span>
        </div>
      </div>
    </div>
    <div class="evidence-box">
      <p class="evidence-stat">${escapeHtml(statLine)} <span class="nowrap" style="font-weight:400;color:var(--muted);">(${escapeHtml(appData.meta.windowLabel)} · 출처: GenRank.com)</span></p>
      ${quoteHtml}
      <div class="evidence-links">
        <a href="${escapeHtml(q.genrankUrl)}" target="_blank" rel="noopener noreferrer">GenRank 질문 원문 보기 →</a>
        ${h ? `<a href="${escapeHtml(h.genrankUrl || `https://www.genrank.com/ko-kr/e/${encodeURIComponent(h.genrankSlug || h.name)}`)}" target="_blank" rel="noopener noreferrer">${escapeHtml(h.name)} GenRank →</a>` : ''}
        <a href="./s/${encodeURIComponent(q.slug)}/">이 증상 상세 페이지 →</a>
      </div>
    </div>
  `;

  const slider = $('bill-slider');
  if (slider) {
    slider.addEventListener('input', () => {
      billKrw = Number(slider.value);
      const lbl = $('bill-label');
      if (lbl) lbl.textContent = formatKrw(billKrw);
      // Update bars smoothly without re-triggering stamp slam
      const next = evaluateDeskCheckin({ question: q, hasReferral, billKrw, hospital: h }).copay;
      const vals = panel.querySelectorAll('.copay-val');
      if (vals.length === 3) {
        vals[0].textContent = formatKrw(next.clinic30);
        vals[1].textContent = formatKrw(next.tertiary60);
        vals[2].textContent = formatKrw(next.noReferral100);
      }
      const det = panel.querySelector('.verdict-detail');
      if (det) {
        det.textContent = evaluateDeskCheckin({ question: q, hasReferral, billKrw, hospital: h }).detail;
      }
    });
  }
}

function renderRegionalBypass() {
  const select = $('region-select');
  const grid = $('clinic-grid');
  if (!select || !grid || !appData) return;
  const pairs = appData.regionalBypass || [];
  if (!pairs.length) {
    grid.innerHTML = `<div class="empty-note">현재 불러온 지역 1·2차 병원 자료가 없습니다. 잠시 후 다시 시도해 주세요.</div>`;
    return;
  }
  if (!selectedPairKey || !pairs.some(p => p.pairKey === selectedPairKey)) {
    selectedPairKey = pairs[0].pairKey;
  }
  select.innerHTML = pairs.map(p => `
    <option value="${escapeHtml(p.pairKey)}" ${p.pairKey === selectedPairKey ? 'selected' : ''}>
      ${escapeHtml(p.regionName)} · ${escapeHtml(p.deptLabel)} (${p.localClinics.length}곳)
    </option>
  `).join('');

  const cur = pairs.find(p => p.pairKey === selectedPairKey);
  const srcLink = $('region-genrank-link');
  if (srcLink && cur) {
    srcLink.href = cur.genrankUrl;
    srcLink.textContent = `${cur.regionName} ${cur.deptLabel} GenRank 원문 (${cur.weekStart} 주) →`;
  }

  if (!cur?.localClinics?.length) {
    grid.innerHTML = `<div class="empty-note">이 지역·진료과에서 상급종합병원을 제외한 1·2차 병원 결과가 비어 있습니다. 다른 지역을 선택해 주세요.</div>`;
    return;
  }
  grid.innerHTML = cur.localClinics.slice(0, 6).map((cl, idx) => `
    <div class="clinic-card">
      <div class="clinic-card-head">
        <strong>${escapeHtml(cl.name)}</strong>
        <span class="clinic-mentions">언급 ${cl.mentions}회</span>
      </div>
      <span class="clinic-note">${idx === 0 ? '지역 최다 언급 · 의뢰서 발급 경유 가능' : '의뢰서 발급 경유 가능'}</span>
      <div class="clinic-card-actions">
        <button type="button" class="chip-btn ${selectedClinicName === cl.name ? 'is-active' : 'clinic-pick-btn'}" data-clinic="${escapeHtml(cl.name)}">
          ${selectedClinicName === cl.name ? '경유지 선택됨' : '경유지로 선택'}
        </button>
        <a href="${escapeHtml(cl.genrankUrl)}" target="_blank" rel="noopener noreferrer" class="clinic-ext-link">GenRank 원문 →</a>
      </div>
    </div>
  `).join('');

  grid.querySelectorAll('[data-clinic]').forEach(btn => {
    btn.addEventListener('click', () => {
      selectedClinicName = btn.dataset.clinic;
      renderRegionalBypass();
      showToast(`경유 후보 선택: ${selectedClinicName}`);
    });
  });
}

function renderTray() {
  const box = $('tray-box');
  const list = $('tray-list');
  const count = $('tray-count');
  if (!box || !list) return;
  const items = loadTray();
  if (count) count.textContent = String(items.length);
  box.hidden = items.length === 0;
  list.innerHTML = items.map(it => `
    <li class="tray-item">
      <span><strong>${escapeHtml(it.symptomLabel)}</strong> · ${escapeHtml(it.hospitalName)} ${it.clinicName ? `→ ${escapeHtml(it.clinicName)}` : ''} <span style="color:var(--muted);font-size:12px;">(${escapeHtml(it.visitDate || it.savedAt)})</span></span>
      <button type="button" class="chip-btn" data-remove-id="${escapeHtml(it.id)}">삭제</button>
    </li>
  `).join('');
  list.querySelectorAll('[data-remove-id]').forEach(btn => {
    btn.addEventListener('click', () => {
      removeTrayItem(btn.dataset.removeId);
      renderTray();
    });
  });
}

function renderPasteResult(rawText) {
  const box = $('paste-result');
  if (!box) return;
  const res = analyzePastedAiAnswer(rawText);
  if (res.empty) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  const cls = res.verdict === 'warning' ? 'is-warning' : (res.verdict === 'info' || res.verdict === 'caution' ? 'is-info' : '');
  box.className = `paste-result ${cls}`;
  const hitHtml = res.tertiaryHits.length
    ? `<p style="margin:6px 0;"><strong>감지된 제6기 상급종합병원:</strong> ${res.tertiaryHits.map(h => `${escapeHtml(h.name)}${h.term6Status === 'new' ? ' (6기 신규)' : ''}`).join(', ')}</p>`
    : '';
  const dropHtml = res.droppedHits.length
    ? `<p style="margin:6px 0;"><strong>제6기 종합병원 전환(의뢰서 불필요):</strong> ${res.droppedHits.map(h => escapeHtml(h.name)).join(', ')}</p>`
    : '';
  box.innerHTML = `
    <strong>${escapeHtml(res.summary)}</strong>
    ${hitHtml}
    ${dropHtml}
    <p class="prompt-preview-label">AI에게 다시 물어볼 문장 (복사용)</p>
    <div class="prompt-preview">${escapeHtml(res.followUpPrompt)}</div>
    <div style="margin-top:8px;">
      <button type="button" class="btn-secondary" id="btn-copy-prompt">교정 질문 복사하기</button>
    </div>
  `;
  const cp = $('btn-copy-prompt');
  if (cp) {
    cp.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(FOLLOW_UP_PROMPT);
        showToast('교정 질문을 복사했습니다');
      } catch {
        showToast('복사 권한이 없어 직접 선택해 복사해 주세요');
      }
    });
  }
}

function wireEvents() {
  document.querySelectorAll('.symptom-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      selectedSlug = btn.dataset.slug;
      selectedHospitalSlug = null;
      hasReferral = false;
      hasStamped = false;
      renderKiosk(false);
    });
  });

  const qSel = $('question-select');
  if (qSel) {
    qSel.addEventListener('change', () => {
      selectedSlug = qSel.value;
      selectedHospitalSlug = null;
      hasReferral = false;
      hasStamped = false;
      renderKiosk(false);
    });
  }

  $('opt-no-ref')?.addEventListener('click', () => {
    hasReferral = false;
    if (hasStamped) {
      playStampSound('reject', muted);
      renderKiosk(true);
    } else {
      renderKiosk(false);
    }
  });

  $('opt-yes-ref')?.addEventListener('click', () => {
    hasReferral = true;
    if (hasStamped) {
      playStampSound('ok', muted);
      renderKiosk(true);
    } else {
      renderKiosk(false);
    }
  });

  $('btn-checkin')?.addEventListener('click', () => {
    hasStamped = true;
    const q = getCurrentQuestion();
    const h = getCurrentHospital(q);
    const v = evaluateDeskCheckin({ question: q, hasReferral, billKrw, hospital: h });
    playStampSound(v.status === 'blocked_self_pay' ? 'reject' : (v.status === 'statutory_exception' ? 'exception' : 'ok'), muted);
    renderKiosk(true);
  });

  $('btn-sound-toggle')?.addEventListener('click', (e) => {
    muted = !muted;
    e.currentTarget.textContent = muted ? '소리 끔' : '소리 켬';
  });

  $('region-select')?.addEventListener('change', (e) => {
    selectedPairKey = e.target.value;
    selectedClinicName = '';
    renderRegionalBypass();
  });

  $('btn-save-tray')?.addEventListener('click', () => {
    const q = getCurrentQuestion();
    const h = getCurrentHospital(q);
    if (!q) return;
    saveTrayItem({
      questionSlug: q.slug,
      symptomLabel: q.shortLabel,
      hospitalName: h?.name || '상급종합병원',
      clinicName: selectedClinicName,
      visitDate: $('visit-date')?.value || '',
    });
    renderTray();
    showToast('내 병원 준비함에 담았습니다');
  });

  $('btn-download-memo')?.addEventListener('click', () => {
    const q = getCurrentQuestion();
    const h = getCurrentHospital(q);
    const v = evaluateDeskCheckin({ question: q, hasReferral: false, billKrw, hospital: h });
    const dataUrl = renderMemoCardPng({
      symptomLabel: q?.shortLabel || '외래 진료',
      hospitalName: h?.name || '상급종합병원',
      clinicName: selectedClinicName,
      weekLabel: appData?.meta?.windowLabel || '',
      savedKrwText: `동네 의원 경유 시 예상 절감 ${formatKrw(v.copay.savedByLocalClinic)}`,
    });
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `의뢰서_요청_메모_${(q?.shortLabel || '진료').replace(/\s+/g, '_')}.png`;
    a.click();
    showToast('요청 메모 카드를 저장했습니다');
  });

  $('btn-download-ics')?.addEventListener('click', () => {
    const q = getCurrentQuestion();
    const h = getCurrentHospital(q);
    const visitDate = $('visit-date')?.value;
    if (!visitDate) {
      showToast('방문 예정일을 먼저 선택해 주세요');
      return;
    }
    const ics = buildPrepIcs({
      visitDate,
      symptomLabel: q?.shortLabel || '외래 진료',
      hospitalName: h?.name || '상급종합병원',
      clinicName: selectedClinicName,
    });
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `의뢰서_지참_알림_${visitDate}.ics`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('방문 전날 캘린더 알림 파일을 내려받았습니다');
  });

  $('btn-paste-demo')?.addEventListener('click', () => {
    const ta = $('paste-input');
    if (ta) {
      ta.value = SAMPLE_AI_ANSWER;
      renderPasteResult(SAMPLE_AI_ANSWER);
    }
  });

  $('btn-paste-check')?.addEventListener('click', () => {
    renderPasteResult($('paste-input')?.value || '');
  });

  $('paste-input')?.addEventListener('input', (e) => {
    if (!e.target.value.trim()) {
      const box = $('paste-result');
      if (box) box.hidden = true;
    }
  });
}

async function loadAppData() {
  const params = new URLSearchParams(location.search);
  const forcedState = params.get('state');
  if (forcedState && ['loading', 'slow', 'error', 'empty', 'stale'].includes(forcedState)) {
    renderBanner(forcedState);
    if (forcedState === 'empty') {
      const g = $('clinic-grid');
      if (g) g.innerHTML = `<div class="empty-note">조건에 맞는 1·2차 병원 자료가 없습니다. 다른 지역을 선택하거나 다시 불러와 주세요.</div>`;
    }
    return;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);
  const slowId = setTimeout(() => renderBanner('slow'), 1800);

  try {
    const res = await fetch(DATA_URL, { signal: controller.signal });
    clearTimeout(slowId);
    clearTimeout(timeoutId);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    if (!json?.questions?.length) {
      renderBanner('empty');
      return;
    }
    appData = json;
    if (!selectedSlug) selectedSlug = appData.questions[0].slug;
    // Flag stale snapshot (> 14 days old)
    if (appData.meta?.fetchedAt) {
      const ageDays = (Date.now() - new Date(appData.meta.fetchedAt).getTime()) / (86400 * 1000);
      if (ageDays > 14) renderBanner('stale');
      else renderBanner(null);
    } else {
      renderBanner(null);
    }
    renderKiosk(false);
    renderRegionalBypass();
    renderTray();
  } catch (err) {
    clearTimeout(slowId);
    clearTimeout(timeoutId);
    renderBanner('error', `응답 확인 실패 (${err?.name === 'AbortError' ? '시간 초과' : err?.message || '연결 오류'}). 아래 버튼으로 다시 시도하세요.`);
  }
}

const dateInput = $('visit-date');
if (dateInput && !dateInput.value) {
  const d = new Date(Date.now() + 7 * 86400 * 1000);
  dateInput.value = d.toISOString().slice(0, 10);
}

wireEvents();
loadAppData();
