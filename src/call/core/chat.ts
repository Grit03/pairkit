// Longer text is not sent, and dropped when received: one message stays
// well inside what a data channel delivers in one piece (16 KiB).
// https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Using_data_channels#understanding_message_size_limits
export const CHAT_MAX_LENGTH = 2000;

// Ids come from crypto.randomUUID (36 characters); anything longer is not
// ours.
const CHAT_ID_MAX_LENGTH = 64;

// What either side can put under a message, in the order the picker shows.
export const REACTIONS = ['heart', 'thumbs-up', 'laugh', 'wow', 'sad'] as const;
export type Reaction = (typeof REACTIONS)[number];

// A chat message as this side keeps it. The sender stamps the id and sends
// it with the text, so a reaction names the same message on both sides.
// Each side stamps its own time. Each side has at most one reaction on a
// message; null when there is none.
export type ChatMessage = {
  id: string;
  text: string;
  isMine: boolean;
  sentAt: number;
  myReaction: Reaction | null;
  theirReaction: Reaction | null;
};

export const isChatId = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= CHAT_ID_MAX_LENGTH;

export const isReaction = (value: unknown): value is Reaction =>
  REACTIONS.includes(value as Reaction);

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
