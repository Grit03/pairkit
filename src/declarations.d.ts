/// <reference types="@electron-forge/plugin-vite/forge-vite-env" />
declare module '*.css';
// Bundled by Vite: the import is the file's URL.
declare module '*.wav' {
  const url: string;
  export default url;
}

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
