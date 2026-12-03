import type { AnalyticsEvent, UserSearchEvent, ProfileViewEvent, ChartInteractionEvent, ErrorEvent } from '../../Types/analytics';

const GA4_MEASUREMENT_ID = import.meta.env.VITE_GA4_MEASUREMENT_ID;

export const isAnalyticsEnabled = (): boolean => {
  return !!(GA4_MEASUREMENT_ID && typeof window !== 'undefined' && window.gtag);
};

// index.html always loads gtag with the site's measurement ID, so events can be sent whenever
// gtag exists, even if VITE_GA4_MEASUREMENT_ID isn't set. Local development stays quiet unless
// an ID is configured, so testing doesn't end up in the production numbers.
const canSendEvents = (): boolean =>
  typeof window !== 'undefined' && typeof window.gtag === 'function' && (import.meta.env.PROD || !!GA4_MEASUREMENT_ID);

export const trackEvent = (event: AnalyticsEvent): void => {
  if (!canSendEvents()) {
    if (import.meta.env.DEV) console.log('Analytics disabled or not available:', event);
    return;
  }

  try {
    window.gtag('event', event.action, {
      event_category: event.category,
      event_label: event.label,
      value: event.value,
      ...event.params,
    });
    
    if (import.meta.env.DEV) console.log('Analytics event tracked:', event);
  } catch (error) {
    console.warn('Failed to track analytics event:', error);
  }
};

export const trackPageView = (path: string, title?: string): void => {
  if (!isAnalyticsEnabled()) {
    console.log('Page view tracking disabled:', path);
    return;
  }

  try {
    window.gtag('config', GA4_MEASUREMENT_ID!, {
      page_path: path,
      page_title: title || 'ChessStats',
    });
    
    console.log('Page view tracked:', path);
  } catch (error) {
    console.warn('Failed to track page view:', error);
  }
};

// Specific event tracking functions
export const trackUserSearch = (username: string): void => {
  const event: UserSearchEvent = {
    action: 'search_user',
    category: 'chess_stats',
    label: username.toLowerCase(),
    params: { chess_username: username.trim().toLowerCase() },
  };
  trackEvent(event);
};

export const trackProfileView = (username: string): void => {
  const event: ProfileViewEvent = {
    action: 'view_profile',
    category: 'chess_stats',
    label: username.toLowerCase(),
    params: { chess_username: username.trim().toLowerCase() },
  };
  trackEvent(event);
};

export const trackChartInteraction = (chartType: string): void => {
  const event: ChartInteractionEvent = {
    action: 'chart_interaction',
    category: 'chess_stats',
    label: chartType,
  };
  trackEvent(event);
};

export const trackError = (errorType: string, errorMessage?: string): void => {
  const event: ErrorEvent = {
    action: 'error_occurred',
    category: 'chess_stats',
    label: errorMessage ? `${errorType}: ${errorMessage}` : errorType,
  };
  trackEvent(event);
};

// Every event about a player carries its username as `chess_username` (lowercase). To see usernames in
// GA4 reports, register it once: Admin > Custom definitions > Create custom dimension, scope Event,
// event parameter `chess_username`. GA4 only fills it in for events sent after that.

/** Wrapped page and win chain usage (view_wrapped, share_wrapped, search_win_chain, ...); label is the username. */
export const trackFeature = (action: string, username: string): void => {
  const name = username.trim().toLowerCase();
  trackEvent({ action, category: 'chess_stats', label: name, params: { chess_username: name } });
};

/** The "2026 Wrapped" button on the dashboard: which player's Wrapped, opened from desktop or mobile. */
export const trackWrappedButtonClick = (placement: 'desktop' | 'mobile', username: string): void => {
  trackEvent({
    action: 'wrapped_button_click',
    category: 'chess_stats',
    label: placement,
    params: { placement, chess_username: username.trim().toLowerCase() },
  });
};
