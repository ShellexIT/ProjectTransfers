import { useEffect, useState } from "react";
import { useNavigation } from "react-router-dom";


export default function LoadingBar() {
  const navigation = useNavigation();
  const isNavigating = navigation.state === "loading";
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    let timeout: ReturnType<typeof setTimeout>;

    if (isNavigating) {
      setVisible(true);
      setProgress(0);

      // Animate progress from 0 to 90
      interval = setInterval(() => {
        setProgress((prev) => {
          if (prev >= 90) {
            clearInterval(interval);
            return 90;
          }
          // Slow down as we approach 90
          const increment = Math.max(1, (90 - prev) / 10);
          return Math.min(90, prev + increment);
        });
      }, 100);
    } else if (visible) {
      // Complete the animation
      setProgress(100);

      // Hide after animation completes
      timeout = setTimeout(() => {
        setVisible(false);
        setProgress(0);
      }, 200);
    }

    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [isNavigating, visible]);

  if (!visible && progress === 0) {
    return null;
  }

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        height: "3px",
        zIndex: 9999,
        backgroundColor: "var(--muted)",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          height: "100%",
          width: `${progress}%`,
          backgroundColor: "var(--primary)",
          transition: isNavigating
            ? "width 0.1s ease-out"
            : "width 0.2s ease-in-out",
          boxShadow: "0 0 8px var(--primary)",
        }}
      />
    </div>
  );
}