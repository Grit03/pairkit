import { useCallback } from 'react';
import type { Reaction } from '../../core/chat';
import { RoomEvent } from '../../core/Room';
import { useRoomContext } from '../RoomContext';
import { useRoomState } from './internal/useRoomState';

const CHAT_EVENTS = [
  RoomEvent.ChatMessagesChanged,
  RoomEvent.ChatReactionsChanged,
  RoomEvent.ParticipantConnected,
  RoomEvent.ParticipantDisconnected,
  RoomEvent.MediaConnectionStateChanged,
] as const;

// The call's chat: what was said, and sending more.
export const useChat = () => {
  const room = useRoomContext();
  const messages = useRoomState(CHAT_EVENTS, (room) => room.chatMessages);
  // Their data channel opens with the first connection and stays open
  // through a reconnect, so a short drop does not disable the input.
  const canSend = useRoomState(
    CHAT_EVENTS,
    (room) => room.remoteParticipant?.hasConnected ?? false,
  );
  // False when it was not sent: the caller keeps the text.
  const send = useCallback(
    (text: string) => room.sendChatMessage(text),
    [room],
  );

  // Adds my reaction, or takes it off. False when it did not go out: what
  // is shown stays as it was.
  const react = useCallback(
    (messageId: string, reaction: Reaction) =>
      room.toggleChatReaction(messageId, reaction),
    [room],
  );

  return { messages, canSend, send, react };
};
