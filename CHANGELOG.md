# Changelog

## [0.9.3](https://github.com/Grit03/pairkit/compare/v0.9.2...v0.9.3) (2026-12-15)


### Features

* 같은 사람이 같은 분에 보낸 메시지는 마지막에만 시간을 표시 ([#98](https://github.com/Grit03/pairkit/issues/98)) ([38a06ce](https://github.com/Grit03/pairkit/commit/38a06ceecef72258de082b9f71a3a4982cb0547f))

## [0.9.2](https://github.com/Grit03/pairkit/compare/v0.9.1...v0.9.2) (2026-12-12)


### Features

* ⌘⇧M(Windows는 Ctrl+Shift+M)로 마이크를 켜고 끄게 함 ([#94](https://github.com/Grit03/pairkit/issues/94)) ([7237447](https://github.com/Grit03/pairkit/commit/7237447c46d448c35ec499ce523e5a7b2777dbef))
* 채팅 왼쪽 가장자리를 끌어 채팅 너비를 바꿈 ([#97](https://github.com/Grit03/pairkit/issues/97)) ([08857b4](https://github.com/Grit03/pairkit/commit/08857b4354bba96177d78d553b359cf28089eba8))


### Bug Fixes

* 전체 화면에서 작게 띄우기를 누르면 창이 작아지지 않던 문제 수정 ([#96](https://github.com/Grit03/pairkit/issues/96)) ([83009c0](https://github.com/Grit03/pairkit/commit/83009c0595802baee945003fc33b445a8c8259eb))

## [0.9.1](https://github.com/Grit03/pairkit/compare/v0.9.0...v0.9.1) (2026-12-11)


### Features

* 데이터 채널로 채팅 메시지를 주고받는 기반 추가 ([#86](https://github.com/Grit03/pairkit/issues/86)) ([60cd5da](https://github.com/Grit03/pairkit/commit/60cd5dae9e9ba3320aa04301e04ba7b5cb048090))
* 상대방 채팅 메시지가 오면 알림음을 울림 ([#92](https://github.com/Grit03/pairkit/issues/92)) ([019073f](https://github.com/Grit03/pairkit/commit/019073f2d364445e2549b25fd8216285bb01503e))
* 안 읽은 채팅 메시지 수를 채팅 버튼에 표시 ([#88](https://github.com/Grit03/pairkit/issues/88)) ([d074df4](https://github.com/Grit03/pairkit/commit/d074df4fe3da88bd7801ae635af4068142b9c614))
* 통화 화면 옆에 채팅 패널 추가 ([#87](https://github.com/Grit03/pairkit/issues/87)) ([952e7cf](https://github.com/Grit03/pairkit/commit/952e7cfef8b7b42c4c05d79d08f6ddc86b82ddbf))


### Bug Fixes

* 좁은 창에서 컨트롤 바가 공유 화면의 전체 화면 버튼을 가리지 않게 함 ([#91](https://github.com/Grit03/pairkit/issues/91)) ([7bc3220](https://github.com/Grit03/pairkit/commit/7bc3220eb7ebcfb2af277a6cd3298aab738b572c))
* 통화 화면의 상대방 이름 칩, 컨트롤 바, 소리 조절 버튼 표시 문제 수정 ([#89](https://github.com/Grit03/pairkit/issues/89)) ([a9c229d](https://github.com/Grit03/pairkit/commit/a9c229dd0558588ee0d51d15544aee78aac391d4))

## [0.9.0](https://github.com/Grit03/pairkit/compare/v0.8.0...v0.9.0) (2026-12-09)


### Features

* 상대방 목소리와 화면 공유 소리를 타일에서 따로 조절 ([#80](https://github.com/Grit03/pairkit/issues/80)) ([04f5e1f](https://github.com/Grit03/pairkit/commit/04f5e1feb4763fa72427f95b5d034cb751058645))


### Bug Fixes

* 내가 화면을 공유하면 내 공유 화면을 크게 보여 줌 ([#82](https://github.com/Grit03/pairkit/issues/82)) ([066d307](https://github.com/Grit03/pairkit/commit/066d30755fe9676e946bcc1dd9e90c5490bcdedf))

## 0.8.0 (2026-12-09)


### Features

* Electron 1:1 영상통화와 미니 창(PiP) 구현 ([c3c0ef8](https://github.com/Grit03/pairkit/commit/c3c0ef804596b1e326d79a52fd93ccba5b04da5d))
* Node.js WebSocket 시그널링 서버 추가 ([883a1a5](https://github.com/Grit03/pairkit/commit/883a1a5656751b29712bf3276426d8757b055f82))
* Room에서 방 코드를 name으로 노출 ([a38a0b6](https://github.com/Grit03/pairkit/commit/a38a0b672489eced8a7cb31983d593a4b1a82fa8))
* WebRTC 1:1 통화 화면과 로컬 시그널링 ([2127666](https://github.com/Grit03/pairkit/commit/2127666af98de22b8e4873257a63722781cbebf3))
* Windows에서도 화면 공유에 컴퓨터 소리 넣기 ([1bfb73b](https://github.com/Grit03/pairkit/commit/1bfb73b1cb59ffdd10ab22787d9c556c5f3f7a4f))
* Windows에서도 화면 공유에 컴퓨터 소리를 넣을 수 있게 함 ([fc441c1](https://github.com/Grit03/pairkit/commit/fc441c1a9d66836c488be6bf4c49e1c17b8706c6))
* 공유하는 사람이 자기 화면을 볼 수 있도록 내 화면 미리보기 추가 ([612f077](https://github.com/Grit03/pairkit/commit/612f077b72a280d5f103ee24f3a2f8c8304ccfe0))
* 글자가 선명한 화면 공유 기능 추가 ([ce15e74](https://github.com/Grit03/pairkit/commit/ce15e7465d0fc66b340604ab609140ff122d4ed9))
* 내 화면 좌우 반전을 끌 수 있는 설정 추가 ([#19](https://github.com/Grit03/pairkit/issues/19)) ([8fcb792](https://github.com/Grit03/pairkit/commit/8fcb792226b2278781f593b893633bbe771c8880))
* 레퍼런스 기반으로 통화 화면과 입장 화면 UI 개편 ([93a1323](https://github.com/Grit03/pairkit/commit/93a1323fefc3d0aff15cb278d38742247433a9c8))
* 레퍼런스 기반으로 통화 화면과 입장 화면 UI 개편 ([492c3ce](https://github.com/Grit03/pairkit/commit/492c3ce5ab1d0001ca5585c9d5987658cbed41c6))
* 로그 파일과 진단 정보 복사, 로그 폴더 열기 메뉴 추가 ([2c59ed5](https://github.com/Grit03/pairkit/commit/2c59ed590da461b2c149fb435ad217195aba28e1))
* 메인 프로세스 로그 파일과 진단 정보 복사 IPC 추가 ([a3fb43a](https://github.com/Grit03/pairkit/commit/a3fb43ad3d777ee9827fd0fce5676677817048eb))
* 메인 프로세스에서 공유할 화면 목록과 화면 기록 권한 처리 ([770c231](https://github.com/Grit03/pairkit/commit/770c2313f1218ff899986f31e2f3217af2e42832))
* 메인 프로세스에서 화면 공유에 macOS 시스템 소리(loopback)를 붙여 넘겨줌 ([41c0fbe](https://github.com/Grit03/pairkit/commit/41c0fbe12ec423aff05246398464408b2a96a154))
* 미니 창(PiP) 전환과 미디어 권한 처리 ([e12dfca](https://github.com/Grit03/pairkit/commit/e12dfca40ed8815d382c93b1ac37f726013c8f78))
* 상단 바를 Discord처럼 방 정보는 왼쪽, 공유 상태는 오른쪽으로 나눔 ([278e2ae](https://github.com/Grit03/pairkit/commit/278e2ae1e9a377121d1cd445223b325b97d7760c))
* 상대 소켓이 닫혀도 통화 중이면 끊지 않고 P2P 기준으로 정리하기 ([#51](https://github.com/Grit03/pairkit/issues/51)) ([7d57aa2](https://github.com/Grit03/pairkit/commit/7d57aa2bdd1aacc9f4844f6985b67e79963d9be0))
* 상대 카메라가 꺼지면 "나"와 같은 꺼짐 표시와 음소거 아이콘 보여주기 ([0d3877c](https://github.com/Grit03/pairkit/commit/0d3877cec893fa6ab3496c684e71e2f1a7747b77))
* 상대 화면을 크게 볼 때도 연결 상태를 보여 주고, 끊기면 마지막 화면을 어둡게 남기기 ([#53](https://github.com/Grit03/pairkit/issues/53)) ([1961e22](https://github.com/Grit03/pairkit/commit/1961e22097c16697750fcc447bbce2de4504b548))
* 상대가 공유한 화면 소리를 타일 밖 오디오 요소로 재생 ([4fc331b](https://github.com/Grit03/pairkit/commit/4fc331b1c45ce5ffdf0b319a645ff1c8c175c0c9))
* 시그널링 소켓이 끊기면 같은 id로 다시 붙기 ([#54](https://github.com/Grit03/pairkit/issues/54)) ([caffa3e](https://github.com/Grit03/pairkit/commit/caffa3ee25636ef427f49ddd4d2c303bbd5e1788))
* 시그널링 응답을 확인한 뒤 ICE를 재시작해 통화 복구 ([#57](https://github.com/Grit03/pairkit/issues/57)) ([4ea0f22](https://github.com/Grit03/pairkit/commit/4ea0f22022deb166af6badc071f543d4520cbbda))
* 실패 상황을 알리는 토스트 추가하고 방 코드 복사 실패에 연결 ([3d8aabb](https://github.com/Grit03/pairkit/commit/3d8aabb0bcb999cf9081b9b7c392d8ed90eac016))
* 앱 시작 시 GitHub Releases에서 업데이트 확인 ([#61](https://github.com/Grit03/pairkit/issues/61)) ([4873056](https://github.com/Grit03/pairkit/commit/4873056e5ba31732efdbe9bba1fd76b544dd0b34))
* 앱 아이콘, UI 색상, 앱 이름을 Sailus 브랜드에 맞게 통일 ([#74](https://github.com/Grit03/pairkit/issues/74)) ([f59f76c](https://github.com/Grit03/pairkit/commit/f59f76c49c152516c3d866324f9214585ef702b4))
* 입장시 카메라, 마이크 기본 오프로 변경 및 카메라를 킬 때 권한 확인 및 설정창 팝업 구현 ([d1d7ffa](https://github.com/Grit03/pairkit/commit/d1d7ffabd6f4054cd824111058af95a2301ff04f))
* 창을 닫거나 앱을 끌 때도 bye를 보내 상대가 바로 정리하게 하기 ([#50](https://github.com/Grit03/pairkit/issues/50)) ([374044d](https://github.com/Grit03/pairkit/commit/374044dd8f3566ae79ead436cc0b5694550a42e6))
* 카메라를 켤 때 미리보기와 카메라 선택 팝업 추가 ([0938830](https://github.com/Grit03/pairkit/commit/093883073138fd2cca82a15070b8e7f7b1c7e022))
* 카메라와 마이크가 켜졌는지 상대에게 신호로 알림 ([4e0adfe](https://github.com/Grit03/pairkit/commit/4e0adfee92acfc6a57a8d08a56fb4dc41dd8c932))
* 카메라와 마이크를 끈 채 입장하고 켤 때 권한을 확인하도록 변경 ([55682ea](https://github.com/Grit03/pairkit/commit/55682ea19d7633dbfbf8cf4c1cc082f709b0ce30))
* 통화 복구 단계와 소요 시간을 진단 로그에 기록 ([#59](https://github.com/Grit03/pairkit/issues/59)) ([d8cb2f5](https://github.com/Grit03/pairkit/commit/d8cb2f5dee66703f1a2b911074ea88723422f83d))
* 통화 연결, 협상, 미디어 흐름을 진단 로그에 남기기 ([#26](https://github.com/Grit03/pairkit/issues/26)) ([5b02210](https://github.com/Grit03/pairkit/commit/5b02210b50a1ba2aefb6d5df613688a78d5f374d))
* 통화 중 상태 메시지를 DataChannel로 보내고 시그널링에는 협상만 남기기 ([#45](https://github.com/Grit03/pairkit/issues/45)) ([124bcad](https://github.com/Grit03/pairkit/commit/124bcadce40a0f7a38b37ac2420511ab10ecc8c7))
* 통화 중에 새로 들어온 사람은 busy로 돌려보내기 ([#52](https://github.com/Grit03/pairkit/issues/52)) ([7349817](https://github.com/Grit03/pairkit/commit/7349817cef61c2309292380cacef35cd831f05fb))
* 통화 화면과 로비에 진단 정보 복사, 로그 폴더 열기 메뉴 추가 ([127a818](https://github.com/Grit03/pairkit/commit/127a818f310db1a0fd7cb48907ea3a79e302c299))
* 통화 화면에 앱 이름이 있는 상단 바 추가 ([#17](https://github.com/Grit03/pairkit/issues/17)) ([a70aae5](https://github.com/Grit03/pairkit/commit/a70aae5702b580220c8a3967ad4e2689260c8439))
* 통화 화면을 기본 화면과 분할 화면 중에서 고를 수 있게 추가 ([8024523](https://github.com/Grit03/pairkit/commit/80245237a784c1e20511e925018e6964db613373))
* 통화 화면을 기본 화면과 분할 화면 중에서 고를 수 있게 추가 ([0eeb905](https://github.com/Grit03/pairkit/commit/0eeb905621fdd6074106da24bf488fd9dca54e5f))
* 통화를 끝내면 DataChannel로 bye를 보내 상대가 바로 정리하게 하기 ([#49](https://github.com/Grit03/pairkit/issues/49)) ([be32a1e](https://github.com/Grit03/pairkit/commit/be32a1ef98907f30822fc747a04300552c97553e))
* 화면 공유 버튼, 선택 창, 상대 화면 보기 화면 추가 ([68d642a](https://github.com/Grit03/pairkit/commit/68d642a8b3354b3ea83f58ef4e80717609c6a164))
* 화면 공유 선택 창에 "컴퓨터 소리도 공유" 옵션과 권한 안내 추가 ([61ded00](https://github.com/Grit03/pairkit/commit/61ded001dcfdebc5a95229f92f4d686c6e7606df))
* 화면 공유 소리를 screen_share_audio 트랙으로 캡처하고 화면과 같은 스트림으로 주고받음 ([4893701](https://github.com/Grit03/pairkit/commit/4893701c885c3d6854527c749573b95e27548ebd))
* 화면 공유 소리를 음악용 비트레이트(96kbps)로 보냄 ([5244bbc](https://github.com/Grit03/pairkit/commit/5244bbc3d285fd6dd138edacbe9476f8f2315fb7))
* 화면 공유 중 화면과 사람을 Discord처럼 타일로 나눠 보기 ([f646a40](https://github.com/Grit03/pairkit/commit/f646a40f84657f24f8f1028421c2c6c9b499b13a))
* 화면 공유 중에도 화질과 컴퓨터 소리를 바꿀 수 있는 설정 메뉴 추가 ([#22](https://github.com/Grit03/pairkit/issues/22)) ([cb0f27e](https://github.com/Grit03/pairkit/commit/cb0f27e5701261a845e038d3dab52f99b6734d63))
* 화면 공유 트랙을 카메라와 따로 주고받고 글자가 선명하게 보이도록 화질 설정 ([eb18458](https://github.com/Grit03/pairkit/commit/eb18458bd66b0fbdea59cf0ebf0bcdbcfbac4169))
* 화면 공유에 macOS 시스템 소리 함께 공유 ([e6d6dd9](https://github.com/Grit03/pairkit/commit/e6d6dd9ffc03bed1948bfe2ac30b7c9be47e8f29))
* 환경 변수로 TURN 서버 설정 지원 ([0c22814](https://github.com/Grit03/pairkit/commit/0c22814e3ca4dbf7f2d411cbc9ad6433d2c18fac))


### Bug Fixes

* GPU 프로세스가 뜬 뒤에 시작 환경을 기록하기 ([7415718](https://github.com/Grit03/pairkit/commit/7415718ff045dfc6f185c578fb38d8b8280d89cf))
* P2P 연결 전에 소켓이 다시 붙으면 협상을 처음부터 다시 하기 ([#56](https://github.com/Grit03/pairkit/issues/56)) ([6fd9a9a](https://github.com/Grit03/pairkit/commit/6fd9a9a943f20a1b4814ab8660e521ee84965d13)), closes [#55](https://github.com/Grit03/pairkit/issues/55)
* 네트워크 전환 뒤 같은 ID로 시그널링을 다시 연결해 통화 복구 ([#58](https://github.com/Grit03/pairkit/issues/58)) ([0842535](https://github.com/Grit03/pairkit/commit/0842535a84a0cc4ce9b2879cc2847e4c7f4b8457))
* 릴리스 워크플로우의 키체인 환경 변수 설정 오류 수정 ([#70](https://github.com/Grit03/pairkit/issues/70)) ([3ec0b73](https://github.com/Grit03/pairkit/commit/3ec0b7366f92bdef765468cc4da2492350e47d85))
* 모달 안쪽을 클릭해도 창이 닫히던 문제 수정 ([#20](https://github.com/Grit03/pairkit/issues/20)) ([3aeccad](https://github.com/Grit03/pairkit/commit/3aeccad32b7d3514cb9c2dbf092686ae6e2b33ed))
* 방 코드 복사 실패 수정과 실패 안내 토스트 추가 ([5bef135](https://github.com/Grit03/pairkit/commit/5bef13561f6cfa351c1e8eacce41583f056ea338))
* 방 코드 복사가 클립보드 권한 거부로 실패하던 문제 수정 ([d625d74](https://github.com/Grit03/pairkit/commit/d625d74135942294c95dae7d7051737e463f3912))
* 상대의 첫 device-state를 받을 때까지 "연결 중"으로 보여 주기 ([#48](https://github.com/Grit03/pairkit/issues/48)) ([6c730bc](https://github.com/Grit03/pairkit/commit/6c730bcd4e8bb427cfedfec851de8f1fdca11539))
* 자동 생성 CHANGELOG를 포맷팅 검사에서 제외 ([#71](https://github.com/Grit03/pairkit/issues/71)) ([327ca19](https://github.com/Grit03/pairkit/commit/327ca19470d2e8d84cc21a701d7d1e87a33c7ec7))
* 첫 협상은 impolite 쪽만 offer를 보내 재입장 뒤 "연결 중"에서 멈추지 않게 하기 ([#42](https://github.com/Grit03/pairkit/issues/42)) ([e6c1b04](https://github.com/Grit03/pairkit/commit/e6c1b04a13e79958d142b1084f4d1295fee2eb72)), closes [#39](https://github.com/Grit03/pairkit/issues/39)
* 패키징한 macOS 앱에서 카메라 권한 팝업이 뜨지 않는 문제 수정 ([0f6c889](https://github.com/Grit03/pairkit/commit/0f6c8893d95c4dfc88e1220ded63f4aab03f2b53))
* 화면 공유 창이 로딩 후 흔들리지 않게 하고 카드 아래 여백 제거 ([#21](https://github.com/Grit03/pairkit/issues/21)) ([e58666c](https://github.com/Grit03/pairkit/commit/e58666ca4a96d36699aa8e602895db2701e3ddab))


### Performance Improvements

* 미니 창일 때 상대에게 낮은 해상도로 송출 요청 ([97ad016](https://github.com/Grit03/pairkit/commit/97ad016d8f891f26be46ad4fa6135a5c7fbaf232))
* 창 콘솔이 같은 줄을 쏟아내도 로그 파일이 덮이지 않게 하기 ([#60](https://github.com/Grit03/pairkit/issues/60)) ([8303df1](https://github.com/Grit03/pairkit/commit/8303df18fc85c653313b4be3c452c57577f2e913))
* 카메라를 끄면 장치를 닫아서 캡처와 인코딩을 멈추기 ([#64](https://github.com/Grit03/pairkit/issues/64)) ([00cf4b2](https://github.com/Grit03/pairkit/commit/00cf4b223f6e571e74e650651f97d26ba86e2b16))
* 통화가 안정적일 때는 통화 통계를 30초마다 한 번만 기록하기 ([#62](https://github.com/Grit03/pairkit/issues/62)) ([0a498e9](https://github.com/Grit03/pairkit/commit/0a498e94d8ae56d1959e7c9a0c438ba65d4b9485))
* 하드웨어 코덱 우선 선택과 1080p 송출로 화질 개선 ([428878e](https://github.com/Grit03/pairkit/commit/428878efd90aa762a5b29e326c1fbda7f78eb5f2))
