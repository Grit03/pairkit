// Runs `action` once calls to `run` have stopped for `waitMs`.
// `cancel` drops a run still waiting (call it on cleanup).
export const debounce = (action: () => void, waitMs: number) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return {
    run: () => {
      clearTimeout(timer);
      timer = setTimeout(action, waitMs);
    },
    cancel: () => clearTimeout(timer),
  };
};
