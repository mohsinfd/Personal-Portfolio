import { WORK_DATA } from "./work";

const person = {
  "@type": "Person",
  name: "Mohsin Dingankar",
  url: "https://mohsinfd.com/",
  jobTitle: "Product Lead, BankKaro",
  worksFor: { "@type": "Organization", name: "CashKaro / BankKaro" },
  sameAs: [
    "https://www.linkedin.com/in/mohsindingankar",
    "https://github.com/mohsinfd",
  ],
};

export function getPageMeta(pathname: string) {
  pathname = pathname.replace(/\/+$/, "") || "/";
  const work = WORK_DATA.find((item) => pathname === `/work/${item.id}`);
  const collection = pathname === "/cs2-collection";
  const home = pathname === "/";
  const url = `https://mohsinfd.com${home ? "/" : pathname}`;
  const title = work
    ? `${work.company} | Work by Mohsin Dingankar`
    : collection
      ? "CS2 Collection | Mohsin Dingankar"
      : home
        ? "Mohsin Dingankar | Product Leader"
        : "Page Not Found | Mohsin Dingankar";
  const description = work
    ? work.summary
    : collection
      ? "A personal Counter-Strike collection, built over years of playing."
      : "Mohsin Dingankar leads product at BankKaro and great.cards. Previously Head of Product at FanClash and co-founder of HotelsAroundYou. Selected work in fintech, APIs, recommendations, and live gaming.";
  const schema = home
    ? {
        "@context": "https://schema.org",
        "@type": "ProfilePage",
        name: title,
        url,
        mainEntity: person,
      }
    : work
      ? {
          "@context": "https://schema.org",
          "@type": "CreativeWork",
          name: work.headline,
          description,
          url,
          author: person,
          about: { "@type": "Organization", name: work.company },
        }
      : {
          "@context": "https://schema.org",
          "@type": collection ? "CollectionPage" : "WebPage",
          name: title,
          description,
          url,
          author: person,
        };
  return {
    title,
    description,
    url,
    schema,
    type: home ? "profile" : "website",
    robots:
      home || work || collection
        ? "index, follow, max-image-preview:large"
        : "noindex, follow",
  };
}
