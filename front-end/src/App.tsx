import "./App.css";
import { Outlet } from "react-router-dom";
import LoadingBar from "./components/ui/LoadingBar";
import { useTabCloseWarning } from "./hooks/useTabCloseWarning";
import { useUserPreferences } from "./context/UserPreferencesContext";

function App() {
  const { preferences } = useUserPreferences();
  
  // Show browser warning when closing tab (if enabled)
  useTabCloseWarning(preferences.tabCloseWarningEnabled);

  return (
    <>
      <LoadingBar />
      <Outlet />
    </>
  );
}

export default App;