# Agent Challenge 2026 Leaderboard

Vue 3와 정적 JSON으로 운영하는 공개 해커톤 리더보드입니다. 별도의 API 서버, 데이터베이스, 로그인 없이 GitHub Pages에 배포할 수 있으며, 운영자는 엑셀로 결과를 작성하고 변환한 JSON을 GitHub에 반영할 수 있습니다.

## 주요 기능

- 전체 참가 팀, 완료 결과, 시나리오와 태스크 현황 요약
- 시나리오-태스크별 리더보드와 동적 지표 컬럼
- 팀별 최고 완료 점수 기준 순위 및 동점 경쟁 순위
- 팀별 응시 현황과 회차별 상세 측정 결과
- 시나리오·태스크 검색 및 GitHub Release ZIP 다운로드
- `active`/`coming-soon` 상태에 따른 공개 범위 제어
- JSON 구조, 날짜, 참조 무결성 검증과 잘못된 행 제외 경고
- 운영 엑셀 검증, 리더보드·응시상세 미리보기, `results.json` 다운로드
- GitHub Actions를 통한 GitHub Pages 자동 배포

## 화면 구성

| 경로                                 | 설명                                    |
| ------------------------------------ | --------------------------------------- |
| `/#/overview`                        | 참가 현황과 시나리오별 태스크 요약      |
| `/#/leaderboard/:scenarioId/:taskId` | 태스크별 공식 순위와 세부 지표          |
| `/#/attempts/:scenarioId/:taskId`    | 팀별 대표 회차와 전체 회차 상세         |
| `/#/data`                            | 공개 태스크 검색 및 자료 다운로드       |
| `/#/submit`                          | 운영 엑셀 검증, 미리보기, JSON 다운로드 |

GitHub Pages에서 직접 접속하거나 새로고침해도 404가 발생하지 않도록 해시 라우팅을 사용합니다.

## 기술 스택

- Vue 3, TypeScript, Vite
- Pinia, Vue Router
- Tailwind CSS 4, Pretendard
- GitHub Pages, GitHub Actions, GitHub Releases

## 프로젝트 구조

```text
.
├─ .github/workflows/deploy-pages.yml  # Pages 빌드·배포
├─ frontend/
│  ├─ public/data/                     # 운영 데이터(JSON)
│  │  ├─ tasks.json                    # 시나리오·태스크 설정
│  │  └─ results.json                  # 배포 시 Release에서 생성 (로컬에서는 선택 사항)
│  ├─ scripts/                        # 결과 다운로드·검증 및 테스트
│  └─ src/
│     ├─ components/                   # 레이아웃·리더보드·공통 UI
│     ├─ router/                       # 해시 라우팅
│     ├─ stores/challenge.ts           # 로딩·검증·순위 계산
│     ├─ types/challenge.ts            # 데이터 타입
│     └─ views/                        # 공개 화면
└─ LICENSE
```

## 로컬 실행

Node.js 22 LTS를 권장합니다.

```bash
cd frontend
npm ci
npm run dev
```

개발 서버는 기본적으로 `http://localhost:4173`에서 실행됩니다.

```bash
npm run typecheck     # TypeScript/Vue 타입 검사
npm run build         # 타입 검사 후 프로덕션 빌드
npm run preview       # dist 로컬 미리보기
npm run format        # Prettier 적용
npm run format:check
```

### 환경 변수

| 변수                             | 용도                               | 예시               |
| -------------------------------- | ---------------------------------- | ------------------ |
| `VITE_BASE_PATH`                 | 사이트가 배포될 Pages 하위 경로    | `/LeaderBoard/`    |
| `VITE_GITHUB_RELEASE_REPOSITORY` | 자료를 배포하는 `owner/repository` | `acme/LeaderBoard` |
| `VITE_GITHUB_RELEASE_TAG`        | 고정 릴리즈 태그 또는 최신 릴리즈  | `v1.0.0`, `latest` |

`VITE_BASE_PATH`는 `/`로 시작하고 끝나야 합니다. 사용자·조직 루트 Pages는 `/`, 프로젝트 Pages는 `/<repository-name>/`을 사용합니다.

PowerShell에서 Pages 경로와 Release 연동을 포함해 빌드하려면 다음과 같이 설정합니다.

```powershell
$env:VITE_BASE_PATH='/LeaderBoard/'
$env:VITE_GITHUB_RELEASE_REPOSITORY='owner/LeaderBoard'
$env:VITE_GITHUB_RELEASE_TAG='latest'
npm run build
Remove-Item Env:VITE_BASE_PATH
Remove-Item Env:VITE_GITHUB_RELEASE_REPOSITORY
Remove-Item Env:VITE_GITHUB_RELEASE_TAG
```

Release 관련 변수가 없으면 Data 화면의 릴리즈 바로가기와 ZIP 다운로드 기능은 표시되지 않습니다.

## 운영 데이터 관리

### 엑셀로 결과 업데이트

1. `리더보드_응시상세_입력양식_v2.xlsx`의 `팀목록`, `리더보드`, `응시상세` 시트를 작성합니다. 결과는 파일에 입력한 전체 목록으로 교체되므로 계속 공개할 이전 결과도 포함합니다.
2. 사이트의 **엑셀 업로드**에서 파일을 선택합니다. 검증 오류는 시트, 행, 항목별로 표시됩니다. 두 미리보기 화면에서 결과를 확인합니다.
3. **results.json 다운로드**를 누릅니다.
4. 저장소의 **Releases**에서 태그가 정확히 **`results`**인 Release 하나를 만듭니다. 제목은 자유이며, **This is a pre-release**는 선택하지 않고 정식으로 게시합니다. 파일 없이 미리 만들어 놓아도 됩니다.
5. 이후에는 같은 Release를 **Edit**해서 기존 첨부 파일을 삭제하고 새 **`results.json`**을 업로드한 뒤 **Update release**로 저장합니다. 매번 새 Release나 태그를 만들 필요가 없습니다. 파일 교체를 위해 immutable releases(게시 후 파일 변경 금지)는 사용하지 않습니다.
6. **Actions → Deploy GitHub Pages**의 성공 여부를 확인합니다. 성공하면 사이트를 새로고침합니다. PR, 머지, 별도 토큰 또는 결과용 환경 변수 등록은 필요하지 않습니다. Release 게시에는 저장소 Write 이상 권한이 필요합니다.

태그가 정확히 `results`인 정식 Release의 첨부 파일만 사용합니다. 다른 태그, 초안, 사전 릴리스, GitHub의 Latest 표시는 결과 선택에 영향을 주지 않습니다. 코드 push나 수동 배포도 같은 Release의 현재 파일을 다시 받아 검증합니다. 저장소에 남은 예전 `results.json`은 사용하지 않습니다.

첨부 파일 교체 자체에는 Actions 이벤트가 보장되지 않으므로 **5분 간격의 정기 확인**을 사용합니다. 공개 사이트의 결과와 내용이 다르거나 소스 커밋이 바뀌었을 때만 빌드·배포하며, 변경이 없으면 생략합니다. Release 게시·편집 이벤트와 코드 push, **Run workflow**도 지원합니다. GitHub 정기 실행은 혼잡 시 지연·누락될 수 있어 5분 내 배포를 보장하지 않습니다. 공개 저장소는 60일간 저장소 활동이 없으면 정기 실행이 비활성화될 수 있으므로 Actions에서 다시 활성화하세요. 즉시 반영이 필요하면 **Run workflow → main**으로 실행합니다. 관련 동작은 [GitHub Actions 이벤트 문서](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)를 참고하세요.

최초 배포에서 `results` Release 또는 첨부 파일이 없으면 **빈 결과로 정상 배포**합니다. 이미 결과를 공개한 뒤 파일을 교체하는 중이라면 공개 사이트에서 기존 결과를 가져와 유지하며, 일시적인 파일 부재로 순위를 비우지 않습니다. API나 공개 사이트 요청 실패는 파일 부재와 구분해 배포를 중단합니다. JSON 스키마(1·2), 날짜, 필수 값, 숫자·지표 형식, 중복 ID, 팀·태스크 참조 검증이나 빌드가 실패해도 기존 사이트를 유지합니다. 오류를 수정해 같은 Release에 다시 올리면 다음 정기 확인에서 재시도합니다. 점수의 실제 정확성은 운영자가 미리보기에서 확인해야 합니다.

처음에는 변경된 워크플로와 스크립트를 `main`에 반영하세요. Release 태그가 오래된 커밋을 가리켜도 사이트 소스와 `tasks.json`은 현재 `main`을 사용합니다. 배포된 소스 커밋은 `data/deployment.json`에 기록해 코드 변경도 정기 확인에서 감지합니다.

엑셀은 브라우저 내에서 처리되며, 미리보기는 페이지를 새로 열면 사라집니다. 변환은 현재 공개 데이터에서 이름이 같은 팀의 ID를 재사용합니다. 엑셀에서 이름을 변경한 팀은 새 팀으로 인식하므로, 기존 ID를 유지해야 하는 이름 변경은 게시할 JSON에서 ID와 관련 참조를 확인합니다.

다운로드 파일의 `schemaVersion`은 `2`입니다. 탐사율과 일치율은 퍼센트 포인트 숫자(예: `97`), 통신 절약은 소수 비율(예: `0.022`), 통신량은 바이트로 저장합니다. 응시상세의 제출·찾은 시각은 `submitTimeSeconds`에 저장합니다. Fire Edit은 회차 대신 시나리오와 로봇뷰를 사용하고, 오더 피킹은 같은 회차의 서로 다른 시도를 구분합니다. 값까지 같은 Fire Edit 중복 행은 검증 안내에 표시하고 한 번만 반영합니다.

앱은 `tasks.json`과 `results.json`을 읽고, 기존 스키마 1 결과도 계속 표시합니다. `results.json`이 없던 구버전 배포에는 기존 `teams.json`, `leaderboard.json`, `attempts.json`을 읽는 호환 경로가 있습니다. 아래는 기존 데이터와 태스크 설정의 형식입니다.

### 1. 시나리오와 태스크 등록: `tasks.json`

```json
{
  "id": "scenario-01",
  "name": "기본 협업",
  "description": "여러 로봇이 함께 과제를 수행합니다.",
  "tone": "blue",
  "tasks": [
    {
      "id": "task-01",
      "name": "지도 제작",
      "status": "active",
      "download": { "asset": "scenario-01-task-01.zip" },
      "leaderboard": {
        "title": "기본 협업 지도 제작",
        "description": "공식 순위를 확인합니다.",
        "note": "COMPLETED 결과 중 팀별 최고 점수만 반영합니다.",
        "columns": [
          { "key": "team", "label": "팀", "format": "text" },
          { "key": "score", "label": "응시 점수", "format": "score" },
          { "key": "exploration", "label": "탐사율", "format": "percent" }
        ],
        "baseline": { "score": 1.0, "exploration": 95 }
      }
    }
  ]
}
```

- `tone`: `blue`, `orange`, `violet` 중 하나입니다.
- `status`: `active`는 화면과 링크를 활성화하고, `coming-soon`은 준비 중으로 표시합니다.
- `download.asset`: GitHub Release에 업로드할 파일명과 정확히 일치해야 합니다.
- `leaderboard.columns`: 표시할 열과 순서를 정의합니다. `team`과 `score`는 각각 팀명과 최종 점수를 사용하고, 나머지 키는 결과의 `metrics`에서 찾습니다.
- `format`: `number`, `score`, `percent`, `seconds`, `megabytes`, `status`, `text`를 지원합니다.
- `baseline`: 선택 사항이며 리더보드 하단에 기준 정책 행을 표시합니다.

## GitHub Release 자료 배포

1. `tasks.json`의 각 태스크에 `download.asset` 파일명을 지정합니다.
2. GitHub 저장소에서 Release를 만들고 동일한 이름의 ZIP 파일을 자산으로 업로드합니다.
3. Actions Variables에 `VITE_GITHUB_RELEASE_REPOSITORY`와 `VITE_GITHUB_RELEASE_TAG`를 설정합니다.
4. 사이트를 다시 배포합니다.

사용자가 다운로드를 누르면 GitHub Releases API로 자산 존재 여부를 먼저 확인합니다. 파일이 있으면 다운로드하고, 없거나 API 확인에 실패하면 안내 모달과 릴리즈 페이지 링크를 표시합니다. 비공개 저장소나 인증이 필요한 자산을 브라우저에 노출하는 용도로 사용하면 안 됩니다.

## GitHub Pages 배포

1. 저장소 **Settings → Pages → Source**에서 **GitHub Actions**를 선택합니다.
2. **Settings → Secrets and variables → Actions → Variables**에 필요한 환경 변수를 등록합니다.
3. `main` 브랜치에 `frontend/**` 또는 배포 workflow 변경을 push합니다.
4. **Actions → Deploy GitHub Pages**에서 빌드와 배포 결과를 확인합니다.

workflow는 Node.js 22에서 결과 처리 테스트, 최신 결과 다운로드·검증, `npm ci`, 타입 검사, 프로덕션 빌드, Pages artifact 업로드와 배포를 수행합니다. 기본 브랜치가 `main`이 아니라면 `.github/workflows/deploy-pages.yml`의 `branches`와 checkout의 `ref`도 변경해야 합니다. `VITE_GITHUB_RELEASE_*` 변수는 ZIP 자료 다운로드용이며 결과 자동 배포에는 필요하지 않습니다. 자료 다운로드에 `latest`를 쓰면 결과 Release가 Latest가 될 수 있으므로, 자료용 고정 태그를 지정하세요.

```text
JSON/코드 수정 → commit 및 push → GitHub Actions → GitHub Pages 반영
```

## 운영 시 주의사항

- `teamId`, `scenarioId`, `taskId`는 모든 JSON에서 정확히 일치해야 합니다.
- 날짜는 시간대가 포함된 ISO 8601 형식을 권장합니다.
- JSON은 주석과 마지막 쉼표를 지원하지 않습니다.
- GitHub Pages에 토큰, 비밀번호, PAT, 실제 `.env` 또는 비공개 저장소 자격 증명을 넣지 마세요.

## License

The leaderboard application source code is licensed under the MIT License.

Participant submissions and third-party materials are not covered by the application's MIT License. Their use is governed by the applicable submission terms and the license declarations included with each submission. The Pretendard dependency retains its own license.
