export const access = "public";

export default async function (req, res) {
  res.status(404);
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Content-Security-Policy", "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; upgrade-insecure-requests");
  res.send(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,follow"><title>Page not found — TRIPASCLE</title><link rel="stylesheet" href="/theme.css"><link rel="stylesheet" href="/legal.css"></head>
<body><main class="section"><div class="wrap error-panel"><div class="error-code">TRIPASCLE / 404</div><h1>Not this<br><em>direction.</em></h1><p>The page may have moved, or the address may be incorrect. Return to the main site and continue from there.</p><div class="policy-actions"><a href="/">Back to home ↗</a><a href="/work">Explore the portfolio ↗</a></div></div></main></body></html>`);
}