import { afterEach, describe, expect, it, vi } from "vitest";

// analytics.ts reads the measurement ID when it loads, so stub the environment first, then import it.
async function loadWithGtag() {
  vi.resetModules();
  vi.stubEnv("VITE_GA4_MEASUREMENT_ID", "G-TEST");
  const gtag = vi.fn();
  vi.stubGlobal("window", { gtag });
  const analytics = await import("../analytics");
  return { analytics, gtag };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("analytics events", () => {
  it("sends which player's Wrapped was opened, and from where", async () => {
    const { analytics, gtag } = await loadWithGtag();
    analytics.trackWrappedButtonClick("mobile", " Kyle_M ");
    expect(gtag).toHaveBeenCalledWith("event", "wrapped_button_click", expect.objectContaining({
      placement: "mobile",
      chess_username: "kyle_m",
    }));
  });

  it("tags Wrapped page events, searches and profile views with the username", async () => {
    const { analytics, gtag } = await loadWithGtag();
    analytics.trackFeature("view_wrapped", "Hikaru");
    analytics.trackUserSearch("Hikaru ");
    analytics.trackProfileView("hikaru");
    for (const name of ["view_wrapped", "search_user", "view_profile"]) {
      expect(gtag).toHaveBeenCalledWith("event", name, expect.objectContaining({ chess_username: "hikaru" }));
    }
  });
});
