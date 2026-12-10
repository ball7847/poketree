# 실행 경로와 변경 지점

현재 승인 규칙은 [기획 요약](design-summary.md), 출시 상태와 다음 과제는 [인수인계](handoff.md), 재현 명령은 [테스트 안내](../tests/README.md)를 따른다. 구현 계획과 과거 인수인계는 당시의 기록이다.

## 시작과 상태

`game/index.html`의 defer 순서대로 생성 데이터, 승인 오버레이, 엔진, UI가 로드된다. `game/engine/core.js`가 카탈로그·지역을 검증하고 `PokeTree.state`와 변경 이벤트를 제공한다. `game/game.js`는 저장 준비와 스타팅 확정 이후 탐험 100ms 및 제작 1초 타이머를 시작한다. UI는 엔진 명령을 호출하고 상태 변경 이벤트를 구독한다. 같은 배치 안의 동일 이벤트는 합치며 구독자 오류를 기록하고 다음 구독자로 진행한다.

| 변경 | 입력과 진입점 | 함께 확인할 코드 |
|---|---|---|
| 포켓몬·폼 | `game/data/species.js`의 승인 오버레이와 `POKE_FAMILIES` | `game/data/techniques.js`, `engine/progression.js`, `engine/pokemon.js` |
| 기술 | `game/data/moves.js` 등록 쌍, `game/data/techniques.js` 배정 | `engine/move-tags.js`, 해당 효과의 기존 엔진 함수 |
| 특성 | `game/data/species.js`의 `POKE_ABILITIES`, 폼의 슬롯 | 피해는 `engine/damage.js`, 명중·상태는 `engine/battle-status.js`, 필드·속도·잔여 효과는 `engine/combat.js`, 유도는 `engine/targeting.js` |
| 지역 | `game/data.js`의 지역·장소·출현표 | `engine/core.js`의 검증, `engine/regions.js` 해금, `engine/exploration.js` 시간 처리 |
| 제작·보관 | `game/data/tools.js`, `engine/tools.js`, `engine/warehouse.js` | `ui/tools.js`, `ui/warehouse.js`, 저장 왕복 |
| 저장·스타팅 | `engine/save.js`, `engine/starter.js`, `ui/starter.js` | `tests/browser-save.cjs`, 중단·동시 탭·이전 빌드 |

## 전투 변경 지침

`combat.js`는 출현, 라운드 계획, 행동 순서, 기절 및 종료를 담당한다. 속공은 첫 라운드에만 선택한다. 일반 PP 획득은 기본공격 경로에 있고, 강공의 기본 비용은 100이다. 유턴의 기본공격 강화·종료 조건, 이미 지불한 충전 비용과 취소 처리는 기존 분기를 따른다. `targeting.js`는 개인 턴의 대상을 선택하고, `move-effects.js`는 차단·명중·타격별 부가효과·정상 발동 후 진영 효과를 처리한다. `damage.js`에는 피해 및 반올림, `battle-status.js`에는 상태이상·랭크가 있다.

신규 기술은 태그·기술 분류와 기존 효과를 연결한다. 타격별 명중·급소·상태이상·특성에서 난수를 뽑는 위치, 광역 대상별 처리, 피뢰침의 무효와 유도, 반동·자진 기절과 경험치 순서를 실제 전투 테스트로 확인한다. 마지막 적 행동 종료와 지속 효과의 순서는 별도 승인 전까지 현행을 유지한다.

## 저장 및 수치 경계

IndexedDB v4의 저장 키·형식·리비전·동시 탭 보호를 유지한다. 정상 v4 진행의 재접속, v4 이전의 승인된 1회 초기화, 원정 전투의 일시 상태 미복원, 제작 시간 복원은 각각 별도 회귀다. 현재 전투·시간·재료 수치는 안전 정수 경계를 적용하는 Number이며, 고정 피해 공식의 일부는 내부 BigInt 중간 계산을 쓴다. 1e308 초과 자원은 구현 범위 밖이며, 도입하려면 전투 공식과 분리된 표현 및 저장 왕복 설계가 필요하다.
