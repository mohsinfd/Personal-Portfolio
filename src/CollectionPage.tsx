import { useContext, useMemo, useState } from "react";
import { ArrowLeft, Moon, Search, Sun, X } from "lucide-react";
import { Link } from "react-router-dom";
import { INVENTORY_DATA } from "./inventoryData";
import { ThemeContext } from "./App";

const categories = [
  "Legacy",
  "Iconic",
  "Modern Premium",
  "Collector",
  "Medals & Coins",
];

function InventoryImage({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="inventory-image">
      {failed ? (
        <span>Image unavailable</span>
      ) : (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}

export default function CollectionPage() {
  const { isDark, toggleTheme } = useContext(ThemeContext);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All items");
  const filtered = useMemo(
    () =>
      INVENTORY_DATA.filter(
        (item) =>
          (category === "All items" || item.category === category) &&
          `${item.name} ${item.wear}`
            .toLowerCase()
            .includes(query.trim().toLowerCase()),
      ),
    [query, category],
  );

  return (
    <div className="collection-page page-width">
      <div className="collection-page-nav">
        <Link to="/#personal" className="quiet-link">
          <ArrowLeft size={16} aria-hidden="true" />
          Back to home
        </Link>
        <button
          type="button"
          className="icon-button"
          onClick={toggleTheme}
          aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
        >
          {isDark ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </div>
      <header className="collection-intro">
        <p>Outside work / Counter-Strike</p>
        <h1>
          CS2 collection<span className="name-period">.</span>
        </h1>
        <p>
          I've played since 1.6 and Condition Zero. FanClash brought me back to
          CS:GO, and the collection grew from there.
        </p>
      </header>
      <div className="collection-tools">
        <div className="collection-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            aria-label="Search collection"
            placeholder="Search the collection"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {query && (
            <button
              type="button"
              className="icon-button"
              aria-label="Clear search"
              onClick={() => setQuery("")}
            >
              <X size={15} />
            </button>
          )}
        </div>
        <select
          aria-label="Filter collection by category"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
        >
          <option>All items</option>
          {categories.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <span className="inventory-count" role="status">
          {filtered.length} {filtered.length === 1 ? "item" : "items"}
        </span>
      </div>
      {filtered.length === 0 ? (
        <div className="collection-empty">
          <h2>No matching items.</h2>
          <button
            className="text-link"
            type="button"
            onClick={() => {
              setQuery("");
              setCategory("All items");
            }}
          >
            Clear filters
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      ) : (
        categories.map((group) => {
          const items = filtered.filter((item) => item.category === group);
          if (!items.length) return null;
          return (
            <section key={group} className="inventory-section">
              <div className="inventory-heading">
                <h2>{group}</h2>
                <span>{items.length}</span>
              </div>
              <div className="inventory-grid">
                {items.map((item) => (
                  <article key={item.name} className="inventory-item">
                    <InventoryImage src={item.imageUrl} alt={item.name} />
                    <h3>{item.name}</h3>
                    <div className="inventory-details">
                      {item.wear && <span>{item.wear}</span>}
                      {item.float && <span>{item.float}</span>}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          );
        })
      )}
      <footer className="collection-footer">
        <Link to="/#personal" className="quiet-link">
          <ArrowLeft size={16} aria-hidden="true" />
          Back to Mohsin's site
        </Link>
        <span>Personal collection</span>
      </footer>
    </div>
  );
}
