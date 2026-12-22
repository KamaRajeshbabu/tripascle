(() => {
  if (navigator.doNotTrack === "1") return;
  const query = new URLSearchParams(location.search);
  if (query.has("_preview") || location.hostname.endsWith("-draft.hatchable.site")) return;
  if (!("PerformanceObserver" in window)) return;

  const metrics = new Map();
  let sent = false;
  const path = location.pathname || "/";
  const nav = performance.getEntriesByType("navigation")[0];
  if (nav && Number.isFinite(nav.responseStart) && nav.responseStart > 0) {
    metrics.set("TTFB", Math.max(0, nav.responseStart - nav.requestStart));
  }

  const observe = (type, callback, options = {}) => {
    try {
      const observer = new PerformanceObserver(list => callback(list.getEntries()));
      observer.observe({ type, buffered: true, ...options });
    } catch (_) {}
  };

  observe("largest-contentful-paint", entries => {
    for (const entry of entries) metrics.set("LCP", entry.startTime);
  });

  let clsSessionValue = 0;
  let clsSessionStart = 0;
  let clsLastShift = 0;
  let maxCls = 0;
  observe("layout-shift", entries => {
    for (const entry of entries) {
      if (entry.hadRecentInput) continue;
      if (!clsSessionStart || entry.startTime - clsLastShift > 1000 || entry.startTime - clsSessionStart > 5000) {
        clsSessionValue = 0;
        clsSessionStart = entry.startTime;
      }
      clsSessionValue += entry.value;
      clsLastShift = entry.startTime;
      maxCls = Math.max(maxCls, clsSessionValue);
    }
    metrics.set("CLS", maxCls);
  });

  let maxInteractionDuration = 0;
  observe("event", entries => {
    for (const entry of entries) {
      if (entry.interactionId && entry.duration > maxInteractionDuration) {
        maxInteractionDuration = entry.duration;
      }
    }
    if (maxInteractionDuration > 0) metrics.set("INP_PROXY", maxInteractionDuration);
  }, { durationThreshold: 16 });

  const flush = () => {
    if (sent || !metrics.size) return;
    sent = true;
    const body = JSON.stringify({
      path,
      metrics: Array.from(metrics, ([name, value]) => ({ name, value: Math.round(value * 100) / 100 }))
    });
    const blob = new Blob([body], { type: "application/json" });
    if (navigator.sendBeacon && navigator.sendBeacon("/api/analytics/vitals", blob)) return;
    fetch("/api/analytics/vitals", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true
    }).catch(() => {});
  };

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
  }, { once: true });
  window.addEventListener("pagehide", flush, { once: true });
})();
