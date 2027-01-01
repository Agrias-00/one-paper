# 종이 한 장 (one-paper)

AI가 권한 대학병원, **요양급여의뢰서** 한 장 없이 접수대에 서면 건강보험이 적용되지 않습니다.
**종이 한 장**은 실제 **GenRank.com Public API v2** 병원 답변 데이터(`2026-12-27` 주, 방법론 `7.1`, `25`개 질문 · `154`건 응답)와 **보건복지부 제6기(2027-01-01~2029-12-31) 상급종합병원 지정 결과(47곳 + 종합병원 전환 5곳)** 및 **국민건강보험법 시행규칙 제2조**를 대조해, 방문 전 의뢰서 필요 여부·예상 본인부담금·동네 1·2차 경유 병원을 확인하는 웹 앱입니다. (`출처: GenRank.com`)

## 화면 미리보기

### 모바일 (390×844)

| 접수창구 첫 화면 | 무의뢰서 도장 & 본인부담금 |
| :---: | :---: |
| ![모바일 접수창구](docs/screenshots/mobile-kiosk.png) | ![모바일 판정 도장](docs/screenshots/mobile-stamped.png) |

| 동네 1·2차 경유 병원 | AI 답변 붙여 넣어 판독 |
| :---: | :---: |
| ![모바일 경유 병원](docs/screenshots/mobile-bypass.png) | ![모바일 답변 판독](docs/screenshots/mobile-paste.png) |

### 데스크톱 (1440×900)

| 접수창구 | 도장 판정 & 본인부담금 비교 |
| :---: | :---: |
| ![데스크톱 접수창구](docs/screenshots/desktop-kiosk.png) | ![데스크톱 판정 결과](docs/screenshots/desktop-stamped.png) |

## 실제 데이터 집계 (`2026-12-27` 주 기준)

- 전체 분석: `25`개 질문, `154`건 응답 (`11`개 진료과, 지역 1·2차 조합 `12`개)
- 의뢰서 필수 질문 `23`개 (`142`건 응답) 중 제6기 상급종합병원 언급 **`81`건**
  - 요양급여의뢰서 안내 누락: **`77 / 81`건 (`95%`)**
  - 전액 본인부담(100%) 미안내: **`81 / 81`건 (`100%`)**
  - 초진 대기시간 미언급: **`58 / 81`건 (`72%`)**
- 인용된 병원: 제6기 상급종합병원 `20`곳, 제6기 종합병원 전환 병원 `2`곳
- 법정 예외 질문 분리: 분만·치과 `2`개 질문 (국민건강보험법 시행규칙 제2조)
- **제6기(`2027-01-01` 시행) 변동 반영**
  - **신규 지정 5곳 (의뢰서 필수):** 분당차병원, 가톨릭대학교 의정부성모병원, 순천향대학교 천안병원, 인제대학교 해운대백병원, 제주대학교병원
  - **종합병원 전환 5곳 (의뢰서 불필요, 외래 50%):** 강남세브란스병원, 이대목동병원, 강릉아산병원, 화순전남대학교병원, 고신대학교복음병원

> 본 서비스의 모든 수치는 `data/genrank-snapshot.json`과 빌드 시 계산되는 `dist/data/app-data.json`에서 산출됩니다.

## 사용 API (GenRank Public API v2)

| 엔드포인트 | 용도 |
| --- | --- |
| `GET /api/v2/runs?language=ko` | 최신 완료 주차(`week_start`) 및 방법론 버전 확인 |
| `GET /api/v2/categories/{key}/questions?language=ko&limit=5` | 법정 예외 진료과(치과 등) 대표 질문 슬러그 조회 |
| `GET /api/v2/categories/{key}/rankings?language=ko&limit=15` | 11개 진료과별 병원 언급 순위 확인 |
| `GET /api/v2/questions/{slug}/results?language=ko` | 증상 질문별 실제 AI 원문 답변 수집 및 의뢰서·본인부담·대기 누락 대조 |
| `GET /api/v2/regions?language=ko` | 지역 카탈로그 조회 |
| `GET /api/v2/questions/{leaf}--{region}/results?language=ko` | 지역×진료과 조합에서 상급종합병원을 제외한 1·2차 경유 후보 추출 |

요청 간격 `2200ms` 제한, `ETag` 캐시, `429 Retry-After` 재시도를 적용했습니다 (`scripts/fetch.mjs`). API 키(`GENRANK_API_KEY`)는 로컬 환경 변수 또는 GitHub Actions Secret으로만 주입하며 저장소·번들·로그에 노출하지 않습니다.

## 주요 기능

1. **원무과 외래 접수창구 시뮬레이터**: 증상 선택 → 병원 선택 → `의뢰서 없음` / `의뢰서 지참` 전환 → 도장 판정과 법정 본인부담금(30% / 40% / 50% / 60% / 100%) 비교 슬라이더
2. **동네 1·2차 경유 병원 찾기**: 실제 지역 AI 답변에서 제6기 상급종합병원을 제외해 경유 후보 표시, **내 병원 준비함**(`localStorage`), 요청 메모 이미지(PNG) 저장, 방문 전날 캘린더 알림(`.ics`) 다운로드
3. **AI 답변 붙여 넣어 판독**: 브라우저 안에서만(외부 전송 없음) 제6기 상급종합병원 포함 여부, 신규 지정·종합병원 전환 병원, 의뢰서 누락 여부를 확인하고 재질문 문장 복사 지원
4. **법정 예외·병원별·질문별 정적 페이지 (`59`페이지 + 고유 OG 이미지 `59`장)**

## 런타임 데이터 상태 처리 (`src/app.mjs`, `src/state.mjs`)

앱은 로드 시 실제 `fetch(dataUrl)` 호출로 `data/app-data.json`을 읽으며 `AbortController`(10초 타임아웃)와 지연 타이머(1.8초)를 사용합니다.

- `loading`: 데이터 확인 중 배너
- `slow`: 1.8초 초과 시 지연 안내 + 다시 시도 버튼
- `error`: 네트워크 오류·타임아웃 시 원인 안내 + 다시 시도 버튼
- `empty`: 필수 질문 목록이 비어 있을 때 안내 + 다시 시도 버튼
- `stale`: 최신 주차 기준일이 오래되었을 때 경고 배너 + 다시 시도 버튼

## 실행 · 빌드 · 검증 명령

```bash
# 1) GenRank API v2 스냅샷 갱신 (GENRANK_API_KEY 환경 변수 필요)
npm run fetch

# 2) 정적 페이지 59개 + 고유 OG PNG 59장 빌드
npm run build
npm run build:prod

# 3) API 키 유출 스캔
node scripts/check-keys.mjs

# 4) 단위 테스트 (12건)
node --test tests/app.test.mjs

# 5) 6개 뷰포트(320~1440px) 및 상태 배너 실브라우저 검증
node scripts/phone-check.mjs
```

## 정적 SEO 라우트 예시

라이브 주소: `https://agrias-00.github.io/one-paper/`

- `/` — 원무과 외래 접수창구 홈
- `/s/health-ent-best-general-4/` — 증상별 판정 (`이명·난청`)
- `/h/snuh/` — 병원별 페이지 (`서울대학교병원`, 제6기 유지)
- `/h/chamc-bundang/` — 병원별 페이지 (`분당차병원`, 제6기 신규 지정)
- `/h/gangnam-severance/` — 병원별 페이지 (`강남세브란스병원`, 제6기 종합병원 전환)
- `/d/services-health-ent/` — 진료과별 허브 (`이비인후과`)
- `/sitemap.xml` — 전체 `59`개 URL 사이트맵

## 출처 및 도구 고지

- 데이터 출처: **GenRank.com** Public API v2 (`출처: GenRank.com`)
- 제도 기준: 보건복지부 제6기 상급종합병원 지정 결과(2027-01-01 시행), 국민건강보험법 시행규칙 제2조 · 시행령 별표2
- 폰트: Pretendard
- 개발 도구: Antigravity
