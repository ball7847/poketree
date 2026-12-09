# PokeTree 개발 및 회귀 테스트 실행 안내

기준 환경: Node.js 22, playwright-core 1.58.2, Bash 및 PATH에 등록된 Chrome/Chromium. 마지막 안정화 로컬 보고는 Node 테스트 173/173 통과다. 숫자는 이후 변경될 수 있다.

## 로컬 실행 및 검증

저장소 루트에서 실행한다. Bash 명령은 Linux/WSL/Git Bash 등 호환 환경을 사용한다.

```bash
node --version
git status --short
bash scripts/prepare-pages.sh
node --test tests/*.test.cjs
npm install --no-save --no-package-lock playwright-core@1.58.2
node tests/browser-smoke.cjs
```

- prepare-pages.sh는 _site를 다시 생성한다. Node 테스트 중 Pages 관련 검사는 이 빌드 결과를 사용한다.
- 브라우저 테스트는 _site를 로컬 HTTP 서버로 제공하고 실제 Chromium 조작을 수행한다. Chrome/Chromium 실행 파일을 PATH에서 찾을 수 있어야 한다.
- 개발 중 빠른 확인: 예를 들어 node --test tests/engine.test.cjs 또는 node --test tests/tools.test.cjs. 전체 회귀 대신 사용할 수는 없다.
- 개발용 화면을 별도 HTTP 서버로 실행할 수 있다. Python 3이 설치되어 있다면 빌드 후 python -m http.server 8000 --bind 127.0.0.1 --directory _site 를 실행하고 http://127.0.0.1:8000/game/ 에 접속한다. file://는 저장소 동작이 브라우저마다 달라 권장하지 않는다.

## 실제 이전 빌드 호환성

이전 저장 방식과의 동시 실행 검증은 선택적 환경 변수를 사용한다. 검증할 구버전을 별도 디렉터리에 준비하고 그 디렉터리에 game/index.html이 있는지 확인한다.

```bash
POKETREE_PREVIOUS_BUILD=/absolute/path/to/previous-build node tests/browser-smoke.cjs
```

환경 변수가 없으면 실제 이전 빌드 동시 실행 검사는 생략된다. 일반 Chromium 통과와 구버전 호환성 통과를 구분한다.

## 데이터 감사 및 CI
- node scripts/audit-pokemon-data.cjs --write 는 data-audit/verification-report.json을 갱신할 수 있다. 실행 후 git diff로 변경을 확인한다. 원본 자료 대조가 완료되었다는 의미는 아니다.
- .github/workflows/test.yml: 전체 Node 및 Chromium 검증.
- .github/workflows/deploy-pages.yml: 검증한 Pages 아티팩트 단일 배포, 공개 URL과 배포 SHA 검증. PR에서는 정식 배포하지 않는다.
- 실제 배포 검증은 Actions의 Verify public URLs and deployed revision 결과를 확인한다.
- 테스트는 저장 이전·다중 탭·트랜잭션 실패·제작·전투·탐험·데이터 및 배포 경로를 포함한다. 미구현 콘텐츠, Safari/Firefox 및 모바일 실기기, 강제 종료 시 미완료 저장은 보장하지 않는다.

## 작업 마무리
git status 및 diff를 확인하여 _site, node_modules 등 로컬 생성물이나 승인하지 않은 데이터 변경을 커밋하지 않는다. 검증하지 않은 환경과 스킵된 테스트를 보고한다. 최신 규칙은 ../AGENTS.md 및 ../dev-guide/handoff.md를 참조한다.
