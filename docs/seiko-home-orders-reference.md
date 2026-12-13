# Seiko Home and Orders reference redesign

Uses the app concept in the locked brand guide (`docs/branding/seiko-uniforms/v1/references/02-desktop-and-mobile-app.png`). Lemon `#F5F238`, black `#171A19`, white, and DM Sans remain the brand tokens.

- At 1200px and wider, Home and the Orders list use a persistent lemon navigation rail. At phone widths, their main destinations use bottom navigation. Setup and working forms retain the full available width.
- Summary cards count non-archived orders and the sum of distinct person IDs within each order (falling back to record ID). These are order enrolments, not a deduplicated customer directory across different orders.
- “Due in 7 Days” counts scheduled deliveries from today through the next seven days, excluding orders whose current tracking status is Completed or Cancelled. Overdue orders remain available through the existing filters.
- Orders can be sorted by update time, order number, client name, or delivery date. Unscheduled deliveries sort last.
- View Summary displays saved garment quantities and the current tracking status. Held records do not contribute garment quantities. Opening the workspace uses the existing order flow.
- People opens the existing app search and person detail flow. No independent people database or replacement workflow is introduced.
- Navigation and Home actions respect the existing module and permission settings. Read-only accounts do not receive creation or billing actions. Server authorization is unchanged.
- Back controls have a 48px minimum height and 16px text. The Record Payment picker uses the locked palette rather than the former navy/cream literals.

Verification: `npm test`, lint, `--workspace-redesign` (360, 390, 768, 1024, 1366, 1920px and read-only accounts), Home workflow, order tracking workflow, and both desktop/mobile responsive audits (228 combinations each). The focused redesign browser check is included in `test:smoke`.
