/** Vite's `?raw` suffix imports a file's text. Used to bundle docs/USER-GUIDE.md into the app. */
declare module '*.md?raw' {
  const text: string;
  export default text;
}
