import { Button, ConfirmDialog } from '@toss/tds-mobile';
import { useConfirmStore } from '../adapters/confirmStore';

export default function TossConfirmDialog() {
  const dialog = useConfirmStore((s) => s.dialog);
  const closeConfirm = useConfirmStore((s) => s.closeConfirm);

  if (!dialog) return null;

  return (
    <ConfirmDialog
      open
      title={dialog.title}
      description={dialog.message}
      onClose={() => closeConfirm(false)}
      cancelButton={
        <Button color="dark" variant="weak" onClick={() => closeConfirm(false)}>
          {dialog.cancelLabel}
        </Button>
      }
      confirmButton={
        <Button color={dialog.danger ? 'danger' : 'primary'} onClick={() => closeConfirm(true)}>
          {dialog.confirmLabel}
        </Button>
      }
    />
  );
}
