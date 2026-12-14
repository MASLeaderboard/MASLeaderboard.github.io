<a name="mas-top"></a>

<p align="center">
  <a href="https://masleaderboard.github.io/">
    <img src="assets/readme/hero.png" width="100%" alt="MAS Robotics Challenge — 지도와 경로를 공유하는 실내 이동 로봇들의 청사진 디자인">
  </a>
</p>

<p align="center">
  <strong>함께 탐색하고, 함께 판단하고, 함께 임무를 완수합니다.</strong><br>
  <sub>다중 로봇의 지도 제작 · 사람 찾기 · 재난 대응 · 오더 피킹</sub>
</p>

<p align="center">
  <code>3 SCENARIOS</code>&nbsp;&nbsp;
  <code>7 TASKS</code>&nbsp;&nbsp;
  <code>MULTI-ROBOT SIMULATION</code>
</p>

<p align="center">
  <a href="https://masleaderboard.github.io/" >
   리더보드 홈페이지 열기
  </a>
</p>

<br>

<a name="mas-overview"></a>

## Challenge Overview

**하나의 환경, 여러 로봇, 함께 해결하는 과제.**

<p align="center">
  <img src="frontend/src/assets/overview.png" width="100%" alt="실내 실증 공간에서 협업 탐색하는 이동 로봇과 매니퓰레이터">
</p>

시나리오별 태스크를 내려받아 시뮬레이션에서 실행하고, 제출한 결과의 평가를 리더보드에서 확인하는 로보틱스 챌린지입니다.

<!-- TODO: 챌린지의 목적, 대상 참가자, 핵심 연구 주제를 2~3문장으로 추가하세요. -->

<table>
  <tr>
    <td width="33%" valign="top">
      <strong>EXPLORE</strong><br>
      <sub>공간을 이해하다</sub>
      <p>여러 로봇이 환경을 탐색하고 지도를 만듭니다.</p>
    </td>
    <td width="33%" valign="top">
      <strong>COLLABORATE</strong><br>
      <sub>함께 문제를 풀다</sub>
      <p>탐색과 작업을 나누어 공통의 목표를 수행합니다.</p>
    </td>
    <td width="33%" valign="top">
      <strong>EVALUATE</strong><br>
      <sub>결과를 확인하다</sub>
      <p>태스크 수행 결과를 제출하고 평가 결과를 비교합니다.</p>
    </td>
  </tr>
</table>

<br>

<a name="mas-scenarios"></a>

## Challenge Scenarios

**세 가지 시나리오에서 로봇 협업을 설계합니다.**

<table>
  <tr>
    <td width="33%" valign="top">
      <a href="#mas-task-catalog"><img src="frontend/src/assets/01.png" width="100%" alt="기본 협업 — 여러 이동 로봇의 지도 탐색과 사람 찾기"></a>
      <h3>기본 협업</h3>
      <p>여러 로봇이 함께 공간을 탐색하고 사람을 찾습니다.</p>
      <p><code>01</code> 지도 제작<br><code>02</code> 사람 찾기</p>
      <a href="#mas-task-catalog"><strong>태스크 살펴보기 →</strong></a>
    </td>
    <td width="33%" valign="top">
      <a href="#mas-task-catalog"><img src="frontend/src/assets/02.png" width="100%" alt="재난 대응 — 연기와 화재가 있는 실내에서 로봇이 사람을 탐색하는 장면"></a>
      <h3>재난 대응</h3>
      <p>화재 상황을 구성하고 위험 환경에서 탐색을 수행합니다.</p>
      <p><code>03</code> 지도 제작<br><code>04</code> Fire Edit<br><code>05</code> 화재 사람 찾기</p>
      <a href="#mas-task-catalog"><strong>태스크 살펴보기 →</strong></a>
    </td>
    <td width="33%" valign="top">
      <a href="#mas-task-catalog"><img src="frontend/src/assets/03.png" width="100%" alt="오더 피킹 — 선반의 물품을 집는 로봇과 물품을 운반하는 이동 로봇"></a>
      <h3>오더 피킹</h3>
      <p>창고 공간을 이해하고 주문에 맞춰 물품을 집고 옮깁니다.</p>
      <p><code>06</code> 지도 제작<br><code>07</code> 오더 피킹</p>
      <a href="#mas-task-catalog"><strong>태스크 살펴보기 →</strong></a>
    </td>
  </tr>
</table>

<a name="mas-task-catalog"></a>

<details>
<summary><strong>전체 태스크 구성 보기 · 01—07</strong></summary>

| 번호 | 시나리오  | 태스크         |
| :--: | --------- | -------------- |
|  01  | 기본 협업 | 지도 제작      |
|  02  | 기본 협업 | 사람 찾기      |
|  03  | 재난 대응 | 지도 제작      |
|  04  | 재난 대응 | Fire Edit      |
|  05  | 재난 대응 | 화재 사람 찾기 |
|  06  | 오더 피킹 | 지도 제작      |
|  07  | 오더 피킹 | 오더 피킹      |

<!-- TODO: 각 태스크의 공식 배포 경로와 설명 문서가 확정되면 링크를 추가하세요. -->

</details>

<br>

<a name="mas-participation"></a>

## How It Works

**자료를 받고, 실행하고, 결과를 제출합니다.**

<p align="center">
  <img src="assets/readme/workflow-photo.png" width="100%" alt="태스크 다운로드 후 단순화한 터틀봇과 로코봇 모델이 지도 제작과 탐색을 수행하는 Gazebo풍 시뮬레이터 화면">
</p>

<table>
  <tr>
    <td width="20%" align="center" valign="top"><strong>01 / DATA</strong><br><br>시나리오 선택<br><sub>태스크 자료 받기</sub></td>
    <td width="20%" align="center" valign="top"><strong>02 / RUN</strong><br><br>시뮬레이션 실행<br><sub>정책·작업 수행</sub></td>
    <td width="20%" align="center" valign="top"><strong>03 / SUBMIT</strong><br><br>결과물 제출<br><sub>제출 형식에 맞춰 업로드</sub></td>
    <td width="20%" align="center" valign="top"><strong>04 / EVALUATE</strong><br><br>검증 및 채점<br><sub>태스크별 수행 결과 평가</sub></td>
    <td width="20%" align="center" valign="top"><strong>05 / RANK</strong><br><br>리더보드 확인<br><sub>결과와 순위 살펴보기</sub></td>
  </tr>
</table>

<!-- TODO: 참가 신청, 실행 환경 설치, 제출 절차가 확정되면 이 아래에 추가하세요. -->

<br>

<a name="mas-resources"></a>

## Resources

**참가에 필요한 데이터 및 결과물 제출 방식 안내**

<p align="center">
  <img src="assets/readme/resources-photo.png" width="100%" alt="시뮬레이션 환경과 지도 자료, 로봇 실습 장비가 정리된 연구용 작업대">
</p>

<!-- 아래 접기 영역은 디자인용 자리입니다. 실제 문서와 URL을 확정한 뒤 채우세요. -->

<details>
<summary><strong>DATA & ENVIRONMENT</strong> · 태스크 자료와 실행 환경</summary>

태스크 다운로드와 시뮬레이터 실행 환경 안내를 추가할 영역입니다.

<!-- TODO: Data 페이지 URL, 환경 설치 문서, 태스크 다운로드 링크를 추가하세요. -->

</details>

<details>
<summary><strong>RULES & EVALUATION</strong> · 참가 규정과 평가 기준</summary>

참가 규정과 태스크별 평가 기준을 추가할 영역입니다.

<!-- TODO: 확정된 참가 규정, 평가 지표, 제출 제한 및 운영 일정을 추가하세요. -->

</details>

<details>
<summary><strong>SUBMISSION GUIDE</strong> · 결과 제출 안내</summary>

결과물 형식과 제출 방법 안내를 추가할 영역입니다.

<!-- TODO: 실제 Submit URL, 파일 규격, 제출 예시, 확인 절차를 추가하세요. -->

</details>

<br>

<a name="mas-contact"></a>

## Contact

<p align="center">
  <img src="assets/readme/contact-team.png" width="100%" alt="챌린지 참가팀과 소통을 나타내는 사람 모양 아이콘 그래픽">
</p>

참가 및 계정 관련 문의는 운영 담당자에게 연락해 주세요.

**담당자 E-mail :** [dongoh@etri.re.kr](mailto:dongoh@etri.re.kr)

<p align="center">
  <a href="./frontend/public/templates/membership_application_form.xlsx?raw=true">
    회원가입 신청서 다운로드
  </a>
</p>

<p align="center">
  <a href="https://masleaderboard.github.io/"><strong>리더보드 홈페이지 방문 →</strong></a>
</p>

<br>

<p align="center">
  <strong>MAS ROBOTICS CHALLENGE</strong><br>
  <sub>Map. Search. Collaborate.</sub><br><br>
  <a href="#mas-top">맨 위로 ↑</a>
</p>
