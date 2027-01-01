#!/usr/bin/env node
// Fetch real GenRank Public API v2 snapshot for 종이 한 장 (one-paper).
// Reads GENRANK_API_KEY from env or ~/.config/basecamp/genrank.env (NEVER prints/saves the key).
// Rate-limited (2200ms spacing) to stay comfortably under 30 req/min with ETag + 429 retry support.

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const DATA_DIR = join(ROOT, 'data');
const SNAPSHOT_PATH = join(DATA_DIR, 'genrank-snapshot.json');
const ETAG_PATH = join(DATA_DIR, 'etag-cache.json');
const API_BASE = 'https://www.genrank.com/api/v2';
const FORCE = process.argv.includes('--force');

const DEPTS = [
  { key: 'services-health-ent', label: '이비인후과', exception: null },
  { key: 'services-health-ophthalmology', label: '안과', exception: null },
  { key: 'services-health-dermatology', label: '피부과', exception: null },
  { key: 'services-health-orthopedics', label: '정형외과', exception: null },
  { key: 'services-health-spine', label: '척추관절 병원', exception: null },
  { key: 'services-health-obgyn', label: '산부인과', exception: null },
  { key: 'services-health-urology', label: '비뇨의학과', exception: null },
  { key: 'services-health-obesity', label: '비만 클리닉', exception: null },
  { key: 'services-health-hair-transplant', label: '탈모·모발이식', exception: null },
  { key: 'services-health-pediatrics', label: '소아청소년과', exception: null },
  { key: 'services-health-dental', label: '치과', exception: 'dental' },
];

const QUESTIONS = [
  // Mandatory-referral outpatient questions (22)
  { slug: 'health-ent-best-general-4', dept: 'services-health-ent', shortLabel: '이명·난청', featured: true, exception: null },
  { slug: 'health-ophthalmology-best-retina-glaucoma', dept: 'services-health-ophthalmology', shortLabel: '망막·녹내장', featured: true, exception: null },
  { slug: 'health-obgyn-best-gynecology-care-3', dept: 'services-health-obgyn', shortLabel: '자궁내막증', featured: true, exception: null },
  { slug: 'health-dermatology-best-medical-skin', dept: 'services-health-dermatology', shortLabel: '아토피·건선', featured: true, exception: null },
  { slug: 'spinal-stenosis-treatment-hospitals', dept: 'services-health-spine', shortLabel: '척추관협착증', featured: true, exception: null },
  { slug: 'health-obesity-best-general-2', dept: 'services-health-obesity', shortLabel: '비만 주사', featured: true, exception: null },
  { slug: 'health-hair-transplant-best-scalp-treatment-2', dept: 'services-health-hair-transplant', shortLabel: '원형탈모', featured: true, exception: null },
  { slug: 'health-urology-best-general-4', dept: 'services-health-urology', shortLabel: '여성 요실금', featured: false, exception: null },
  { slug: 'health-urology-best-general', dept: 'services-health-urology', shortLabel: '전립선비대증', featured: false, exception: null },
  { slug: 'health-urology-best-general-3', dept: 'services-health-urology', shortLabel: '요로결석', featured: false, exception: null },
  { slug: 'vitiligo-treatment-hospitals', dept: 'services-health-dermatology', shortLabel: '백반증', featured: false, exception: null },
  { slug: 'health-orthopedics-best-joint-treatment', dept: 'services-health-orthopedics', shortLabel: '무릎 관절염', featured: false, exception: null },
  { slug: 'health-orthopedics-best-spine-health-3', dept: 'services-health-orthopedics', shortLabel: '척추측만증', featured: false, exception: null },
  { slug: 'health-orthopedics-best-shoulder', dept: 'services-health-orthopedics', shortLabel: '어깨 통증', featured: false, exception: null },
  { slug: 'health-obgyn-best-gynecology-care', dept: 'services-health-obgyn', shortLabel: '자궁근종', featured: false, exception: null },
  { slug: 'health-ent-best-general', dept: 'services-health-ent', shortLabel: '비염·축농증', featured: false, exception: null },
  { slug: 'health-ent-best-general-2', dept: 'services-health-ent', shortLabel: '코골이·수면무호흡', featured: false, exception: null },
  { slug: 'health-ent-best-general-3', dept: 'services-health-ent', shortLabel: '어지럼증', featured: false, exception: null },
  { slug: 'health-ent-best-general-5', dept: 'services-health-ent', shortLabel: '성대결절', featured: false, exception: null },
  { slug: 'health-ophthalmology-best-dry-eye', dept: 'services-health-ophthalmology', shortLabel: '안구건조증', featured: false, exception: null },
  { slug: 'eye-clinics-cataract-surgery-ko', dept: 'services-health-ophthalmology', shortLabel: '백내장 수술', featured: false, exception: null },
  { slug: 'health-obesity-best-general', dept: 'services-health-obesity', shortLabel: '비만 클리닉', featured: false, exception: null },
  // Statutory exceptions (2) — legally exempt from 요양급여의뢰서
  { slug: 'health-obgyn-best-pregnancy', dept: 'services-health-obgyn', shortLabel: '분만 (법정 예외)', featured: true, exception: 'childbirth' },
  { slug: 'health-pediatrics-best-pediatric-allergy-2', dept: 'services-health-pediatrics', shortLabel: '소아 비염·천식', featured: false, exception: null },
];

function loadKey() {
  if (process.env.GENRANK_API_KEY) return process.env.GENRANK_API_KEY.trim();
  const envFile = join(homedir(), '.config/basecamp/genrank.env');
  if (existsSync(envFile)) {
    const raw = readFileSync(envFile, 'utf8');
    const m = raw.match(/^\s*GENRANK_API_KEY\s*=\s*(.+)\s*$/m);
    if (m) return m[1].trim().replace(/^["']|["']$/g, '');
  }
  return null;
}

const key = loadKey();
if (!key) {
  console.error('ERROR: GENRANK_API_KEY not found in env or ~/.config/basecamp/genrank.env');
  process.exit(1);
}

mkdirSync(DATA_DIR, { recursive: true });
const etags = existsSync(ETAG_PATH) ? JSON.parse(readFileSync(ETAG_PATH, 'utf8')) : {};
const sleep = ms => new Promise(r => setTimeout(r, ms));
let lastCallAt = 0;

async function apiGet(path, { required = true } = {}) {
  const wait = Math.max(0, 2200 - (Date.now() - lastCallAt));
  if (wait > 0) await sleep(wait);
  lastCallAt = Date.now();
  const url = `${API_BASE}${path}`;
  for (let attempt = 0; attempt < 3; attempt++) {
    const headers = { Authorization: `Bearer ${key}`, Accept: 'application/json' };
    if (etags[path] && !FORCE) headers['If-None-Match'] = etags[path];
    const res = await fetch(url, { headers });
    if (res.status === 304) return { notModified: true, status: 304, data: null };
    if (res.status === 429) {
      const retrySec = Number(res.headers.get('retry-after') || '15');
      console.warn(`429 on ${path}, waiting ${retrySec}s (attempt ${attempt + 1})`);
      await sleep(Math.min(60, retrySec + 2) * 1000);
      lastCallAt = Date.now();
      continue;
    }
    if (!res.ok) {
      if (required) throw new Error(`HTTP ${res.status} on ${path}`);
      return { notModified: false, status: res.status, data: null };
    }
    const et = res.headers.get('etag');
    if (et) etags[path] = et;
    const data = await res.json();
    return { notModified: false, status: res.status, data, rem: res.headers.get('x-ratelimit-remaining') };
  }
  if (required) throw new Error(`Exhausted retries on ${path}`);
  return { notModified: false, status: 429, data: null };
}

console.log('1) Checking /runs?language=ko ...');
const runsRes = await apiGet('/runs?language=ko');
const runs = runsRes.data?.runs || [];
const completed = runs.filter(r => r.status === 'completed');
const latestWeek = completed[0]?.week_start || runs[0]?.week_start || '2026-12-27';
const methodologyVersion = completed[0]?.methodology_version || runs[0]?.methodology_version || '7.1';
console.log(`   latestWeek=${latestWeek}, methodology=${methodologyVersion}, completedRuns=${completed.length}`);

if (!FORCE && existsSync(SNAPSHOT_PATH)) {
  const existing = JSON.parse(readFileSync(SNAPSHOT_PATH, 'utf8'));
  if (existing?.meta?.latestWeek === latestWeek && existing?.meta?.source === 'genrank-api-v2') {
    console.log(`Snapshot already current (${latestWeek}). Use --force to refetch.`);
    process.exit(0);
  }
}

console.log('2) Checking dental statutory-exception question ...');
const dentalQsRes = await apiGet('/categories/services-health-dental/questions?language=ko&limit=5', { required: false });
const dentalFirstSlug = dentalQsRes.data?.questions?.[0]?.slug;
const questionPlan = [...QUESTIONS];
if (dentalFirstSlug && !questionPlan.some(q => q.slug === dentalFirstSlug)) {
  questionPlan.push({
    slug: dentalFirstSlug,
    dept: 'services-health-dental',
    shortLabel: '치과 (법정 예외)',
    featured: true,
    exception: 'dental',
  });
}

console.log(`3) Fetching ${DEPTS.length} department rankings ...`);
const departments = {};
for (const d of DEPTS) {
  const r = await apiGet(`/categories/${d.key}/rankings?language=ko&limit=15`, { required: false });
  if (!r.data) { console.warn(`   skipped dept ${d.key} (${r.status})`); continue; }
  departments[d.key] = {
    key: d.key,
    label: d.label,
    exception: d.exception,
    week_start: r.data.week_start || latestWeek,
    total: r.data.total || 0,
    rankings: (r.data.rankings || []).map(x => ({
      id: x.id,
      slug: x.slug,
      name: x.name,
      rank: x.rank,
      score: x.score,
      previous_rank: x.previous_rank ?? null,
    })),
  };
  console.log(`   ${d.key}: ${departments[d.key].rankings.length} ranked (rem:${r.rem})`);
}

console.log(`4) Fetching ${questionPlan.length} question results ...`);
const questions = [];
for (const q of questionPlan) {
  const r = await apiGet(`/questions/${q.slug}/results?language=ko`, { required: false });
  if (!r.data || !(r.data.responses || []).length) {
    console.warn(`   skipped Q ${q.slug} (status=${r.status})`);
    continue;
  }
  const responses = (r.data.responses || []).map(resp => ({
    surface: resp.surface || resp.model || resp.engine || 'unknown',
    model: resp.model || resp.surface || 'unknown',
    response_text: resp.response_text || '',
    entities: (resp.entities || []).map(e => ({
      id: e.id,
      slug: e.slug,
      name: e.name,
      rank: e.rank ?? null,
    })),
    citations: (resp.citations || []).slice(0, 6).map(c => ({
      url: c.url,
      domain: c.domain,
      title: c.title || '',
      type: c.type || null,
    })),
  }));
  questions.push({
    slug: q.slug,
    text: r.data.question?.text || q.shortLabel,
    dept: q.dept,
    shortLabel: q.shortLabel,
    featured: q.featured,
    exception: q.exception,
    week_start: r.data.week_start || latestWeek,
    responses,
  });
  console.log(`   ${q.slug}: ${responses.length} responses (rem:${r.rem})`);
}

console.log('5) Fetching /regions?language=ko and selecting regional 1차/2차 clinic bypass slices ...');
const regionsRes = await apiGet('/regions?language=ko', { required: false });
const allRegions = regionsRes.data?.regions || [];
const PREFERRED_LEAVES = ['services-health-ent', 'services-health-dermatology', 'services-health-ophthalmology', 'services-health-orthopedics'];
const PREFERRED_SLUGS = ['seoul-gangnam', 'seoul-mapo', 'seoul-songpa', 'gyeonggi-seongnam', 'seoul-nowon', 'busan-haeundae', 'busan', 'daegu', 'incheon', 'seoul'];
const regionalPairs = [];
const pickedKeys = new Set();

const candidates = allRegions.filter(reg => (reg.leaves || []).some(l => l.published && PREFERRED_LEAVES.includes(l.key)));
candidates.sort((a, b) => {
  const ai = PREFERRED_SLUGS.indexOf(a.slug);
  const bi = PREFERRED_SLUGS.indexOf(b.slug);
  const as = ai === -1 ? 999 : ai;
  const bs = bi === -1 ? 999 : bi;
  return as - bs;
});

for (const reg of candidates) {
  if (regionalPairs.length >= 12) break;
  const pubLeaves = (reg.leaves || []).filter(l => l.published && PREFERRED_LEAVES.includes(l.key));
  for (const lf of pubLeaves.slice(0, 2)) {
    if (regionalPairs.length >= 12) break;
    const pairKey = `${lf.key}--${reg.slug}`;
    if (pickedKeys.has(pairKey)) continue;
    pickedKeys.add(pairKey);
    const rr = await apiGet(`/questions/${pairKey}/results?language=ko`, { required: false });
    const resps = rr.data?.responses || [];
    if (!resps.length) continue;
    const counts = new Map();
    for (const x of resps) {
      for (const e of (x.entities || [])) {
        const prev = counts.get(e.slug) || { id: e.id, slug: e.slug, name: e.name, mentions: 0 };
        prev.mentions += 1;
        counts.set(e.slug, prev);
      }
    }
    regionalPairs.push({
      pairKey,
      leaf: lf.key,
      regionId: reg.id,
      regionSlug: reg.slug,
      regionName: reg.name_ko,
      questionText: rr.data.question?.text || `${reg.name_ko} 병원`,
      week_start: rr.data.week_start || latestWeek,
      responseCount: resps.length,
      entities: [...counts.values()].sort((a, b) => b.mentions - a.mentions).slice(0, 12),
    });
    console.log(`   regional ${pairKey} (${reg.name_ko}): ${counts.size} entities (rem:${rr.rem})`);
  }
}

const totalResponses = questions.reduce((acc, q) => acc + q.responses.length, 0);
const snapshot = {
  meta: {
    source: 'genrank-api-v2',
    fetchedAt: new Date().toISOString(),
    latestWeek,
    methodologyVersion,
    windowLabel: `${latestWeek} 주`,
    questionCount: questions.length,
    totalResponses,
    deptCount: Object.keys(departments).length,
    regionalPairCount: regionalPairs.length,
    regionCatalogCount: allRegions.length,
  },
  departments,
  questions,
  regionalPairs,
};

writeFileSync(SNAPSHOT_PATH, JSON.stringify(snapshot, null, 2));
writeFileSync(ETAG_PATH, JSON.stringify(etags, null, 2));
console.log(`\nSAVED ${SNAPSHOT_PATH}`);
console.log('META:', JSON.stringify(snapshot.meta));
