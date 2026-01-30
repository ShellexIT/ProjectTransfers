import { useEffect } from "react";

/**
 * Hook that shows browser confirmation when closing tab
 * 
 * @param enabled - Whether the warning is active
 */
export function useTabCloseWarning(enabled: boolean = true) {
  useEffect(() => {
    if (!enabled) return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // Modern browsers ignore custom messages, but this is still required
      event.returnValue = "";
      return "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [enabled]);
}

export default useTabCloseWarning;