import { SendHorizontal, X } from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import {
  CHAT_MAX_LENGTH,
  showsSentTime,
  toChatText,
  type Reaction,
} from '../../core/chat';
import { useChat } from '../hooks/useChat';
import { loadChatWidth, saveChatWidth } from '../settings';
import { ReactionChips, ReactionPicker } from './ChatReactions';
import { ChatResizeHandle } from './ChatResizeHandle';

const timeFormat = new Intl.DateTimeFormat('ko-KR', {
  hour: 'numeric',
  minute: '2-digit',
});

// The chat beside the call: what was said, and a box to write more.
export function ChatPanel({ onClose }: { onClose: () => void }) {
  const { messages, canSend, send, react } = useChat();
  const [draft, setDraft] = useState('');
  const [width, setWidth] = useState(loadChatWidth);
  const listRef = useRef<HTMLOListElement>(null);
  const canSubmit = canSend && toChatText(draft) !== null;

  // The newest message stays in view.
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (send(draft)) setDraft('');
  };

  // Enter sends, Shift+Enter starts a new line. Enter that ends a Korean
  // (IME) composition only commits the syllable.
  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey) return;
    if (event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  };

  return (
    <aside className="chat-panel" aria-label="채팅" style={{ width }}>
      <ChatResizeHandle
        width={width}
        onResize={setWidth}
        onResizeEnd={(endWidth) => {
          setWidth(endWidth);
          saveChatWidth(endWidth);
        }}
      />
      <header className="chat-header">
        <h2>채팅</h2>
        <button
          type="button"
          className="chat-close"
          aria-label="채팅 닫기"
          onClick={onClose}
        >
          <X aria-hidden />
        </button>
      </header>
      {messages.length ? (
        <ol ref={listRef} className="chat-messages" aria-live="polite">
          {messages.map((message, index) => {
            const { id, text, isMine, sentAt } = message;
            const showsTime = showsSentTime(message, messages[index + 1]);
            const onReact = (reaction: Reaction | null) => react(id, reaction);
            return (
              <li
                key={id}
                className="chat-message"
                data-mine={isMine}
                data-shows-time={showsTime}
              >
                <div className="chat-bubble-row">
                  <p className="chat-bubble">{text}</p>
                  {showsTime && (
                    <time dateTime={new Date(sentAt).toISOString()}>
                      {timeFormat.format(sentAt)}
                    </time>
                  )}
                  {canSend && (
                    <ReactionPicker message={message} onReact={onReact} />
                  )}
                </div>
                <ReactionChips message={message} onReact={onReact} />
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="chat-empty">
          {canSend
            ? '보낸 메시지는 통화가 끝나면 사라져요.'
            : '상대방과 연결되면 메시지를 보낼 수 있어요.'}
        </p>
      )}
      <form className="chat-form" onSubmit={submit}>
        <textarea
          className="chat-input"
          aria-label="메시지"
          placeholder="메시지 보내기"
          rows={1}
          maxLength={CHAT_MAX_LENGTH}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={handleKeyDown}
          autoFocus
        />
        <button
          type="submit"
          className="chat-send"
          aria-label="보내기"
          disabled={!canSubmit}
        >
          <SendHorizontal aria-hidden />
        </button>
      </form>
    </aside>
  );
}
