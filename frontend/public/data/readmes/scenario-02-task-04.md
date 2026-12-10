# 재난 대응 - Fire Edit

베이스라인 코드와 참가 안내

> Copyright (c) 2026 ETRI. All rights reserved. RTLightFire 코드는 Fire Edit 리더보드 참가 목적으로만 사용할 수 있습니다(`Baseline/LICENSE`).

로봇 3대가 찍은 연기 영상 9편(6,705프레임)의 연기 자리에 불을 합성하는 과제입니다.
아래 ①→②→③ 순서대로 실행하면 입력 프레임 준비부터 제출 폴더까지 만들 수 있습니다.

| 단계          | 하는 일                                                    | 결과                                      | 자세히                                                               |
| ------------- | ---------------------------------------------------------- | ----------------------------------------- | -------------------------------------------------------------------- |
| ① 데이터 준비 | 영상(mp4) 받기 → 프레임 PNG 추출 → 확인                    | `Data/frames/sp1_r1/000000.png …` 6,705장 | [`Data/README_Data.md`](Data/README_Data.md)                         |
| ② 모델 실행   | 베이스라인(RTLightFire) 또는 자기 모델 실행                | `OUT/frames/…` 6,705장 + `OUT/log.txt`    | [`Baseline/README_Baseline.md`](Baseline/README_Baseline.md)         |
| ③ 제출        | `팀이름_제출일자/` 폴더를 만들어 구글 드라이브 링크로 제출 | `log.txt` · `frames.zip` · `readme.md`    | [`Submission/README_Submission.md`](Submission/README_Submission.md) |

## 0. 환경 (처음 한 번)

검증 환경: Python 3.10, CUDA 12.1, torch 2.5.1, A100-40GB. ffmpeg 가 필요합니다(① 프레임 추출용).

```bash
mamba create -p ./env_fire --override-channels -c conda-forge python=3.10 ffmpeg -y
conda activate ./env_fire
pip install torch==2.5.1 torchvision==0.20.1 --index-url https://download.pytorch.org/whl/cu121
pip install -r Baseline/rtlightfire/requirements.txt
```

## ① 데이터 준비 (처음 한 번)

[Releases](https://github.com/<계정>/<저장소>/releases)에서 `fire_edit_videos_1209.zip`(286 MB)을 받아 `Data/` 에 풉니다.
mp4 9편과 프레임 추출 코드(`extract_frames.py`), 확인용 md5 목록이 들어 있습니다.

```bash
unzip fire_edit_videos_1209.zip -d Data
python Data/fire_edit_videos/extract_frames.py --videos Data/fire_edit_videos/videos --out Data/frames
(cd Data/frames && md5sum -c --quiet ../fire_edit_videos/frames_md5.txt) && echo "프레임 확인 완료"
```

- 결과: `Data/frames/sp1_r1/000000.png … sp3_r3/000744.png` (1920×1080, 약 10 GB)
- 같은 지점·같은 번호 = 같은 시각입니다. 예: `sp1_r1/000300.png` 와 `sp1_r2/000300.png`

## ② 모델 실행

**베이스라인 (RTLightFire)**

```bash
cd Baseline
# 동작 확인: 영상 1편, 5프레임
python run_fire_edit.py --frames ../Data/frames --out test_out --videos sp1_r1 --limit 5
# 전체 9편 + 제출용 로그
python run_fire_edit.py --frames ../Data/frames --out ../OUT --log ../OUT/log.txt --team TEAM
```

- **가중치는 처음 실행할 때 자동으로 받습니다.** Grounding-DINO-tiny, SAM 2.1-tiny(Meta), Stable Diffusion 1.5, Hyper-SD15 LoRA를 각 공식 배포처에서 받아 `Baseline/rtlightfire/weights/` 에 둡니다(약 5.4 GB, 인터넷 필요). 그 뒤로는 오프라인으로 동작합니다. 미리 받아 두려면 `python download_weights.py`.
- 속도: 프레임당 약 0.49초(A100). 9편 전체는 GPU 1장으로 약 1시간 20분입니다. GPU 여러 장으로 나눠 돌리는 법은 `Baseline/README_Baseline.md` 4절.

**자기 모델**

`Baseline/example_with_log.py` 의 `MyModel` 클래스만 자기 모델로 바꿔 실행하면, 같은 형식의 출력 프레임과 `log.txt` 가 나옵니다.

```bash
cd Baseline
python example_with_log.py --frames ../Data/frames --out ../OUT --log ../OUT/log.txt --team TEAM \
    --model-name "MyFireModel" --device "NVIDIA A100 40GB"
```

규칙: 영상마다 프레임 순서대로 처리하고, 이후 프레임(미래 정보)을 보고 지금 프레임을 만들면 안 됩니다. 손으로 고친 프레임은 허용하지 않습니다.

## ③ 제출

폴더를 직접 만들어 세 파일을 넣고, 폴더째 **본인 구글 드라이브**에 올립니다.

```bash
mkdir TEAM_20261120                                         # 팀이름_제출일자
(cd OUT && zip -0 -r ../TEAM_20261120/frames.zip frames)    # zip 안: frames/sp1_r1/000000.png …
cp OUT/log.txt TEAM_20261120/log.txt
# TEAM_20261120/readme.md : 팀 이름, 모델 설명, 사용 GPU (틀은 Submission/README_Submission.md 1-(3))
```

1. 드라이브에서 폴더 우클릭 → 공유 → 「링크가 있는 모든 사용자 · 뷰어」 → 링크 복사
2. 리더보드 **Submit** 페이지 ③에 팀 정보와 폴더 링크를 넣어 제출

(선택) `python Submission/make_submission.py --frames OUT/frames --log OUT/log.txt --team TEAM` 을 쓰면 장수·이름·해상도·로그 누락을 검사하고 같은 폴더를 만들어 줍니다.

## 평가

`Score = (정합성 + 일관성 + 심미성) / 3` (각 0–100점, 3프레임 간격으로 연기 지점별 계산). 처리 시간은 `log.txt` 의 프레임당 평균으로 순위표에 따로 표시합니다.
베이스라인 RTLightFire 의 Score **71.3**(0.49초/프레임)이 넘어야 할 하한선입니다. 지표 계산은 `Submission/README_Submission.md` 4절.

## 폴더 구성

```
README.md                     # 이 파일 (전체 순서)
Data/README_Data.md           # ① 영상 9편 설명, 프레임 규칙, videos.json
Baseline/                     # ② 베이스라인 코드 (README_Baseline.md, run_fire_edit.py, example_with_log.py, rtlightfire/)
Submission/                   # ③ 제출 형식 (README_Submission.md, make_submission.py)
```
