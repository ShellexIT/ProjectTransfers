
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AlertTriangle, Trash2, Info } from "lucide-react";

/* ── Types ────────────────────────────────────────────── */

interface ConfirmOptions {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "default" | "destructive" | "warning";
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

/* ── FIX #3 — Guard against raw i18n keys leaking into UI ── */

/**
 * Returns true if the string looks like an un-translated i18n
 * key path (e.g. "TemplateBuilder.placeholder_list.remove_action").
 * We match on any string that contains at least two dot-separated
 * segments where the first segment is PascalCase — this covers all
 * namespaces used in this project.
 */
const isRawI18nKey = (value: string): boolean => {
  if (!value) return false;
  // Matches patterns like "Namespace.section.key" or "Namespace.key"
  return /^[A-Z][a-zA-Z]+\.[a-zA-Z]/.test(value);
};

/** Safely display a label — falls back to `fallback` if it looks like a raw key. */
const safeLabel = (value: string | undefined, fallback: string): string => {
  if (!value || isRawI18nKey(value)) return fallback;
  return value;
};

/* ── Variant styling ──────────────────────────────────── */

const VARIANT_STYLES: Record<
  NonNullable<ConfirmOptions["variant"]>,
  {
    icon: React.FC<{ className?: string }>;
    iconBg: string;
    btnClass: string;
  }
> = {
  destructive: {
    icon: Trash2,
    iconBg: "bg-destructive/10 text-destructive",
    btnClass:
      "bg-destructive text-destructive-foreground hover:bg-destructive/90",
  },
  // FIX #4 — replaced hardcoded bg-amber-500 / text-amber-600 with
  // CSS variable tokens defined in index.css (:root and .dark).
  warning: {
    icon: AlertTriangle,
    iconBg: "bg-[var(--warning-bg)] text-[var(--warning)]",
    btnClass:
      "bg-[var(--warning)] text-[var(--warning-foreground)] hover:opacity-90",
  },
  default: {
    icon: Info,
    iconBg: "bg-primary/10 text-primary",
    btnClass: "bg-primary text-primary-foreground hover:bg-primary/90",
  },
};

/* ── Provider ─────────────────────────────────────────── */

const ConfirmContext = createContext<ConfirmFn | null>(null);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{
    options: ConfirmOptions;
    resolve: (value: boolean) => void;
  } | null>(null);

  const overlayRef = useRef<HTMLDivElement>(null);
  const confirmBtnRef = useRef<HTMLButtonElement>(null);

  const confirm: ConfirmFn = useCallback(
    (options) =>
      new Promise<boolean>((resolve) => {
        setState({ options, resolve });
      }),
    []
  );

  const handleClose = useCallback(
    (result: boolean) => {
      state?.resolve(result);
      setState(null);
    },
    [state]
  );

  /* Focus trap: auto-focus confirm button on open */
  useEffect(() => {
    if (state) {
      setTimeout(() => confirmBtnRef.current?.focus(), 50);
    }
  }, [state]);

  /* Close on Escape */
  useEffect(() => {
    if (!state) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose(false);
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [state, handleClose]);

  const variant = state?.options.variant || "default";
  const vstyle = VARIANT_STYLES[variant];
  const Icon = vstyle.icon;

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}

      {state && (
        <div
          ref={overlayRef}
          className="fixed inset-0 z-[9998] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
          aria-describedby="confirm-desc"
        >
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm animate-in fade-in duration-150"
            onClick={() => handleClose(false)}
          />

          {/* Dialog */}
          <div className="relative bg-card rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-border animate-in zoom-in-95 fade-in duration-200">
            <div className="p-6">
              <div className="flex items-start gap-4">
                {/* Icon */}
                <div
                  className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${vstyle.iconBg}`}
                >
                  <Icon className="w-6 h-6" />
                </div>

                {/* Text */}
                <div className="flex-1 min-w-0">
                  <h3
                    id="confirm-title"
                    className="text-base font-semibold text-foreground"
                  >
                    {/* FIX #3 — safeLabel prevents raw i18n keys from rendering */}
                    {safeLabel(state.options.title, "Are you sure?")}
                  </h3>
                  {state.options.description && (
                    <p
                      id="confirm-desc"
                      className="text-sm text-muted-foreground mt-1.5 leading-relaxed"
                    >
                      {safeLabel(state.options.description, "")}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-border bg-muted/30">
              <button
                type="button"
                onClick={() => handleClose(false)}
                className="px-5 py-2 text-sm font-medium rounded-xl border border-border text-foreground hover:bg-muted transition-colors"
              >
                {/* FIX #3 — safe fallback for cancel label */}
                {safeLabel(state.options.cancelLabel, "Cancel")}
              </button>
              <button
                ref={confirmBtnRef}
                type="button"
                onClick={() => handleClose(true)}
                className={`px-5 py-2 text-sm font-semibold rounded-xl transition-colors ${vstyle.btnClass}`}
              >
                {/* FIX #3 — safe fallback for confirm label */}
                {safeLabel(state.options.confirmLabel, "Confirm")}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

/* ── Hook ─────────────────────────────────────────────── */

export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext);
  if (!ctx)
    throw new Error("useConfirm must be used within <ConfirmProvider>");
  return ctx;
}