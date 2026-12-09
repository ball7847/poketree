## 2026-12-09 최신 — 실행 기술 전량 초기화 및 전투 AI 재점검

- 실행 기술 정의/컴파일된 레지스트리/원본→실행 ID 연결표 모두 0개. 기본 제공 3개체 속공·강공 미장착. 이전 10개 기술은 게임에 다시 자동 등록하지 않는다. 원본 937개 기술·습득표·기술머신/재료 시스템 및 이상해씨 TM 예외는 보존(참조 자료이며 전투 실행 불가).
- 기술 등록은 사용자 신규 승인에 따라 QM/SM + 타입2/공격분류2/순번2로 처음부터 진행. 과거 기술 분류·수치·ID 배정은 폐기. 역사적 테스트 샘플은 tests/fixtures에만 있으며 배포되지 않는다.
- 저장 버전 3: 기존 v1/v2 저장의 실행 기술 습득 ID 및 장착 슬롯은 초기화, 원본 습득 기록과 레벨·경험치·개체·도구·재료·TM 해금 등은 유지. 이전 ID가 신규 기술에 재사용되더라도 이전 장착을 자동 복원하지 않는다.
- 전투 AI: 첫 라운드 속공 우선(PP 변화 없음), 그 외 PP>=100 강공(100 차감), 나머지 기본공격(피해 발생 시 기존 PP 공식). 첫 라운드 행동 불가 시 속공 소멸. 슬롯은 라운드 시작 스냅샷 고정. 기술 선택 TP 계산 삭제, 대상 TP는 개인 턴에 최신 HP/생존/상태 기준으로 처리. 일반공격 대상은 기존 무작위 유지.
- 개인 턴 전에 미행동 개체 전체의 PP 변화를 확인해 강공 발동/취소와 우선도 순서를 갱신; 이미 행동한 개체는 재정렬 제외. 동률 난수·스피드는 라운드 시작값 유지. 적 자동 기술 배치와 회복 강공 사용 제한은 미설계.
- 아래 이전 개발 기록은 역사 자료이며 최신 절이 우선. 새 등록 시 실제 실행 레지스트리에 추가하기 전 효과별 승인 및 검증 필수.

## 2026-12-09 확정 — 속공/기본공격/강공 체계 (최우선 최신 규칙)

- 파티 3마리 유지. 기술 슬롯 0=속공(QM), 1=강공(SM), 각각 선택 장착. 기본공격은 고정 행동, ID 없음. 전투 첫 라운드에 속공 장착 시 PP 무관 우선 사용, PP 획득/소모 없음. 첫 라운드 행동 불가/실패 시 기회 소멸. 이후 PP>=100 및 강공 장착 시 강공, 그 외 기본공격. 기본공격 적중 피해 시 기존 PP 공식으로 획득. 전투 중 슬롯 변경은 다음 라운드 적용, 속공 기회 재생성 금지.
- 기술 ID QM/SM + 기존 6자리(타입2/분류2/일련2). 접두사별 일련번호 독립 관리. 기존 10개 효과 유지, 전광석화/울음소리/성장은 속공, 나머지 7개 강공으로 잠정 이관(개별 분류 추후 사용자 재검토 가능). 기존 숫자부 유지. 기존 M ID는 저장 마이그레이션 전용, 실행 등록 금지.
- v1 저장은 동일 저장 키에서 v2로 이관. 동일 분류 기술 2개였으면 기존 슬롯 순서상 첫 장착만 유지, 다른 기술의 습득 이력 유지. 속공/강공 슬롯으로 재배치. 원본 ID와 레벨업/TM 호환표 유지.
- 실제 전투 기술 선택 AI 제거, TP는 대상 선정에 유지. 기존 일반공격 무속성 위력10 및 피해 공식, 우선도/개인턴/상태/경험치/태그 유지. 적 자동 기술 배치 규칙은 이번에 새로 정의하지 않음. 칼춤/광합성/지진은 분류 예시이며 신규 등록 아님.
- 포켓몬기술구현 절차에서는 속공/강공 분류, QM/SM ID를 명시. 이전 M형/복수 기술 TP 선택 문서는 과거 기록이며 이 절이 우선.
- 자동 테스트/Chromium/배포 실제 결과는 해당 커밋 CI 확인.

## 2026-11-25 승인 TP 확장

- 공격 기술: 기존 상성 TP에 적 잔여 HP 50% 초과 0, 25% 초과~50% 이하 +1, 25% 이하 +2 합산. 아군에는 HP 보정 미적용. 일반공격 및 회복 TP 유지.
- 랭크 합은 공격/방어/특공/특방/스피드/명중/회피 7개 부호 포함 합산. 랭크업은 사용자 합 <=0:+2, 1~6:0, 7~12:-2, 13~24:-4, >=25:-6. 랭크다운은 대상 합 <=0:-3, 1~6:+1, >=7:+2.
- 랭크업/다운/날씨/필드는 전투 1라운드 +4, 2라운드 +2, 이후 0. 날씨/필드 없음 또는 다름 +2, 동일 -4. 상태이상 부여 변화 기술은 대상 주요 상태이상 또는 혼란 존재 -1, 없음 +1. 공격 부가효과는 미확정으로 보정 제외.
- 모든 기술 TP는 대상별 최대값 유지. 기술 선택 양수 TP 비례. 개인 턴 대상 선정 양수 TP 제곱 비례. 양수 없음 시 최고 원래 TP, 동점 균등. 적2체는 첫 선정 제거 후 재추첨, 한 마리면 한 번만 공격. 광역은 전체 유효 대상 적용.
- 라운드 증가를 기술 선정 전에 이동하여 1/2라운드 보정 정확히 적용. 기존 ID/기술/습득표/저장/PP/피해/경험치 규칙 유지. 테스트/배포 결과는 해당 커밋 CI 확인.

## 2026-11-25 승인 기술 태그 확장

- 총 16개 태그. 대상 태그 7종 중 정확히 하나 필수: 광역-전체(자신 제외 생존 양 진영), 광역-아군(자신 포함 생존 아군), 광역-상대, 단일-아군1체(자신 제외), 단일-적1체, 단일-적2체, 자신. 개인 턴 현시점 TP 상위 서로 다른 적 최대 2체, 동점 무작위. 적 한 마리만 남으면 해당 적 한 번 공격, 남은 대상 몫 소멸. 아군 대상 없으면 후보 제외. 광역 아군 기절에는 적 경험치 지급 금지.
- 연속 hits: fixed/count 또는 random/min:2/max:5. 확률 35/35/15/15%, 기존 명중·PP·HP0 후 연속 처리 유지. 적2체+연속의 조합은 별도 기획 전까지 검증 오류(현재 등록 기술 없음).
- 급소 critical: always, conditional/targetTypes, rank/bonus:1. 기본 및 랭크별 급소율 5/12.5/50/100%, 기술 한정 보정, 기존 피해·랭크 규칙 유지.
- 기존 10개 기술에 명시적 대상 태그 추가, 연속·급소 상세 구조 전환. 신규 기술, 특성, 도구, 습득표, 저장 변경 없음. 신규 태그 기능은 테스트용 정의로 검증하며 실제 기술 목록에 추가하지 않음.
- 실제 CI/Pages 결과 별도 확인.

## 2026-11-25 승인 기술 태그 기능화 1~7단계

- 새 `game/engine/move-tags.js`가 원본 기술 정의를 초기 로딩 시 한 번 검증/컴파일한다. `POKE_MOVE_DEFINITIONS`는 태그와 상세 수치만 보유하며 `POKE_MOVES`는 기존 전투 계약에 맞는 파생 실행 데이터다. 대상/효과/기본 우선도는 태그로 결정하며 별도 중복 지정 금지.
- 11개 태그: 접촉/비접촉/베기/소리 속성 조회(`PokeMoveTags.has`); 선공기 우선도; 광역-상대/자신 대상; 연속 확정 횟수; 급소 대상 타입; 랭크업/다운 부호와 능력치; 쾌청 조건부 랭크 목록. 현재 승인된 효과만 허용하며 신규 효과 종류/확률 등은 별도 승인 후 확장.
- 기존 기술 10개 ID/위력/명중/효과, 기존 습득표/TM/저장, PP/TP/턴/피해량 유지. 특성/도구 효과 추가 없음. 기존 일반 엔진 테스트의 과거 기술 fixture는 테스트에만 유지.
- 충돌/미등록/중복 태그, 상세값 누락, 지원하지 않는 조건, 파생 필드 직접 지정 오류를 검출. 태그 엔진을 HTML 및 기존 Node 테스트 로더에 연결.
- 전체 테스트 및 배포 성공은 실제 해당 커밋 워크플로 결과로 별도 확인.

## 2026-11-24 포켓몬기술구현 #001 — 이상해씨 1차

- 승인 기술 3종 전역 등록: M010301 울음소리(노말 변화, 위력 없음, 명중 100, 랭크다운/광역-상대, 생존 적 전체 공격 -1), M120101 덩굴채찍(풀 물리, 위력 45, 명중 100, 접촉, 적 단일), M120301 성장(풀 변화, 위력/명중 없음, 랭크업/자신, 공격 및 특수공격 +1, 쾌청이면 각각 +2). 기존 7종 유지, 총 10종. 성장의 타입은 원본 노말이 아니라 사용자 지정 풀.
- 원본 ID growl/vine-whip/growth와 M형 ID 매핑. 기존 레벨업 표 Lv.1/3/6을 그대로 적용. PP 100 소모와 기존 랭크 한도 유지.
- 이상해씨 normal 폼 TM만 seed-bomb/take-down/solar-beam 제거하는 별도 오버라이드. 원본 34개는 보존, 적용 31개. 레벨업 15개 그대로, 중복 0개, 총 46개 중 구현 4개. 다른 종족/폼 호환표, 기존 습득 이력, 저장 스키마 불변.
- 회귀 테스트에 3종 데이터/실제 효과, 쾌청·랭크 한도, TM 제거·원본 보존·타 폼 불변을 추가. CI 및 Pages 실제 성공 여부는 별도 실행 결과로 확인.

## 2026-11-24 확정 개발 절차 — 포켓몬기술구현

사용자가 "포켓몬기술구현"을 요청하면 아래 반복 절차를 적용한다.
1. 사용자가 포켓몬(종족·폼)을 지정한다.
2. 현재 실제 게임에 적용되는 레벨업 기술습득표와 기술머신(TM) 호환표를 반드시 함께 조회하여 별도 표로 표시한다. 레벨업 표에는 습득 레벨, 양쪽 표에는 기술명, 타입, 분류, 기술 ID(미부여 시 명시), 위력·명중률 및 실제 전투 구현 여부를 표시한다. 원본 등록/습득 가능과 실제 실행 가능을 구분한다. 레벨업과 TM 양쪽에 존재하는 기술은 양쪽 표에서 각각 '중복(레벨업·TM)'으로 명시하고, 별도로 중복 기술 목록 및 중복 제거한 전체 기술 수·구현 수·미구현 수를 보고한다. 동일 기술의 효과를 중복 구현하지 않는다.
3. 사용자가 레벨업 기술 및 TM 호환표에서 삭제·추가할 기술과 습득 레벨, 미구현 기술의 상세 효과·수치·태그 등을 지정한다. 두 습득 경로의 변경 범위를 구분한다.
4. 최종 변경 명세와 구현·검증 계획을 제시하고 사용자 승인 후 진행한다. 불명확한 사항은 하나씩 질문하며 임의 확정하지 않는다.
5. 승인된 포켓몬의 게임 내 습득표를 갱신하고 미구현 기술을 실제 전투에 구현한다.
6. 전체 회귀 테스트, 브라우저 검증, Pages 배포 결과를 확인하고 최종 습득표와 구현 결과를 보고하며 개발가이드를 최신화한다. 다음 포켓몬부터 반복한다.

규칙:
- 원작 습득표와 원본 아카이브는 보존하고 PokeTree 전용 변경 계층을 별도로 관리한다. 사용자 지정 습득 레벨이 기본 원작 레벨보다 우선한다.
- 종족·폼별 습득표를 독립적으로 관리하며 다른 종족·폼은 명시적 승인 없이 수정하지 않는다.
- 기술 자체의 구현은 전역에서 재사용하고, 기존 기술 ID와 효과를 중복 구현하지 않는다. 기존 M형 ID 규칙을 준수한다.
- 미구현 기술의 효과·수치·레벨·태그를 임의로 확정하지 않는다. 기존 저장 호환성과 승인된 게임 규칙을 유지한다.
- 이 절은 개발 절차의 확정 기록이며, 별도 변경 계층이나 신규 기술을 이미 구현했다는 뜻은 아니다.

## 2026-11-24 승인된 전체 검증 오류 수정 1~6단계

- **백업:** `backup-before-learnset-time-fixes-20261124` 브랜치는 작업 전 `002e4d60320346d7acfa8c1e768b217324e72013` 기준.
- 챔피언스 `methodId=12`는 레벨업/기술머신으로 해석하지 않음. 해당 폼에 실행 가능한 1·4번 원본 습득방법이 없으면 해당 폼에서 검증 가능한 최신 9세대 이하 **단일 버전**의 원본 방법 1·4 목록을 사용. 챔피언스 원본 존재 여부와 대체 여부는 폼별 메타데이터로 남김. 미분류 원본을 임의 변환하지 않음. 937개 기술, 원본 638321개 행, 미존재 원본 48개 폼은 그대로 보존.
- 시작 포켓몬 Lv.5 장착: 피카츄 `M010104` (선택 가능한 최신 원본에서 전광석화 Lv.1), 이브이/구구 `M010101` (몸통박치기 Lv.1). 다른 신규 기술 강제 지급 없음.
- TM 원본 ID 사용 시 승인된 M형 ID 매핑이 존재하면 원본 습득기록과 M형 기술을 함께 배우며, 출처 호환성 검사·중복 방지는 유지. 시연용 미구현 TM 제작법·드롭은 변경하지 않으며 UI에서 미구현을 명시함.
- 비활성 탭에서 발생한 경과 시간을 더 이상 1초로 버리지 않고, 1회 호출당 지역별 최대 100개 행동까지 처리하면서 **미처리 시간은 계속 보존**해 다음 프레임에 분할 실행. 귀환/정지 이후 잔여 시간은 새로운 탐험에 적용하지 않음. 비활성 탭과 브라우저 종료는 다름: **브라우저 종료 중 탐험 지속 복원은 아직 구현되지 않음**.
- 전투·저장·습득·TM·시간 경과 관련 회귀 테스트 보강. 기본 전투 7개 기술, 고정 레벨·원본 보존·호환성 규칙 불변.
- 실패한 검증 단계는 성공으로 보고하지 않으며, GitHub Actions·Pages 실제 성공 여부를 별도 확인.
- 챔피언스 미분류 조사 결과: 319개 원본 보유 폼 중 284개를 대체 가능한 단일 검증 원본으로 연결, 35개는 대체할 검증 가능한 레벨업/TM 데이터가 없어 **의도적으로 미해결 표시**. 정보가 없는데도 원작 기술을 발명하거나 기술머신으로 바꾸지 않음.
- 브라우저 UI의 구식 '전투 중 변경 불가' 설명을 승인 규칙과 일치시킴. 승인 기술 UI 장착·해제, 실제 브라우저 전투, 레벨업·진화 습득, 대기 시간 처리, 원본 TM 및 M형 ID 동시 습득 자동 테스트 추가.


# 다음 대화 개발 인수인계 — 2026-11-16 최신

## 2026-11-24 승인된 7개 기술만 실제 실행 가능하도록 정리 (최신 상태)

- 사용자 승인: 복원 후 남아 있던 기존 데모 기술 13개의 `game/data/moves.js` **전투 실행 등록만 제거**. 롤백 자체를 추가 수행하지 않음. 실행 가능 목록은 `M010101`, `M010102`, `M010103`, `M010104`, `M010105`, `M010106`, `M010201`의 7개로 한정.
- **원본 기술 937개 / 포켓몬별 원본 습득 레벨 / 기술머신 호환 관계 / 기존 저장의 습득 기록은 보존**. 미구현 원본 ID는 원본 기술 목록에 남지만 장착 불가능. 기존 저장의 미구현 장착 슬롯은 해제하고 승인된 M형 기술의 슬롯은 유지.
- 데모 스타터 피카츄·이브이·구구의 기존 원본 ID 장착을 제거하고 승인된 `M010104`만 시작 장착. 기술 장착 슬롯을 자동으로 다른 미승인 기술로 채우지 않음.
- 유닛 테스트에서 과거 반동·흡수·날씨 등 공통 엔진 효과를 검증하는 옛 기술 샘플은 **테스트 전용 fixture**로 분리하며, 배포되는 기술 실행 등록에는 포함하지 않음. 신규 회귀 테스트는 7개만 실행 가능하고 미구현 기술을 장착/저장 복원할 수 없음을 확인.
- 이전 문서의 '기존 13개와 신규 7개 동시 실행' 설명은 과거 개발 이력이며 이 최상단 규칙을 우선함.

## 2026-11-24 기술 습득 레벨 정책 변경 (최신 확정)

- **PokeTree 전용 5레벨 간격 기술 습득표 규칙 폐기.** 레벨을 1·5·10·15·20…으로 강제하거나 원본 습득 레벨을 재배치하지 않는다.
- **기존 원작 기술 습득 레벨표를 그대로 적용.** 현재 런타임의 `game/engine/techniques.js`는 원본 폼별 `record.level`에서 `at <= level`인 기술을 누적 조회하는 방식으로 이미 이 규칙을 따름. 새 게임 엔진 변경 불필요.
- 원본 습득표의 버전 선택 우선순위(챔피언스 그룹32 자료 존재 시 우선, 아니면 최신 9세대 이하 한 버전), 폼별 자료 결측 처리, 원본 기술 ID와 새 `M` ID의 호환 매핑은 유지. 원본 데이터가 최신 챔피언스 정보로 전수 검증됐다는 뜻은 아님.
- 기존 **레벨 도달 시 기술 자동 습득 / 기술 장착 수동(최대 2개)** 및 진화·폼체인지·전투 중 교체에 관해 승인된 별도 규칙은 변경하지 않음. 이미 구현된 부분과 향후 구현할 부분을 구분.
- 아래 과거 문서의 '5레벨 간격 습득표 예정', '5레벨 간격 조정 후속 개발' 문구는 **폐기된 기획의 이력**으로 간주하고 이 절을 최우선 적용한다.
- 변경 범위: 개발가이드만 정정. 실제 기술 데이터·포켓몬 데이터·게임 엔진·저장 데이터 미수정.

## 2026-11-23 PokeTree 사용자 지정 기술 7종 게임 반영

- 사용자 승인한 기술 7개만 `game/data/moves.js`의 **M형 ID**로 등록: `M010101` 몸통박치기, `M010102` 막치기, `M010103` 할퀴기, `M010104` 전광석화, `M010201` 에코보이스, `M010105` 더블어택, `M010106` 풀베기.
- 위력/명중/태그: 몸통박치기 40/100 #접촉, 막치기 40/100 #접촉, 할퀴기 40/100 #접촉 #베기, 전광석화 40/100 #접촉 #선공기(우선도 +1), 에코보이스 30/100 #비접촉 #소리 #연속(확정 2타), 더블어택 35/90 #접촉 #연속(확정 2타), 풀베기 50/95 #접촉 #베기 #급소(대상이 풀타입 포함일 때 급소 확정).
- **태그는 기술 데이터에 기록**하며, 태그가 존재한다는 사실만으로 미승인 특성/도구의 태그 상호작용을 구현하지 않음. 확정 2타는 공통 `fixedHits` 필드로, 대상 타입에 따른 확정 급소는 공통 `criticalAgainstTypes` 필드로 실행.
- 포켓몬별 **전용 5레벨 간격 습득표 계획은 2026-11-24 폐기됨**. 기존 원본 습득표로 배울 수 있는 기술(tackle/pound/scratch/quick-attack/echoed-voice/double-hit/cut)에 대응하는 새 M형 ID를 **추가 습득 가능**하게 연결함. 원본 ID는 예전 저장/테스트 호환을 위해 유지. 임의 포켓몬에게 배포하지 않음.
- 탐험 중/전투 중/회복 중 기술 장착 편집 허용. 현재 라운드는 라운드 시작 시 장착 목록을 보존하여 다음 라운드부터 기술 교체가 반영됨. 도구의 탐험 중 변경 제한은 그대로 유지.
- 기존 원본 데이터 937개, 원본 기술 ID, 저장 스키마 및 포켓몬 데이터는 변경하지 않음. 새 M형 ID와 기존 원본 ID의 완전한 대체는 **후속 사용자 승인 필요**. 원본 습득표 5레벨 간격 조정 계획은 폐기됨.

## 2026-11-23 기술 ID 명명 규칙 (사용자 확정 · 설계 문서만 반영)

- **상태:** 기술 ID 규칙만 확정 및 문서화. 기술 목록의 실제 작성·기존 937개 원본 기술 ID 변환·게임 엔진·저장 스키마 수정·기술 태그 구현은 **아직 승인/실행되지 않음**.
- **형식:** `M TT CC NN` (공백 없이 이어 씀, 총 7자). `M` = 기술(Move), `TT` = 기술 타입 2자리, `CC` = 기술 분류 2자리, `NN` = 해당 타입×분류 내부의 일련번호 2자리.
- **확정 예시:** `M010101` = 노말(01) / 물리(01) / 01번 = **몸통박치기**. 다른 번호/타입 조합에 실제 기술명을 임의 배정하지 말 것.
- **타입 번호 (순서 고정):**
  01 노말, 02 격투, 03 비행, 04 독, 05 땅, 06 바위, 07 벌레, 08 고스트, 09 강철, 10 불꽃, 11 물, 12 풀, 13 전기, 14 에스퍼, 15 얼음, 16 드래곤, 17 악, 18 페어리, 19 ???, 20 스텔라.
- **분류 번호 (순서 고정):** `01` 물리, `02` 특수, `03` 변화.
- **일련번호:** 타입×분류 조합마다 별도 번호를 매김. 예: `M010101`과 `M010201`은 서로 다른 분류에서 각 01번. 2자리 범위를 초과하는 경우의 처리 방식은 **미확정**이며 임의 확장하지 말 것.
- **관련 확정 설계:** 포켓몬 태그는 폐기, **기술 태그는 유지**. 기술 습득표는 종족·폼별로 개별 설정. **이전 5레벨 간격 통일 규칙은 2026-11-24 폐기**; 기존 원작의 포켓몬·폼별 습득 레벨표를 그대로 따른다. 해당 레벨 도달 시 기술 자동 습득, 기술 장착은 수동(최대 2개), 이전 레벨 기술도 누적 습득. 진화 시 기존 습득 기술은 유지하고 진화한 종족의 현재 레벨 이하 기술을 추가 습득. 폼체인지 시 기존 기술 장착을 모두 해제하고 현재 폼의 현재 레벨 이하 습득 목록만 적용하며, 원래 폼으로 돌아가도 과거 배치를 자동 복원하지 않음. 탐험·전투 도중 기술 장착 변경 가능하되 전투에서는 다음 라운드부터 반영. 도구는 탐험 귀환 후에만 변경 가능. **이는 향후 적용할 기획이며 현행 코드가 전부 구현했다는 뜻이 아님.**
- 문서상 새 기술 ID `M...`과 기존 원본 기술 식별자(예: PokeAPI의 숫자 ID)는 별개다. 매핑/마이그레이션 방법은 후속 설계에서 확정한다.

## 2026-11-18 기술 습득 시스템 2차 실게임 연결 (승인 작업)

- **실제 게임 연결:** `game/data/imported-techniques.js` 생성 후 브라우저 초기 로딩에 포함. `scripts/generate-runtime-techniques.cjs`가 고정 원본 `data-import/moves` 기술 937개와 `data-import/full-history` 638,321개 습득 관계로부터 폼별 버전 선택/방법별 프로젝션을 생성. 출력은 GitHub Actions `.github/workflows/generate-runtime-techniques.yml`에서 원본 갱신 시 자동 생성 및 커밋. **원본 데이터 자체는 변경하지 않음.** 해당 런타임 투영본은 모든 원본 버전의 관계 전체가 아닌 각 폼에서 선택한 단일 버전의 레벨업(ID 1), 기술머신(ID 4) 정보를 사용한다. 나머지 원본 관계는 계속 기존 전체 아카이브에 보존된다.
- 원작 데이터 선택: 해당 폼에 챔피언스 그룹32 행이 있으면 그것만 선택, 없으면 최신 9세대 이하 버전그룹. **다른 세대/버전 레벨업·기술머신 데이터를 섞지 않음.** 챔피언스의 `methodId=12`를 임의로 레벨업 또는 TM으로 해석하지 않음. 챔피언스 최신판 별도 대조가 되지 않은 내용은 `championsProvisional:true`. 원본이 없는 48개 폼과 매핑되지 않은 폼은 습득 불가/미확인으로 취급, 다른 폼을 자동 상속하지 않음.
- `game/engine/techniques.js`: `levelMoves(species,level,form)`, `tmCompatibility(species,form)`, `sourceInfo(species,form)`를 원본 투영본 기반으로 조회. 레벨업/기술머신 사용 조건을 전환. 기존에 저장된 습득 기술은 유지. 모든 원본 기술은 **습득 기록만** 가능하며, 전투 효과를 구현한 기존 13개 기술 이외는 장착 불가. 기술 효과·피해량 구현은 변경하지 않음.
- `game/data/techniques.js`: 시연용 피카츄/이브이/구구 레벨업 기술표 및 임시 TM 호환표 삭제. 시연용 제작법·재료·드롭은 유지. 기존 시작 파티 3종, 장착 기술, 게임 규칙·전투 엔진도 유지.
- `game/engine/save.js`: `poketree-save-v1` 저장 스키마를 유지하면서 원본 기술 ID를 `learnedMoves`로 읽어 보존. 미구현 기술은 장착 제한. `game/ui/techniques.js`에서 전체 기술 원본명과 미구현 상태 표시/장착 차단. 기술머신 UI 문구를 실제 호환표 적용과 시연용 재료/제작법으로 구분.
- 테스트: `tests/runtime-techniques.test.cjs`에서 생성물 원본 재현 `--check`, 937 기술, 1,351 폼, 원본 638,321 관계, 결측 48 폼, 종족 폼 매핑 검증. 기존 Node 테스트 부트스트랩에 새 JS 포함. `tests/techniques.test.cjs`의 과거 시연용 기대값을 원본 습득표 기준으로 변경하고 미구현 기술의 학습/저장/장착 제한 검증 추가.
- **CI:** GitHub Actions run `44263503040` (커밋 `1f920dc`) 전체 Node 테스트 및 Chromium 브라우저 스모크 테스트 성공. 배포 성공은 공식 Pages 배포 워크플로 결과를 따로 확인해야 한다.
- 남은 작업: 챔피언스 현행 기술/습득법 외부 전수 검증, 기술 효과 미구현 924개(937개 원본 기술 대비 현재 실행 가능 기술 13개; 구현 범위 동등 비교로 계산한 단순 차이), 기술머신 제작법·실제 도구/드롭 밸런싱, 미지원 기술의 전투 효과 적용 등 별도 승인 필요. 기술 습득 관계 638,321개를 모두 전투 사용 가능하다고 주장하지 말 것.


## 2026-11-18 기술·습득표 독립 조회 계층 1차 구현 (사용자 승인)

- 범위: 조회 모듈과 검증 테스트만 추가. **기존 게임 엔진·UI·시연용 데이터·게임 저장 데이터는 변경하지 않음.** 기술 및 기술 습득의 실제 게임 적용은 후속 승인 필요.
- 추가: `scripts/query-pokemon-data.cjs`. Node.js 전용 읽기 계층으로 `data-import/manifest.json`의 937개 기술, `data-import/full-history/`의 1,025종·1,351폼·전체 버전 638,321건 습득 관계를 원본 샤드에서 조회. `getMove(id/key)`, `getForms(speciesId)`, `getLearnset(speciesId,{pokemonId,methodId,groupId})`, `selectVersion(versions)` 제공. 폼을 묵시적으로 선택/상속하지 않으며 결측 48폼은 비어 있는 상태 그대로 유지. 습득 레벨·order·mastery null 값 보존.
- 챔피언스 버전그룹 32의 자료가 존재하는 폼에서는 우선 사용, 그렇지 않으면 9세대 이하에서 세대·그룹 order 내림차순으로 선택. 한 번의 결과에서 다른 버전 관계를 혼합하지 않음. 챔피언스 원본은 `championsProvisional:true`이며 독립 검증 완료로 취급하지 않는다.
- 추가: `tests/query-pokemon-data.test.cjs`. 기술 937개 원본 비교, 전 버전 관계 총수 검증, 레벨업(방법 1) 및 기술머신(방법 4) 건수 대조, 폼 1,351개·결측 48개, 잘못된 입력 및 버전 선택 검증.
- 변경 커밋: 조회 모듈 `3e8884a`, 테스트 `49de806`. **GitHub Actions 44258211948 성공**: 데이터 감사, 전체 Node 테스트 및 Chromium 스모크 테스트 모두 통과. 실제 게임 코드 변경이 없으므로 게임 UI에는 신규 조회 기능이 노출되지 않음.
- 후속 작업: 1) 기술의 현행 작품별 원작 사실 대조 2) 게임 적용 시 비동기/정적 데이터 배포 및 ID 매핑 설계 3) 정식 레벨업·TM 데이터 연결 후 기존 3종 시연용 습득표·호환표 제거 4) 기술 효과 별도 구현. 현재 `game/data/moves.js` 13개 및 `game/data/techniques.js`는 유지된다.


## 2026-11-18 시연용 종족 덮어쓰기 제거 (사용자 승인)

- 사용자 승인 범위: 시연용 6종의 전국도감 종족/기본 폼 덮어쓰기 제거. 시작 파티, 임시 지역·출현 비중, 임시 전투/회복 수치, 실제 게임 엔진 및 UI는 유지.
- `game/data/species.js`: `demoSpecies` 6개 레코드와 루트/폼 스프레드 병합 제거. `POKE_NATIONAL_CATALOG.species`를 기준으로 `POKE_SPECIES` 생성. ORAS 코스튬 피카츄 6폼의 피뢰침 보정만 유지. 전국도감 원본 파일은 변경하지 않음.
- `tests/provenance.test.cjs`: 과거 시연용 값 보존 테스트를 전국도감 원본과의 비교(6종 기본 폼 + 피카츄 외 5종 전체 객체)로 교체. 기존 `tests/cosplay-pikachu.test.cjs`에서 일반 피카츄 특성 보존, 모든 타 종족 폼 유지, 코스튬 예외를 검증.
- 변경 커밋: 종족 로더 `10c5bae`, 테스트 `e454467`. 게임 엔진/지역/파티/경제/저장/기술 습득표 코드 변경 없음.
- **자동 테스트 검증 완료:** GitHub Actions run `44252845434` (커밋 `e454467`) `PokeTree engine tests` 성공. Node 전체 테스트, 데이터 감사, Chromium 브라우저 스모크 테스트 모두 성공으로 표시됨. `10c5bae`에서도 테스트 run `44252829139`와 공식 Pages 배포 워크플로 run `44252829144` 성공 확인. `e454467`의 Pages 배포 워크플로 및 마지막 인수인계 커밋 `39f2864`의 Pages 상태는 별도 확인 필요. 동적 `pages build and deployment` 실패가 1건 존재하므로 배포 성공 여부를 이 기록만으로 일반화하지 않음.
- 원본의 모든 필드 챔피언스 최신 자료 대조는 이 작업 범위 밖이며 완료로 해석하지 않음.


## 2026-11-18 테스트 오류 수정 및 CI 확인 (추가 기록)

- 승인 범위: 실패한 테스트 파일 2개만 수정하고 전체 검증, 인수인계를 갱신. 게임 엔진·UI·원본 포켓몬 데이터·기술 습득 아카이브·저장 스키마는 변경하지 않음.
- `tests/provenance.test.cjs`: 문장 사이에 문자 그대로 삽입된 `\\n` 2개를 실제 개행으로 교정. CI 재실행에서 문법 실패는 사라짐.
- `tests/cosplay-pikachu.test.cjs`: 다른 종족 폼 비교에서 `undefined`의 JSON.parse 예외 방지. 일반 피카츄의 특성 비교도 안전한 문자열 비교로 바꾸되 **원본과 일치해야 한다는 검증 조건은 유지**.
- GitHub Actions `ae241e7` 실행(44250126258): 전체 테스트 111개 중 110개 성공, 1개 실패; Chromium 설치 및 브라우저 스모크 테스트는 선행 실패로 실행되지 않음.
- **남은 결함 (수정 승인 범위 밖):** `game/data/species.js`의 `demoSpecies.pikachu.forms.normal`에 `abilities`가 없고, 원본 `POKE_NATIONAL_CATALOG.species.pikachu.forms.normal.abilities`는 존재함. 일반 폼을 `{...base.forms,...demoSpecies[id].forms}`로 병합하면서 기본 폼 속성이 통째로 대체되는 코드 경로가 있어, 기존 테스트의 “일반 피카츄 특성은 원본과 일치해야 함” 조건이 실패. 실제 게임 데이터 수정 없이 테스트 기대 조건을 약화해 통과 처리하지 말 것. 후속 별도 승인 필요.
- 명확한 결함 메시지를 위해 `34b51ec`에 일반 피카츄 검증을 `JSON.stringify` 비교로 교체. 해당 커밋의 CI (44250194333) **110 통과/1 실패 확인**. 남은 실패는 `ordinary Pikachu abilities must match pinned snapshot`이며 실제 `undefined`, 기대 `static` 일반 특성 및 `lightning-rod` 숨겨진 특성. 신규 오류가 아니라 기존 데이터 병합 문제를 명확히 드러낸 것.
- 원본 데이터 전수 재생성 및 Chromium 검증 성공은 현재 확인되지 않음. **전체 검증 완료 주장 금지**.


## 2026-11-18 전체 버전 기술 습득표 원본 보존 완료 — 최신 상태

**실제 GitHub 저장 및 검증 완료:** `data-import/full-history/`에 21개 습득표 JSON, `unmapped.json`, `manifest.json` 커밋. 원본 PokeAPI 고정 커밋 `8a92bfa7dab2f12b84b5d151562f9857c133ff30`의 `pokemon_moves.csv` 638,321개 관계 **전부 보존**.

- **핵심 원인 수정:** 기존 수집기가 `pokemon_moves.csv`를 6열로 가정했으나 원본은 `pokemon_id,version_group_id,move_id,pokemon_move_method_id,level,order,mastery`의 **7열**. 스크립트, 테스트, 설명을 수정해 원본의 `order`와 `mastery`까지 결측은 null로 보존. 빈 데이터면 필수 테스트를 skip하지 않고 실패 처리.
- 원본 Git blob 직접 검사: 638,321행, 모든 행 7열. 저장소에 업로드된 **22개 데이터 파일을 다시 읽어** JSON 파싱, 종족 및 폼 수, 관계 수, 5필드 스키마를 확인. 도감 1,025종, 포켓몬 폼 1,351개, 원본 관계 638,321행, 범위 밖 원본 관계 0개, 습득 기록이 없는 폼 48개.
- 원본 습득 방법별 행 수: **레벨업(1) 161,805**, **기술머신(4) 371,571**, 기타 방법도 보존. 원본 `order` 값 존재 40,018건, `mastery` 값 존재 1,882건. 두 절반의 파일에서 다시 합산한 결과 원본 통계와 일치.
- 버전그룹은 독립 보존. 챔피언스 그룹32 우선, 없으면 가장 최근 확인된 9세대 이하 그룹을 조회하는 코드가 있지만 **게임에는 미연결**. 원작 자료의 48개 폼 결측을 임의로 채우지 않음. 챔피언스 2026년 현행 습득표 전수 독립 검증은 아직 하지 않음.
- **검증 구분:** GitHub에 실제 업로드한 데이터 파일의 전수 행/폼/결측 원본 통계 대조는 완료. `node scripts/import-full-learnsets.cjs --check`와 GitHub Actions의 전체 테스트 **성공 여부는 접근 가능한 실행 로그가 없어서 확인되지 않음**. 성공이라고 주장하지 말 것.
- 현행 게임 실행 코드 및 `game/data/moves.js`, `game/data/techniques.js`, 저장 스키마는 수정하지 않음. 추후 사용자 별도 승인 전 실제 기술 습득/기술머신 기능 자동 활성화 금지.


### 2026-11-18 전체 습득표 수집 실패 원인 확인 및 교정
- **확인된 직접 원인:** 원본 `pokemon_moves.csv` 실제 열은 `pokemon_id,version_group_id,move_id,pokemon_move_method_id,level,order,mastery` (7열). 기존 `scripts/full-learnsets-transform.cjs`는 `mastery`를 제외한 6열만 허용하여, 고정 원본 입력 시 헤더 검증 단계에서 실패하는 코드였음.
- 고정 원본 Git blob `ce0fcd1f722477e1acb9be4cce54799d0fb86f63` 직접 조회: 관계 **638,321행**, 열 개수가 다른 행 **0**, `order` 값 존재 **40,018행**, `mastery` 값 존재 **1,882행**.
- 수정: 7열 입력 검증 및 `[moveId,methodId,level,order,mastery]` 5필드 보존 (빈 `order`/`mastery`는 `null`), 범위 외 원본 행도 `mastery` 포함 7필드 보존.
- 수집기 manifest의 스키마 설명을 7열에 맞춰 고침. 테스트 픽스처도 실제 7열로 갱신. 원본 `data-import/full-history/manifest.json`이 없으면 전체 정합성 테스트가 **skip**되지 않고 실패하도록 강화.
- **아직 별도 확인할 것:** GitHub Actions 수집 실행 결과, 생성 파일 실제 커밋, 전체 테스트 통과. 원본 스키마 결함은 재현 가능한 원인이지만 이것이 유일한 운영 실패 원인이었는지는 로그 확인 필요.
- `game/` 내부 코드 및 기존 전투 기술/저장 데이터는 수정하지 않음.


### 2026-11-16 추가 검증 기록
- GitHub `main`에서 `data-import/full-history/manifest.json` 조회 결과 **404**: 전체 데이터 생성 및 아카이브 커밋은 아직 확인되지 않음. GitHub 워크플로 결과도 검증되지 않아 CI 성공 주장 금지.
- 원본 CSV 빈 `order` 칸이 숫자 0으로 변환될 수 있는 문제 수정: `null` 보존, 필수 ID 빈값 거부. `tests/full-learnsets.test.cjs`의 해당 사례 수정.
- 별도 로컬 Node 검증에서 변환기 로직을 재현하여 **5행 픽스처 통과**(폼 색인 4행/범위 외 1행, 빈 order, 챔피언스 우선 선택). 이는 전체 638,321행 검증이나 GitHub Actions 실행을 대체하지 않는다.
- 현재 검증 결론: **소규모 로직 테스트 통과 / 전체 원본 아카이브 및 CI 미검증**. GitHub Actions 작업 실행/로그 및 `manifest.json`을 확인한 뒤 완료 판정해야 한다.

## 2026-11-16 전체 버전 기술·기술머신 습득표 아카이브 확장 (승인 작업)

- 승인 범위는 원본 수집/구조/우선순위 조회/검수/인수인계. **game/ 엔진 및 기존 기술 데이터는 변경하지 않음**.
- 추가 파일: `scripts/full-learnsets-transform.cjs`, `scripts/import-full-learnsets.cjs`, `tests/full-learnsets.test.cjs`, `.github/workflows/import-full-learnsets.yml`.
- 데이터 저장 위치: `data-import/full-history/` (별도 아카이브; 기존 수집 데이터 유지). 고정 PokeAPI 원본 CSV 3개를 Git blob SHA로 확인한 뒤 **전체 638,321행**을 버전그룹/폼별로 순서(order)까지 보존하도록 구현. 전국도감 범위를 벗어난 원본 행은 `unmapped.json`에 손실 없이 보존.
- 버전별 기술머신은 원본 `pokemon_move_method_id=4`, 레벨업은 `1`; 기타 방법도 그대로 유지. 기술/폼별 최신 데이터는 챔피언스 그룹32이 존재하면 우선, 아니면 **9세대 이하에서 세대 내 그룹 order 우선순위**로 조회하고 서로 다른 작품의 기술을 혼합하지 않는다.
- **검증 상태:** 코드 및 GitHub Actions 자동 수집 설정을 커밋함. 실제 아카이브 파일 생성/CI 성공은 `data-import/full-history/manifest.json` 생성 및 워크플로 실행 결과가 확인되기 전까지 완료라고 주장하지 않는다.
- 검증 명령: `node scripts/import-full-learnsets.cjs`, `node scripts/import-full-learnsets.cjs --check`, `node --test tests/full-learnsets.test.cjs tests/pokemon-move-import.test.cjs`.
- 데이터 원본 자체의 결측 48폼 및 챔피언스 현행 정보에 대한 독립 검증은 이 작업의 수집 성공 여부와 별개로 남는다.


## 2026-11-16 기술 데이터 전체 원본 수집 완료 (최신)

- 사용자 승인 "기술 데이터 일단 가져와봐": **기술 및 습득표 데이터만 추가 수집**. 기존 전투 기능·기술 13개·시연용 포켓몬 3종 습득표·저장 데이터는 수정하지 않음.
- 출처 `PokeAPI/pokeapi` 고정 커밋 `8a92bfa7dab2f12b84b5d151562f9857c133ff30`, 파일별 SHA는 `data-import/manifest.json`.
- `data-import/moves/`: 기술 **937종**, 한국어 명칭 **919개**. 원본 타입·위력·명중률·기술별 기본 PP·우선도·효과 식별 ID와 메타 보관. 실제 게임 기술 효과가 구현됐다는 뜻이 아님.
- `data-import/learnsets/`: 1,025종, 포켓몬 폼 ID 1,351개, 원본 포켓몬 기술 관계 638,321행 읽음. **챔피언스 그룹32** 데이터 319폼/19,810행과 폼별 **가장 최근 비챔피언스 버전** 1,268폼/74,424행을 우선 저장. 정보가 전혀 없는 폼 **48개**는 빈 목록 보관. 21개 도감 범위 샤드.
- 챔피언스 그룹32은 PokeAPI의 원본 자료이지 2026-11 현행 챔피언스 전수 검증 완료가 아님. 비챔피언스 버전도 반드시 9세대가 아니므로 `fallback`에 실제 versionGroupId 보존. 전체 세대 638,321행을 모두 저장한 것은 아님.
- 재생성: `scripts/pokemon-move-transform.cjs` 순수 변환기와 `scripts/import-pokemon-moves.cjs` (Node22+, `--check` 다운로드/무수정 검증). 파일 개수 4개 기술 JSON + 21개 습득표 JSON + manifest/README.
- 테스트: `tests/pokemon-move-import.test.cjs`가 기술·폼 개수, 한글 명칭, 학습 행 ID, 원본 관계 정합성 검사. CI `.github/workflows/test.yml`에 data-import 변경 트리거 추가. **실제 GitHub Actions 통과 여부는 별도 확인 필요**.
- 게임 실행은 아직 `data-import/`를 읽지 않는다. 다음 단계에서 사용자가 승인하면 이 데이터로 기존 `game/data/moves.js` 및 `game/data/techniques.js`의 접근 계층을 확장할 수 있다. 사용자가 승인하지 않은 기술 습득/효과를 자동 활성화하지 않는다.


## 2026-11-14 확인된 오류 최소 수정: 코스프레 피카츄 특성 6폼 (최신)

- 사용자 요청 "수정 필요한 거만 수정"에 따라 **확인된 6개 코스프레 피카츄 폼의 실제 적용 특성만** 교정. 대상: `rock-star`, `belle`, `pop-star`, `phd`, `libre`, `cosplay`.
- 원작 오메가루비·알파사파이어 코스프레 피카츄의 특성: **Lightning Rod(피뢰침) 단일**, 숨겨진 슬롯이 아니라 실제 적용 가능한 한 특성. 출처: `https://bulbapedia.bulbagarden.net/wiki/Lightning_Rod_(Ability)`, `https://bulbapedia.bulbagarden.net/wiki/Contest_Hall`.
- 원본 출처 보존: **`game/data/national-catalog.js`는 수정하지 않음.** 해당 파일은 고정 PokéAPI 스냅샷이고 재생성 스크립트와 일치해야 하므로 `game/data/species.js`의 최종 `POKE_SPECIES.pikachu.forms`에만 6폼 적용값을 덮어씀. 일반 피카츄는 변경 없음.
- `tests/cosplay-pikachu.test.cjs`에 6폼 특성, 일반 피카츄 불변, 원본 스냅샷 불변, 1,025종 구조 확인 테스트 추가.
- `data-audit/candidate-resolution-2026-11-14.json`에 6건 적용 기록, `data-audit/full-scan-report.json`에 소스 비교 값과 게임 적용값 구분. 원본 스냅샷과 Showdown을 비교하는 스크립트는 **여전히 6건 차이를 보고하는 것이 정상**. 런타임 `POKE_SPECIES`에는 정정 반영됨.
- 나머지 18개 후보(주인 7, 달마모드 2, 챔피언스 미등장 메가폼 9)는 임의 수정하지 않음. 종족값, 경험치, 진화, 전투 공식, 저장 스키마 등 영향 없음.
- GitHub Actions 전체 회귀 및 브라우저 테스트 성공 여부는 별도로 확인할 것. 코드 평가로 해당 6폼 적용 특성만 확인했으며 테스트 러너 전체 실행 증거는 아직 없음.



## 2026-11-14 승인 범위: 24개 불일치 출처 확인·분류 (최신)

- 실질 수정 없이 `data-audit/candidate-resolution-2026-11-14.json` 생성: 기존 24개 폼 특성 비교 후보 전부 출처 조사·분류.
- **6개**: ORAS 코스프레 피카츄(rock-star/belle/pop-star/phd/libre/cosplay). 특성은 실사용 가능한 **Lightning Rod 단일**임을 Bulbapedia Cosplay/Contest Hall 및 Lightning Rod 특성 자료로 확인. 게임 현재는 일반 피카츄 Static 및 Hidden Lightning Rod를 폼별 특성처럼 표시하므로 **수정 권고**. **아직 게임 데이터 변경 없음**.
- **7개**: 울트라썬/울트라문의 획득형 주인 크기 포켓몬은 특성이 고정되어 있지만, 현재 카탈로그는 종족별 잠재 특성 목록이므로 비교 대상 의미가 다름. 주인 폼의 '고정 획득 특성'을 별도로 다룰지 결정이 필요.
- **2개**: 불비달마 일반/가라르 달마모드는 숨겨진 특성 Zen Mode의 상태 변화 결과. PokeAPI의 형태별 종족 특성 후보 목록과 변신 후 유지되는 특성은 별개. 엔진 해석을 확정하기 전 일괄 변경 금지.
- **9개**: 메가히드런/메가다크라이/메가지가르데/메가마기아나(2)/메가제라오라/메가싸리용(3) 등은 2026년 11월 챔피언스 레귤레이션 M-C에서 미등장. 원작 레전드 Z-A에서는 특성이 동작하지 않으므로 Showdown 상속 특성을 원작 챔피언스 효과라고 채우면 안 됨. **현상 유지 권고**.
- 근거: 공식 M-C 기간 및 새 메가진화 목록 `https://champions-news.pokemon-home.com/ko/page/816.html`, Serebii 챔피언스 메가 특성 목록 `https://www.serebii.net/pokemonchampions/megaabilities.shtml`, Cosplay Pikachu ORAS 자료, Totem Pokémon USUM 자료, Zen Mode Bulbapedia, Z-A 특성 기능 없음 자료. 각 항목별 URLs는 JSON 파일에 저장.
- 참고: 공식 Pokémon 자료에 따르면 Meltan → Melmetal 진화가 맞으며 Showdown의 null은 오류 확정 근거가 아님.
- 작품별 출처 확보: Showdown Gen 1/2/4/5/6/7/8의 차이 데이터 파일 위치 확보, Gen 3 전용 `pokedex.ts`가 검색한 경로에 없음을 확인. 해당 파일들은 **희소 오버라이드**이며 단독으로 세대별 모든 수치를 검증하지 못함.
- 최종 후보 상태 **24개 전부 분류**, 추가 사용자 결정/검증 필요한 항목 **15개**, 챔피언스 미등장으로 수정 불필요 **9개**. 종족 데이터/전투/저장 불변. 전체 38,534필드의 작품별 원작 검증 완료는 아직 아님.

## 2026-11-14 승인된 포켓몬 전체 데이터 일괄 대조 — 결과 (최신)

- **전 종/전 등록 폼 일괄 순회 완료**: 포켓몬 1,025종, 능력치 폼 1,351개, 검증 구조 38,534필드.
- 비교 출처 3개: Showdown `data/pokedex.ts` 최신 고정 커밋 `7e743761`(세대/작품 전용 데이터가 아니므로 원작 9세대로 확정 금지); 챔피언스 커뮤니티 2026-04 자료 `cb874a30`(11월 M-C 기준 전체 자료가 아님); 챔피언스 M-C 2026-09 신규 폼 자료 `fe8e5334`.
- 종족 전체 1,025종의 성비/진화 전 관계 2,050필드, Showdown과 안전한 ID 매핑이 되는 1,292폼 10,336필드, 챔피언스 4월 256폼 2,048필드, 9월 신규 6폼 42필드: **비교 총 14,476회**. 여러 출처가 같은 필드를 중복 비교하므로 검증 완료 유일 필드 수와 같지 않음.
- 챔피언스 4월 자료 대조 2,047필드가 기존값과 일치(개별 출처 기록). 6개 메가입치트 종족값은 별도 출처. 현재 개별 검증 레코드 **2,053/38,534**, 미검증 **36,481**. 4월 데이터는 최신 11월 로스터 전체 검수로 간주하지 말 것.
- Showdown 기준 타입·종족값·특성 비교에서 **24개 불일치 후보**(대부분 특수/토템 폼 특성; 원작별 차이·소스 모델 차이 확인 필요). 종족 성비/진화 참조에서 **14개 모델 차이**, 그중 13개는 폼별 표기 또는 종족/폼 참조 차이로 분류, 멜메탈 진화 전 참조 1개 출처 추가 확인 필요. **실제 게임 오류 확정 0건**.
- 폼 매핑이 불명확한 항목을 동일 폼으로 억지 대응하지 않음: Showdown 59폼은 안전한 비교 제외; 4월 챔피언스 팔데아 켄타로스, 메가냐오닉스 폼 대응 미확정. 개굴닌자의 비표준 특성 슬롯 `S`는 임의 적용/검증 금지.
- 작업 결과: `data-audit/full-scan-report.json`(통합 비교/불일치 후보), `data-audit/verification-report.json`, `data-audit/verification-records.json` + `data-audit/records/champions-apr26-*.json` 12개 샤드. `scripts/audit-pokemon-data.cjs`가 샤드를 모두 읽어 구조 검증. `scripts/compare-pokemon-references.cjs`로 고정 출처 재비교 가능(네트워크 필요).
- **게임 데이터·저장·전투 계산은 변경하지 않음.** 구조 검증 함수의 2,053개 출처 레코드 오류 0건 확인. GitHub Actions 전체 테스트와 Chromium 실제 통과 여부는 확인 전.
- 미검증 영역: 챔피언스 현재 로스터와 후속 자료, 구세대별 최신 유효값, 경험치/성장그룹, 진화 상세 조건, 원본 1,579개 폼의 게임별 정확성. **전수 순회/자동 대조와 원작 전 항목 검증 완료는 다르다.** 사용자 승인 없는 게임 데이터 정정 금지.

## 2026-11-14 원작 데이터 검수 2차 (추가 승인에 따른 진행)

- Serebii 포켓몬 챔피언스 기술도감 종족값 표 `https://www.serebii.net/attackdex-champions/substitute.shtml`을 근거로 8종 기본 폼(이상해꽃/리자몽/거북왕/독침붕/피죤투/아보크/피카츄/라이츄)의 능력치 6종씩 **48필드**를 추가 대조. 현재 저장값과 일치.
- 누적 기록 **66 / 38,534필드**. 미검증 38,468개, 수치 불일치 기록 0건, 검증 기록 구조 오류 0건. 원작 자료에 나타나지 않은 챔피언스 등장 여부는 임의 판정하지 않음.
- Serebii 챔피언스 사용 포켓몬 목록 `https://www.serebii.net/pokemonchampions/pokemon.shtml`을 출현 여부 판단의 참고 자료로 확보. 해당 목록의 **모든 종을 자동 대조 완료한 것은 아님**.
- 참고: 챔피언스 외부 도감 페이지의 기본 경험치 표기가 기존 카탈로그와 다른 경우가 있어 검토 필요(예: 이상해꽃 263 대 기존 236). 챔피언스 게임 내 경험치 획득 규칙이 검증되지 않아 이번에는 불일치 확정으로 기록하거나 수치를 변경하지 않음.
- `game/data/national-catalog.js`, `game/data/species.js` 및 전투/저장은 변경하지 않음. 감사 스크립트 자체를 이용한 검증 기록 검사에서 오류 0건. 최신 GitHub Actions 전체 테스트 통과 여부는 별도 확인 필요.

## 2026-11-14 원작 데이터 검수 1차 진행

- 신규 증거 기록 `data-audit/verification-records.json`: 챔피언스 메가폼 3종(메가스타미, 메가입치트, 메가요가램) 6개 종족값씩 **18개 필드** 원작 참고 문헌 대조 및 기록. 외부 출처는 팬 위키·챔피언스 데이터베이스이며 게임 파일 수치와 일치. 게임 데이터 **수정 없음**.
- 최신 집계: 검증대상 38,534개 중 자료 대조 18개, 미검증 38,516개, 불일치 0, 구조 오류 0. 이는 전수 검증 완료가 아님.
- 9세대 `cresselia`, `zacian`, `zamazenta` 등 일부 필드는 원작 변경 이력을 대조했지만 상위 작품 부재 판정 전이므로 검증 완료 기록에는 포함하지 않음.
- 감사 엔진은 `observedValue`와 실제 스냅샷 값, `expectedValue`와 기록 상태가 맞는지 검사하도록 강화.
- 메가입치트의 레전드 Z-A 공격 147과 챔피언스 공격 105는 작품별 차이로 **챔피언스 105 우선**, 단순 최신 세대 표를 무조건 채택하지 않음.
- 전체 `node --test tests/*.test.cjs` / 실제 브라우저 테스트 / 최신 배포 통과는 별도 확인 필요. 이후 필드 검증 및 오류 보고를 계속할 것.

## 2026-11-14 포켓몬 데이터 검수 구조 확장 (승인 후 반영)

- 검수 **구조만** 확장. 게임 종족값·포켓몬 데이터·기존 저장 형식 및 실제 전투 계산은 수정하지 않음.
- `data-audit/verification-schema.json`: 개별 종족·폼·필드 증거/상태 스키마.
- `data-audit/verification-records.json`: 빈 배열에서 시작하는 **희소 검증 기록**. 없음은 미검증이지 원작 일치가 아님.
- `scripts/audit-pokemon-data.cjs`: 오프라인 구조 검사와 `--write` 보고서 생성. `tests/provenance.test.cjs`와 CI 테스트 워크플로 추가.
- `game/data/provenance.js`: 감사 스키마 및 파일 경로만 추가; 레거시 검증 항목 보존.
- 초기 구조 검사: 종족 1,025종, 능력치 폼 1,351개, 검증 대상 필드 38,534개, 검증된 출처 레코드 0건, 구조 오류 0건. **작품별 데이터 정확성 검수는 아직 시작하지 않음.**
- 원본 폼 1,579개와 진화 원본 행 676개도 독립 필드 검증 구조로 등록됨. 실제 원작 근거 대조는 미착수. `data-audit/README.md` 참조.
- 새 커밋은 테스트·Pages 배포를 기존 2026-11-13 성공으로 간주할 수 없음. CI 실행 결과 별도 확인 필요.

**이 절을 반드시 먼저 읽고 GitHub `main` 현재 HEAD를 확인할 것.** 아래의 상태는 이 문서 하단 과거 이력과 기존 `/docs`의 낡은 구현 현황 설명보다 최신이다. 확정 기획은 사용자의 최신 명시적 결정이 기준이다. 개발 요청 시 승인 범위를 먼저 제시하고 승인을 받은 후에만 **게임 코드**를 변경한다. 개발을 요청하지 않았으면 변경 금지. 세부 기획은 결정이 필요한 질문만 한 번에 하나씩 하며, 당연하거나 이미 답한 질문은 금지.

- 저장소: https://github.com/ball7847/poketree
- 대표 실행: https://ball7847.github.io/poketree/
- 2026-11-13 마지막 **게임 코드** 커밋: `65c6404742647507d13b261fc93166464c8552ca`. 이후 문서만 갱신했더라도 HEAD와 게임 코드 변경 여부를 별도 확인할 것.
- 종족 데이터 B-1: `game/data/national-catalog.js`에 PokéAPI/pokeapi 고정 커밋 `8a92bfa7dab2f12b84b5d151562f9857c133ff30`의 종족 **1,025종(1~1025)**, 능력치 변형 **1,351개**, 원본 폼 항목 **1,579개**. 한국어 종족명·타입·종족값·성비·성장그룹·기본 경험치·폼·일반/숨겨진 특성 식별자·진화 관계/조건 원본 저장. `game/data/species.js`가 기존 6종 데모 레코드를 우선 유지. 다른 1,019종의 지역 출현 가중치는 **0**. 능력/진화 효과·전체 기술/습득표/전국도감 이미지·야생 출현을 임의 구현하지 않는다.
- **출처 정확도**: 핀 고정 PokeAPI 원본 재생성 일치와 구조 검증은 완료. **모든 종의 챔피언스 > 9세대 > 8세대 ... 우선순위별 수치 대조는 미완료**. `game/data/provenance.js`는 신규 종의 개별 필드 `checked:false`; `nationalSnapshot`에 원본 SHA 기록. 값이 없는 일부 폼 기본 경험치는 `null`로 남겨둠. 자료 출처와 공식 게임 버전 검증을 혼동하지 않는다.
- 재생성: `node scripts/generate-national-catalog.cjs --check` (Node 22+, 네트워크 필요). 원본 대조 CI: `.github/workflows/verify-national-source.yml`; 실제 게임은 정적 로컬 데이터만 사용.
- 6개 승인 지역: **바람의평원** (`windy`, Lv.1~6, 노말/비행/벌레, 처음 개방); **미끌바위언덕** (`meadow`, Lv.1~9, 땅/바위/물, 처음 개방); **아삭사과숲** (`apple`, Lv.5~15, 비행/벌레/풀, windy에서 이동 50회); **찌릿돌동굴** (`spark`, Lv.8~13, 땅/바위/전기, meadow에서 이동 80회); **어둑시니숲** (`dusk`, Lv.10~25, 노말/악/고스트, apple에서 이동 150회); **깊은굴** (`deep`, Lv.12~26, 땅/바위/강철, spark의 보스 최초 처치).
- 최초 두 지역만 기존 **시연용 세부지역·출현표**로 탐험 가능. 다른 네 지역은 해금 조건/카드만 구현. 해금되어도 설계 전에는 **'세부지역 준비 중'으로 출발 불가**. 확정 Lv 범위는 현재 조우 적 레벨 자동 적용과 다름(현재 `combat.js`에서 시연 적 레벨 5 생성).
- 이동 횟수는 **각 파티의 탐험 1회** 기준. 이동·걷기·채집/아이템/알 발견 등 비전투 탐험 행동 **각 +1회**. 전투 승리 **전투 종료 때 +1회**, 전투 중 개별 턴 0회. 탐험 시작·정상 귀환·파티 전멸 시 **0회로 초기화**. 조건 만족 순간 영구 개방, 해금 상태는 브라우저에 저장. 서로 다른 지역의 탐험은 독립.
- **파티 전멸 = 탐험 종료**, 이동 횟수 0, 각 기절자 경험치 소멸/개별 보관함 절반 손실 유지, 남은 전리품 정산 및 포켓몬 비파견 복귀. **전멸 뒤 HP 회복 및 자동 재탐험**이라는 옛 문서는 폐기. `G.regions.bossDefeated("spark")`는 이후 승인된 보스 승리 처리에 사용할 훅일 뿐 보스 자체는 미구현이며 일반 전투 승리로 발동하면 안 됨.
- 저장 키: `poketree-save-v1` 그대로. 기존 포켓몬·아이템·제작·영구 지역 해금 유지. 실시간 탐험과 파티 이동 횟수는 영구 저장하지 않아 로드 시 초기화. 이전 저장 형식 호환.
- 구현된 기존 시스템: 포켓몬 능력치(종족값/IV/EV/성격), 레벨/경험치, 기본공격과 일부 원작 기술·PP, 자동 전투/타겟팅 포인트, 상태이상, 도구 2칸, 창고/제작소 모달, 지역 6개 표시. **모든 특성/기술/진화가 구현된 것은 아님.** 오래된 '레벨 미구현', '피해량 모두 고정 시연' 문구는 폐기.
- 검증: [전체 엔진·Chromium](https://github.com/ball7847/poketree/actions/runs/43396278211), [원본 생성 일치](https://github.com/ball7847/poketree/actions/runs/43396278149), [GitHub Pages 최종 배포](https://github.com/ball7847/poketree/actions/runs/43396278218) 모두 해당 코드 커밋에 대해 성공 확인. 신규 수정 때는 **별도 재검증** 필수.

## 현재 미구현 및 후속 후보 (아직 승인되지 않은 개발 착수 금지)
1. 전국도감 1,025종의 **챔피언스 우선 필드별 실제 작품 검증**, 특수 폼 결측값 검토.
2. 전 종의 기술/레벨업 습득표/TM 호환성, 미지원 기술 효과 및 특성 전투 효과, 진화 조건의 실제 실행.
3. 지역별 세부지역·이동 경로·행동 확률·출현 종족/레벨 확률·전리품 및 보스 설계. 기존 2개 지역도 세부 콘텐츠는 데모.
4. 알 부화·포켓몬 획득·이미지 매핑과 기타 생활/경제. 승인되지 않은 수치·기능·보상을 임의로 넣지 말 것.

## 다음 개발의 검증 명령
```sh
bash scripts/prepare-pages.sh
node --test tests/*.test.cjs
# CI Chrome 및 playwright-core 설치 환경에서
node tests/browser-smoke.cjs
# 전국도감 원본 대조 (네트워크 필요)
node scripts/generate-national-catalog.cjs --check
```
- 관련 파일: `game/data/national-catalog.js`, `game/data/species.js`, `game/data/provenance.js`, `game/data.js`, `game/engine/pokemon.js`, `game/engine/regions.js`, `game/engine/exploration.js`, `game/engine/combat.js`, `game/engine/save.js`.
- CI: `.github/workflows/test.yml`, `.github/workflows/verify-national-source.yml`, `.github/workflows/deploy-pages.yml`. 테스트/배포 실패 시 성공을 주장하지 말고 로그 확인 및 수정.

---

## 과거 작업 이력 (최신 규칙과 충돌하는 설명은 위 내용을 우선)


## 2026-11-13 기술 시스템 초기 실제 전투 적용
- `game/data/moves.js`: 원작 기준 기술의 타입·위력·명중률·행동 우선도와 지원되는 효과만 등록.
- `game/engine/targeting.js`: TP 계산 및 재선정. `game/engine/battle-status.js`: 상태/랭크/필드 조건 상태. `game/engine/move-effects.js`: 액티브 기술 효과.
- `game/engine/combat.js`: 라운드 시작 **기술만 예약(대상 ID 없음)** → 행동 우선도 정렬 → 개인 턴 PP/순서 확인 → 개인 턴 현시점 TP 대상 선정 → 행동 실행.
- `game/engine/exploration.js`: 비전투 탐험 턴마다 랭크·날씨·필드 남은 턴 감소.
- 시연용 포켓몬 3마리에 2개씩 **테스트용 원작 기술 장착**; 정식 습득/교체/해금 UI는 아직 없음.
- 원작의 모든 기술 효과가 구현된 것은 아니며, 특히 방어·설치·일격필살·특성·도구 효과는 미확정/미지원. 검증된 기술 이외를 임의 생성하지 않는다.

- 포켓몬 챔피언스 상태이상 수치 우선 반영(마비 행동불가 12.5%, 얼음 해제 25% 및 3번째 차례 확정, 잠듦 첫 차례 불가·둘째 1/3 확률 해제·셋째 확정). 확인: https://www.pokemon-zone.com/champions/status/
- 혼란은 2~5회 및 약 1/3 자해, 자해 시 자기 물리공격/방어 기반 위력 40 무타입 공격 계산으로 처리. https://bulbapedia.bulbagarden.net/wiki/Confusion_(status_condition)

- 상태이상 지속 피해와 날씨·필드 남은 시간은 전투 시 라운드 종료에 일괄 처리. 비전투에서는 기존 탐험 턴마다 남은 시간 감소.
- 검증: https://www.pokemon-zone.com/champions/status/ ; https://www.pokemon-zone.com/champions/battle-effects/

- PP 사유 재정렬 시 스피드는 **라운드 시작 스냅샷**을 적용한다. 스피드 상승·감소는 다음 라운드부터 반영.
- `accuracyMode:"per-hit"` 기술 데이터는 타격마다 명중 판정 후 빗나가면 중단한다. 기본 연속기술은 최초 1회 판정.
- 땅 타입에는 전기자석파 무효를 별도 적용하고, 전기/그래스/사이코 필드의 화력 보정은 지면에 있는 사용자에게만 적용(부유 특성 등 미구현은 별도).


## 2026-11-13 대상 선정 시점 개편(B안, 확정)
- `game/engine/targeting.js`는 `selectMove(exp,u,ids)`와 `selectTarget(exp,u,plan)`으로 분리됨. 예약 plan에는 `targetId`가 없으며 `selectTarget`만 현재 유효한 대상 ID를 생성한다.
- 라운드 시작에 기술별 최고 TP를 기준으로 기술을 선택하지만, 최초 대상은 예약하지 않는다.
- 개인 턴 시작 시 PP와 행동 순서를 확인한 후, 실제 행동하는 시점의 HP/상성/유효 대상을 기준으로 대상 TP를 다시 계산한다.
- PP가 100 이상이 되어 기술을 새로 선택해도 해당 라운드 행동 우선도는 소급 적용하지 않는다.
- 과거 `select`, `retarget` 함수는 기존 호출부 호환용 별칭이며, `retarget`도 예약 대상 유지 없이 현시점 TP로 새 대상 선택.
- 광역 기술은 전체 유효 대상에 적용하며 TP는 가장 높은 개별 대상 점수에 따른다.


## 2026-11-13 전투 안정화 패치
- `combat.js`의 `beginRound`와 `startCombat`에서 생존 포켓몬의 `_faintedHandled`를 재설정함. 기절-회복-재기절에 대한 페널티 누락 방지.
- PP 재정렬의 미행동 목록은 `.filter(alive)`로 기절자를 제외하고 정렬함. 기절자에 대한 공통 타이머 낭비 방지.
- `tests/engine.test.cjs`에 부활 후 재기절 상태 표식, 기절자 재정렬, 라운드 내 중복 행동 방지 검증 추가.


## 기술 효과 회귀 검수 (2026-11-13)
- `move-effects.js`: 반동 공격은 반드시 단일 적 대상(광역 데이터 입력 시 안전하게 오류). PP 100 미만/유효 대상 없음 직접 실행 차단.
- 회복 최대HP 제한·PP 소모, 연속타 HP0 후 타격 지속·단일 기절 처리, 반동 자해 기절 선처리, 자폭 빗나감에도 자해, 무효 상성 흡수 HP0을 추가 자동 테스트.
- 부활 기술의 회복 수치/비율은 미정이므로 이번 변경에서 신규 기술을 만들어 넣지 않음.


## 2026-11-13 상태이상 정확도 보정
- `battle-status.js`: 혼란 횟수 1~4(마지막 행동 시도 자해 판정 포함). `thawFromFire` 추가. `endBattle`은 맹독 카운터만 초기화하며 주요 상태이상·혼란을 유지.
- `move-effects.js`: 명중한 피해 불꽃 기술이 얼음 상태를 해제.
- 회귀 테스트: 혼란 마지막 턴, 얼음 해제, 불꽃 명중 해제, 맹독 전투 간 횟수 초기화, 타입 면역/상태 중복.
- 근거: https://www.pokemon-zone.com/champions/status/ ; https://www.serebii.net/pokemonchampions/statusconditions.shtml


## 2026-11-13 환경 효과 안정화
- `battle-status.js`의 `grounded`, `fieldEndRound`로 지면 판정 및 모래바람/그래스필드 종료 효과 공통 처리. 지면 판정은 **비행 타입만** 우선 반영(특성·도구 미구현).
- `damage.js`는 설경 얼음타입 물리방어 +50%, 모래바람 바위타입 특수방어 +50%, 미스트필드 지면 대상 드래곤 피해 반감 추가.
- `move-effects.js`는 지면 대상 사이코필드 단일 우선도 공격 차단, 수면·상태·혼란 방지 적용.
- `combat.js` 라운드 종료에서 날씨·필드 잔여시간 감소 전 모래바람 피해/그래스필드 회복 수행, 기절은 기존 경험치 지급 흐름으로 전달.
- 근거: https://www.pokemon-zone.com/champions/terrain/ , https://bulbapedia.bulbagarden.net/wiki/Weather


## 2026-11-13 기술 TP 비례 확률 선택 확정
- 라운드 시작 `selectMove`: 기술별 유효 대상 최고 TP를 계산, `max(0, TP)`를 확률 가중치로 사용한다. 양수 가중치 합계가 0이면 원래 TP 최고 기술을 선택하고 동점 시 균등 선택.
- 개인 턴 `selectTarget`: 기존 최고 TP 대상 선택 및 동률 무작위 방식 유지. PP 충전/소모, 우선도, 행동 순서 로직 변경 없음.
- `chooseMove(choices,roll)`를 순수 확률 선택 검증 함수로 분리, `selectMove` 네 번째 파라미터로 테스트 RNG 주입 가능.


## 2026-11-13: Approved first-stage technique/TM implementation
- Data: `game/data/techniques.js` **DEMO ONLY** learnsets, compatibility, recipes, material drops. Actual 1000+ species/recipes/drop rates are not established.
- Model: `game/engine/techniques.js` per-individual permanent learn list, 0–2 manual equipment; level-up and acquisition learning; evolution API with no unapproved evolution trigger; reusable TM unlocks; discovered-material codex and three mutually exclusive crafting states. Owned TM always unavailable.
- Technical machine use is idle-only, equipment change is forbidden in combat/recovery; expedition exploration permits changes without resetting PP. Item tool equip/edit in expedition remains unimplemented (no item-equipment UI/model yet).
- UI: Pokémon detail equipment list and TM/crafting dialog, `game/ui/techniques.js`.
- Loot: existing *demo find* events now offer demo materials/TMs, credited upon expedition recall; existing combat loot remains demo placeholders. Never treat these as finalized rewards.
- Save: `game/engine/save.js` stores validated player progression to browser localStorage, key `poketree-save-v1`. Preexisting prototype had no persistence. Active battles/loot/HP are not persisted; refresh resumes idle. Incompatible saves ignored.
- Tests: `tests/techniques.test.cjs`; CI must pass before marking deploy successful.


## 2026-11-13: Typeless basic attack
- Basic attack always emits type `???`, ignores type matchups and STAB (both fixed at 1x); base power 10, physical/special category choice, PP-on-damage and random target unchanged. Move (active skill) damage still uses standard type matchup and STAB. Previous two-type basic attack rotation is deprecated; legacy `normalAttackCount` is retained only for compatibility with the existing runtime.


## 2026-11-13 approved tools v1
- Two manual equipment slots per Pokémon; duplicate item types forbidden on one Pokémon, individual inventory shared across roster; expedition equipment editing forbidden. Replacing an item releases stock immediately.
- Tool stat percentage bonuses are added per stat, applied/floored before battle ranks; changes recalculate max HP keeping damage and HP=0 remains fainted. Special PP/damage effect data can be added later; no unconfirmed final rules invented.
- `game/data/tools.js` contains **DEMO ONLY** 3 tool effects, recipes, time values, and demonstration drops. No official item balance or rates.
- Workshop: sequential queue initial 3 slots, reservations consume ingredients immediately; queued/running cancellation fully refunds; completed jobs occupy slots until individually or collectively claimed, later jobs auto-run. Wall-clock progress including offline time saved under existing `poketree-save-v1` without invalidating older saves. Upgrade price/max undefined; no free upgrade UI.
- UI: Pokémon info equipment selectors, Pokémon tab workshop, per-slot progress, cancel confirmation, recipe status filters, inventory counts.
- Test suite `tests/tools.test.cjs`. All running game data remains explicitly prototype-only.


## 2026-11-13 Warehouse v1 (user-approved)
- New bottom-navigation **창고** tab, 4-column icon-only style with name and count, pinned filters 전체/재료/도구/기술머신, internal list scrolling, no slot cap. Selecting an entry opens a **small central dialog**, close returns to warehouse.
- `game/engine/warehouse.js` is a **read-only aggregation** of current `state.materials`, `state.toolInventory`, `state.technicalMachines`. Do not store independent warehouse stock. Zero-count items absent; equipped tool count is included in total and split in detail; TMs are permanent unlocks and show 해금 instead of count.
- Expedition bag loot appears only after recall, materials decrease on crafting reservation, tools increase on crafting claim. Existing save (`poketree-save-v1`) persists underlying inventories unchanged.
- `game/ui/warehouse.js` contains a standalone per-item icon mapping layer. It has fallback symbols while approved original image files are unavailable; no third-party artwork is fetched or made canonical. Exact text is inserted using textContent. No sale/delete/transfer/search/upgrades.
- Validation: `tests/warehouse.test.cjs` covers inventory filtering and stock equality, expedition recall, crafting changes, saves, and static UI wiring. Full browser interaction may need separate manual verification.


## 2026-11-13 village-modal warehouse / equipment / workshop v2 (approved)
- Bottom tabs restored to 4: 마을/포켓몬/탐험/기록. Warehouse and item workshop are two central **village facility buttons**, each opens its own modal; warehouse is not a tab. Hide the old capacity label.
- Warehouse category filters: 전체/재료/도구/소모품/기술머신. Consumables category is currently empty, pending approved item data. Asc/desc sorting is by Korean item names; stock quantity is drawn as a badge *over the icon*. Four-column grid and small central item-detail modal stay.
- Pokémon item slots launch the **same warehouse modal** in equipment mode: category fixed to 도구, all other category filters disabled; clicking tool opens its detail modal with 장착 button. Existing item engine validates inventory, no duplicates, and no expedition changes. Manual unequip remains available from Pokémon detail. Success closes both warehouse dialogs and retains the Pokémon dialog.
- Workshop now only opens from village button, original three-slot crafting engine/queue/cancel/refund/claim saved data unchanged. TM crafting remains at its existing button in Pokémon tab.
- No changes to game save schema or inventories; text-based fallback icons until verified item images are provided.


## 2026-11-13 integrated audit follow-up
- UI focus fallback on nested modal close with stale removed trigger; successful equipment changes refocus the rebuilt Pokémon equipment-slot control.
- Workshop requested batch quantity input normalizes finite values to an integer via floor and clamps to currently craftable maximum.
- Added regression checks for navigation wiring plus combined material reservation/cancel/claim/equip/save round trip. CI covers engine and static UI checks; true human browser testing is not implied.


## 2026-11-13 actual Chromium interaction verification
- CI test workflow now executes `tests/browser-smoke.cjs` via Playwright-core and installed Chrome/Chromium after building `_site`.
- Browser clicks verify village warehouse modal, filters, empty consumable, sorting, item details; Pokémon equipment modal with locked tool category, detail/equip and return; workshop queue/cancel and material refund. Errors from page script exceptions fail smoke.
- No player saves touched: smoke runs on ephemeral GitHub Actions checkout and separate HTTP server.


## 2026-11-13 Six approved regions and permanent unlock gates
- Six named region cards registered; initial windy/meadow playable with existing demo encounters only. Four later regions have no invented locations/species, cannot depart while undisigned. Unlock status is permanent but does not imply content is implemented.
- Internal timer ticks `actions` remain separate from expedition-party `steps`, which count noncombat actions +1 and victory +1, not individual combat turns. Counter reset on start, retreat, full faint. Region unlock occurs immediately and saves under existing save v1 using optional `unlockedRegions` field; legacy save remains accepted.
- `G.regions.bossDefeated("spark")` hook is reserved for future actual boss victory; currently no approved boss encounter exists. Never call it from ordinary combat.
- Full-party wipe now ends expedition and settles remaining bags using existing recall, preserving already-applied per-Pokémon faint loot/XP penalties. Browser smoke asserts six region cards and two initially playable areas.

- Save restore now explicitly clears transient active expeditions and party steps, because the saved-game snapshot persists permanent progression but not live expedition sessions. Ensures old/new saves cannot retain stale object references on in-process restore.


## 2026-11-13 전국도감 B-1 데이터
- PokeAPI/pokeapi CSV rev `8a92bfa7dab2f12b84b5d151562f9857c133ff30` 기반 `game/data/national-catalog.js` 정적 로딩. 1,025종, 배틀형 개체 변형 1,351개, 폼 원본 1,579항목과 특성 및 진화 원본 조건. **Champions 최신값 검증을 완료한 데이터가 아니며**, 별도 source/verifiedAgainstChampions=false 표시.
- 기존 6종의 기본폼/종족값은 데모 레코드 우선 유지. 신규 1,019종의 탐험 출현 가중치는 0; 기술 습득·특성 효과·진화 자동 처리·보상 확장 금지.
- `game/data/national-catalog.js` 는 로컬 정적 파일이므로 런타임 API 의존 없음.

- National species provenance records default to `source:null,checked:false` for every existing field until Champions/version-order validation; the original six have their previous exact field provenance overlaid. `nationalSnapshot` separately records the source CSV commit.

- Rebuild/check pinned source: `node scripts/generate-national-catalog.cjs` or `node scripts/generate-national-catalog.cjs --check` (Node 22+, network required only for regeneration). Dedicated GitHub workflow `.github/workflows/verify-national-source.yml` runs pinned-source comparison on catalog changes or manually.
