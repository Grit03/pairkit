import { useState } from 'react';
import { useChat } from './useChat';

// How many of their messages came in while the chat was not shown.
export const useUnreadChat = (isShown: boolean) => {
  const { messages } = useChat();
  const [seenCount, setSeenCount] = useState(0);
  // Everything shown counts as read. Adjusting state while rendering keeps
  // the badge from flashing for a frame, as an effect would.
  // https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes
  if (isShown && seenCount !== messages.length) setSeenCount(messages.length);
  if (isShown) return 0;
  return messages.slice(seenCount).filter(({ isMine }) => !isMine).length;
};
