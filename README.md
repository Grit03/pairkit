<div align="center">

<img src="assets/icon.png" width="88" alt="Sailus 아이콘">

Sailus
======

**A space for two.** 방 코드 하나로 시작하는 1:1 화상 통화 데스크톱 앱

[![Release](https://img.shields.io/github/v/release/Grit03/pairkit?label=release)](https://github.com/Grit03/pairkit/releases/latest)
![Platform](https://img.shields.io/badge/platform-macOS%20%7C%20Windows-4E64C2)
![Electron](https://img.shields.io/badge/Electron-45-47848F?logo=electron&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![WebRTC](https://img.shields.io/badge/WebRTC-P2P-333333?logo=webrtc&logoColor=white)

**[설치 페이지](https://grit03.github.io/pairkit/) · [최신 릴리스](https://github.com/Grit03/pairkit/releases/latest)**

</div>

> 통화 기능은 [PairKit](#pairkit) 코어 위에 만들었습니다. 저장소 이름이 `pairkit`인 이유입니다.

## 주요 기능

- **P2P 통화**: 음성, 카메라, 화면이 서버를 거치지 않고 두 기기 사이를 바로 오갑니다.
- **화면 공유**: 창이나 화면 전체를 고르고, 컴퓨터 소리까지 함께 보냅니다.
- **미니 창**: 다른 작업 위에 통화 창을 작게 띄워 둡니다.
- **연결 진단**: 통화 품질과 로그를 모아 문제를 바로 확인합니다.
- **자동 업데이트**: 새 버전을 앱이 직접 받아 옵니다.

## PairKit

PairKit은 Sailus의 1:1 통화 코어입니다. 지금은 별도 패키지가 아니라 `src/call/` 안에 있습니다.

- **`call/core`**: React 없이 동작하는 통화 코어. `Room`이 시그널링과 상대 참가자 연결을 묶고, 참가자와 트랙 변화를 `RoomEvent`로 알립니다.
- **`call/react`**: 코어를 React에 연결하는 계층. 방에 연결해 하위 컴포넌트에 넘겨주는 `CallRoom`, 참가자와 트랙을 읽는 훅, 통화 화면 전체를 담은 `VideoCall`이 있습니다.

Sailus 앱(`App.tsx`)은 방 코드를 입력하는 로비와, `CallRoom` 안에 `VideoCall`을 띄우는 부분만 직접 갖습니다.

## 구조

```
src/
├─ call/core/    # PairKit 코어: Room, PeerConnection, 시그널링
├─ call/react/   # PairKit React 계층: 훅, 컴포넌트, VideoCall
├─ main/         # Electron 메인 프로세스: 화면 공유, 진단
└─ App.tsx       # Sailus 앱 화면
server/          # 시그널링 서버 (WebSocket, Fly.io 배포)
```

두 사람은 시그널링 서버에서 방 코드로 만나 연결 정보만 주고받고, 이후의 미디어는 WebRTC로 직접 오갑니다.

## 개발

Node.js 22.18 이상이 필요합니다.

```bash
npm install
npm run server   # 로컬 시그널링 서버 (ws://localhost:8787)
npm start        # 앱 실행
```

배포된 시그널링 서버를 쓰려면 `.env.example`을 `.env`로 복사합니다.

| 명령                | 설명                 |
| ------------------- | -------------------- |
| `npm run lint`      | oxlint, oxfmt 검사   |
| `npm run typecheck` | 타입 검사            |
| `npm test`          | 시그널링 서버 테스트 |
| `npm run make`      | 설치 파일 빌드       |
