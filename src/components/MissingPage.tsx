import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";

export function MissingPage() {
  return (
    <div className="page-width missing-page">
      <p>404</p>
      <h1>That page is not here.</h1>
      <Link className="text-link" to="/">
        Back to home
        <ArrowUpRight size={16} aria-hidden="true" />
      </Link>
    </div>
  );
}
