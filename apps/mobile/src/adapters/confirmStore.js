import { create } from 'zustand';

export const useConfirmStore = create((set, get) => ({
  dialog: null,

  openConfirm(options = {}) {
    const prev = get().dialog;
    if (prev) prev.resolve(false);
    const normalized = typeof options === 'string'
      ? { title: '', message: options, confirmLabel: '확인', cancelLabel: '취소', danger: false }
      : {
          title: options.title || '',
          message: options.message || '',
          confirmLabel: options.confirmLabel || '확인',
          cancelLabel: options.cancelLabel || '취소',
          danger: Boolean(options.danger),
        };
    return new Promise((resolve) => {
      set({ dialog: { ...normalized, resolve } });
    });
  },

  closeConfirm(result) {
    const current = get().dialog;
    if (!current) return;
    set({ dialog: null });
    current.resolve(Boolean(result));
  },
}));
