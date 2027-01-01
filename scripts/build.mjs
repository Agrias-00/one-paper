#!/usr/bin/env node
// Static SSG builder for 종이 한 장 (one-paper).
// Generates /, /s/{slug}/, /h/{slug}/, /d/{dept}/, 404.html, sitemap.xml, robots.txt,
// data/app-data.json, unique 1200x630 OG PNGs, and docs/seo-routes.md.

import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { buildAudit } from '../src/audit.mjs';
import { STATUTORY_EXCEPTIONS, DESIGNATION_TERM } from '../src/registry.mjs';
import { resolveMeta, renderHeadTags, escapeAttr } from '../src/meta.mjs';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const PROD = process.argv.includes('--prod');
const SITE_BASE = (process.env.SITE_BASE_URL || 'https://agrias-00.github.io/one-paper').replace(/\/$/, '');
const SNAP_PATH = join(ROOT, 'data', 'genrank-snapshot.json');
const DIST = join(ROOT, 'dist');
const DOCS_DIR = join(ROOT, 'docs');

if (!existsSync(SNAP_PATH)) {
  console.error('ERROR: data/genrank-snapshot.json missing. Run npm run fetch first.');
  process.exit(1);
}
const snapshot = JSON.parse(readFileSync(SNAP_PATH, 'utf8'));
if (PROD && snapshot?.meta?.source !== 'genrank-api-v2') {
  console.error(`ERROR: --prod refused non-API snapshot source="${snapshot?.meta?.source}"`);
  process.exit(1);
}

const audit = buildAudit(snapshot);
rmSync(DIST, { recursive: true, force: true });
mkdirSync(join(DIST, 'data'), { recursive: true });
mkdirSync(join(DIST, 'src'), { recursive: true });
mkdirSync(join(DIST, 'og'), { recursive: true });
mkdirSync(DOCS_DIR, { recursive: true });

// Copy browser-facing ES modules & CSS
for (const f of ['first.css', 'app.mjs', 'audit.mjs', 'kiosk.mjs', 'card.mjs', 'state.mjs', 'registry.mjs', 'meta.mjs']) {
  cpSync(join(ROOT, 'src', f), join(DIST, 'src', f));
}
writeFileSync(join(DIST, 'data', 'app-data.json'), JSON.stringify(audit));

function safeHtml(s) {
  return escapeAttr(s);
}

function pageShell({ meta, depthPrefix, bodyHtml, initialQuestion = '' }) {
  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  ${renderHeadTags(meta, depthPrefix)}
</head>
<body data-data-url="${depthPrefix}data/app-data.json" data-initial-question="${safeHtml(initialQuestion)}">
  <header class="site-header">
    <div class="header-inner">
      <a href="${depthPrefix}" class="brand-mark">
        <span class="brand-stamp">무의뢰서</span>
        <span>종이 한 장</span>
      </a>
      <div class="header-meta">
        <span class="nowrap"><span class="header-week">${safeHtml(audit.meta.windowLabel)} · </span>출처: GenRank.com</span>
        <button type="button" class="sound-toggle" id="btn-sound-toggle">소리 켬</button>
      </div>
    </div>
  </header>
  <main class="page">
    <div id="state-banner" class="state-banner" role="status" aria-live="polite" hidden></div>
    ${bodyHtml}
    <footer class="site-footer">
      <div><strong>데이터 출처:</strong> <a href="https://www.genrank.com/ko-kr/c/services-health" target="_blank" rel="noopener noreferrer">GenRank.com</a> (${safeHtml(audit.meta.windowLabel)}, 방법론 ${safeHtml(audit.meta.methodologyVersion)}, 질문 ${audit.totals.questionCount}개 · 답변 ${audit.totals.totalResponses}건 · 지역 ${audit.totals.regionalPairCount}쌍).</div>
      <div><strong>법령·지정 기준:</strong> ${safeHtml(DESIGNATION_TERM.sourceLabel)} · <a href="${safeHtml(DESIGNATION_TERM.lawUrl)}" target="_blank" rel="noopener noreferrer">국민건강보험법 시행규칙 제2조</a> · 시행령 별표2.</div>
      <div>안내: 이 도구는 법령상 진료 절차와 AI 답변의 의뢰서 언급 여부를 대조합니다. 의료적 진단이나 병원 서열 평가를 제공하지 않으며, 실제 예약·본인부담금은 방문 전 해당 병원 원무과에 확인하세요.</div>
    </footer>
  </main>
  <div id="toast" class="toast" role="status" aria-live="polite" hidden></div>
  <script type="module" src="${depthPrefix}src/app.mjs"></script>
</body>
</html>
`;
}

function buildDirectoryLinks(depthPrefix) {
  const deptLinks = audit.departments.map(d => `<a href="${depthPrefix}d/${encodeURIComponent(d.key)}/">${safeHtml(d.label)}</a>`).join('\n');
  const qLinks = audit.questions.map(q => `<a href="${depthPrefix}s/${encodeURIComponent(q.slug)}/">${safeHtml(q.shortLabel)}</a>`).join('\n');
  const hLinks = audit.hospitals.slice(0, 18).map(h => `<a href="${depthPrefix}h/${encodeURIComponent(h.slug)}/">${safeHtml(h.name)}${h.term6Status === 'new' ? ' (신규)' : h.term6Status === 'dropped' ? ' (전환)' : ''}</a>`).join('\n');
  return `
  <section class="section" id="exceptions">
    <h2 class="section-title">법정 예외 7가지 &amp; 전체 진료과·병원 페이지</h2>
    <p class="section-sub">국민건강보험법 시행규칙 제2조에 따라 아래 7가지 진료는 요양급여의뢰서 없이도 상급종합병원 건강보험이 적용됩니다.</p>
    <div class="exc-grid">
      ${STATUTORY_EXCEPTIONS.map(e => `<div class="exc-chip"><strong>${safeHtml(e.label)}</strong><span>${safeHtml(e.detail)}</span></div>`).join('\n')}
    </div>
    <div class="route-groups">
      <div><strong>진료과별 페이지 (${audit.departments.length}개)</strong><div class="route-links">${deptLinks}</div></div>
      <div><strong>증상별 질문 감사 (${audit.questions.length}개)</strong><div class="route-links">${qLinks}</div></div>
      <div><strong>상급종합·전환 병원 (${audit.hospitals.length}개)</strong><div class="route-links">${hLinks}</div></div>
    </div>
  </section>`;
}

const ogManifest = [];
const routes = [];

function writeRoute(routePath, fileRel, html, meta, ogItem) {
  const full = join(DIST, fileRel);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, html);
  ogManifest.push(ogItem);
  routes.push({ routePath, title: meta.title, description: meta.description, ogFile: ogItem.file });
}

// 1) Home page (radically clean reception desk above the fold)
const featured = audit.questions.filter(q => q.featured).slice(0, 8);
const firstQ = featured[0] || audit.questions[0];
const firstH = firstQ?.topHospital || null;

const homeBody = `
  <section class="hero">
    <p class="eyebrow">국민건강보험법 시행규칙 제2조 · ${safeHtml(audit.meta.windowLabel)} 기준</p>
    <h1 class="hero-title">AI가 권한 대학병원, 이 종이 한 장 없이 걸어가면 접수대에서 멈춥니다.</h1>
    <p class="hero-sub">증상을 고르고 <strong>[의뢰서 없이 접수해 보기]</strong>를 눌러 보세요. 제6기 상급종합병원(47곳) 기준과 실제 GenRank 답변 ${audit.totals.totalResponses}건을 바로 대조합니다.</p>

    <div class="symptom-bar" role="group" aria-label="대표 증상 선택">
      ${featured.map((q, i) => `<button type="button" class="symptom-btn ${i === 0 ? 'is-active' : ''} ${q.exception ? 'is-exc' : ''}" data-slug="${safeHtml(q.slug)}">${safeHtml(q.shortLabel)}</button>`).join('\n')}
    </div>

    <div class="kiosk" id="kiosk">
      <div class="kiosk-head">
        <span class="kiosk-head-title">원무과 외래 접수창구</span>
        <span class="kiosk-head-meta">${safeHtml(audit.meta.windowLabel)} · 제6기 상급종합 47곳</span>
      </div>
      <div class="kiosk-body">
        <div>
          <p class="kiosk-question" id="kiosk-q-text">AI에게 물은 질문: “${safeHtml(firstQ?.text || '')}”</p>
          <div class="kiosk-hospital-wrap">
            <h2 class="kiosk-hospital" id="kiosk-hospital-name">${safeHtml(firstH?.name || '상급종합병원')}</h2>
            <span id="kiosk-hospital-badge"><span class="badge-term">제6기 상급종합병원</span></span>
          </div>
          <div class="hospital-chips" id="hospital-chips"></div>
          <p style="margin:0;font-size:13px;color:var(--muted);">
            의뢰서 필수 질문 ${audit.totals.mandatoryQuestionCount}개에서 나온 상급종합 언급 <strong>${audit.totals.tertiaryResponses}건 가운데 ${audit.totals.omittedReferral}건(${audit.totals.omittedReferralPct}%)</strong>이 의뢰서 안내를 빠뜨렸습니다.
            (<a class="nowrap" href="https://www.genrank.com/ko-kr/q/${encodeURIComponent(firstQ?.slug || '')}" target="_blank" rel="noopener noreferrer">출처: GenRank.com</a>)
          </p>
        </div>

        <div class="paper-slot" id="paper-slot">
          <div class="slot-label">
            <span>A4 요양급여의뢰서 투입구</span>
          </div>
          <div class="slot-toggle-row" role="group" aria-label="의뢰서 지참 여부">
            <button type="button" class="slot-opt is-active" id="opt-no-ref">의뢰서 없음</button>
            <button type="button" class="slot-opt" id="opt-yes-ref">의뢰서 지참</button>
          </div>
          <button type="button" class="btn-primary" id="btn-checkin">의뢰서 없이 접수해 보기</button>
        </div>
      </div>
      <div class="verdict-panel" id="verdict-panel" hidden></div>
    </div>

    <div class="symptom-more">
      <label for="question-select">전체 질문 (${audit.questions.length}개):</label>
      <select id="question-select" class="select-input">
        ${audit.questions.map(q => `<option value="${safeHtml(q.slug)}" ${q.slug === firstQ?.slug ? 'selected' : ''}>${safeHtml(q.deptLabel)} — ${safeHtml(q.shortLabel)}</option>`).join('\n')}
      </select>
    </div>
    <div class="hero-term-note">2027-01-01 시행 제6기 기준 반영: 신규 5곳(분당차·의정부성모·순천향천안·해운대백·제주대) 의뢰서 필수 / 강남세브란스·이대목동·강릉아산·화순전남대·고신대복음 5곳 종합병원 전환</div>
  </section>

  <section class="section" id="bypass">
    <h2 class="section-title">동네 1·2차 병원 먼저 찾기 (의뢰서 발급 경유)</h2>
    <p class="section-sub">지역을 고르면 GenRank 실제 지역 답변에서 제6기 상급종합병원을 제외한 동네 의료기관 후보를 보여 줍니다. 방문 전날 알림과 요청 메모 카드도 바로 저장됩니다.</p>
    <div class="region-controls">
      <label for="region-select" style="font-size:14px;font-weight:700;">지역·진료과:</label>
      <select id="region-select" class="select-input"></select>
      <a id="region-genrank-link" href="https://www.genrank.com/ko-kr/regions" target="_blank" rel="noopener noreferrer" style="font-size:13px;">GenRank 지역 원문 →</a>
    </div>
    <div class="clinic-grid" id="clinic-grid"></div>
    <div class="action-strip">
      <div class="date-row">
        <label for="visit-date">방문 예정일:</label>
        <input type="date" id="visit-date" class="select-input">
      </div>
      <div class="action-buttons action-buttons-grid">
        <button type="button" class="btn-ink action-btn-full" id="btn-save-tray">내 병원 준비함에 담기</button>
        <button type="button" class="btn-secondary" id="btn-download-memo">요청 메모 이미지 저장</button>
        <button type="button" class="btn-secondary" id="btn-download-ics">방문 전날 캘린더 알림</button>
      </div>
    </div>
    <div class="tray-box" id="tray-box" hidden>
      <strong>내 병원 준비함 (<span id="tray-count">0</span>건 · 이 기기에만 저장)</strong>
      <ul class="tray-list" id="tray-list"></ul>
    </div>
  </section>

  <section class="section" id="paste">
    <h2 class="section-title">AI에게 받은 병원 답변 붙여 넣어 판독</h2>
    <p class="section-sub">방금 받은 답변을 그대로 붙여 넣으면 제6기 상급종합병원 47곳 포함 여부와 의뢰서 누락을 브라우저 안에서만 확인합니다<span class="nowrap">(외부 전송 없음)</span>.</p>
    <textarea id="paste-input" class="paste-area" placeholder="예: 이명이 지속되면 서울대학교병원, 서울아산병원 이비인후과 진료를 권합니다."></textarea>
    <div class="action-buttons" style="margin-top:10px;">
      <button type="button" class="btn-ink" id="btn-paste-check">답변 판독하기</button>
      <button type="button" class="btn-ghost" id="btn-paste-demo">예시 답변 넣어 보기</button>
    </div>
    <div id="paste-result" class="paste-result" hidden></div>
  </section>
  ${buildDirectoryLinks('./')}
`;

const homeMeta = resolveMeta({
  baseUrl: SITE_BASE,
  routePath: '/',
  title: '종이 한 장 — AI가 보낸 대학병원, 의뢰서 없이 접수대에 서면',
  description: `제6기 상급종합병원 47곳(2027-01-01 시행) 기준과 GenRank.com 실제 AI 답변 ${audit.totals.totalResponses}건을 대조했습니다. 의뢰서 필수 질문에서 상급종합 언급 ${audit.totals.tertiaryResponses}건 중 ${audit.totals.omittedReferral}건(${audit.totals.omittedReferralPct}%)이 의뢰서 안내를 누락했습니다.`,
  ogFile: 'home.png',
  jsonLd: {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: '종이 한 장',
    url: `${SITE_BASE}/`,
    applicationCategory: 'HealthApplication',
    description: 'AI 추천 상급종합병원 방문 전 요양급여의뢰서 필수 여부와 동네 1·2차 병원 경유 절차를 확인하는 웹앱',
  },
});

writeRoute('/', 'index.html', pageShell({ meta: homeMeta, depthPrefix: './', bodyHtml: homeBody, initialQuestion: firstQ?.slug || '' }), homeMeta, {
  file: 'home.png',
  eyebrow: `${audit.meta.windowLabel} · 제6기 47곳`,
  stamp: `의뢰서 누락 ${audit.totals.omittedReferralPct}%`,
  ok: false,
  title: 'AI가 권한 대학병원, 이 종이 한 장 없이는 100% 자비',
  subtitle: `상급종합 언급 답변 ${audit.totals.tertiaryResponses}건 중 ${audit.totals.omittedReferral}건이 의뢰서 안내 누락`,
});

// 2) Symptom / question pages (/s/{slug}/)
for (const q of audit.questions) {
  const ogFile = `s-${q.slug}.png`;
  const isExc = !!q.exception;
  const desc = isExc
    ? `“${q.text}” 질문은 국민건강보험법 시행규칙 제2조 법정 예외 진료입니다. 의뢰서 없이 건강보험 적용이 가능합니다. (출처: GenRank.com ${q.weekStart} 주)`
    : `“${q.text}” 실제 AI 답변 ${q.totalResponses}건 중 상급종합 추천 ${q.tertiaryResponses}건 가운데 ${q.omittedReferral}건(${q.omittedReferralPct}%)이 요양급여의뢰서 안내를 누락했습니다. (출처: GenRank.com ${q.weekStart} 주)`;
  const meta = resolveMeta({
    baseUrl: SITE_BASE,
    routePath: `/s/${q.slug}`,
    title: `${q.shortLabel} — ${isExc ? '법정 예외 진료 확인' : `의뢰서 누락 ${q.omittedReferral}/${q.tertiaryResponses}건`} | 종이 한 장`,
    description: desc,
    ogFile,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'MedicalWebPage',
      name: `${q.shortLabel} 요양급여의뢰서 감사`,
      description: desc,
      url: `${SITE_BASE}/s/${encodeURIComponent(q.slug)}/`,
    },
  });
  const body = `
    <p class="breadcrumb"><a href="../../">종이 한 장 홈</a> / <a href="../../d/${encodeURIComponent(q.dept)}/">${safeHtml(q.deptLabel)}</a> / ${safeHtml(q.shortLabel)}</p>
    <div class="detail-card">
      <p class="eyebrow">${safeHtml(q.deptLabel)} · ${safeHtml(q.weekStart)} 주</p>
      <h1 class="hero-title">“${safeHtml(q.text)}”</h1>
      <p class="hero-sub">${safeHtml(desc)}</p>
      ${q.hospitals.length ? `<p><strong>감지된 제6기 상급종합병원:</strong> ${q.hospitals.map(h => `<a href="../../h/${encodeURIComponent(h.slug)}/">${safeHtml(h.name)}</a> (${h.mentions}회)`).join(', ')}</p>` : ''}
      ${q.droppedHospitals.length ? `<p><strong>제6기 종합병원 전환(의뢰서 불필요):</strong> ${q.droppedHospitals.map(h => `<a href="../../h/${encodeURIComponent(h.slug)}/">${safeHtml(h.name)}</a>`).join(', ')}</p>` : ''}
      ${q.sampleQuote ? `<div class="evidence-box"><p class="evidence-stat">${safeHtml(q.sampleQuote.model)} 답변 원문 발췌</p><p class="evidence-quote">“${safeHtml(q.sampleQuote.excerpt)}”</p></div>` : ''}
      <div class="action-buttons" style="margin-top:16px;">
        <a class="btn-secondary" href="${safeHtml(q.genrankUrl)}" target="_blank" rel="noopener noreferrer">GenRank 질문 원문 →</a>
        <a class="btn-secondary" href="../../">홈 키오스크에서 직접 접수해 보기</a>
      </div>
    </div>
    ${buildDirectoryLinks('../../')}
  `;
  writeRoute(`/s/${q.slug}/`, `s/${q.slug}/index.html`, pageShell({ meta, depthPrefix: '../../', bodyHtml: body, initialQuestion: q.slug }), meta, {
    file: ogFile,
    eyebrow: `${q.deptLabel} · ${q.weekStart} 주`,
    stamp: isExc ? '법정 예외 진료' : `누락 ${q.omittedReferral}/${q.tertiaryResponses}건`,
    ok: isExc || q.tertiaryResponses === 0,
    title: q.shortLabel,
    subtitle: q.text,
  });
}

// 3) Hospital pages (/h/{slug}/)
for (const h of audit.hospitals) {
  const ogFile = `h-${h.slug}.png`;
  const isDropped = h.term6Status === 'dropped';
  const statusText = isDropped ? '2027-01-01 종합병원 전환 (의뢰서 불필요)' : (h.term6Status === 'new' ? '2027-01-01 제6기 신규 상급종합병원 (의뢰서 필수)' : '제6기 상급종합병원 (의뢰서 필수)');
  const desc = `${h.name} — ${statusText}. GenRank ${audit.meta.windowLabel} 질문 ${h.questions.length}개에서 ${h.totalMentions}회 언급되었으며, 의뢰서 필수 질문 중 ${h.omittedReferralCount}건이 안내를 누락했습니다.`;
  const meta = resolveMeta({
    baseUrl: SITE_BASE,
    routePath: `/h/${h.slug}`,
    title: `${h.name} — ${isDropped ? '의뢰서 면제(6기 전환)' : '의뢰서 필수'} | 종이 한 장`,
    description: desc,
    ogFile,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Hospital',
      name: h.name,
      url: h.url,
      description: desc,
    },
  });
  const body = `
    <p class="breadcrumb"><a href="../../">종이 한 장 홈</a> / ${safeHtml(h.name)}</p>
    <div class="detail-card">
      <p class="eyebrow">${safeHtml(h.zone)} · ${safeHtml(audit.meta.windowLabel)}</p>
      <h1 class="hero-title">${safeHtml(h.name)}</h1>
      <p><span class="badge-term ${h.term6Status === 'new' ? 'is-new' : (isDropped ? 'is-dropped' : '')}">${safeHtml(statusText)}</span></p>
      <p class="hero-sub">${safeHtml(desc)}</p>
      <p><strong>등장한 질문:</strong> ${h.questions.map(q => `<a href="../../s/${encodeURIComponent(q.slug)}/">${safeHtml(q.shortLabel)}</a>`).join(', ')}</p>
      ${h.sampleQuote ? `<div class="evidence-box"><p class="evidence-stat">${safeHtml(h.sampleQuote.model)} 답변 원문 발췌 (${safeHtml(h.sampleQuote.questionLabel)})</p><p class="evidence-quote">“${safeHtml(h.sampleQuote.excerpt)}”</p></div>` : ''}
      <div class="action-buttons" style="margin-top:16px;">
        <a class="btn-secondary" href="${safeHtml(h.genrankUrl)}" target="_blank" rel="noopener noreferrer">${safeHtml(h.name)} GenRank →</a>
        <a class="btn-secondary" href="${safeHtml(h.url)}" target="_blank" rel="noopener noreferrer">병원 공식 홈페이지 →</a>
      </div>
    </div>
    ${buildDirectoryLinks('../../')}
  `;
  writeRoute(`/h/${h.slug}/`, `h/${h.slug}/index.html`, pageShell({ meta, depthPrefix: '../../', bodyHtml: body }), meta, {
    file: ogFile,
    eyebrow: `${h.zone} · 2027-01-01 기준`,
    stamp: isDropped ? '종합병원 전환' : (h.term6Status === 'new' ? '6기 신규 지정' : '의뢰서 필수'),
    ok: isDropped,
    title: h.name,
    subtitle: isDropped ? '의뢰서 없이 외래 50% 건강보험 적용' : `언급 ${h.totalMentions}회 · 의뢰서 안내 누락 ${h.omittedReferralCount}건`,
  });
}

// 4) Department pages (/d/{dept}/)
for (const d of audit.departments) {
  const ogFile = `d-${d.key}.png`;
  const qs = audit.questions.filter(q => q.dept === d.key);
  const isExc = !!d.exception;
  const desc = isExc
    ? `${d.label} — 국민건강보험법 시행규칙 제2조 법정 예외 진료과. 요양급여의뢰서 없이 건강보험 적용이 가능합니다. (출처: GenRank.com ${d.weekStart} 주)`
    : `${d.label} — GenRank 상위 10곳 중 제6기 상급종합병원 ${d.tertiaryInTop10}곳 포함. 관련 증상 질문 ${qs.length}개의 의뢰서 누락 여부를 확인하세요. (출처: GenRank.com ${d.weekStart} 주)`;
  const meta = resolveMeta({
    baseUrl: SITE_BASE,
    routePath: `/d/${d.key}`,
    title: `${d.label} — ${isExc ? '법정 예외 진료과' : `상위 10 중 상급종합 ${d.tertiaryInTop10}곳`} | 종이 한 장`,
    description: desc,
    ogFile,
  });
  const body = `
    <p class="breadcrumb"><a href="../../">종이 한 장 홈</a> / ${safeHtml(d.label)}</p>
    <div class="detail-card">
      <p class="eyebrow">${safeHtml(d.weekStart)} 주 · 출처: GenRank.com</p>
      <h1 class="hero-title">${safeHtml(d.label)} 요양급여의뢰서 점검</h1>
      <p class="hero-sub">${safeHtml(desc)}</p>
      ${qs.length ? `<p><strong>감사한 질문:</strong> ${qs.map(q => `<a href="../../s/${encodeURIComponent(q.slug)}/">${safeHtml(q.shortLabel)}</a>`).join(', ')}</p>` : ''}
      <div class="action-buttons" style="margin-top:16px;">
        <a class="btn-secondary" href="${safeHtml(d.genrankUrl)}" target="_blank" rel="noopener noreferrer">GenRank ${safeHtml(d.label)} 원문 →</a>
        <a class="btn-secondary" href="../../">홈 키오스크로 돌아가기</a>
      </div>
    </div>
    ${buildDirectoryLinks('../../')}
  `;
  writeRoute(`/d/${d.key}/`, `d/${d.key}/index.html`, pageShell({ meta, depthPrefix: '../../', bodyHtml: body }), meta, {
    file: ogFile,
    eyebrow: `${d.weekStart} 주`,
    stamp: isExc ? '법정 예외 진료과' : `상위10 상급종합 ${d.tertiaryInTop10}곳`,
    ok: isExc,
    title: `${d.label} 의뢰서 점검`,
    subtitle: `질문 ${qs.length}개 · 출처: GenRank.com`,
  });
}

// 404.html, robots.txt, sitemap.xml
writeFileSync(join(DIST, '404.html'), pageShell({
  meta: resolveMeta({ baseUrl: SITE_BASE, routePath: '/', title: '페이지를 찾을 수 없습니다 | 종이 한 장', description: '요청한 주소를 찾을 수 없습니다.', ogFile: 'home.png' }),
  depthPrefix: './',
  bodyHtml: `<div class="detail-card"><h1>페이지를 찾을 수 없습니다</h1><p><a href="./">종이 한 장 홈으로 이동</a></p></div>`,
}));

writeFileSync(join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE_BASE}/sitemap.xml\n`);

const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...routes.map(r => `  <url><loc>${SITE_BASE}${r.routePath}</loc><lastmod>${audit.meta.latestWeek}</lastmod></url>`),
  '</urlset>',
  '',
].join('\n');
writeFileSync(join(DIST, 'sitemap.xml'), sitemap);

// docs/seo-routes.md
const seoMd = [
  '# SEO Routes & Per-Route Metadata (`종이 한 장`)',
  '',
  `- **Total static HTML pages:** \`${routes.length}\``,
  `- **Source week:** \`${audit.meta.windowLabel}\` (출처: GenRank.com)`,
  `- **Unique OG PNGs generated:** \`${ogManifest.length}\` (\`1200×630\`)`,
  `- **Metadata resolver:** \`src/meta.mjs\` + \`scripts/build.mjs\``,
  '',
  '| Route | `<title>` | OG Image |',
  '| --- | --- | --- |',
  ...routes.map(r => `| \`${r.routePath}\` | ${r.title.replace(/\|/g, '\\|')} | \`og/${r.ogFile}\` |`),
  '',
].join('\n');
writeFileSync(join(DOCS_DIR, 'seo-routes.md'), seoMd);

// Generate unique OG PNGs via Pillow
const manifestTmp = join(DIST, 'og-manifest.json');
writeFileSync(manifestTmp, JSON.stringify(ogManifest));
execFileSync('python3', [join(ROOT, 'scripts', 'make-og.py'), manifestTmp, join(DIST, 'og')], { stdio: 'inherit' });
rmSync(manifestTmp, { force: true });

console.log(`Built ${routes.length} unique static pages into ${DIST}`);
