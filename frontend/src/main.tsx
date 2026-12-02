import "@fontsource/instrument-sans/400.css";
import "@fontsource/instrument-sans/500.css";
import "@fontsource/instrument-sans/600.css";
import "@fontsource/instrument-sans/700.css";
import "@fontsource/instrument-serif/400-italic.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "@fontsource/jetbrains-mono/600.css";
import "./styles/tokens.css";
import "./styles/global.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AuthGate } from "./auth/AuthGate";
import { AuthProvider } from "./auth/session";
import { ThemeFollower } from "./lib/useTheme";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeFollower />
    <AuthProvider>
      <AuthGate />
    </AuthProvider>
  </StrictMode>,
);
