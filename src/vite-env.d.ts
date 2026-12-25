/** Vite's `?raw` suffix imports a file's text. Used to bundle docs/USER-GUIDE.md into the app. */
declare module '*.md?raw' {
  const text: string;
  export default text;
}

interface ImportMetaEnv {
  /** Set to 1 when building a copy for live use: a first visit starts empty instead of loading the demo. */
  readonly VITE_START_EMPTY?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
