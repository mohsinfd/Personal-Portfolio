import path from "path";
import { readFile } from "node:fs/promises";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(() => {
  return {
    base: "/",
    server: {
      host: "0.0.0.0",
    },
    plugins: [
      react(),
      {
        name: "portfolio-prerender-routes",
        configurePreviewServer(server) {
          server.middlewares.use((request, response, next) => {
            const url = new URL(request.url || "/", "http://localhost");
            const pathname = url.pathname.replace(/\/$/, "");
            if (
              ["/work/bankkaro", "/work/fanclash", "/cs2-collection"].includes(
                pathname,
              )
            )
              request.url = `${pathname}/index.html${url.search}`;
            else if (pathname && !path.extname(pathname)) {
              readFile(
                path.resolve(
                  server.config.root,
                  server.config.build.outDir,
                  "404.html",
                ),
                "utf8",
              )
                .then((html) => {
                  response.statusCode = 404;
                  response.setHeader(
                    "Content-Type",
                    "text/html; charset=utf-8",
                  );
                  response.end(html);
                })
                .catch(next);
              return;
            }
            next();
          });
        },
      },
    ],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "."),
      },
    },
  };
});
