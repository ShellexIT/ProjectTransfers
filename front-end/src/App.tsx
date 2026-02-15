// src/App.tsx
import "./App.css";
import { Outlet } from "react-router-dom";
import LoadingBar from "./components/ui/LoadingBar";
import { useTabCloseWarning } from "./hooks/useTabCloseWarning";
import { useUserPreferences } from "./context/UserPreferencesContext";
import { AvatarProvider } from "./context/avatarContext";

function App() {
  const { preferences } = useUserPreferences();

  useTabCloseWarning(preferences.tabCloseWarningEnabled);

  return (
    <AvatarProvider>
      <LoadingBar />
      <Outlet />
    </AvatarProvider>
  );
}

export default App;