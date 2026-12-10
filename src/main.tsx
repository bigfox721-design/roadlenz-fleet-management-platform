import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import "leaflet/dist/leaflet.css";
import "./index.css";
import { normalisePathToHash } from "@/lib/routeNormalise";
import App from "./App";

/* Turn "/track" into "/#/track" before the router boots (see routeNormalise). */
normalisePathToHash();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
