# FREEDOM — Open City Prototype v1.3

브라우저에서 테스트하는 1인칭 액션 어드벤처 프로토타입입니다. 특정 상용 게임의 코드·모델·이미지를 복제하지 않고, 입체기동 액션에서 영감을 받은 독자적인 테스트 구현입니다.

## 실행
- `index.html`, `game.js`, `style.css`를 같은 폴더에 둡니다.
- VS Code의 Live Server로 실행하거나 GitHub Pages에 업로드합니다.
- Three.js를 jsDelivr CDN에서 가져오므로 인터넷 연결이 필요합니다.

## 조작
### Windows
- WASD: 이동, 마우스: 시점 회전, Space: 점프
- 마우스 왼쪽/오른쪽: 좌/우 와이어 발사, Q: 와이어 해제
- F: 베기, T: 거인화 전환, Shift 또는 E: 스킬(인간 모드에서는 고속 부스트)
- ESC: 일시정지

### Android
- 왼쪽 조이스틱: 이동, 화면 오른쪽 드래그: 시점 회전
- 점프 / 왼쪽 와이어 / 오른쪽 와이어 / 해제 / 베기 / 거인화 / 스킬 버튼

## v1.2 캐릭터 개선 사항
- 거인 모델을 단순 캡슐 조합에서 머리·턱·목·몸통·골반·어깨·팔꿈치·손·허벅지·무릎·발이 분리된 관절형 모델로 교체
- 거인별 보행 주기, 팔과 다리의 반대 위상 스윙, 무릎 굽힘, 상체 흔들림과 머리 움직임 추가
- 거인이 플레이어에게 접근할 때 이동 방향으로 몸을 돌리도록 개선
- 제압된 거인은 비고어 방식으로 천천히 쓰러지는 연출 추가
- 1인칭 플레이어의 소매, 팔뚝, 장갑, 손가락을 분리하고 이동 시 팔의 미세한 움직임 추가
- 거인 모드의 팔과 주먹에도 별도 움직임 추가

## 제한 사항
- 본 버전은 브라우저 프로토타입이며 실제 네이티브 Windows/Android 앱이 아닙니다.
- Three.js CDN을 사용합니다.
- 애니메이션과 AI는 절차적 테스트 구현이며, 실제 기기 성능과 충돌/조작은 추가 테스트가 필요합니다.
- 액션 효과는 비고어 스타일로 표현합니다.


## v1.3 ODM movement update
- Visible twin steel cables with glowing cores and anchor heads.
- Rope tension now acts in 3D, so higher anchors can pull the player upward.
- Hold Space while attached (mobile: hold Jump/Ascend) to reel the cable in and climb.
- Single-cable attachment tilts the first-person view toward that cable; dual cables balance the view.
- Cable momentum is retained briefly after release for smoother movement.
