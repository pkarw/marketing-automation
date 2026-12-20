# Upgrade from v0.x to v1.0.0

Zero-downtime checklist for Open Mercato `v0.12+`.

1. Confirm `checkPrivacyCoverage()` reports 0 gaps for `marketing_automation`.
2. Apply `Migration20261226120000_marketing_v100` and the forward-only encryption backfill.
3. Run `mercato entities seed-encryption`, `mercato entities backfill-system-encryption`, and `mercato entities rehash-lookups`.
4. Keep Meta tokens, App Secret, Verify Token and the VAPID private key in `integrations:integration_credentials` only.
5. Switch production queues to Redis/BullMQ so AIMD can see distributed depth.
6. Freeze clients on OpenAPI 3.1 / SDK `1.0.0`. No breaking changes are allowed in the `v1.0.x` series.

SLA and playbook screens stay read-only until a person confirms install, uninstall or an AIMD override.
