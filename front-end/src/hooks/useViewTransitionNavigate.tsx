import { useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";

type TransitionType = "fade" | "slide-left" | "slide-right" | "slide-up" | "none";

interface NavigateOptions {
  replace?: boolean;
  transition?: TransitionType;
}


export function useViewTransitionNavigate() {
  const navigate = useNavigate();
  const location = useLocation();

  const navigateWithTransition = useCallback(
    (to: string, options?: NavigateOptions) => {
      const { replace = false, transition = "fade" } = options || {};

      if (location.pathname === to) return;

      if (!document.startViewTransition || transition === "none") {
        navigate(to, { replace });
        return;
      }

      document.documentElement.dataset.transition = transition;

      const viewTransition = document.startViewTransition(() => {
        navigate(to, { replace });
      });

      viewTransition.finished.then(() => {
        delete document.documentElement.dataset.transition;
      }).catch(() => {
        delete document.documentElement.dataset.transition;
      });
    },
    [navigate, location.pathname]
  );

  return navigateWithTransition;
}


export function isViewTransitionSupported(): boolean {
  return typeof document !== "undefined" && "startViewTransition" in document;
}

export function useViewTransition() {
  const navigate = useViewTransitionNavigate();
  
  return {
    navigate,
    isSupported: isViewTransitionSupported(),
  };
}

export default useViewTransitionNavigate;