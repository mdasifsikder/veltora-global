# Affiliate network adapter contract

This is the mandatory integration standard for every new affiliate network. A provider must not be added by copying the CJ route and renaming it. Implement one provider adapter and run the same conformance tests before enabling it.

## One normalized lifecycle, two separate states

- `affiliate_network_accounts.status` is the publisher/advertiser-program lifecycle: `not_connected | applied | approved | rejected | paused`.
- `affiliate_network_credentials.connection_status` is API credential connectivity: `not_configured | connected | error`.
- A successful API test MUST NOT set an advertiser program to approved or enable the account.
- A publisher-network account being approved does not mean every advertiser program is approved. Each program has its own status.
- Marketplace access, direct brand relationships, and publisher API connectivity are distinct facts. Record them separately; never translate a declined marketplace application into a rejected publisher account.

## Required adapter interface

Every adapter must export:

```js
{
  key, displayName, capabilities,
  testConnection(credentials),
  listPrograms({ credentials, cursor }),
  listProducts({ credentials, programExternalIds, cursor }),
  listConversions({ credentials, from, to, cursor }),
  // Required unless products already contain provider-generated tracking URLs:
  createTrackingLink({ credentials, programExternalId, destinationUrl })
}
```

Each method returns a documented normalized shape and a pagination cursor. Provider-specific response fields stay inside the adapter; the rest of Veltora consumes only normalized records.

## Normalized records

- Program: `externalId, name, status, url, category, epc`.
- Product: `externalId, programExternalId, title, description, category, imageUrl, price, currency, trackingUrl, commissionRate`.
- Conversion: `externalId, productExternalId, commissionAmount, currency, status, occurredAt, correction`.

Provider corrections may carry signed commission deltas. Negative amounts are valid only when the provider explicitly identifies a correction; preserve them as separate idempotent ledger entries so net commission can be reconciled. Manual owner-entered commission records remain non-negative. Keep commission approval status separate from payout stage: `not_ready | approved_not_locked | in_payout_cycle | prepared_for_payment | not_eligible | unknown`. Only the network payout dashboard can confirm funds actually available to withdraw.

Keep the provider's external IDs. Product imports must be idempotent on `network + program + product external ID`; conversion imports must be idempotent on `network + conversion external ID`.

## Publication gate

Auto-publish only if the publisher account is approved, credentials are connected, the specific advertiser program is approved/joined, the provider-generated tracking URL is HTTPS, the image URL is HTTPS, the description has at least 80 factual characters, price/currency are valid, and there is a positive provider EPC or confirmed conversion evidence. Missing data means draft/blocked, never fabricated values.

## Mandatory conformance checks before enabling a network

1. Credential encryption/decryption and no secret logging.
2. Test API success and failure; API success must not alter program approval.
3. Program pagination and status normalization.
4. Product pagination, image, currency, price and tracking-link validation.
5. Duplicate import, refresh and stale-product behavior.
6. Conversion pagination, status mapping, duplicate prevention, signed provider correction handling and payout-stage mapping. Provider-managed statuses must not be editable from the owner UI.
7. Owner-only actions and Emergency Stop enforcement.
8. Rate limits, timeouts, bounded retries and safe error messages.
9. CI build plus all adapter conformance tests.
10. Production smoke test proving one real API connection, one real program status, one real product image/link, and one click redirect before the network is marked operational.

## Non-negotiable rules

- Never mark a brand application submitted unless the provider confirms submission.
- Never mark a program approved based only on API connectivity or feed visibility.
- Never invent EPC, commission rate, price, stock, shipping or conversions.
- Never auto-spend on ads.
- Every network uses the shared owner controls, task logs, idempotency and conversion ledger.
- Add a network only after its own adapter passes the common suite. Do not add the next network until CJ is fully proven end-to-end.
