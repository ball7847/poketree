# PokeTree 개발 및 회귀 테스트

## 환경과 명령

- Node.js 기준 버전은 [.nvmrc](../.nvmrc), 개발 의존성은 [package-lock.json](../package-lock.json)에 고정한다.
- 전체 검증에는 npm, Bash, Git, tar, curl, Chrome 또는 Chromium이 필요하다. Chrome 실행 파일은 PATH에서 찾거나 `POKETREE_CHROMIUM_PATH`로 지정한다. 브라우저 버전은 환경별로 달라질 수 있다.
- Linux와 GitHub Actions를 기준으로 검증한다. Windows에서는 WSL 또는 Bash·tar·curl이 제공되는 환경에서 같은 npm 명령을 사용할 수 있다. Windows 네이티브 환경은 검증하지 않았다.

| 명령 | 실행 결과 |
|---|---|
| `npm ci` | 잠금 파일에 맞춰 개발 의존성 설치 |
| `npm run env` | Node·npm·Playwright·브라우저 버전과 브라우저 경로 출력 |
| `npm run dev` | 원본 파일을 제공하는 루프백 HTTP 서버 |
| `npm run build` | GitHub Pages 정적 아티팩트인 `_site` 생성 |
| `npm run preview` | 이미 생성한 `_site`의 로컬 미리보기 |
| `npm test` | Pages 빌드 후 전체 Node 자동 테스트 |
| `npm run test:node` | 이미 빌드한 아티팩트로 전체 Node 자동 테스트 |
| `npm run test:browser` | 빌드 후 Chromium 스모크·회귀 실행. 이전 빌드는 수동 지정 시에만 포함 |
| `npm run test:compat` | 빌드 후 실제 이전 버전을 준비해 전체 Chromium 회귀 및 저장 호환성 검증 |
| `npm run verify` | 한 번 빌드한 뒤 읽기 전용 감사·콘텐츠 계약·전체 Node 테스트·Chromium 및 이전 빌드 검증 |
| `npm run check:content` | 실제 게임 로드 순서로 승인 데이터 계약과 교차 참조 검사 |
| `npm run audit` | 기존 원본과 증거 기록을 읽어 감사 결과 출력 |
| `npm run audit:write` | 추적 파일 `data-audit/verification-report.json`을 갱신하는 명시 명령 |

서버 주소는 개발 모드 `http://127.0.0.1:3000/game/`, Pages 미리보기 `http://127.0.0.1:4173/game/`다. 포트 변경 예시는 `npm run dev -- --port 3001`이다. 개발 서버는 소스 변경을 다음 요청에 반영한다. Pages 미리보기는 재빌드 후 파일이 갱신된다.

## 이전 빌드 저장 호환성

`npm run test:compat`와 `npm run verify`는 고정 커밋 `96ca271d63e6d8dac6a4f0607ab85a20f6fd21f1`의 게임 파일을 임시 디렉터리에 추출한다. Git 객체가 없으면 origin에서 해당 커밋을 가져온다. 신규·이전 버전을 같은 로컬 출처에서 실행해 기존 v1/v2/v3의 1회 초기화, 이전 탭 쓰기의 격리, 스타팅 선택 후 v4 진행 데이터 보존을 확인한다. v4에서는 구버전 진행 데이터·원문을 재이관하지 않는다. 준비나 검증에 실패하면 명령도 실패한다.

실제 v4 이전 릴리스를 지정하면 기존 스타팅·재료와 IndexedDB 레코드 전체가 첫 로드에서 유지되고 다음 저장이 복원되는지 검증한다. 직접 준비한 디렉터리는 Bash에서 `POKETREE_PREVIOUS_BUILD=/absolute/path/to/build npm run test:compat`로 지정한다. 디렉터리에는 `game/index.html`이 있어야 한다. 자동 생성 임시 자료는 검사 후 정리하며, 제공한 디렉터리는 보존한다. 일반 브라우저 검사에서 이전 빌드를 지정하지 않으면 호환성 부분은 실행되지 않는다. 이전 빌드가 localStorage 본문을 사용하는 경우 본문 보존을 검사하고, IndexedDB 권위 저장을 사용하는 v3인 경우 동일 리비전에서 시작한 구버전 탭이 v4를 덮어쓰지 못하는지 검사한다.

## CI 및 배포

- [Pages 워크플로](../.github/workflows/deploy-pages.yml)가 [공통 검증 워크플로](../.github/workflows/test.yml)를 호출한다. 코드·데이터·도구 변경은 전체 검증을 실행한다. 문서만 변경한 경우 엔진·Pages 경로·공개 검사 스크립트 회귀를 실행한다.
- 코드를 검증하는 CI는 lockfile 키로 npm 다운로드 캐시를 재사용한다. `main` 배포는 검증한 아티팩트 한 개를 올리고 공개 URL 8개의 HTTP 200과 배포 SHA를 확인한다. PR에서는 Pages 게시를 실행하지 않는다.
- 감사 결과는 현재 증거 기록의 정합성을 뜻한다. 모든 종의 원작 대조 완료를 의미하지 않는다. [개발 규칙](../AGENTS.md) · [최신 인수인계](../dev-guide/handoff.md)
