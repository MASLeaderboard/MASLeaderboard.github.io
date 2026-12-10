# 오더 피킹 - 오더 피킹

Stretch가 선반의 물건을 집고 AI Bot 2대가 포장대로 옮겨, 주문 3건을 완료하는 태스크입니다.

| 항목                   | 내용                                                             |
| ---------------------- | ---------------------------------------------------------------- |
| 로봇                   | Stretch 1대(stretch_0) + AI Bot 2대(aibot_0, aibot_1)            |
| 제한시간               | 시뮬레이션 1,800초(30분)                                         |
| 정책 클래스            | `OrderPickPolicy`                                                |
| 템플릿 / 지원 정책 API | `op06-policy/1` / op06-policy/1 · /2 · /3                        |
| 공개 판                | `lbpub-5b7c85653975` — 검사 대상 744파일, 목록 파일 포함 745파일 |
| 용도                   | 참가자 개발·공개 연습                                            |

제한시간은 가상환경 안의 시간입니다. 기동 시간과 컴퓨터의 시뮬레이션 속도 때문에 실제 기다리는 시간은 이보다 길어질 수 있습니다.

미리 만든 지도·계획·역할을 제공합니다. 제공된 계획과 실행기가 작업 배정·집기·전달·단계 완료를 담당하고, 참가자 정책은 각 로봇의 이동 지점, 목표 취소, 동료 정보 구독을 결정합니다. 고급 API를 사용하면 대기·짧은 이동 등의 동작도 정할 수 있습니다.

## 1. 실행 전 확인

주최측이 안내한 공통 실행환경을 이미 설치한 상태를 전제로 합니다. 이 폴더는 압축을 푼 원래 구조를 유지하고, 아래 명령은 이 README가 있는 폴더에서 실행하세요. 기반 저장소와 추가 패키지·모델·JnP 빌드 조건은 [ENVIRONMENT.md](ENVIRONMENT.md)에 있습니다.

실행기는 현재 `DISPLAY`를 확인하며, 명시적으로 지정한 화면 관련 환경 변수를 우선합니다. Stretch는 설치된 경로를 확인하며, `STRETCH_ROS`를 지정하면 해당 경로를 우선합니다.

```bash
bash check.sh --package-only
bash check.sh
```

`--package-only`는 배포 파일의 무결성을 확인하고, 기본 검사는 실행환경 준비 여부도 확인합니다. 실제 Gazebo 회차까지 실행하는 검사는 아닙니다. 기존 시뮬레이터나 ROS 마스터는 종료한 상태에서 태스크를 실행하세요.

## 2. 처음 한 번 실행해 보기

```bash
bash run.sh --demo
```

`--demo`는 원본 학습 틀을 짧게 실행해 초기 가중치를 만들고 Gazebo 연습을 시작합니다. **학습하지 않은 무작위 가중치로 실행 경로를 확인하는 데모**이므로, 목표 미완료나 0점이 나올 수 있습니다. 학습된 기준 정책이나 제출용 결과가 아닙니다.

자신의 가중치를 준비한 뒤에는 다음 명령으로 실행하세요. 기본 정책은 `participant/policy/policy.py`이고, 같은 폴더에 `weights.pt`가 있어야 합니다.

```bash
bash run.sh
bash run.sh --policy /absolute/path/policy.py:OrderPickPolicy --out /absolute/path/new_run
```

실제 실행 대신 구성된 명령을 확인하려면 실행 명령 끝에 `--dry-run`을 붙이세요. 결과 폴더는 회차마다 새로 사용하세요.

## 3. 연습 조건 선택

기본 연습은 `track06_orderpick.yaml`의 `public_orders`를 사용합니다. 주문별 물품 수는 2개·3개·2개로 총 7개입니다. 이 빠른 시작에서는 별도 시나리오 번호나 주문 파일을 지정하지 않습니다. 동봉한 AI Bot 모델·항법 설정은 자동으로 지정합니다.

## 4. 정책 수정과 학습

| 위치                                                   | 사용 방법                                     |
| ------------------------------------------------------ | --------------------------------------------- |
| `participant/policy/policy.py`                         | 참가자 정책·신경망을 수정                     |
| `participant/training/train.py`                        | update()에 학습 알고리즘 구현                 |
| `participant/policy/weights.pt`                        | 학습으로 생성하는 가중치; 원본 ZIP에는 없음   |
| `participant/README.md`, `participant/submission.json` | 실제 구현·학습 기록에 맞게 작성               |
| `runtime/`, `assets/`                                  | 배포된 공통 실행부와 태스크 자산; 그대로 유지 |

**원본 학습 틀의 학습 함수는 비어 있습니다.** 먼저 학습 알고리즘을 구현해야 합니다. 아래 명령의 반복 수만 늘리면 학습이 되는 것은 아닙니다.

```bash
bash train.sh --episodes 8 --iters 100 --seed 0
```

`train.sh`가 이 패키지의 `runtime/leaderboard` 경로를 원본 스크립트의 `--lb`로 전달합니다. 나머지 인자는 원본 학습 스크립트의 옵션을 사용하세요.
기본 저장 위치는 `participant/policy/weights.pt`, `participant/training/config.json`, `participant/training/train_log.json`입니다. 평가 결과는 학습 스크립트의 로그 폴더에 남습니다.

06의 그리드는 정책 규격 /2·/3의 관측과 추가 동작을 근사해서 지원합니다(`grid06-api-3`). /3 정책이 `call_on_events = True`를 선언하면 사건도 다음 정규 호출의 `events`에 전달합니다. Gazebo의 사건에 따른 앞당긴 호출 타이밍은 그리드에서 재현하지 않습니다. 새 동작과 최종 성능은 Gazebo 연습에서 확인하세요.

공통 실행부는 원본 공개 판의 파일 목록과 해시 검사를 유지하려고 다른 태스크의 정의도 함께 보존했습니다. 참가자가 선택하고 실행하는 대상은 이 폴더의 태스크 하나입니다. 로컬 실행에 필요한 채점·평가 스크립트도 포함되지만, 웹 접수나 상시 자동 채점 서버를 실행하는 패키지는 아닙니다.

## 5. 결과 확인과 제출

기본 실행 결과는 새 `outputs/` 하위 회차 폴더에 저장됩니다. 점수는 **`score.json`**, 작업 실행 기록은 `result.json`에서 확인하세요. `manifest.json`은 회차 조건, `public_release_run.json`은 공개 판 식별 정보, `run.log`는 실행 기록입니다.

결과 형식은 [예시 안내](examples/README.md)와 [결과 JSON 예시](examples/result.example.json)에서 확인할 수 있습니다. 점수 항목은 [점수 JSON 예시](examples/score.example.json)도 참고하세요. **동봉 예시는 형식을 설명하기 위해 만든 합성 데이터이며, 실제 Gazebo 실행 결과나 성능 측정값이 아닙니다.**

로컬 실행 결과는 연습 결과입니다. `official_eligible` 같은 계측 상태가 표시되어도 공식 순위 점수라는 뜻은 아니며, 공식 점수는 주최측 서버에서 제출 정책으로 다시 평가합니다.

제출 대상은 작성한 `participant/` 폴더입니다. `submission.json`의 트랙은 `track06_orderpick`, 정책 지정은 `policy/policy.py:OrderPickPolicy`로 맞추세요. 정책·학습 코드·학습된 가중치·학습 설정·로그와 보조 규칙 설명이 필요합니다. 데모의 무작위 가중치는 학습한 제출물로 인정되지 않습니다.

공식 제출에는 재학습 재현 확인도 적용됩니다. 현재 규정은 공개 그리드의 과제 점수 평균을 비교하여 재학습 결과가 제출 가중치 결과의 0.8배 이상인지 확인하며, 재학습 한도는 GPU 1장·48시간입니다. 재현 실패와 최종 미해결 보류는 공식 순위에서 제외하는 규정이 있으므로 [제출 규정 6절](runtime/leaderboard/docs/SUBMISSION_ko.md)을 확인하세요.

## 상세 규약과 원본

- [태스크 설정](runtime/leaderboard/tracks/track06_orderpick.yaml) · [원본 실행기](runtime/leaderboard/harness/run_orderpick_diag.sh)
- [참가자 상세 안내](runtime/leaderboard/docs/TRACK06_ORDERPICK_ko.md) · [그리드 학습 안내](runtime/leaderboard/docs/TRAINING_GRID_06_ko.md)
- [원본 정책 템플릿 설명](runtime/leaderboard/templates/06_orderpick/README_ko.md) · [제출 규정](runtime/leaderboard/docs/SUBMISSION_ko.md)
- [공개 판과 연습 결과](runtime/leaderboard/docs/PUBLIC_RELEASE_ko.md) · [06 정책 규격](runtime/leaderboard/docs/TRACK06_ORDERPICK_ko.md)

이 안내는 2026-12-09 전달 묶음에 포함된 공개 판을 기준으로 작성했습니다. 내부 공개 판의 날짜 표기는 2026-12-08이며 식별자는 `lbpub-5b7c85653975`입니다. 재구성한 패키지의 환경 검사나 파일 검사는 실제 ROS·Gazebo 전체 실행 성공을 보증하지 않습니다.
