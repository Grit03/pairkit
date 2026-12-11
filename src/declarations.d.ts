/// <reference types="@electron-forge/plugin-vite/forge-vite-env" />
// Vite's own module types: CSS imports, and assets (.wav, .png, ...)
// imported as their URL.
/// <reference types="vite/client" />

interface Window {
  desktop: import('./preload').DesktopApi;
}

interface ImportMetaEnv {
  readonly VITE_SIGNALING_URL?: string;
  readonly VITE_TURN_URLS?: string;
  readonly VITE_TURN_USERNAME?: string;
  readonly VITE_TURN_CREDENTIAL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
