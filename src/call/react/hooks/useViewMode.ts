import { useCallback, useState } from 'react';

// 'spotlight': the other person fills the screen, you float in a corner.
// 'split': both of you side by side at the same size.
export type ViewMode = 'spotlight' | 'split';

const STORAGE_KEY = 'pairkit:view-mode';

const readSavedMode = (): ViewMode => {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'split'
      ? 'split'
      : 'spotlight';
  } catch {
    return 'spotlight';
  }
};

// The chosen layout sticks across calls, like Meet's layout setting.
export const useViewMode = () => {
  const [viewMode, setViewMode] = useState<ViewMode>(readSavedMode);

  const toggleViewMode = useCallback(() => {
    setViewMode((current) => {
      const next = current === 'split' ? 'spotlight' : 'split';
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Not saved; the layout still changes for this call.
      }
      return next;
    });
  }, []);

  return { viewMode, toggleViewMode };
};
