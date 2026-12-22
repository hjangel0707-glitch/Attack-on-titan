# FREEDOM — OPEN CITY v3.0

대규모 성벽 도시를 배경으로 한 1인칭 액션 어드벤처 브라우저 프로토타입입니다. 기존 상용 게임의 코드·모델·텍스처를 복제하지 않고, 독자적인 절차 생성 도시와 오리지널 3D 형태를 사용합니다. 액션 표현은 비고어 스타일입니다.

## 실행

1. 이 폴더의 파일을 GitHub 저장소 최상위에 업로드합니다. `index.html`이 최상위에 있어야 합니다.
2. GitHub 저장소의 **Settings → Pages → Deploy from a branch → main → /(root)** 를 선택해 저장합니다.
3. 배포된 Pages 주소를 엽니다. Three.js를 jsDelivr CDN에서 불러오므로 최초 실행과 게임 실행에는 인터넷 연결이 필요합니다.
4. 로컬 테스트는 VS Code Live Server를 사용합니다. `index.html`을 파일 더블클릭(`file://`)으로 여는 방식은 ES 모듈 정책 때문에 권장하지 않습니다.

## Windows 조작

- `W A S D` / 방향키: 이동
- 마우스: 시점 회전 (게임 화면을 클릭해 마우스 포인터 잠금)
- 마우스 왼쪽 / 오른쪽 클릭: 좌측 / 우측 와이어 발사
- `Space` 한 번 누르기: 와이어 연결 중 릴 가속 켜기/끄기, 와이어 미연결 시 점프
- `Q`: 모든 와이어 해제
- `F`: 블레이드 액션
- `T`: 인간 / 거인 모드 전환
- `E`: 가까운 NPC와 대화, NPC가 없으면 현재 모드 스킬 사용
- `G`: 해금한 거인 계승 스킬 전환
- `1` / `2` / `3`: 힘 / 민첩 / 기동 제어 능력치 포인트 투자
- `Shift` 또는 `E`: 인간 모드 고속 부스트 / 거인 모드 충격파
- `Esc`: 일시정지

## Android 조작

- 왼쪽 가상 조이스틱: 이동
- 화면 오른쪽 빈 영역 드래그: 시점 회전
- 점프/상승 버튼: 점프 또는 와이어 릴 가속 켜기/끄기 (한 번 누르기)
- 좌측 / 우측 와이어, 해제, 베기, 거인화, 스킬 버튼
- 세로 화면보다 가로 화면을 권장합니다.

## v3.0 기반 기능

### 월드와 그래픽
- 고정 시드 기반 16×16 블록 도시 생성 (새로고침해도 거리 배치가 유지됨)
- 성벽, 4개 모서리 성탑, 문루, 중앙 광장과 분수
- 높이와 색이 다른 건물, 지붕, 굴뚝, 문, 인스턴싱 창문
- 가로등, 가로수, 시장 차양, 나무통과 상자 장식
- 안개, 하늘색 배경, 환경광, 방향광, 그림자
- 반복 장식은 InstancedMesh로 묶어 대규모 도시의 드로우콜을 줄임

### 1인칭 이동 및 충돌
- 항상 1인칭 카메라, 마우스 포인터 잠금, 감도 및 시야각 설정
- Android 조이스틱과 독립적인 오른쪽 시점 드래그
- 건물·성벽·가로등·나무·소품·분수의 수평 충돌과 벽면 슬라이딩
- 건물 지붕에 와이어로 올라간 뒤 지붕 위에 착지 가능
- 점프, 중력, 가속·감속, 공중 관성, 착지 카메라 움직임

### 입체기동 장치
- 좌우 독립 와이어, 건물 표면 앵커, 케이블 본체와 빛나는 심선
- 앵커 방향과 케이블 길이에 따른 3차원 장력
- 와이어 고정 직후 1.8초 자동 견인, Space / 모바일 상승 버튼 한 번으로 릴 가속 토글
- 한쪽 와이어 연결 시 해당 방향으로 카메라와 장비가 기울어짐
- 와이어 해제 후 관성 유지, 릴 스풀 회전과 발사 효과음

### 거인 및 액션
- 관절형 거인 12체: 머리·턱·몸통·어깨·팔꿈치·손·골반·무릎·발
- 순찰, 플레이어 추적, 공격 준비, 공격, 경직, 비고어 제압 상태
- 인간 모드 블레이드 액션과 에너지, 고속 부스트와 가스
- 거인 모드 전환, 강화된 근접 액션과 충격파 스킬
- 체력과 피격 후 재정비 지점 복귀

### 임무와 UI
- 정찰 지점 20개, 진행률과 브라우저 로컬 저장
- 플레이어·거인·목표를 표시하는 미니맵
- 체력·가스·블레이드·모드·와이어 상태 HUD
- 시작 화면, 일시정지, 설정(감도·FOV·그래픽 품질)
- Windows 및 Android 터치 레이아웃
- HTTPS GitHub Pages에서 설치 가능한 PWA 셸과 기본 캐시

## 확인된 제한 사항

- 이 버전은 **브라우저용 프로토타입**입니다. Windows 실행 파일(.exe)이나 Android APK/AAB 네이티브 앱은 아닙니다. PWA 설치는 브라우저 앱 형태이며 네이티브 Godot 빌드를 대체하지 않습니다.
- Three.js는 CDN에서 내려받으므로 최초 실행 및 3D 모듈 로딩에 인터넷 연결이 필요합니다. 서비스 워커는 웹 파일 셸만 캐시합니다.
- 모델과 애니메이션은 코드로 생성한 절차적 프로토타입이며, 전문 리깅 모델·모션 캡처·고급 물리 기반 케이블 시뮬레이션은 포함하지 않습니다.
- 게임 밸런스와 모바일 기기별 프레임 속도는 실제 기기에서 추가 테스트가 필요합니다.

## 테스트 체크리스트

- [ ] GitHub Pages에서 시작 화면과 3D 도시가 표시되는지 확인
- [ ] WASD / 터치 조이스틱으로 이동하고 벽을 통과하지 않는지 확인
- [ ] 마우스 / 화면 드래그로 시점이 회전하는지 확인
- [ ] 좌우 와이어를 연결하면 케이블이 보이고 릴 감기 시 위로 이동하는지 확인
- [ ] 단일 와이어 사용 시 화면이 연결된 쪽으로 기울어지는지 확인
- [ ] 거인 모드 전환, 공격, 스킬, 정찰 저장이 작동하는지 확인
- [ ] Android 가로 화면에서 HUD와 터치 버튼이 겹치지 않는지 확인


## v2.1 시작 오류 수정 (v3.0에도 유지)
- Three.js 로딩을 jsDelivr → unpkg → esm.sh 순서로 시도합니다.
- 각 CDN 로딩에 제한 시간을 두고, 실패 시 남색 로딩 화면에 구체적인 오류를 표시합니다.
- 서비스 워커 캐시 이름을 변경해 이전 v2 캐시가 새 파일을 가리는 문제를 방지합니다.
- CDN 중 하나라도 접근 가능해야 실행됩니다. 모든 CDN이 차단된 환경에서는 오프라인 실행을 지원하지 않습니다.


## v2.1 이전 변경 사항 (v3.0에 통합)
- Mobile ODM layout setting: one dual-wire button or separate left/right wire buttons.
- Each attached cable begins automatic reel-in immediately for 1.8 seconds; tap Space or the mobile rise button to toggle boosted reel-in.
- Expanded the city reconnaissance campaign from 3 to 12 checkpoints in v2.1; v3.0 expands it further to 20 checkpoints.
- Added clearer checkpoint rings and responsive touch-button styling.


## v3.0 대규모 업데이트
- 정찰 캠페인을 12개에서 20개 체크포인트로 확장하고 저장 진행률과 완료 메시지를 20개 기준으로 맞춤.
- 체크포인트 링에 미세한 펄스와 회전 효과 추가.
- 햇빛에 반응하는 미세한 공중 먼지 입자를 배치해 도시 공간감 강화.
- 와이어 고정 직후 자동 견인을 더 빠르고 오래 유지하도록 조정.
- Space / 모바일 상승 버튼을 한 번 눌러 릴 가속을 켜고 다시 눌러 끄는 토글 방식으로 변경.
- 좌우 와이어 버튼 배치와 모바일 안내 문구 명확화.
- 서비스 워커 캐시 버전을 v3.0로 갱신.


## FREEDOM v3.0 update
- Expanded ODM anchor detection to building instances, solid structures, walls and titan body meshes, with a 235-unit reach and automatic reel-in.
- Added local-space anchors for moving titan targets and smoother cable tracking.
- Added titan wind-up attack state, pursuit obstacle checks, multiple titan variants and defeat progression.
- Added friendly dispatch NPCs with repeatable field assignments, XP, levels and stat points.
- Added inherited titan skills (shock, roar, dash), skill cycling with G, and stat allocation using 1/2/3 or the Settings panel.
- Save data is stored locally in the browser; no server account is required.
- Original procedural art direction; no extracted anime/game assets are included.
