import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parse } from "parse5";

const routes = new Map([
  [
    "/",
    {
      file: "dist/index.html",
      heading: "Mohsin Dingankar.",
      title: "Mohsin Dingankar | Product Leader",
      schema: "ProfilePage",
    },
  ],
  [
    "/work/bankkaro",
    {
      file: "dist/work/bankkaro/index.html",
      heading: "Helping people choose a card, not just find one.",
      title: "BankKaro + great.cards | Work by Mohsin Dingankar",
      schema: "CreativeWork",
    },
  ],
  [
    "/work/fanclash",
    {
      file: "dist/work/fanclash/index.html",
      heading: "Fantasy that moves with the match.",
      title: "FanClash | Work by Mohsin Dingankar",
      schema: "CreativeWork",
    },
  ],
  [
    "/cs2-collection",
    {
      file: "dist/cs2-collection/index.html",
      heading: "CS2 collection.",
      title: "CS2 Collection | Mohsin Dingankar",
      schema: "CollectionPage",
    },
  ],
]);

function nodes(root) {
  return [root, ...(root.childNodes || []).flatMap(nodes)];
}
function attribute(node, name) {
  return node.attrs?.find((item) => item.name === name)?.value;
}
function text(node) {
  return node.nodeName === "#text"
    ? node.value
    : (node.childNodes || []).map(text).join("");
}
const pages = new Map();
for (const [route, page] of routes)
  pages.set(route, nodes(parse(await readFile(page.file, "utf8"))));

test("Trailing slashes preserve page metadata and unknown routes are not indexed", async () => {
  const { getPageMeta } = await import(
    pathToFileURL(
      path.resolve("node_modules/.cache/portfolio-prerender/entry-server.mjs"),
    ).href
  );
  for (const route of routes.keys()) {
    assert.equal(getPageMeta(`${route}/`).url, `https://mohsinfd.com${route}`);
    assert.equal(getPageMeta(`${route}/`).title, getPageMeta(route).title);
  }
  assert.equal(getPageMeta("/work/missing").robots, "noindex, follow");
});

for (const [route, page] of routes) {
  test(`${route}: rendered content, metadata, and structured data`, () => {
    const elements = pages.get(route);
    const headings = elements.filter((node) => node.tagName === "h1");
    assert.equal(headings.length, 1);
    assert.equal(text(headings[0]), page.heading);
    assert.equal(
      text(elements.find((node) => node.tagName === "title")),
      page.title,
    );
    assert.equal(
      attribute(
        elements.find(
          (node) =>
            node.tagName === "link" && attribute(node, "rel") === "canonical",
        ),
        "href",
      ),
      `https://mohsinfd.com${route}`,
    );
    assert.ok(
      attribute(
        elements.find(
          (node) =>
            node.tagName === "meta" &&
            attribute(node, "name") === "description",
        ),
        "content",
      ).length > 30,
    );
    const schema = JSON.parse(
      text(
        elements.find(
          (node) =>
            node.tagName === "script" &&
            attribute(node, "type") === "application/ld+json",
        ),
      ),
    );
    assert.equal(schema["@type"], page.schema);
    assert.equal(schema.url, `https://mohsinfd.com${route}`);
    assert.ok(
      elements.some(
        (node) => node.tagName === "main" && attribute(node, "id") === "main",
      ),
    );
  });

  test(`${route}: local links and images resolve`, async () => {
    for (const node of pages.get(route)) {
      if (node.tagName === "a") {
        const href = attribute(node, "href");
        assert.ok(href && href !== "#", "No placeholder links");
        if (/^(https?:|mailto:)/.test(href)) continue;
        const url = new URL(href, `https://mohsinfd.com${route}`);
        if (path.extname(url.pathname))
          await access(path.join("dist", url.pathname));
        else {
          const destination = pages.get(url.pathname);
          assert.ok(destination, `Unknown local route: ${href}`);
          if (url.hash)
            assert.ok(
              destination.some(
                (item) => attribute(item, "id") === url.hash.slice(1),
              ),
              `Missing anchor: ${href}`,
            );
        }
      }
      if (node.tagName === "img") {
        assert.notEqual(attribute(node, "alt"), undefined);
        const src = attribute(node, "src");
        if (src?.startsWith("/")) await access(path.join("dist", src));
      }
    }
  });
}

test("The social image is a real PNG with the declared dimensions", async () => {
  const buffer = await readFile("dist/assets/portfolio-preview.png");
  assert.equal(buffer.subarray(1, 4).toString(), "PNG");
  assert.equal(buffer.readUInt32BE(16), 1200);
  assert.equal(buffer.readUInt32BE(20), 630);
});

test("Card API counts and loan-lender counts remain separate", async () => {
  const home = text(pages.get("/").find((node) => node.tagName === "main"));
  const work = text(
    pages.get("/work/bankkaro").find((node) => node.tagName === "main"),
  );
  const resume = await readFile("src/constants.ts", "utf8");
  assert.ok(
    home.includes(
      "Credit cards: 2 API integrations. Loans: 20+ lenders onboarded, with more than 5 API integrations.",
    ),
  );
  assert.ok(work.includes("More than 5 loan-lender API integrations."));
  assert.ok(
    work.includes(
      "Bank partnerships were already in place across the credit-card offering.",
    ),
  );
  assert.ok(
    resume.includes(
      "Onboarded 20+ lenders to the loans platform, with more than 5 loan-lender API integrations.",
    ),
  );
  assert.ok(
    resume.includes("Built two credit-card API journeys with SBI and Axis."),
  );
  assert.ok(
    ![home, work, resume].some((value) => value.includes("19 lenders")),
  );
});

test("The not-found page has rendered content and is excluded from indexing", async () => {
  const elements = nodes(parse(await readFile("dist/404.html", "utf8")));
  assert.equal(
    text(elements.find((node) => node.tagName === "h1")),
    "That page is not here.",
  );
  assert.equal(
    attribute(
      elements.find(
        (node) =>
          node.tagName === "meta" && attribute(node, "name") === "robots",
      ),
      "content",
    ),
    "noindex, follow",
  );
});

test("The sitemap and host rewrites include all prerendered routes", async () => {
  const sitemap = await readFile("public/sitemap.xml", "utf8");
  const config = JSON.parse(await readFile("vercel.json", "utf8"));
  for (const route of routes.keys()) {
    assert.ok(sitemap.includes(`https://mohsinfd.com${route}</loc>`));
    if (route !== "/")
      assert.ok(
        config.rewrites.some(
          (rewrite) =>
            rewrite.source === route &&
            rewrite.destination === `${route}/index.html`,
        ),
      );
  }
});
