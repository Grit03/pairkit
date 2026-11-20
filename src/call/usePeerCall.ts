import { useCallback, useEffect, useRef, useState } from 'react';
import {
  applySenderLimits,
  getPreferredVideoCodecs,
  preferVideoCodecs,
} from './mediaQuality';
import { createSignaling, type SignalMessage } from './signaling';

// STUN finds the public address (direct P2P). TURN relays media when P2P is
// blocked (symmetric NAT, strict firewalls), so it is added only when configured.
// https://developer.mozilla.org/en-US/docs/Web/API/RTCPeerConnection/RTCPeerConnection#iceservers
// ponytail: TURN credentials are baked into the build. Have the signaling
// server hand out short-lived credentials before shipping publicly.
const { VITE_TURN_URLS, VITE_TURN_USERNAME, VITE_TURN_CREDENTIAL } = import.meta
  .env;
const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  ...(VITE_TURN_URLS
    ? [
        {
          urls: VITE_TURN_URLS.split(','),
          username: VITE_TURN_USERNAME,
          credential: VITE_TURN_CREDENTIAL,
        },
      ]
    : []),
];

// https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia
const MEDIA_CONSTRAINTS: MediaStreamConstraints = {
  audio: {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
  },
  video: {
    width: { ideal: 1920 },
    height: { ideal: 1080 },
    frameRate: { ideal: 30 },
  },
};

export type CallStatus =
  | 'preparing'
  | 'waiting'
  | RTCPeerConnectionState
  | 'room-full'
  | 'signaling-lost'
  | 'error';

export const usePeerCall = (roomCode: string) => {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [status, setStatus] = useState<CallStatus>('preparing');
  // Latest height we want the peer to send; survives peer reconnects.
  const myMaxVideoHeightRef = useRef<number | null>(null);
  const sendVideoRequestRef = useRef<() => void>(() => {});

  useEffect(() => {
    const myId = crypto.randomUUID();
    const signaling = createSignaling(roomCode);
    sendVideoRequestRef.current = () => {
      if (remoteId)
        signaling.send({
          type: 'video-request',
          senderId: myId,
          maxHeight: myMaxVideoHeightRef.current,
        });
    };
    let stream: MediaStream | null = null;
    let peer: RTCPeerConnection | null = null;
    let remoteId: string | null = null;
    let peerMaxVideoHeight: number | null = null;
    let isDisposed = false;

    // Perfect negotiation state.
    // https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Perfect_negotiation
    let isPolite = false;
    let isMakingOffer = false;
    let isIgnoringOffer = false;
    let isSettingRemoteAnswerPending = false;

    const closePeer = () => {
      peer?.close();
      peer = null;
      remoteId = null;
      peerMaxVideoHeight = null;
      setRemoteStream(null);
      setStatus('waiting');
    };

    const openPeer = (
      localStream: MediaStream,
      videoCodecs: RTCRtpCodec[],
      otherId: string,
    ) => {
      const connection = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      peer = connection;
      remoteId = otherId;
      // Any deterministic tie-break works; both sides compute the opposite result.
      isPolite = myId > otherId;

      connection.onnegotiationneeded = async () => {
        try {
          isMakingOffer = true;
          await connection.setLocalDescription();
          signaling.send({
            type: 'description',
            senderId: myId,
            description: connection.localDescription!.toJSON(),
          });
        } catch (error) {
          console.error(error);
        } finally {
          isMakingOffer = false;
        }
      };
      connection.onicecandidate = ({ candidate }) =>
        signaling.send({
          type: 'candidate',
          senderId: myId,
          candidate: candidate?.toJSON() ?? null,
        });
      connection.ontrack = ({ streams }) => setRemoteStream(streams[0]);
      connection.onconnectionstatechange = () => {
        setStatus(connection.connectionState);
        if (connection.connectionState !== 'connected') return;
        applySenderLimits(connection, peerMaxVideoHeight);
        sendVideoRequestRef.current();
      };

      for (const track of localStream.getTracks())
        connection.addTrack(track, localStream);
      // Before the first offer, which is created in onnegotiationneeded.
      preferVideoCodecs(connection, videoCodecs);
    };

    const handleSignal = async (
      message: SignalMessage,
      localStream: MediaStream,
      videoCodecs: RTCRtpCodec[],
    ) => {
      if (message.senderId === myId) return;

      if (message.type === 'join') {
        if (message.senderId === remoteId) return;
        closePeer(); // ponytail: 1:1 only, a newcomer replaces the current peer.
        signaling.send({ type: 'join', senderId: myId });
        openPeer(localStream, videoCodecs, message.senderId);
        return;
      }
      if (message.senderId !== remoteId || !peer) return;
      if (message.type === 'leave') return closePeer();
      if (message.type === 'video-request') {
        peerMaxVideoHeight = message.maxHeight;
        if (peer.connectionState === 'connected')
          applySenderLimits(peer, peerMaxVideoHeight);
        return;
      }

      const connection = peer;
      try {
        if (message.type === 'description') {
          const { description } = message;
          const isReadyForOffer =
            !isMakingOffer &&
            (connection.signalingState === 'stable' ||
              isSettingRemoteAnswerPending);
          isIgnoringOffer =
            !isPolite && description.type === 'offer' && !isReadyForOffer;
          if (isIgnoringOffer) return;

          isSettingRemoteAnswerPending = description.type === 'answer';
          await connection.setRemoteDescription(description);
          isSettingRemoteAnswerPending = false;
          if (description.type === 'offer') {
            await connection.setLocalDescription();
            signaling.send({
              type: 'description',
              senderId: myId,
              description: connection.localDescription!.toJSON(),
            });
          }
          return;
        }
        try {
          await connection.addIceCandidate(message.candidate ?? undefined);
        } catch (error) {
          if (!isIgnoringOffer) throw error;
        }
      } catch (error) {
        console.error(error);
      }
    };

    Promise.all([
      navigator.mediaDevices.getUserMedia(MEDIA_CONSTRAINTS),
      getPreferredVideoCodecs(),
    ])
      .then(([mediaStream, videoCodecs]) => {
        if (isDisposed) {
          mediaStream.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = mediaStream;
        setLocalStream(mediaStream);
        setStatus('waiting');
        signaling.subscribe(
          (message) => handleSignal(message, mediaStream, videoCodecs),
          (reason) => {
            if (reason === 'room-full') setStatus('room-full');
            // An established call keeps going: media is P2P, not via the server.
            else if (!peer) setStatus('signaling-lost');
          },
        );
        signaling.send({ type: 'join', senderId: myId });
      })
      .catch((error) => {
        console.error(error);
        if (!isDisposed) setStatus('error');
      });

    // Release everything: close() ends ICE/transports, stop() frees the camera.
    // https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamTrack/stop
    return () => {
      isDisposed = true;
      signaling.send({ type: 'leave', senderId: myId });
      signaling.close();
      peer?.close();
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [roomCode]);

  const requestRemoteMaxHeight = useCallback((maxHeight: number | null) => {
    myMaxVideoHeightRef.current = maxHeight;
    sendVideoRequestRef.current();
  }, []);

  return { localStream, remoteStream, status, requestRemoteMaxHeight };
};
