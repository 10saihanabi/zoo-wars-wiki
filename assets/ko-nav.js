// The sleeping bear changes costumes by season (JST); load the shared decoration script.
(() => {
  const script = document.createElement('script');
  script.src = new URL('sleeping-bear-season.js?v=20261231', document.currentScript.src).href;
  script.async = true;
  document.head.append(script);
})();
// Keep Korean and Japanese analytics in the same GA4 property, with the same privacy rules.
(() => {
  if (window.__wikiAnalyticsLoaded || navigator.doNotTrack === '1') return;
  window.__wikiAnalyticsLoaded = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', 'G-5JH3MV1JNZ', {
    page_location: location.origin + location.pathname,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://www.googletagmanager.com/gtag/js?id=G-5JH3MV1JNZ';
  document.head.appendChild(script);
})();
(() => {
  // Keep the actual deck hash or search parameters when switching the counterpart page.
  document.querySelectorAll('[data-language-counterpart]').forEach(link => {
    const sync = () => {
      const target = new URL(link.href);
      if (location.hash.startsWith('#deck=')) target.hash = location.hash;
      if (/find-decks\.html$/.test(location.pathname)) target.search = location.search;
      link.href = target.href;
    };
    sync();
    link.addEventListener('click', sync);
  });
})();
