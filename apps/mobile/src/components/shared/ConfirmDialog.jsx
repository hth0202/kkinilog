import { useConfirmStore } from '../../adapters/confirmStore';
import { useDialog } from '../../hooks/useDialog';
import { useHistoryBack } from '../../hooks/useHistoryBack';

function ConfirmDialogContent({ dialog, onClose }) {
  const dialogRef = useDialog(() => onClose(false));
  useHistoryBack(() => onClose(false));

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center px-5">
      <div className="fixed inset-0 bg-ink/[0.35]" onClick={() => onClose(false)} />
      <div
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={dialog.title ? 'confirm-title' : undefined}
        aria-describedby="confirm-message"
        tabIndex={-1}
        className="relative z-10 w-full max-w-[340px] rounded-xl bg-surface p-5 shadow-sheet"
      >
        {dialog.title && (
          <h2 id="confirm-title" className="text-body font-bold text-ink mb-2">
            {dialog.title}
          </h2>
        )}
        <p id="confirm-message" className="text-13 text-muted leading-relaxed whitespace-pre-line">
          {dialog.message}
        </p>
        <div className="flex gap-2 mt-5">
          <button
            type="button"
            onClick={() => onClose(false)}
            className="flex-1 min-h-tap rounded-lg bg-surface-ui text-muted font-semibold text-caption"
          >
            {dialog.cancelLabel}
          </button>
          <button
            type="button"
            onClick={() => onClose(true)}
            className={`flex-1 min-h-tap rounded-lg font-semibold text-caption ${
              dialog.danger ? 'bg-coral-dark text-bg' : 'bg-primary-dark text-bg shadow-primary'
            }`}
          >
            {dialog.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ConfirmDialog() {
  const dialog = useConfirmStore((s) => s.dialog);
  const closeConfirm = useConfirmStore((s) => s.closeConfirm);

  if (!dialog) return null;
  return <ConfirmDialogContent dialog={dialog} onClose={closeConfirm} />;
}
