// Vite and Vitest load "?raw" imports as the file's text.
declare module "*.js?raw" {
  const content: string;
  export default content;
}

declare module "*.html?raw" {
  const content: string;
  export default content;
}

declare module "*_headers?raw" {
  const content: string;
  export default content;
}

declare module "*.css?raw" {
  const content: string;
  export default content;
}

declare module "*.webmanifest?raw" {
  const content: string;
  export default content;
}
