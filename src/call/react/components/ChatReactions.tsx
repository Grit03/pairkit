import { SmilePlus } from 'lucide-react';
import { useId, useRef } from 'react';
import { REACTIONS, type ChatMessage, type Reaction } from '../../core/chat';
import { REACTION_LABELS, ReactionIcon } from './ReactionIcon';

type ReactProps = {
  message: ChatMessage;
  // Puts my reaction on the message, or takes it off (null).
  onReact: (reaction: Reaction | null) => void;
};

// Choosing the reaction I already have takes it off; any other replaces it.
const toggle = (mine: Reaction | null, chosen: Reaction) =>
  mine === chosen ? null : chosen;

// A button beside the bubble that opens the five reactions above it. The
// popover closes on Escape or a click outside by itself.
export function ReactionPicker({ message, onReact }: ReactProps) {
  const id = useId();
  const pickerRef = useRef<HTMLDivElement>(null);

  const choose = (reaction: Reaction) => {
    onReact(toggle(message.myReaction, reaction));
    pickerRef.current?.hidePopover();
  };

  return (
    <>
      <button
        type="button"
        className="reaction-open"
        aria-label="반응 남기기"
        popoverTarget={id}
      >
        <SmilePlus aria-hidden />
      </button>
      <div ref={pickerRef} id={id} className="reaction-picker" popover="auto">
        {REACTIONS.map((reaction) => (
          <button
            key={reaction}
            type="button"
            aria-label={REACTION_LABELS[reaction]}
            aria-pressed={message.myReaction === reaction}
            title={REACTION_LABELS[reaction]}
            onClick={() => choose(reaction)}
          >
            <ReactionIcon reaction={reaction} />
          </button>
        ))}
      </div>
    </>
  );
}

// The reactions under a message, one chip per kind with how many of us
// chose it. A chip sets my reaction to its kind, or takes mine off.
export function ReactionChips({ message, onReact }: ReactProps) {
  const { myReaction, theirReaction } = message;
  const kinds = REACTIONS.filter(
    (kind) => kind === myReaction || kind === theirReaction,
  );
  if (!kinds.length) return null;

  return (
    <div className="reaction-chips">
      {kinds.map((kind) => {
        const count =
          Number(kind === myReaction) + Number(kind === theirReaction);
        return (
          <button
            key={kind}
            type="button"
            className="reaction-chip"
            aria-label={`${REACTION_LABELS[kind]} ${count}`}
            aria-pressed={kind === myReaction}
            onClick={() => onReact(toggle(myReaction, kind))}
          >
            <ReactionIcon reaction={kind} />
            {count > 1 && <span>{count}</span>}
          </button>
        );
      })}
    </div>
  );
}
