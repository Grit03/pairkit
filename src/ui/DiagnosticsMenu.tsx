import { ClipboardCopy, FolderOpen, LifeBuoy } from 'lucide-react';
import { useId } from 'react';
import { useToast } from './toast';

type DiagnosticsMenuProps = {
  // Where it sits: the call's title bar, or under the lobby card.
  placement: 'header' | 'lobby';
};

// "Something went wrong in the call": the user copies the diagnostics and
// pastes them into a messenger, or opens the log folder to attach the file.
// Reachable both in a call and after leaving it (the log file outlives it).
// A native popover: clicking outside or Esc closes it, focus returns.
// https://developer.mozilla.org/en-US/docs/Web/API/Popover_API
export function DiagnosticsMenu({ placement }: DiagnosticsMenuProps) {
  const menuId = useId();
  const showToast = useToast();

  const copyDiagnostics = async () => {
    try {
      await window.desktop.copyDiagnostics();
      showToast(
        '진단 정보를 복사했어요. 메신저에 붙여 넣어 보내 주세요.',
        'success',
      );
    } catch (error) {
      console.error('Failed to copy diagnostics', error);
      showToast(
        '진단 정보를 복사하지 못했어요. 로그 폴더의 파일을 보내 주세요.',
        'error',
        { label: '로그 폴더 열기', onClick: window.desktop.openLogFolder },
      );
    }
  };

  return (
    <>
      <button
        type="button"
        className="diagnostics-trigger"
        data-placement={placement}
        popoverTarget={menuId}
        aria-label="문제 알리기"
        title="문제 알리기"
      >
        <LifeBuoy aria-hidden />
        {placement === 'lobby' ? '통화에 문제가 있었나요?' : null}
      </button>
      <div
        id={menuId}
        popover="auto"
        className="diagnostics-menu"
        data-placement={placement}
      >
        <p>
          화면이나 소리가 이상했다면 진단 정보를 보내 주세요. 대화 내용과 화면은
          들어가지 않아요.
        </p>
        <button
          type="button"
          popoverTarget={menuId}
          popoverTargetAction="hide"
          onClick={() => void copyDiagnostics()}
        >
          <ClipboardCopy aria-hidden />
          진단 정보 복사
        </button>
        <button
          type="button"
          popoverTarget={menuId}
          popoverTargetAction="hide"
          onClick={window.desktop.openLogFolder}
        >
          <FolderOpen aria-hidden />
          로그 폴더 열기
        </button>
      </div>
    </>
  );
}
