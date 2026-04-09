import { useEffect, useState } from 'react';
import type { Toast, ToastVariant } from './ToastContext';

interface ToastItemProps {
  toast: Toast;
  onDismiss: (_id: string) => void;
}

const variantConfig: Record<
  ToastVariant,
  { bg: string; border: string; text: string; icon: string; progressBar: string }
> = {
  success: {
    bg: 'bg-emerald-50 dark:bg-emerald-950/60',
    border: 'border-emerald-200 dark:border-emerald-800',
    text: 'text-emerald-800 dark:text-emerald-200',
    icon: '✓',
    progressBar: 'bg-emerald-500',
  },
  error: {
    bg: 'bg-red-50 dark:bg-red-950/60',
    border: 'border-red-200 dark:border-red-800',
    text: 'text-red-800 dark:text-red-200',
    icon: '✕',
    progressBar: 'bg-red-500',
  },
  warning: {
    bg: 'bg-amber-50 dark:bg-amber-950/60',
    border: 'border-amber-200 dark:border-amber-800',
    text: 'text-amber-800 dark:text-amber-200',
    icon: '⚠',
    progressBar: 'bg-amber-500',
  },
  info: {
    bg: 'bg-blue-50 dark:bg-blue-950/60',
    border: 'border-blue-200 dark:border-blue-800',
    text: 'text-blue-800 dark:text-blue-200',
    icon: 'ℹ',
    progressBar: 'bg-blue-500',
  },
};

export function ToastItem({ toast, onDismiss }: ToastItemProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const config = variantConfig[toast.variant];

  useEffect(() => {
    // Trigger enter animation on next frame
    const enterTimer = requestAnimationFrame(() => setIsVisible(true));
    return () => cancelAnimationFrame(enterTimer);
  }, []);

  const handleDismiss = () => {
    setIsExiting(true);
    setTimeout(() => onDismiss(toast.id), 200);
  };

  return (
    <div
      role="alert"
      className={[
        'pointer-events-auto rounded-lg border shadow-lg overflow-hidden',
        'transition-all duration-200 ease-out',
        config.bg,
        config.border,
        isVisible && !isExiting
          ? 'translate-x-0 opacity-100'
          : 'translate-x-4 opacity-0',
      ].join(' ')}
    >
      <div className="flex items-start gap-3 p-4">
        {/* Icon */}
        <span
          className={[
            'flex-shrink-0 w-5 h-5 flex items-center justify-center',
            'rounded-full text-xs font-bold',
            config.text,
          ].join(' ')}
          aria-hidden="true"
        >
          {config.icon}
        </span>

        {/* Message */}
        <p className={['flex-1 text-sm font-medium leading-snug', config.text].join(' ')}>
          {toast.message}
        </p>

        {/* Dismiss */}
        <button
          type="button"
          onClick={handleDismiss}
          className={[
            'flex-shrink-0 w-5 h-5 flex items-center justify-center',
            'rounded-sm opacity-60 hover:opacity-100',
            'transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2',
            'focus-visible:outline-current',
            config.text,
          ].join(' ')}
          aria-label="Dismiss notification"
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 12 12"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <line x1="2" y1="2" x2="10" y2="10" />
            <line x1="10" y1="2" x2="2" y2="10" />
          </svg>
        </button>
      </div>

      {/* Progress bar */}
      <div className="h-0.5 w-full bg-black/5 dark:bg-white/5">
        <div
          className={['h-full rounded-full', config.progressBar].join(' ')}
          style={{
            animation: `toast-progress ${toast.duration}ms linear forwards`,
          }}
        />
      </div>
    </div>
  );
}