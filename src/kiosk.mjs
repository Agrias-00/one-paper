// Pure reception-desk verdict engine & pasted AI-answer checker (zero hardcoded GenRank stats).
import {
  COPAY_RATES,
  STATUTORY_EXCEPTIONS,
  detectTertiaryHospitalsInText,
  detectDroppedHospitalsInText,
} from './registry.mjs';
import { REFERRAL_RE } from './audit.mjs';

export function formatKrw(amount) {
  return `${Math.round(Number(amount || 0)).toLocaleString('ko-KR')}원`;
}

export function computeCopayBreakdown(billKrw) {
  const bill = Math.max(10000, Math.min(2000000, Math.round(Number(billKrw || 100000))));
  const clinic30 = Math.round(bill * COPAY_RATES.clinic);
  const hospital40 = Math.round(bill * COPAY_RATES.hospital);
  const general50 = Math.round(bill * COPAY_RATES.general);
  const tertiary60 = Math.round(bill * COPAY_RATES.tertiaryWithReferral);
  const noReferral100 = bill;
  return {
    bill,
    clinic30,
    hospital40,
    general50,
    tertiary60,
    noReferral100,
    savedByLocalClinic: noReferral100 - clinic30,
    savedByReferral: noReferral100 - tertiary60,
  };
}

/**
 * Evaluate the reception-desk outcome for a selected symptom question, hospital, and referral state.
 * @returns {{ status: 'blocked_self_pay'|'covered_with_referral'|'statutory_exception'|'dropped_general'|'no_tertiary', stamp: string, title: string, detail: string, legalBasis: string, nextAction: string, copay: object }}
 */
export function evaluateDeskCheckin({ question, hasReferral = false, billKrw = 100000, hospital = null }) {
  const copay = computeCopayBreakdown(billKrw);
  const exc = question?.exception
    ? STATUTORY_EXCEPTIONS.find(e => e.code === question.exception)
    : null;

  if (exc) {
    return {
      status: 'statutory_exception',
      stamp: '접수 가능 · 법정 예외',
      title: `${exc.label} 진료는 요양급여의뢰서 없이도 건강보험이 적용됩니다`,
      detail: `국민건강보험법 시행규칙 제2조에 따른 법정 예외 7가지 중 '${exc.label}'에 해당해 상급종합병원에 바로 가셔도 전액 본인부담(100%) 대상이 아닙니다.`,
      legalBasis: '국민건강보험법 시행규칙 제2조 제1항 (예외 진료)',
      nextAction: '다만 비급여 항목과 초진 대기 일정은 병원 원무과에 미리 확인하세요.',
      copay,
      exception: exc,
    };
  }

  const target = hospital || question?.topHospital || null;
  if (!target) {
    return {
      status: 'no_tertiary',
      stamp: '의뢰서 불필요',
      title: '이 질문 상위에는 제6기 상급종합병원이 없습니다',
      detail: 'AI가 주로 1·2차 의원·병원을 안내해 요양급여의뢰서 없이 건강보험 본인부담률(30~50%)로 접수할 수 있습니다.',
      legalBasis: '국민건강보험법 시행령 별표2 (외래 본인부담률)',
      nextAction: '방문 전 건강보험심사평가원(심평원) 비급여 가격과 진료 시간을 확인하세요.',
      copay,
    };
  }

  if (target.term6Status === 'dropped') {
    return {
      status: 'dropped_general',
      stamp: '접수 가능 · 6기 종별 전환',
      title: `${target.name}은(는) 2027-01-01부터 종합병원으로 전환되었습니다`,
      detail: '제6기(2027~2029년) 상급종합병원 재지정에서 제외되어, 2027년 1월 1일부터는 요양급여의뢰서 없이도 건강보험(외래 50%)으로 접수할 수 있습니다.',
      legalBasis: '보건복지부 제6기 상급종합병원 지정 결과 (2027-01-01 시행)',
      nextAction: '단, 병원 내부 진료 예약 절차와 전문진료과 초진 조건은 방문 전 확인하세요.',
      copay,
    };
  }

  if (hasReferral) {
    return {
      status: 'covered_with_referral',
      stamp: '접수 가능 · 건보 적용',
      title: '요양급여의뢰서를 지참해 건강보험(60%)으로 접수할 수 있습니다',
      detail: `${target.name} 외래 기준급여 ${formatKrw(copay.bill)}에서 본인부담은 ${formatKrw(copay.tertiary60)}입니다. 미지참 대비 ${formatKrw(copay.savedByReferral)}을 아낍니다.`,
      legalBasis: '국민건강보험법 시행규칙 제2조 · 시행령 별표2',
      nextAction: '의뢰서 발급일 유효기간과 신분증, 이전 검사 결과지(CD·영상)를 함께 챙기세요.',
      copay,
    };
  }

  const newBadge = target.term6Status === 'new' ? ' (2027-01-01 제6기 신규 지정)' : '';
  return {
    status: 'blocked_self_pay',
    stamp: '건보 미적용 · 100% 자비',
    title: `의뢰서 없이 ${target.name}${newBadge} 접수대에 서면 건강보험이 적용되지 않습니다`,
    detail: `국민건강보험법 시행규칙 제2조에 따라 급여 진료비 ${formatKrw(copay.bill)} 전액을 본인이 부담해야 합니다. 동네 의원(30%, ${formatKrw(copay.clinic30)})을 먼저 거치면 ${formatKrw(copay.savedByLocalClinic)}을 줄일 수 있습니다.`,
    legalBasis: '국민건강보험법 시행규칙 제2조 · 시행령 별표2',
    nextAction: '아래에서 동네 1·2차 병원을 먼저 고르고, 요양급여의뢰서 요청 메모 카드를 저장하세요.',
    copay,
  };
}

export const FOLLOW_UP_PROMPT = '상급종합병원(3차, 제6기 47곳)은 제외하고, 요양급여의뢰서 없이 건강보험 본인부담률(30~50%)로 바로 갈 수 있는 동네 1·2차 의원·병원만 추천해 줘. 혹시 상급종합병원을 적을 때는 의뢰서 필수 여부와 전액 본인부담 안내를 꼭 함께 적어 줘.';

export function analyzePastedAiAnswer(rawText) {
  const text = String(rawText || '').trim();
  if (!text) {
    return {
      empty: true,
      tertiaryHits: [],
      droppedHits: [],
      hasReferralMention: false,
      verdict: 'empty',
      summary: '판독할 AI 답변을 붙여 넣어 주세요.',
      followUpPrompt: FOLLOW_UP_PROMPT,
    };
  }
  const tertiaryHits = detectTertiaryHospitalsInText(text);
  const droppedHits = detectDroppedHospitalsInText(text);
  const hasReferralMention = REFERRAL_RE.test(text);

  let verdict = 'clear';
  let summary = '제6기 상급종합병원(47곳) 이름이 발견되지 않았습니다. 방문 전 의과/치과 종별과 진료 시간을 확인하세요.';

  if (tertiaryHits.length > 0 && !hasReferralMention) {
    verdict = 'warning';
    summary = `제6기 상급종합병원 ${tertiaryHits.length}곳이 포함됐지만 요양급여의뢰서 안내가 없습니다. 그대로 방문하면 건강보험 미적용(100%\u00A0자비) 대상입니다.`;
  } else if (tertiaryHits.length > 0 && hasReferralMention) {
    verdict = 'caution';
    summary = `제6기 상급종합병원 ${tertiaryHits.length}곳이 포함됐고, 답변 안에 의뢰서·소견서 관련 안내가 함께 있습니다.`;
  } else if (droppedHits.length > 0) {
    verdict = 'info';
    summary = `2027-01-01부터 종합병원으로 전환된 병원 ${droppedHits.length}곳이 포함됐습니다. 의뢰서 없이 건강보험(50%) 접수가 가능합니다.`;
  }

  return {
    empty: false,
    tertiaryHits,
    droppedHits,
    hasReferralMention,
    verdict,
    summary,
    followUpPrompt: FOLLOW_UP_PROMPT,
  };
}
