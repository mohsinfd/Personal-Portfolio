import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { PERSONAL_DATA, CS_SKINS_DATA } from "../data/personal";

export const CS2Collection = () => (
  <div id="personal" className="personal-note">
    <div>
      <h3>Off screen</h3>
      <p>{PERSONAL_DATA.bio}</p>
    </div>
    <Link to="/cs2-collection" className="collection-link">
      <div className="collection-thumbnails" aria-hidden="true">
        {CS_SKINS_DATA.slice(0, 3).map((skin) => (
          <img
            key={skin.id}
            src={skin.imageUrl}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
          />
        ))}
      </div>
      <span>
        My CS2 collection
        <ArrowRight size={16} aria-hidden="true" />
      </span>
    </Link>
  </div>
);
