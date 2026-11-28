import { useCallback, useState } from 'react';
import { loadViewMode, saveViewMode } from '../settings';

// 'spotlight': the other person fills the screen, you float in a corner.
// 'split': both of you side by side at the same size.
export type ViewMode = 'spotlight' | 'split';

// The chosen layout sticks across calls.
export const useViewMode = () => {
  const [viewMode, setViewMode] = useState(loadViewMode);

  // Saved here, in the event: a state updater must stay pure.
  const toggleViewMode = useCallback(() => {
    const next = viewMode === 'split' ? 'spotlight' : 'split';
    saveViewMode(next);
    setViewMode(next);
  }, [viewMode]);

  return { viewMode, toggleViewMode };
};
