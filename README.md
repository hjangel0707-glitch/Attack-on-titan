# FREEDOM Open City v3.0

브라우저 기반 3D 액션 어드벤처 프로토타입입니다. Three.js를 CDN에서 불러옵니다.

## v3.0 주요 변경
- 와이어 탐색 거리 확장, 성벽·건물·거인 표면을 향한 연결 시도, 자동 견인 및 더 부드러운 장력/기울기
- 거인 종류별 체형 차이, 추적·순찰·공격 예고·경직 AI, 팔/팔꿈치/다리/무릎 관절 애니메이션
- 높아진 성벽과 4개 관문, 도시 외곽 순찰 구역
- 20개 정찰 체크포인트와 진행 보상
- 3명의 오리지널 NPC: 작전 의뢰, 장비 개량, 거인 기록 계승
- NPC 근처에서 G 키 또는 모바일 대화 버튼 사용
- 인간/거인 능력치 및 스킬 성장 요소

## 조작
- Windows: WASD 이동, 마우스 시점, 좌/우 클릭 와이어, Space 릴/점프, F 베기, E 스킬, T 거인화, G NPC 대화, Q 와이어 해제
- Android: 왼쪽 조이스틱, 화면 오른쪽 드래그, 화면 액션 버튼

## 실행
`index.html`을 정적 웹 호스팅에 배포하세요. 인터넷 연결 및 WebGL 지원 브라우저가 필요합니다. GitHub Pages에서는 `freedom_v1` 폴더 내부 파일을 저장소 최상위에 배치해야 합니다.

## 주의
본 버전은 독자적인 캐릭터·도시·거인 모델을 사용한 프로토타입이며, 완성 상용 게임이 아닙니다. 실제 모바일 기기 및 여러 브라우저에서 추가 테스트가 필요합니다.


## v3.1 — Selectable inherited titan test mode
- Select one of four original titan archetypes in Settings: Striker, Armored, Agile, or Colossus.
- Press “Inherit selected titan ability (test)” before transforming. Transformation is intentionally locked until a titan type has been inherited.
- Each type has a distinct procedural full-body avatar silhouette, body scale, palette, articulated limbs, movement speed, and active skill.
- Titan mode uses a pulled-back third-person camera so the full avatar and its movement can be seen.
- The selected test type is stored locally; inheritance itself is session-only.
- This remains a browser prototype and needs real-device playtesting.
