# Supabase Cached Egress audit — 2026-12-04

## Scope and status
Read-only review of storefront and checkout polling in `main`; one low-risk client polling reduction prepared on branch `audit/reduce-order-status-polling`. No merge, deployment, Vercel/domain/Supabase settings or billing changes.

## Evidence in code
- `app.js` loads catalog once on page startup from `/rest/v1/storefront_products`; no recurring catalog refresh loop found in the inspected loader.
- Product cards use `<img loading="lazy">`; lazy loading limits initial image fetches but does not resize/compress assets or guarantee browser/CDN cache behavior.
- Checkout confirmation loop called `/api/order-status` up to 90 times at 3-second intervals (~4.5 min).
- Return-page confirmation loop called the same endpoint up to 40 times at 3-second intervals (~2 min).
- `api/order-status.js` queries `web_orders` for each call and, while unpaid and having `mp_order_id`, calls Mercado Pago Orders API to reconcile status. Thus repeated browser polling can amplify database/API work; each response is small JSON, not by itself proof of large egress.
- `gestao-app/Loja.jsx` loads `/api/catalog` once on mount. No repeating catalog polling was seen in the inspected component.
- Static showcase images and product image URLs may contribute transfer depending on actual file size, caching, traffic and repeated visits; repo inspection alone cannot establish bytes served.

## Hypotheses, not confirmed causes
1. Large product images or weak cache headers/cache-busting could produce substantial Storage egress.
2. Checkout polling/reconciliation could create unnecessary repeated API/database requests, especially if many buyers leave a payment page open.
3. Traffic, bots, browser reloads, image gallery requests, or clients not honoring cache may explain peaks. Need Supabase logs/analytics and actual Storage object sizes/request counts to confirm.
4. No code evidence currently ties the 24.31 GB total or Nov 24/26/27 peaks to a single culprit.

## Branch change for review
- Checkout status polling: 90 × 3s → 12 × 5s (maximum ~60s).
- Return-page polling: 40 × 3s → 10 × 5s (maximum ~50s).
- This reduces status endpoint calls per flow materially, but can show “not confirmed yet” sooner if webhook/reconciliation is delayed. Payment must still be verified server-side; client status is not authoritative.
- No webhook or server fulfillment logic changed. No deployment performed.

## Next validation
- Review branch diff and test pending/paid/rejected payments, delayed Pix confirmation, return URLs and repeated visits.
- Inspect image dimensions/bytes and response Cache-Control; optimize/rescale images and ensure stable URLs/cache policy.
- When access permits, correlate Supabase Storage/API request logs with Nov 24, 26, 27 and identify top objects/routes. Free-plan usage detail may be limited.
- Consider moving payment reconciliation to verified webhook/controlled server process with idempotency, rather than doing Mercado Pago lookup on every client poll.
