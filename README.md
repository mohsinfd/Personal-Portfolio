# Mohsin Dingankar Portfolio

Personal site for Mohsin Dingankar. Selected product work at BankKaro / great.cards and FanClash, earlier experience, personal game projects, a CS2 collection, and a downloadable resume.

## Stack

React 19, TypeScript, Vite, React Router, Tailwind CSS, and Lucide icons. Inter and JetBrains Mono handle typography. Motion uses CSS and respects reduced-motion preferences; scrolling stays native.

## Development

Requires Node.js 22 or newer.

```bash
npm ci
npm run dev
```

## Verification

```bash
npm run check
npm run build
npm test
npm run preview
```

The build generates HTML for the homepage, both work pages, and the collection. It includes route-specific metadata, canonical URLs, and structured data. Tests check the generated content, internal links, local assets, sitemap, host rewrites, and social image.

## Content

- `src/data/work.ts`: work summaries, decisions, responsibilities, and outcomes.
- `src/data/experience.ts`: earlier employers and scope.
- `src/data/demos.ts`: personal projects. Private builds have no repository link.
- `src/data/personal.ts` and `src/inventoryData.ts`: personal copy and collection.
- `src/constants.ts`: plain-text resume. `npm run resume:pdf` regenerates the PDF.
- `src/data/seo.ts`: page metadata and structured data.

Career outcomes come from the existing resume. Do not add invented metrics, testimonials, or claims of sole attribution. Keep private documents, credentials, and family-project assets out of the public repository.

## Hosting

Vercel serves `dist`. Explicit rewrites serve the generated work and collection pages; an exported 404 handles unknown paths. Local preview uses the same page mapping. Production remains connected to `main`.
