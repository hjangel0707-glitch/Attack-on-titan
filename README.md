# FREEDOM Open City v3.6

## v3.3 변경 사항
- 9대 거인 선택 목록과 유형별 고유 능력/쿨타임/범위/속도/피해 계수 추가
- 시조의 거인은 스토리 정찰 10단계 및 기존 거인 숙련도 3 이상일 때 계승 가능
- NPC 머리 위 이름과 역할 표시판 추가
- 작전 장교, 장비 기술자, 기록 보관자, 훈련 교관, 보급 담당자 배치
- 기록 보관자는 계승과 숙련도 훈련, 보급/훈련 NPC는 각각 별도 기능 수행
- 미니맵에 NPC 위치 표시

## 실행
GitHub Pages 저장소 최상위에 `freedom_v1` 폴더 안의 파일을 업로드하고 사이트를 새로고침하세요. Three.js CDN 사용으로 인터넷 연결이 필요합니다.

## 조작
WASD 이동, 마우스 시점, 마우스 좌/우 클릭 와이어, Space 점프/릴, F 공격, T 변신, G NPC 대화, Shift/E 고유 기술.

## 참고
이 버전은 브라우저 프로토타입입니다. 캐릭터 모델과 애니메이션은 독자적인 단순화 모델이며 원작의 시각 자료를 그대로 복제하지 않습니다. 실제 브라우저/Android 기기 플레이 테스트는 별도로 필요합니다.


## v3.6 updates
- Titan mode now switches to a third-person camera and uses an articulated titan avatar.
- Titan combat: left click = quick attack, right click = heavy attack; keyboard 1–4 = four distinct skills.
- Mobile UI includes quick/heavy attacks and four skill buttons.
- ODM ropes no longer time out after a short fixed duration; transient stretch no longer auto-releases the tether.
- Camera banking is now tether-only, so A/D strafing on foot does not shake/roll the view.


### v3.6 visual update
- Titan third-person camera moved closer and slightly above the head.
- Player titan avatar scale and ground offset corrected to align feet with the floor.
- Added original hair silhouettes, facial glow variation and torso muscle definition.
- Added distinct light/heavy/skill attack motion, human blade swing motion, and timed blue hardening arm overlays.


## v3.6 titan abilities
- Attack: 거인의 강타 / 돌진 격투 / 경질화(같은 키로 해제) / 진격의 포효
- Colossal: 초고온 증기 / 거대 발구르기 / 증기 방출 / 초대형 폭발(변신 시에도 발동)
- Armored: 장갑 돌진 / 경질화 돌격 / 철벽 방어 / 파괴의 박치기
- Female: 연속 발차기 / 부분 경질화 / 유인 포효 / 격투 기술
- Beast: 암석 투척 / 연속 투척 / 짐승의 포효 / 강력한 투척
- Jaw: 초고속 돌진 / 강력한 물어뜯기 / 발톱 난무 / 벽타기(도약형 이동)
- Cart: 고속 질주 / 기관총 포격(연속 발사체) / 전술 지원 / 장거리 행군
- War Hammer: 거대 망치 / 경질화 창 / 경질화 가시 / 경질화 무기 생성
- Founder: 거인의 통제(지원 거인 소환) / 좌표의 외침 / 유기 생물의 힘 / 시조의 힘
- Player titan skeleton: hips and waist cloth are now parented to the torso pivot so the legs stay attached during movement and attacks.
- Skill motions vary by titan type and skill category; projectile, shockwave, buff, summon and toggle effects are implemented as gameplay prototypes.
