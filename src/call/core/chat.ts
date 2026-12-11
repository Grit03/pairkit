// Longer text is not sent, and dropped when received: one message stays
// well inside what a data channel delivers in one piece (16 KiB).
// https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Using_data_channels#understanding_message_size_limits
export const CHAT_MAX_LENGTH = 2000;

// A chat message as this side keeps it. Each side stamps its own id and
// time, so nothing but the text goes over the data channel.
export type ChatMessage = {
  id: string;
  text: string;
  isMine: boolean;
  sentAt: number;
};

// What the input holds, as it would be sent, or null when there is nothing
// to send.
export const toChatText = (input: string) => {
  const text = input.trim();
  return text && text.length <= CHAT_MAX_LENGTH ? text : null;
};
