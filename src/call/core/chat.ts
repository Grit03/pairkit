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

// Whether the message shows its time: the last of a run from one side in
// one clock minute. The next message from the same side in the same minute
// shows the time for both.
export const showsSentTime = (
  message: ChatMessage,
  next: ChatMessage | undefined,
) =>
  !next ||
  next.isMine !== message.isMine ||
  minuteOf(next.sentAt) !== minuteOf(message.sentAt);

// Time zone offsets are whole minutes, so this splits on the minute the
// clock shows.
const minuteOf = (time: number) => Math.floor(time / 60_000);
