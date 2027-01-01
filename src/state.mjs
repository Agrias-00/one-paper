// Unified status banner descriptor for loading, slow, error, empty, and stale states.

export const STATE_MESSAGES = {
  loading: {
    tone: 'info',
    title: 'GenRank 최신 데이터를 불러오는 중입니다',
    detail: '제6기 상급종합병원 명단과 진료과별 AI 답변 감사 자료를 확인하고 있습니다.',
    showRetry: false,
  },
  slow: {
    tone: 'warn',
    title: '응답이 평소보다 늦어지고 있습니다',
    detail: '네트워크 상태를 확인 중입니다. 잠시 기다리거나 아래 버튼으로 다시 시도할 수 있습니다.',
    showRetry: true,
  },
  error: {
    tone: 'error',
    title: '데이터를 불러오지 못했습니다',
    detail: '서버 응답이 끊겼거나 파일 경로를 열 수 없습니다. 다시 불러오기를 눌러 재시도해 주세요.',
    showRetry: true,
  },
  empty: {
    tone: 'warn',
    title: '조건에 맞는 자료가 없습니다',
    detail: '현재 선택한 지역·질문에 해당하는 1·2차 병원 기록이 비어 있습니다. 다른 지역이나 증상을 골라 보세요.',
    showRetry: true,
  },
  stale: {
    tone: 'warn',
    title: '지난주 측정 자료를 표시 중입니다',
    detail: '새 주 측정 결과를 아직 받지 못해 마지막으로 저장된 GenRank 스냅샷을 보여 줍니다.',
    showRetry: true,
  },
};

export function describeState(stateKey, customDetail = '') {
  const base = STATE_MESSAGES[stateKey];
  if (!base) return null;
  return {
    key: stateKey,
    tone: base.tone,
    title: base.title,
    detail: customDetail || base.detail,
    showRetry: base.showRetry,
  };
}
