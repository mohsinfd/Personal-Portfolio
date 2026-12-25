import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "vite";
import { parse, parseFragment, serialize } from "parse5";

const renderDirectory = "node_modules/.cache/portfolio-prerender";
await build({
  build: {
    ssr: "src/entry-server.tsx",
    outDir: renderDirectory,
    emptyOutDir: true,
    rollupOptions: { output: { entryFileNames: "entry-server.mjs" } },
  },
});

function find(node, predicate) {
  if (predicate(node)) return node;
  for (const child of node.childNodes || []) {
    const match = find(child, predicate);
    if (match) return match;
  }
}

function hasAttribute(node, name, value) {
  return node.attrs?.some(
    (attribute) => attribute.name === name && attribute.value === value,
  );
}

function setAttribute(node, name, value) {
  if (!node) throw new Error(`Missing HTML node for ${name}`);
  const attribute = node.attrs.find((item) => item.name === name);
  if (attribute) attribute.value = value;
  else node.attrs.push({ name, value });
}

{
  const { render, getPageMeta } = await import(
    pathToFileURL(path.resolve(renderDirectory, "entry-server.mjs")).href
  );
  const template = await readFile("dist/index.html", "utf8");
  for (const route of [
    "/",
    "/work/bankkaro",
    "/work/fanclash",
    "/cs2-collection",
    "/404",
  ]) {
    const document = parse(template);
    const meta = getPageMeta(route);
    const title = find(document, (node) => node.tagName === "title");
    title.childNodes = [
      { nodeName: "#text", value: meta.title, parentNode: title },
    ];
    setAttribute(
      find(
        document,
        (node) =>
          node.tagName === "link" && hasAttribute(node, "rel", "canonical"),
      ),
      "href",
      meta.url,
    );
    for (const [attribute, name, value] of [
      ["name", "description", meta.description],
      ["name", "robots", meta.robots],
      ["property", "og:title", meta.title],
      ["property", "og:description", meta.description],
      ["property", "og:url", meta.url],
      ["property", "og:type", meta.type],
      ["name", "twitter:title", meta.title],
      ["name", "twitter:description", meta.description],
    ])
      setAttribute(
        find(
          document,
          (node) =>
            node.tagName === "meta" && hasAttribute(node, attribute, name),
        ),
        "content",
        value,
      );
    const schema = find(
      document,
      (node) =>
        node.tagName === "script" &&
        hasAttribute(node, "type", "application/ld+json"),
    );
    schema.childNodes = [
      {
        nodeName: "#text",
        value: JSON.stringify(meta.schema).replace(/</g, "\\u003c"),
        parentNode: schema,
      },
    ];
    const root = find(document, (node) => hasAttribute(node, "id", "root"));
    root.childNodes = parseFragment(render(route)).childNodes;
    root.childNodes.forEach((node) => {
      node.parentNode = root;
    });
    const destination =
      route === "/404"
        ? "dist/404.html"
        : route === "/"
          ? "dist/index.html"
          : path.join("dist", route.slice(1), "index.html");
    await mkdir(path.dirname(destination), { recursive: true });
    await writeFile(destination, serialize(document));
    process.stdout.write(`Prerendered ${route}\n`);
  }
}
