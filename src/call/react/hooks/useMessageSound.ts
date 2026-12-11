import { useEffect, useEffectEvent } from 'react';
import messageSound from '../../../assets/sounds/message.wav';
import { RoomEvent } from '../../core/Room';
import { playSound } from '../playSound';
import { useRoomContext } from '../RoomContext';

// A short sound when their message comes in where you may not see it:
// the chat is not shown, or another app is in front.
export const useMessageSound = (isChatShown: boolean) => {
  const room = useRoomContext();

  const playIfUnseen = useEffectEvent(() => {
    const latest = room.chatMessages.at(-1);
    if (!latest || latest.isMine) return;
    if (isChatShown && document.hasFocus()) return;
    playSound(messageSound);
  });

  useEffect(() => {
    const handleChange = () => playIfUnseen();
    room.on(RoomEvent.ChatMessagesChanged, handleChange);
    return () => {
      room.off(RoomEvent.ChatMessagesChanged, handleChange);
    };
  }, [room]);
};
