// Official MOHW 6th-term (2027-01-01 ~ 2029-12-31) Korean Tertiary Hospitals (상급종합병원 47개소)
// Plus the 5 hospitals transitioning from 5th-term tertiary to general hospital (종합병원) on 2027-01-01.
// Sources:
//   - 보건복지부 제6기(2027~2029년) 상급종합병원 지정 결과 (시행 2027-01-01)
//   - 국민건강보험법 시행규칙 제2조 (요양급여의 절차 및 예외 7가지)
//   - 국민건강보험법 시행령 별표2 (외래 본인부담률)

export const DESIGNATION_TERM = {
  term: '제6기',
  effectiveFrom: '2027-01-01',
  effectiveTo: '2029-12-31',
  totalCount: 47,
  sourceLabel: '보건복지부 제6기 상급종합병원 지정 결과 (2027-01-01 시행)',
  lawUrl: 'https://www.law.go.kr/법령/국민건강보험법시행규칙',
};

export const COPAY_RATES = {
  clinic: 0.3, // 동네 의원 (1차)
  hospital: 0.4, // 병원 (2차)
  general: 0.5, // 종합병원 (2차, 6기 탈락 5곳 포함)
  tertiaryWithReferral: 0.6, // 상급종합병원 (의뢰서 지참)
  tertiaryNoReferral: 1.0, // 상급종합병원 (의뢰서 미지참 — 건강보험 미적용, 전액 본인부담)
};

export const STATUTORY_EXCEPTIONS = [
  { code: 'emergency', label: '응급환자', detail: '응급의료에 관한 법률상 응급환자 진료' },
  { code: 'childbirth', label: '분만', detail: '분만(출산)을 위한 산부인과 진료' },
  { code: 'dental', label: '치과', detail: '치과에서 받는 요양급여' },
  { code: 'rehab', label: '재활의학과', detail: '장애인·재활치료 등 재활의학과 요양급여' },
  { code: 'family', label: '가정의학과', detail: '상급종합병원 내 가정의학과 진료' },
  { code: 'hemophilia', label: '혈우병', detail: '혈우병 환자의 진료' },
  { code: 'staff', label: '당해 병원 직원', detail: '그 상급종합병원에서 근무하는 가입자' },
];

/** @type {Array<{slug:string, name:string, region:string, zone:string, term6Status:'retained'|'new', aliases:string[], url:string}>} */
export const TERTIARY_HOSPITALS_6TH = [
  // 서울권 (12)
  { slug: 'snuh', name: '서울대학교병원', region: '서울', zone: '서울권', term6Status: 'retained', aliases: ['서울대학교병원', '서울대병원', '서울대학교어린이병원', '서울대어린이병원'], url: 'https://www.snuh.org' },
  { slug: 'amc', name: '서울아산병원', region: '서울', zone: '서울권', term6Status: 'retained', aliases: ['서울아산병원', '아산병원'], url: 'https://www.amc.seoul.kr' },
  { slug: 'smc', name: '삼성서울병원', region: '서울', zone: '서울권', term6Status: 'retained', aliases: ['삼성서울병원', '서울삼성병원'], url: 'https://www.samsunghospital.com' },
  { slug: 'severance', name: '세브란스병원', region: '서울', zone: '서울권', term6Status: 'retained', aliases: ['세브란스병원', '신촌세브란스병원', '세브란스병원 (연세의료원)', '연세세브란스병원'], url: 'https://sev.severance.healthcare' },
  { slug: 'cmc-seoul', name: '가톨릭대학교 서울성모병원', region: '서울', zone: '서울권', term6Status: 'retained', aliases: ['서울성모병원', '가톨릭대학교 서울성모병원', '서울성모병원 (가톨릭대학교)', '강남성모병원'], url: 'https://www.cmcseoul.or.kr' },
  { slug: 'kbsmc', name: '강북삼성병원', region: '서울', zone: '서울권', term6Status: 'retained', aliases: ['강북삼성병원'], url: 'https://www.kbsmc.co.kr' },
  { slug: 'kuh', name: '건국대학교병원', region: '서울', zone: '서울권', term6Status: 'retained', aliases: ['건국대학교병원', '건국대병원', '건대병원'], url: 'https://www.kuh.ac.kr' },
  { slug: 'khmc', name: '경희대학교병원', region: '서울', zone: '서울권', term6Status: 'retained', aliases: ['경희대학교병원', '경희대병원'], url: 'https://www.khmc.or.kr' },
  { slug: 'kumc-guro', name: '고려대학교 구로병원', region: '서울', zone: '서울권', term6Status: 'retained', aliases: ['고려대학교 구로병원', '고려대학교구로병원', '고대구로병원'], url: 'https://guro.kumc.or.kr' },
  { slug: 'kumc-anam', name: '고려대학교 안암병원', region: '서울', zone: '서울권', term6Status: 'retained', aliases: ['고려대학교 안암병원', '고려대학교안암병원', '고대안암병원'], url: 'https://anam.kumc.or.kr' },
  { slug: 'caumc', name: '중앙대학교병원', region: '서울', zone: '서울권', term6Status: 'retained', aliases: ['중앙대학교병원', '중앙대병원'], url: 'https://ch.cauhs.or.kr' },
  { slug: 'hyumc', name: '한양대학교병원', region: '서울', zone: '서울권', term6Status: 'retained', aliases: ['한양대학교병원', '한양대병원'], url: 'https://seoul.hyumc.com' },
  // 경기 서북부권 (4)
  { slug: 'cmc-incheon', name: '가톨릭대학교 인천성모병원', region: '인천', zone: '경기서북부권', term6Status: 'retained', aliases: ['인천성모병원', '가톨릭대학교 인천성모병원', '가톨릭대학교인천성모병원'], url: 'https://www.cmcism.or.kr' },
  { slug: 'gil', name: '가천대 길병원', region: '인천', zone: '경기서북부권', term6Status: 'retained', aliases: ['가천대 길병원', '가천대길병원', '길병원'], url: 'https://www.gilhospital.com' },
  { slug: 'inha', name: '인하대학교병원', region: '인천', zone: '경기서북부권', term6Status: 'retained', aliases: ['인하대학교병원', '인하대병원'], url: 'https://www.inha.com' },
  { slug: 'schmc-bucheon', name: '순천향대학교 부천병원', region: '경기', zone: '경기서북부권', term6Status: 'retained', aliases: ['순천향대학교 부천병원', '순천향대학교부속부천병원', '순천향대부천병원'], url: 'https://www.schmc.ac.kr/bucheon' },
  // 경기 북부권 (1, 제6기 신규)
  { slug: 'cmc-ujb', name: '가톨릭대학교 의정부성모병원', region: '경기', zone: '경기북부권', term6Status: 'new', aliases: ['의정부성모병원', '가톨릭대학교 의정부성모병원', '가톨릭대의정부성모병원'], url: 'https://www.cmcujb.or.kr' },
  // 경기 남부권 (6, 분당차병원 제6기 신규)
  { slug: 'cmc-vincent', name: '가톨릭대학교 성빈센트병원', region: '경기', zone: '경기남부권', term6Status: 'retained', aliases: ['성빈센트병원', '가톨릭대학교 성빈센트병원', '가톨릭대학교성빈센트병원'], url: 'https://www.cmcvincent.or.kr' },
  { slug: 'kumc-ansan', name: '고려대학교 안산병원', region: '경기', zone: '경기남부권', term6Status: 'retained', aliases: ['고려대학교 안산병원', '고려대학교안산병원', '고대안산병원'], url: 'https://ansan.kumc.or.kr' },
  { slug: 'snubh', name: '분당서울대학교병원', region: '경기', zone: '경기남부권', term6Status: 'retained', aliases: ['분당서울대학교병원', '분당서울대병원'], url: 'https://www.snubh.org' },
  { slug: 'chamc-bundang', name: '분당차병원', region: '경기', zone: '경기남부권', term6Status: 'new', aliases: ['분당차병원', '분당 차병원', '차의과학대학교 분당차병원'], url: 'https://bundang.chamc.co.kr' },
  { slug: 'ajou', name: '아주대학교병원', region: '경기', zone: '경기남부권', term6Status: 'retained', aliases: ['아주대학교병원', '아주대병원'], url: 'https://www.ajoumc.or.kr' },
  { slug: 'hallym-sacred', name: '한림대학교성심병원', region: '경기', zone: '경기남부권', term6Status: 'retained', aliases: ['한림대학교성심병원', '한림대성심병원', '평촌한림대병원'], url: 'https://hallym.hallym.or.kr' },
  // 강원권 (1)
  { slug: 'yonsei-wonju', name: '원주세브란스기독병원', region: '강원', zone: '강원권', term6Status: 'retained', aliases: ['원주세브란스기독병원', '연세대학교원주세브란스기독병원'], url: 'https://www.ywmc.or.kr' },
  // 충북권 (1)
  { slug: 'cbnuh', name: '충북대학교병원', region: '충북', zone: '충북권', term6Status: 'retained', aliases: ['충북대학교병원', '충북대병원'], url: 'https://www.cbnuh.or.kr' },
  // 충남·충남북부권 (4, 순천향대 천안병원 제6기 신규)
  { slug: 'kyuh', name: '건양대학교병원', region: '대전', zone: '충남권', term6Status: 'retained', aliases: ['건양대학교병원', '건양대병원'], url: 'https://www.kyuh.ac.kr' },
  { slug: 'dkuh', name: '단국대학교병원', region: '충남', zone: '충남북부권', term6Status: 'retained', aliases: ['단국대학교병원', '단국대병원'], url: 'https://www.dkuh.co.kr' },
  { slug: 'schmc-cheonan', name: '순천향대학교 천안병원', region: '충남', zone: '충남북부권', term6Status: 'new', aliases: ['순천향대학교 천안병원', '순천향대학교부속천안병원', '순천향대천안병원'], url: 'https://www.schmc.ac.kr/cheonan' },
  { slug: 'cnuh-daejeon', name: '충남대학교병원', region: '대전', zone: '충남권', term6Status: 'retained', aliases: ['충남대학교병원', '충남대병원'], url: 'https://www.cnuh.co.kr' },
  // 전북권 (2)
  { slug: 'wku', name: '원광대학교병원', region: '전북', zone: '전북권', term6Status: 'retained', aliases: ['원광대학교병원', '원광대병원'], url: 'https://www.wkuh.org' },
  { slug: 'jbuh', name: '전북대학교병원', region: '전북', zone: '전북권', term6Status: 'retained', aliases: ['전북대학교병원', '전북대병원'], url: 'https://www.jbuh.co.kr' },
  // 전남권 (2)
  { slug: 'cnuh-gwangju', name: '전남대학교병원', region: '광주', zone: '전남권', term6Status: 'retained', aliases: ['전남대학교병원', '전남대병원'], url: 'https://www.cnuh.com' },
  { slug: 'chosun', name: '조선대학교병원', region: '광주', zone: '전남권', term6Status: 'retained', aliases: ['조선대학교병원', '조선대병원'], url: 'https://hosp.chosun.ac.kr' },
  // 경북권 (5)
  { slug: 'knuh', name: '경북대학교병원', region: '대구', zone: '경북권', term6Status: 'retained', aliases: ['경북대학교병원', '경북대병원'], url: 'https://www.knuh.kr' },
  { slug: 'dsmc', name: '계명대학교 동산병원', region: '대구', zone: '경북권', term6Status: 'retained', aliases: ['계명대학교 동산병원', '계명대학교동산병원', '동산병원'], url: 'https://www.dsmc.or.kr' },
  { slug: 'dcmc', name: '대구가톨릭대학교병원', region: '대구', zone: '경북권', term6Status: 'retained', aliases: ['대구가톨릭대학교병원', '대구가톨릭대병원'], url: 'https://www.dcmc.co.kr' },
  { slug: 'yumc', name: '영남대학교병원', region: '대구', zone: '경북권', term6Status: 'retained', aliases: ['영남대학교병원', '영남대병원'], url: 'https://yumc.ac.kr' },
  { slug: 'knuch', name: '칠곡경북대학교병원', region: '대구', zone: '경북권', term6Status: 'retained', aliases: ['칠곡경북대학교병원', '칠곡경북대병원'], url: 'https://www.knuch.kr' },
  // 경남 동부권 (6, 인제대 해운대백병원 제6기 신규)
  { slug: 'damc', name: '동아대학교병원', region: '부산', zone: '경남동부권', term6Status: 'retained', aliases: ['동아대학교병원', '동아대병원'], url: 'https://www.damc.or.kr' },
  { slug: 'pnuh', name: '부산대학교병원', region: '부산', zone: '경남동부권', term6Status: 'retained', aliases: ['부산대학교병원', '부산대병원'], url: 'https://www.pnuh.or.kr' },
  { slug: 'paik-busan', name: '인제대학교 부산백병원', region: '부산', zone: '경남동부권', term6Status: 'retained', aliases: ['인제대학교 부산백병원', '부산백병원', '인제대부산백병원'], url: 'https://www.paik.ac.kr/busan' },
  { slug: 'paik-haeundae', name: '인제대학교 해운대백병원', region: '부산', zone: '경남동부권', term6Status: 'new', aliases: ['인제대학교 해운대백병원', '해운대백병원', '인제대해운대백병원'], url: 'https://www.paik.ac.kr/haeundae' },
  { slug: 'pnuyh', name: '양산부산대학교병원', region: '경남', zone: '경남동부권', term6Status: 'retained', aliases: ['양산부산대학교병원', '양산부산대병원'], url: 'https://www.pnuyh.or.kr' },
  { slug: 'uuh', name: '울산대학교병원', region: '울산', zone: '경남동부권', term6Status: 'retained', aliases: ['울산대학교병원', '울산대병원'], url: 'https://www.uuh.ulsan.kr' },
  // 경남 서부권 (2)
  { slug: 'gnuh', name: '경상국립대학교병원', region: '경남', zone: '경남서부권', term6Status: 'retained', aliases: ['경상국립대학교병원', '경상국립대병원'], url: 'https://www.gnuh.co.kr' },
  { slug: 'smc-changwon', name: '성균관대학교 삼성창원병원', region: '경남', zone: '경남서부권', term6Status: 'retained', aliases: ['삼성창원병원', '성균관대학교 삼성창원병원'], url: 'https://smc.skku.edu' },
  // 제주권 (1, 제6기 신규)
  { slug: 'jejunuh', name: '제주대학교병원', region: '제주', zone: '제주권', term6Status: 'new', aliases: ['제주대학교병원', '제주대병원'], url: 'https://www.jejunuh.co.kr' },
];

/** 5 hospitals that left tertiary status on 2027-01-01 (now 종합병원 — referral no longer mandatory for NHIS outpatient coverage). */
export const DROPPED_FROM_6TH = [
  { slug: 'gangnam-severance', name: '강남세브란스병원', region: '서울', zone: '서울권', term6Status: 'dropped', aliases: ['강남세브란스병원', '연세대학교 강남세브란스병원'], url: 'https://gs.severance.healthcare' },
  { slug: 'eumc-mokdong', name: '이대목동병원', region: '서울', zone: '서울권', term6Status: 'dropped', aliases: ['이대목동병원', '이화여자대학교목동병원', '이화여자대학교 목동병원'], url: 'https://mokdong.eumc.ac.kr' },
  { slug: 'gnah', name: '강릉아산병원', region: '강원', zone: '강원권', term6Status: 'dropped', aliases: ['강릉아산병원'], url: 'https://www.gnah.co.kr' },
  { slug: 'cnuh-hwasun', name: '화순전남대학교병원', region: '전남', zone: '전남권', term6Status: 'dropped', aliases: ['화순전남대학교병원', '화순전남대병원'], url: 'https://www.cnuhh.com' },
  { slug: 'kosin', name: '고신대학교복음병원', region: '부산', zone: '경남동부권', term6Status: 'dropped', aliases: ['고신대학교복음병원', '고신대복음병원'], url: 'https://www.kosinmed.or.kr' },
];

// Dental university hospitals are statutory exceptions (치과 예외), listed separately so they never trigger "접수 불가".
const DENTAL_EXEMPT_RE = /치과병원|치과대학병원|치과의원/;

function normalize(s) {
  return String(s || '').replace(/\s+/g, '');
}

const MATCH_ENTRIES = [
  // Match longer aliases first so 분당서울대학교병원 doesn't collide with 서울대학교병원
  ...TERTIARY_HOSPITALS_6TH.flatMap(h => h.aliases.map(a => ({ norm: normalize(a), hospital: h }))),
  ...DROPPED_FROM_6TH.flatMap(h => h.aliases.map(a => ({ norm: normalize(a), hospital: h }))),
].sort((a, b) => b.norm.length - a.norm.length);

export function matchHospitalStatus(name) {
  if (!name || DENTAL_EXEMPT_RE.test(name)) return null;
  const n = normalize(name);
  for (const e of MATCH_ENTRIES) {
    if (n.includes(e.norm)) return e.hospital;
  }
  return null;
}

export function matchTertiaryHospital(name) {
  const h = matchHospitalStatus(name);
  return h && h.term6Status !== 'dropped' ? h : null;
}

export function detectTertiaryHospitalsInText(text) {
  if (!text) return [];
  let remaining = normalize(text).replace(/[^\s]*(?:치과병원|치과대학병원)/g, '');
  const found = new Map();
  for (const e of MATCH_ENTRIES) {
    if (remaining.includes(e.norm)) {
      if (e.hospital.term6Status !== 'dropped' && !found.has(e.hospital.slug)) {
        found.set(e.hospital.slug, e.hospital);
      }
      // Blank out matched span so longer hospitals (e.g. 분당서울대학교병원) don't double-match 서울대학교병원
      remaining = remaining.split(e.norm).join('□'.repeat(e.norm.length));
    }
  }
  return [...found.values()];
}

export function detectDroppedHospitalsInText(text) {
  if (!text) return [];
  const norm = normalize(text);
  const found = new Map();
  for (const h of DROPPED_FROM_6TH) {
    for (const a of h.aliases) {
      if (norm.includes(normalize(a))) {
        found.set(h.slug, h);
        break;
      }
    }
  }
  return [...found.values()];
}
