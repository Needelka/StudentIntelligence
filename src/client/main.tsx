import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/geist";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/onest";
import "@fontsource-variable/geist-mono";
import "./styles/app.css";
import "./styles/dash.css";
import "./styles/landing3d.css";
import "./styles/x.css";
import "./styles/skin.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { loadDict, pathLang, preferredLang } from "./i18n";
import "./styles/peek.css";
import "./styles/theme.css";
import "./styles/onboard.css";

const lang = pathLang();
if (!lang) {
  const rest = location.pathname === "/" ? "" : location.pathname;
  location.replace(`/${preferredLang()}${rest}${location.search}${location.hash}`);
} else {
  void loadDict(lang).then(() =>
    createRoot(document.getElementById("root")!).render(
      <StrictMode>
        <App />
      </StrictMode>,
    ),
  );
}
