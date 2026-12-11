import { useEffect, useEffectEvent } from 'react';
import messageSound from '../../../assets/sounds/message.wav';
import { RoomEvent } from '../../core/Room';
import { useRoomContext } from '../RoomContext';

// Below their voice, so a message never talks over them.
const SOUND_VOLUME = 0.5;

// A short sound when their message comes in where you may not see it:
// the chat is not shown, or another app is in front.
export const useMessageSound = (isChatShown: boolean) => {
  const room = useRoomContext();

  const playIfUnseen = useEffectEvent((sound: HTMLAudioElement) => {
    const latest = room.chatMessages.at(-1);
    if (!latest || latest.isMine) return;
    if (isChatShown && document.hasFocus()) return;
    // From the start, so messages close together each get their sound.
    sound.currentTime = 0;
    sound.play().catch(console.error);
  });

  useEffect(() => {
    const sound = new Audio(messageSound);
    sound.volume = SOUND_VOLUME;
    const handleChange = () => playIfUnseen(sound);
    room.on(RoomEvent.ChatMessagesChanged, handleChange);
    return () => {
      room.off(RoomEvent.ChatMessagesChanged, handleChange);
    };
  }, [room]);
};
