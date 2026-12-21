import { useEffect, useState } from 'react';
import { useAppStore } from '@kkinilog/core';

export default function Toast() {
  const toast = useAppStore((s) => s.toast);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(Boolean(toast));
  }, [toast]);

  if (!toast) return null;

  return (
    <div role="status" className={`toast ${visible ? 'visible' : ''}`}>
      {toast}
    </div>
  );
}
