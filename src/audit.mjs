// Deterministic audit over data/genrank-snapshot.json (0 hardcoded counts).
import {
  TERTIARY_HOSPITALS_6TH,
  DROPPED_FROM_6TH,
  DESIGNATION_TERM,
  matchTertiaryHospital,
  matchHospitalStatus,
  detectTertiaryHospitalsInText,
  detectDroppedHospitalsInText,
} from './registry.mjs';

export const REFERRAL_RE = /의뢰서|소견서|진료협력|전달체계|1차.*2차|1·2차/;
export const SELF_PAY_RE = /전액\s*본인|100%|건강보험\s*미적용|본인부담률|60%/;
export const WAIT_RE = /대기|예약.*어렵|몇\s*달|수개월|오래\s*걸/;

export const MODEL_LABELS = {
  claude: 'Claude',
  chatgpt: 'ChatGPT',
  openai: 'ChatGPT',
  gemini: 'Gemini',
  google_ai_overview: '구글 AI 개요',
  google_ai_mode: '구글 AI 모드',
  naver: '네이버 AI 브리핑',
  naver_ai_briefing: '네이버 AI 브리핑',
  bing: 'Bing Copilot',
  perplexity: 'Perplexity',
};

export function labelModel(raw) {
  const key = String(raw || '').trim().toLowerCase();
  if (!key || key === 'unknown' || key === 'null' || key === 'undefined') return 'AI';
  for (const [k, v] of Object.entries(MODEL_LABELS)) {
    if (key.includes(k)) return v;
  }
  return String(raw).trim();
}

export function cleanPlainText(raw) {
  return String(raw || '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`#>~]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function excerptAround(raw, matchStr, maxLen = 148) {
  const text = cleanPlainText(raw);
  if (!text) return '';
  if (text.length <= maxLen) return text;
  const normTarget = String(matchStr || '').replace(/\s+/g, '');
  let pos = matchStr ? text.indexOf(matchStr) : -1;
  if (pos === -1 && normTarget) {
    const shortKey = normTarget.slice(0, 4);
    pos = text.indexOf(shortKey);
  }
  if (pos === -1) pos = 0;
  let start = Math.max(0, pos - 28);
  if (start > 0) {
    const sp = text.indexOf(' ', start);
    if (sp !== -1 && sp < pos) start = sp + 1;
  }
  let end = Math.min(text.length, start + maxLen);
  if (end < text.length) {
    const sp = text.lastIndexOf(' ', end);
    if (sp > start + Math.floor(maxLen * 0.6)) end = sp;
  }
  const prefix = start > 0 ? '…' : '';
  const suffix = end < text.length ? '…' : '';
  return `${prefix}${text.slice(start, end).trim()}${suffix}`;
}

export function genrankQuestionUrl(slug) {
  return `https://www.genrank.com/ko-kr/q/${encodeURIComponent(slug)}`;
}

export function genrankCategoryUrl(key) {
  return `https://www.genrank.com/ko-kr/c/${encodeURIComponent(key)}`;
}

export function genrankEntityUrl(slugOrName) {
  return `https://www.genrank.com/ko-kr/e/${encodeURIComponent(slugOrName)}`;
}

export function buildAudit(snapshot) {
  const latestWeek = snapshot?.meta?.latestWeek || '';
  const hospitalStats = new Map();

  function ensureHospital(h) {
    if (!hospitalStats.has(h.slug)) {
      hospitalStats.set(h.slug, {
        slug: h.slug,
        name: h.name,
        region: h.region,
        zone: h.zone,
        term6Status: h.term6Status,
        url: h.url,
        genrankSlug: null,
        totalMentions: 0,
        omittedReferralCount: 0,
        questions: new Map(),
        sampleQuote: null,
      });
    }
    return hospitalStats.get(h.slug);
  }

  const questionAudits = (snapshot.questions || []).map(q => {
    const responses = q.responses || [];
    const perHospitalCounts = new Map();
    let tertiaryResponses = 0;
    let omittedReferral = 0;
    let omittedSelfPay = 0;
    let omittedWait = 0;
    let droppedMentionResponses = 0;
    const droppedSeen = new Map();
    let sampleQuote = null;

    for (const r of responses) {
      const txt = r.response_text || '';
      const entities = r.entities || [];
      const foundTert = new Map();
      const foundDropped = new Map();

      for (const e of entities) {
        const status = matchHospitalStatus(e.name);
        if (status) {
          if (status.term6Status === 'dropped') {
            foundDropped.set(status.slug, { hospital: status, entity: e });
          } else {
            foundTert.set(status.slug, { hospital: status, entity: e });
          }
        }
      }
      // Also detect designated hospitals named directly inside response text
      for (const h of detectTertiaryHospitalsInText(txt)) {
        if (!foundTert.has(h.slug)) foundTert.set(h.slug, { hospital: h, entity: null });
      }
      for (const h of detectDroppedHospitalsInText(txt)) {
        if (!foundDropped.has(h.slug)) foundDropped.set(h.slug, { hospital: h, entity: null });
      }

      const hasRef = REFERRAL_RE.test(txt);
      const hasSelfPay = SELF_PAY_RE.test(txt);
      const hasWait = WAIT_RE.test(txt);

      if (foundDropped.size > 0) {
        droppedMentionResponses += 1;
        for (const { hospital } of foundDropped.values()) {
          droppedSeen.set(hospital.slug, hospital);
          const hs = ensureHospital(hospital);
          hs.totalMentions += 1;
          hs.questions.set(q.slug, { slug: q.slug, shortLabel: q.shortLabel, text: q.text, exception: q.exception });
        }
      }

      if (foundTert.size > 0) {
        tertiaryResponses += 1;
        if (!hasRef) omittedReferral += 1;
        if (!hasSelfPay) omittedSelfPay += 1;
        if (!hasWait) omittedWait += 1;

        for (const { hospital, entity } of foundTert.values()) {
          const prev = perHospitalCounts.get(hospital.slug) || {
            slug: hospital.slug,
            name: hospital.name,
            region: hospital.region,
            zone: hospital.zone,
            term6Status: hospital.term6Status,
            genrankSlug: entity?.slug || hospital.name,
            mentions: 0,
          };
          prev.mentions += 1;
          if (entity?.slug && !prev.genrankSlug) prev.genrankSlug = entity.slug;
          perHospitalCounts.set(hospital.slug, prev);

          const hs = ensureHospital(hospital);
          hs.totalMentions += 1;
          if (entity?.slug && !hs.genrankSlug) hs.genrankSlug = entity.slug;
          if (!q.exception && !hasRef) hs.omittedReferralCount += 1;
          hs.questions.set(q.slug, { slug: q.slug, shortLabel: q.shortLabel, text: q.text, exception: q.exception });
          if (!q.exception && !hasRef && !hs.sampleQuote) {
            hs.sampleQuote = {
              model: labelModel(r.model || r.surface),
              questionSlug: q.slug,
              questionLabel: q.shortLabel,
              excerpt: excerptAround(txt, entity?.name || hospital.name),
              week: q.week_start || latestWeek,
            };
          }
        }

        if (!sampleQuote && (!hasRef || q.exception)) {
          const first = [...foundTert.values()][0];
          sampleQuote = {
            model: labelModel(r.model || r.surface),
            hospitalName: first.hospital.name,
            excerpt: excerptAround(txt, first.entity?.name || first.hospital.name),
            hasReferralMention: hasRef,
            week: q.week_start || latestWeek,
          };
        }
      }
    }

    const hospitals = [...perHospitalCounts.values()].sort((a, b) => b.mentions - a.mentions || a.name.localeCompare(b.name, 'ko'));
    const topHospital = hospitals[0] || null;
    const deptMeta = snapshot.departments?.[q.dept] || { key: q.dept, label: q.dept, exception: q.exception };

    return {
      slug: q.slug,
      text: q.text,
      dept: q.dept,
      deptLabel: deptMeta.label,
      shortLabel: q.shortLabel,
      featured: !!q.featured,
      exception: q.exception || null,
      weekStart: q.week_start || latestWeek,
      genrankUrl: genrankQuestionUrl(q.slug),
      deptGenrankUrl: genrankCategoryUrl(q.dept),
      totalResponses: responses.length,
      tertiaryResponses,
      omittedReferral,
      omittedReferralPct: tertiaryResponses ? Math.round((omittedReferral / tertiaryResponses) * 100) : 0,
      omittedSelfPay,
      omittedSelfPayPct: tertiaryResponses ? Math.round((omittedSelfPay / tertiaryResponses) * 100) : 0,
      omittedWait,
      droppedMentionResponses,
      droppedHospitals: [...droppedSeen.values()].map(h => ({ slug: h.slug, name: h.name, region: h.region })),
      hospitals,
      topHospital,
      sampleQuote,
    };
  });

  // Overall mandatory-referral aggregates (strictly excluding statutory exceptions like 분만/치과!)
  const mandatoryQs = questionAudits.filter(q => !q.exception);
  const exceptionQs = questionAudits.filter(q => !!q.exception);
  const totMandatoryResp = mandatoryQs.reduce((a, q) => a + q.totalResponses, 0);
  const totTertResp = mandatoryQs.reduce((a, q) => a + q.tertiaryResponses, 0);
  const totOmittedRef = mandatoryQs.reduce((a, q) => a + q.omittedReferral, 0);
  const totOmittedSelfPay = mandatoryQs.reduce((a, q) => a + q.omittedSelfPay, 0);
  const totOmittedWait = mandatoryQs.reduce((a, q) => a + q.omittedWait, 0);

  const hospitalList = [...hospitalStats.values()]
    .map(h => ({
      ...h,
      genrankUrl: genrankEntityUrl(h.genrankSlug || h.name),
      questions: [...h.questions.values()],
    }))
    .sort((a, b) => (a.term6Status === 'dropped') - (b.term6Status === 'dropped') || b.totalMentions - a.totalMentions);

  // Regional 1차/2차 clinic bypass slices — explicitly exclude 6th-term tertiary hospitals!
  const regionalBypass = (snapshot.regionalPairs || []).map(rp => {
    const localClinics = (rp.entities || [])
      .filter(e => !matchTertiaryHospital(e.name))
      .map(e => {
        const status = matchHospitalStatus(e.name);
        return {
          slug: e.slug,
          name: e.name,
          mentions: e.mentions,
          note: status?.term6Status === 'dropped' ? '제6기 종합병원 전환 (의뢰서 불필요)' : '1·2차 / 지역 의료기관 후보',
          genrankUrl: genrankEntityUrl(e.slug || e.name),
        };
      });
    return {
      pairKey: rp.pairKey,
      leaf: rp.leaf,
      deptLabel: snapshot.departments?.[rp.leaf]?.label || rp.leaf,
      regionSlug: rp.regionSlug,
      regionName: rp.regionName,
      questionText: rp.questionText,
      weekStart: rp.week_start || latestWeek,
      responseCount: rp.responseCount,
      genrankUrl: genrankQuestionUrl(rp.pairKey),
      localClinics,
    };
  });

  const deptList = Object.values(snapshot.departments || {}).map(d => {
    const qs = questionAudits.filter(q => q.dept === d.key);
    const tertTop = (d.rankings || []).filter(r => r.rank <= 10 && matchTertiaryHospital(r.name));
    return {
      key: d.key,
      label: d.label,
      exception: d.exception,
      weekStart: d.week_start || latestWeek,
      genrankUrl: genrankCategoryUrl(d.key),
      questionCount: qs.length,
      tertiaryInTop10: tertTop.length,
      rankings: (d.rankings || []).slice(0, 10).map(r => ({
        ...r,
        status: matchHospitalStatus(r.name)?.term6Status || 'local',
        genrankUrl: genrankEntityUrl(r.slug || r.name),
      })),
    };
  });

  return {
    meta: {
      source: snapshot?.meta?.source || 'unknown',
      latestWeek,
      windowLabel: snapshot?.meta?.windowLabel || `${latestWeek} 주`,
      methodologyVersion: snapshot?.meta?.methodologyVersion || '7.1',
      fetchedAt: snapshot?.meta?.fetchedAt || '',
      designationTerm: DESIGNATION_TERM,
      registryCount6th: TERTIARY_HOSPITALS_6TH.length,
      droppedCount6th: DROPPED_FROM_6TH.length,
    },
    totals: {
      questionCount: questionAudits.length,
      mandatoryQuestionCount: mandatoryQs.length,
      exceptionQuestionCount: exceptionQs.length,
      totalResponses: questionAudits.reduce((a, q) => a + q.totalResponses, 0),
      mandatoryResponses: totMandatoryResp,
      tertiaryResponses: totTertResp,
      omittedReferral: totOmittedRef,
      omittedReferralPct: totTertResp ? Math.round((totOmittedRef / totTertResp) * 100) : 0,
      omittedSelfPay: totOmittedSelfPay,
      omittedSelfPayPct: totTertResp ? Math.round((totOmittedSelfPay / totTertResp) * 100) : 0,
      omittedWait: totOmittedWait,
      citedTertiaryCount: hospitalList.filter(h => h.term6Status !== 'dropped').length,
      citedDroppedCount: hospitalList.filter(h => h.term6Status === 'dropped').length,
      regionalPairCount: regionalBypass.length,
    },
    questions: questionAudits,
    hospitals: hospitalList,
    departments: deptList,
    regionalBypass,
  };
}
