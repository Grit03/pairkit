// Keeps one window's console from flooding the log file. A page that throws
// in a loop (once: the same error about 140 times a second for three minutes)
// would otherwise fill half the file, push out the calls logged before it,
// and cost the main process one synchronous file write per line.
// Per second, the same line is written at most MAX_REPEATS times and all
// lines together at most MAX_LINES times. What was held back is written as
// one summary line (line -> times skipped) when the second ends.
const WINDOW_MS = 1_000;
// Busiest second in past logs: about 20 lines per window, with the same
// negotiation line up to 3 times while recovering a call.
const MAX_REPEATS = 5;
const MAX_LINES = 50;
// Enough of a skipped line to tell which one it was.
const PREVIEW_LENGTH = 160;

export const createFloodGate = (
  reportSkipped: (skipped: Record<string, number>) => void,
) => {
  let windowStart = -Infinity;
  let written = 0;
  const counts = new Map<string, number>();
  const skipped = new Map<string, number>();
  let flushTimer: ReturnType<typeof setTimeout> | undefined;

  const flush = () => {
    clearTimeout(flushTimer);
    flushTimer = undefined;
    if (skipped.size)
      reportSkipped(
        Object.fromEntries(
          [...skipped].map(([line, count]) => [
            line.slice(0, PREVIEW_LENGTH),
            count,
          ]),
        ),
      );
    windowStart = -Infinity;
    written = 0;
    counts.clear();
    skipped.clear();
  };

  // Calls `write` unless `line` is held back.
  const pass = (line: string, write: () => void) => {
    const now = Date.now();
    if (now - windowStart >= WINDOW_MS) {
      flush();
      windowStart = now;
    }
    const count = (counts.get(line) ?? 0) + 1;
    counts.set(line, count);
    if (count > MAX_REPEATS || written >= MAX_LINES) {
      skipped.set(line, (skipped.get(line) ?? 0) + 1);
      // The summary goes out even if nothing is logged after the flood.
      flushTimer ??= setTimeout(flush, windowStart + WINDOW_MS - now);
      return;
    }
    written += 1;
    write();
  };

  return { pass, flush };
};
