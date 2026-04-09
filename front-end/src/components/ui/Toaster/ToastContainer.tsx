import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Toast } from './ToastContext';
import { ToastItem } from './ToastItem';

interface ToastContainerProps {
  toasts: Toast[];
  onDismiss: (_id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  return createPortal(
    <div
      aria-live="polite"
      aria-label="Notifications"
      role="region"
      className="fixed bottom-6 right-4 z-[9999] flex flex-col-reverse gap-3 pointer-events-none"
      style={{ maxWidth: '24rem', width: '100%' }}
    >
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>,
    document.body
  );
}