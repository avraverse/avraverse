// Vite and Vitest load "?raw" imports as the file's text.
declare module "*.js?raw" {
  const content: string;
  export default content;
}
