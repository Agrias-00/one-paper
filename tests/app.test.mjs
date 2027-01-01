import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  TERTIARY_HOSPITALS_6TH,
  DROPPED_FROM_6TH,
  STATUTORY_EXCEPTIONS,
  matchTertiaryHospital,
  matchHospitalStatus,
  detectTertiaryHospitalsInText,
  detectDroppedHospitalsInText,
} from '../src/registry.mjs';
import { buildAudit, cleanPlainText, excerptAround, labelModel } from '../src/audit.mjs';
import { computeCopayBreakdown, evaluateDeskCheckin, analyzePastedAiAnswer } from '../src/kiosk.mjs';
import { buildPrepIcs } from '../src/card.mjs';
import { describeState } from '../src/state.mjs';
import { resolveMeta } from '../src/meta.mjs';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const SNAP_PATH = join(ROOT, 'data', 'genrank-snapshot.json');

test('MOHW 6th-term registry has exact 47 tertiary + 5 dropped general hospitals', () => {
  assert.equal(TERTIARY_HOSPITALS_6TH.length, 47);
  assert.equal(DROPPED_FROM_6TH.length, 5);
  assert.equal(TERTIARY_HOSPITALS_6TH.filter(h => h.term6Status === 'new').length, 5);
  assert.equal(STATUTORY_EXCEPTIONS.length, 7);
  // Longer alias precedence & dental exemption
  assert.equal(matchTertiaryHospital('분당서울대학교병원')?.slug, 'snubh');
  assert.equal(matchTertiaryHospital('서울대학교치과병원'), null);
  assert.equal(matchHospitalStatus('강남세브란스병원')?.term6Status, 'dropped');
  assert.equal(matchTertiaryHospital('강남세브란스병원'), null);
});

test('detectTertiaryHospitalsInText avoids double-matching 분당서울대학교병원 as 서울대학교병원', () => {
  const hits = detectTertiaryHospitalsInText('분당서울대학교병원과 분당차병원, 강남세브란스병원을 추천합니다.');
  const slugs = hits.map(h => h.slug).sort();
  assert.deepEqual(slugs, ['chamc-bundang', 'snubh']);
  const dropped = detectDroppedHospitalsInText('강남세브란스병원과 이대목동병원');
  assert.equal(dropped.length, 2);
});

test('co-pay math computes statutory 30% / 60% / 100% rates accurately', () => {
  const c = computeCopayBreakdown(100000);
  assert.equal(c.clinic30, 30000);
  assert.equal(c.hospital40, 40000);
  assert.equal(c.general50, 50000);
  assert.equal(c.tertiary60, 60000);
  assert.equal(c.noReferral100, 100000);
  assert.equal(c.savedByLocalClinic, 70000);
  assert.equal(c.savedByReferral, 40000);
});

test('evaluateDeskCheckin distinguishes blocked, referral, statutory exception, and 6th-term dropped', () => {
  const hRetained = TERTIARY_HOSPITALS_6TH[0];
  const hDropped = DROPPED_FROM_6TH[0];
  assert.equal(evaluateDeskCheckin({ question: { exception: null, topHospital: hRetained }, hasReferral: false }).status, 'blocked_self_pay');
  assert.equal(evaluateDeskCheckin({ question: { exception: null, topHospital: hRetained }, hasReferral: true }).status, 'covered_with_referral');
  assert.equal(evaluateDeskCheckin({ question: { exception: 'childbirth', topHospital: hRetained }, hasReferral: false }).status, 'statutory_exception');
  assert.equal(evaluateDeskCheckin({ question: { exception: null, topHospital: hDropped }, hasReferral: false }).status, 'dropped_general');
});

test('analyzePastedAiAnswer flags omitted referral warnings and 6th-term transitions', () => {
  const w = analyzePastedAiAnswer('이명이 심하면 서울대학교병원과 분당차병원 이비인후과를 가세요.');
  assert.equal(w.verdict, 'warning');
  assert.equal(w.tertiaryHits.length, 2);
  const c = analyzePastedAiAnswer('서울대학교병원 방문 시 요양급여의뢰서를 지참하세요.');
  assert.equal(c.verdict, 'caution');
  const d = analyzePastedAiAnswer('강남세브란스병원 진료를 추천합니다.');
  assert.equal(d.verdict, 'info');
  assert.equal(analyzePastedAiAnswer('').empty, true);
});

test('cleanPlainText strips raw markdown and excerptAround respects word boundaries', () => {
  const raw = '**서울대학교병원** 이비인후과는 [정밀 청력검사](https://example.com)를 제공합니다.';
  const cleaned = cleanPlainText(raw);
  assert.equal(cleaned.includes('**'), false);
  assert.equal(cleaned.includes(']('), false);
  assert.ok(excerptAround(raw, '서울대학교병원', 40).length <= 44);
});

test('labelModel never exposes unknown/null placeholders', () => {
  assert.equal(labelModel('unknown'), 'AI');
  assert.equal(labelModel('UNKNOWN'), 'AI');
  assert.equal(labelModel(''), 'AI');
  assert.equal(labelModel(null), 'AI');
  assert.equal(labelModel('google_ai_overview'), '구글 AI 개요');
});

test('buildPrepIcs produces valid RFC 5545 calendar reminder for previous day', () => {
  const ics = buildPrepIcs({
    visitDate: '2027-01-15',
    symptomLabel: '이명·난청',
    hospitalName: '서울대학교병원',
    clinicName: '강남이비인후과',
  });
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /DTSTART;VALUE=DATE:20270114/);
  assert.match(ics, /DTEND;VALUE=DATE:20270115/);
  assert.match(ics, /END:VCALENDAR/);
});

test('state banners cover loading, slow, error, empty, stale with retry button', () => {
  for (const k of ['loading', 'slow', 'error', 'empty', 'stale']) {
    const s = describeState(k);
    assert.ok(s?.title.length > 0);
    if (k !== 'loading') assert.equal(s.showRetry, true);
  }
});

test('meta resolver builds unique canonical & OG URLs per route', () => {
  const m1 = resolveMeta({ baseUrl: 'https://agrias-00.github.io/one-paper', routePath: '/', title: 'A', description: 'DA', ogFile: 'home.png' });
  const m2 = resolveMeta({ baseUrl: 'https://agrias-00.github.io/one-paper', routePath: '/s/test', title: 'B', description: 'DB', ogFile: 's-test.png' });
  assert.notEqual(m1.canonical, m2.canonical);
  assert.notEqual(m1.ogImage, m2.ogImage);
});

test('audit invariants on real GenRank snapshot (zero hardcoded counts, zero banned slop words)', () => {
  assert.ok(existsSync(SNAP_PATH), 'data/genrank-snapshot.json must exist');
  const snap = JSON.parse(readFileSync(SNAP_PATH, 'utf8'));
  assert.equal(snap.meta.source, 'genrank-api-v2');
  const audit = buildAudit(snap);
  assert.ok(audit.totals.questionCount >= 20, `expected >=20 questions, got ${audit.totals.questionCount}`);
  assert.ok(audit.totals.totalResponses >= 100, `expected >=100 responses, got ${audit.totals.totalResponses}`);
  assert.ok(audit.totals.regionalPairCount >= 5, `expected >=5 regional pairs, got ${audit.totals.regionalPairCount}`);
  assert.ok(audit.totals.omittedReferral <= audit.totals.tertiaryResponses);
  // Every quote label must avoid raw "unknown" placeholders
  for (const q of audit.questions) {
    if (q.sampleQuote?.model) assert.notEqual(q.sampleQuote.model.toLowerCase(), 'unknown');
  }
  for (const h of audit.hospitals) {
    if (h.sampleQuote?.model) assert.notEqual(h.sampleQuote.model.toLowerCase(), 'unknown');
  }
  // Every regional bypass clinic list must exclude 6th-term tertiary hospitals
  for (const rp of audit.regionalBypass) {
    for (const cl of rp.localClinics) {
      assert.equal(matchTertiaryHospital(cl.name), null, `tertiary leaked into local bypass: ${cl.name}`);
    }
  }
});

test('zero banned anti-slop words in source UI files', () => {
  const banned = ['AI 기반', '한눈에', '인사이트', '스마트한'];
  for (const f of ['src/app.mjs', 'src/kiosk.mjs', 'src/card.mjs', 'src/state.mjs', 'scripts/build.mjs']) {
    const content = readFileSync(join(ROOT, f), 'utf8');
    for (const w of banned) {
      assert.equal(content.includes(w), false, `banned word "${w}" found in ${f}`);
    }
  }
});
