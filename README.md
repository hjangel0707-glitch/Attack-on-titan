# FREEDOM — Open City First Person Prototype v1.0

## 실행
- `index.html`을 직접 열거나 VS Code의 Live Server로 실행하세요.
- Three.js를 jsDelivr CDN에서 가져오므로 인터넷 연결이 필요합니다.
- GitHub Pages: 저장소 루트에 `index.html`, `game.js`, `style.css`를 업로드하고 Settings → Pages → Deploy from a branch → `main` / `/(root)` 선택.

## 조작
### Windows
- WASD / 방향키: 이동
- 마우스: 1인칭 시점 회전 (게임 시작 후 포인터 잠금)
- Space: 점프
- 마우스 왼쪽/오른쪽 버튼: 해당 방향 와이어 발사
- Q: 와이어 해제
- ESC: 일시정지

### Android
- 왼쪽 가상 조이스틱: 이동
- 화면 오른쪽 드래그: 시점 회전
- 점프 / 왼쪽 와이어 / 오른쪽 와이어 / 해제 버튼

## 포함 기능
- 16x16 구역을 기반으로 한 대규모 절차 생성 도시
- 건물, 성벽, 탑과 도로
- 1인칭 카메라, 중력, 점프, 축 분리형 건물 충돌
- 건물 표면을 향한 와이어 연결 및 공중 이동
- 정찰 체크포인트 3곳과 브라우저 로컬 저장
- PC 및 터치 입력

## 한계
이 버전은 HTML/Three.js 브라우저 프로토타입이며 네이티브 Windows 실행 파일이나 Android APK가 아닙니다. 와이어 물리와 충돌은 프로토타입 수준으로, 다양한 브라우저·기기에서 플레이 테스트가 필요합니다. 거인 실루엣은 장식/정찰 목표이며 복잡한 AI 전투는 아직 포함되지 않습니다. 다음 엔진 이전 단계에서 Godot 물리, 모델, 애니메이션, 최적화를 적용합니다.
