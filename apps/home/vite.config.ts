import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vitest/config";
import { readBuildInfo } from "../../scripts/build-info.mjs";

const linksHtml = "/links/index.html";
const roadmapHtml = "/roadmap/index.html";

/** Vite serves `/links/` from the folder, but `/links` needs a rewrite on the way in. */
const serveLinksPage = (): Plugin => {
  const rewrite = (url: string | undefined): string | undefined => {
    if (url === "/links" || url === "/links/") return linksHtml;
    if (url === "/roadmap" || url === "/roadmap/") return roadmapHtml;
    return url;
  };
  return {
    name: "serve-links-page",
    configureServer(server) {
      server.middlewares.use((request, _response, next) => {
        request.url = rewrite(request.url) ?? request.url;
        next();
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use((request, _response, next) => {
        request.url = rewrite(request.url) ?? request.url;
        next();
      });
    },
  };
};

export default defineConfig({
  plugins: [serveLinksPage()],
  define: { __BUILD_INFO__: JSON.stringify(readBuildInfo()) },
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL("./index.html", import.meta.url)),
        links: fileURLToPath(new URL("./links/index.html", import.meta.url)),
        roadmap: fileURLToPath(new URL("./roadmap/index.html", import.meta.url)),
      },
    },
  },
  // Vitest empties CSS files by default; the design tests read the real ones.
  test: { css: true },
});
