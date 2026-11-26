# Reseller program

## Local preview and management

- Customer area: /reseller. Visitors can read the program; an account is required to apply or redeem a code.
- Administration: /admin/resellers. Existing ADMIN authorization protects every query and mutation.
- Configure the program in Settings, including all four languages, terms, benefits, application availability, WhatsApp destination and code lifetime. An empty WhatsApp value falls back to the existing store configuration. Zero expiry days means no expiry.
- Review an application in Applications. Approval alone never grants membership.
- Generate a code for an approved application. It is bound to that applicant's account, displayed once, and stored only as a SHA-256 hash. Copy/share it immediately. Generating a replacement revokes earlier unused codes for that account.
- The applicant signs into that account and redeems the code. Membership persists independently of CUSTOMER/ADMIN roles.
- Suspend, revoke or reactivate existing memberships in Reseller accounts. Suspension/revocation also revokes unused codes. A suspended or revoked account cannot use a code to bypass the administrator's decision.
- Configure each product in Products and Pricing or the existing product editor. Each existing product/package/duration remains its own purchasable record. A reseller price must be positive and no higher than retail. Enable the reseller flag explicitly.
- Confirm payments manually in Reseller Orders after verifying receipt externally. Only confirmed payments count toward revenue/spending. This does not charge a customer or implement payment processing.

## Checkout behavior

The reseller area reuses CartProvider with a per-account storage key, existing product visuals, payment-method dialog, WhatsApp message builder, and Order/OrderItem tables. It does not duplicate products. The ordinary cart remains independent.

The server checks the authenticated account, live membership, program availability, eligible products, configured prices and payment method inside a serializable transaction. Expected client prices are only comparison values: changed prices require refreshing/reviewing. Database prices determine all totals and order snapshots. Repeated requests with the same idempotency key reuse the same draft.

WhatsApp opens only after validation. The customer reviews and sends the message. Nothing is sent automatically, stock is not reserved, and payment is not inferred from opening WhatsApp. Order history shows the latest 50 records, preserved when membership is suspended. Reviewing an old selection uses current availability and prices.

## Storage and migration

Migration: prisma/migrations/20261124090000_reseller_program/migration.sql

Adds ResellerApplication, ResellerMembership, ResellerCode, ResellerSettings and ResellerAudit; adds optional reseller pricing and a default-false flag to Product; adds reseller identification, manual paidAt and payment method to Order. Existing data and regular prices are preserved. No new secrets, dependencies, or environment variables are required.

Only the local Docker PostgreSQL database was migrated during implementation. Production has NOT been modified.

For an approved deployment, back up the production database and run the existing deployment migration step, npm run db:migrate, before serving the new application. Generate Prisma with npm run db:generate if installation has not already done so. Do not reset or reseed production. Review the framework security advisory reported by the build before production deployment.

## Security and privacy

- Codes use 128 random bits, server-side hashing, expiry/revocation checks and atomic consumption.
- Existing database-backed rate limits protect applications, redemption and checkout.
- User input is bounded and rendered as text; WhatsApp destinations are numeric and messages URL encoded.
- Public catalog DTOs contain regular prices only. Private catalog reads require live membership and authenticated pages are private/no-store.
- Settings and membership/pricing/approval/payment mutations are admin-only and audited. Notes and code hashes are not returned to customers.
- No reseller code changes user roles. Existing authentication, Google sign-in and normal customer orders remain in place.
- Previously viewed prices cannot be erased from a person's screen or memory; all new private catalog reads and checkout requests enforce current access.

## Verification

Run npm run db:validate, npm test, npm run lint and npm run build.

Local transaction integration:

    node --env-file=.env.local --conditions=react-server --import tsx tests/reseller.integration.ts

Local Chrome acceptance (start the application at http://localhost:3325 first):

    node --env-file=.env.local --conditions=react-server --import tsx tests/reseller.browser.ts

The browser test uses the workstation's bundled Playwright runtime and Chrome. It is an explicit local acceptance script, not a new project dependency. Both scripts refuse non-local database hosts and clean up their own test records. The browser script restores prior program settings after its settings tests. Screenshots are written under ignored coverage/reseller.

Coverage includes application/approval/activation, wrong-account and expired/revoked/replayed codes, concurrent redemption, rate limiting, price tampering and changes, idempotent checkout, suspension, normal public-price isolation, WhatsApp handoff, history, admin settings and payment confirmation. Responsive Chrome checks cover 320–1920px, both themes and all four languages. Native iPhone Safari is not covered by these automated Chrome checks.

The applicant saves the form to prepare a WhatsApp message, then explicitly sends it in WhatsApp. The customer page explains that no message is sent automatically. My Users also displays membership status and links to its administration controls.
