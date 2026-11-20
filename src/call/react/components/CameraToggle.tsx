import { useState } from 'react';
import { useLocalParticipant } from '../hooks/useLocalParticipant';
import { loadAlwaysPreviewCamera } from '../localMedia';
import { CameraPreviewDialog } from './CameraPreviewDialog';
import { TrackToggle } from './TrackToggle';

// The camera button: turning it on shows a preview first (unless the user
// switched that off, or the window is too small for it).
export function CameraToggle({ canPreview = true }: { canPreview?: boolean }) {
  const { localParticipant } = useLocalParticipant();
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const showsPreview = canPreview && loadAlwaysPreviewCamera();

  return (
    <>
      <TrackToggle
        source="camera"
        onTurnOn={showsPreview ? () => setIsPreviewOpen(true) : undefined}
      />
      {isPreviewOpen ? (
        <CameraPreviewDialog
          onConfirm={(track) => {
            localParticipant.publishTrack('camera', track);
            setIsPreviewOpen(false);
          }}
          onCancel={() => setIsPreviewOpen(false)}
        />
      ) : null}
    </>
  );
}
