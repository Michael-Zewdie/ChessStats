import { useState } from "react";
import { Link } from "react-router-dom";
import { WrappedService } from "../../lib/services/WrappedService";
import { trackWrappedButtonClick } from "../../lib/utils/analytics";

const seenKey = (year: number) => `chessstats:wrapped-seen:${year}`;

/**
 * Dashboard entry to the Wrapped page. Pulses until this browser has opened Wrapped once,
 * and reports each click to analytics as `wrapped_button_click` (label: desktop / mobile).
 */
export function WrappedEntryButton({ username, placement }: { username: string; placement: "desktop" | "mobile" }) {
  const year = WrappedService.defaultYear();
  const [seen] = useState(() => {
    try {
      return localStorage.getItem(seenKey(year)) === "1";
    } catch {
      return false;
    }
  });

  return (
    <Link
      to={`/profile/${username}/wrapped`}
      className={`wrapped-entry wrapped-entry--${placement}${seen ? " wrapped-entry--seen" : ""}`}
      onClick={() => {
        trackWrappedButtonClick(placement, username);
        try {
          localStorage.setItem(seenKey(year), "1");
        } catch {
          // Private mode: it just keeps pulsing.
        }
      }}
    >
      <span className="wrapped-entry-knight" aria-hidden="true">♞</span>
      {placement === "mobile" ? `Your ${year} Wrapped` : `${year} Wrapped`}
      <span className="wrapped-entry-arrow" aria-hidden="true">→</span>
    </Link>
  );
}
