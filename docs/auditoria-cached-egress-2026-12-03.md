# Supabase Cached Egress audit — Neto Store
Date: 2026-12-03
Scope: repository inspection only. No production, Vercel, domain, Supabase settings, billing, or deployment changed.

## Evidence in current default-branch code

- `app.js` storefront requests the `storefront_products` view once at startup:
  `/rest/v1/storefront_products?select=id,name,price,promo_price,image_url,additional_images&order=name.asc`
  If that request fails, it retries with a reduced select (without `promo_price`). No recurring catalog refresh loop was found in the inspected function.
- Catalog card images use `loading="lazy"`; product detail modal uses a normal image element. These load product images from stored `image_url` values. If those URLs point to Supabase Storage, image delivery may contribute egress, but browser cache/CDN headers and actual image sizes/traffic are not available from this repo inspection.
- `app.js` checkout status monitor polls `/api/order-status` up to 90 times, every 3 seconds (~4.5 minutes). A return-from-payment screen polls up to 40 times, every 3 seconds (~2 minutes).
- `api/order-status.js` performs a Supabase `web_orders` lookup on every poll. While an order is not paid and has an `mp_order_id`, it also queries Mercado Pago and may call `finalize_web_order` when reconciliation succeeds. Thus the client polling amplifies backend database requests and external payment checks.
- `api/create-checkout.js` queries product rows, creates `web_orders` and `web_order_items`, then updates `mp_order_id`. It uses service-role access only server-side. This is expected checkout traffic, not a broad catalog download.
- `api/catalog.js` was not found at the checked repository root, so Gestão's `/api/catalog` implementation could not be traced in this pass.
- Previous inspection of Gestão showed one catalog fetch on component mount; no confirmed periodic polling loop was established. This pass did not obtain full Supabase/Vercel request logs.

## Likely contributors (not proven)

1. Product images stored in Supabase Storage, especially large originals or repeated uncached loads, could account for substantial cached egress. Need Storage object sizes, traffic logs, and response/cache headers to confirm.
2. Payment status polling creates repeated Supabase reads. It is a concrete code-level amplification mechanism, but likely only a large egress contributor if many checkout sessions/orders occurred. Egress volume from these small JSON responses alone is unlikely to explain 24.31 GB without unusually high traffic.
3. Repeated visitors/reloads and mobile browsers with low cache retention can multiply catalog and image delivery.
4. No evidence in inspected storefront code of an endless catalog-fetch loop or frequent background product polling.

## Safe recommendations for review

- Change payment polling to exponential/backoff intervals and a shorter browser polling window; show a clear pending state and let webhook/server reconciliation update order status. Keep any periodic server reconciliation bounded.
- Make `order-status` avoid calling Mercado Pago on every browser poll: read local status first; only reconcile on a throttled interval or a dedicated webhook/cron path. Preserve payment validation and fulfillment safeguards.
- Measure and optimize Storage images (resize/compress, WebP/AVIF where supported, thumbnails for cards, cache headers); migrate public product images to a static CDN/object storage only after verifying URLs and access policies.
- Inspect Supabase logs/usage breakdown and Storage analytics for Nov 24, 26, 27; compare REST API bytes vs Storage bytes, top paths, object sizes, cache HIT/MISS and referrers. The code cannot establish the actual source of the 24.31 GB.

## Risk / limitations

- This report is a repository-based diagnosis, not a confirmed root cause. The Supabase usage graph is aggregate and code inspection cannot attribute historical GBs.
- Polling changes touch payment confirmation UX and order finalization; do not merge without testing pending, approved, rejected, Pix, webhook, stock, and duplicate-finalization cases.
- No code behavior was changed in this branch; it contains this audit report for review only.

## Next steps

1. Obtain Supabase logs/usage breakdown for the spike dates and Storage object inventory.
2. Locate the actual deployed/source implementation of `/api/catalog` and inspect Gestão data refresh behavior.
3. Prepare a focused PR for polling reduction and image optimization only after logs support priorities.
4. Validate on preview/staging, then deploy only with explicit owner approval.
