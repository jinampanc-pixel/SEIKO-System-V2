# Seiko Home and Orders reference redesign

Uses the app concept in the locked brand guide (`docs/branding/seiko-uniforms/v1/references/02-desktop-and-mobile-app.png`). Lemon `#F5F238`, black `#171A19`, white, and DM Sans remain the brand tokens.

- Home and Orders retain the original right-hand menu, its layout, business switcher and permissions. No duplicate left rail or bottom navigation is introduced. Pages use the available width with responsive gutters.
- Summary cards count non-archived orders and the sum of distinct person IDs within each order (falling back to record ID). These are order enrolments, not a deduplicated customer directory across different orders.
- “Due in 7 Days” counts scheduled deliveries from today through the next seven days, excluding orders whose current tracking status is Completed or Cancelled. Overdue orders remain available through the existing filters.
- Orders can be sorted by update time, order number, client name, or delivery date. Unscheduled deliveries sort last.
- View Summary displays saved garment quantities and the current tracking status. Held records do not contribute garment quantities. Opening the workspace uses the existing order flow.
- Search opens the existing app search and person detail flow. No independent people database or replacement workflow is introduced.
- Navigation and Home actions respect the existing module and permission settings. Read-only accounts do not receive creation or billing actions. Server authorization is unchanged.
- Back controls use a 72 × 36 px lemon pill with 14 px text. The 44 px tap area appears on one upward scroll or keyboard focus. Scrolling down hides it without reserving a row. There is no idle timer. The Record Payment picker uses the locked palette rather than the former navy/cream literals.

Verification: `npm test`, lint, `--workspace-redesign` (360, 390, 768, 1024, 1366, 1920px and read-only accounts), Home workflow, order tracking workflow, and both desktop/mobile responsive audits (228 combinations each). The focused redesign browser check is included in `test:smoke`.

Screen palette coverage: legacy navy, cream and gold literals use business-scoped tokens with their original fallbacks for other businesses. Labels, Scan, Trace, Production, Clients, Catalog, Billing, manufacturing and settings use the locked palette. Screen widths and reading controls expand without altering physical label canvases or document dimensions. Branded document headers span the page; draft table headings use white with black text.

Existing Seiko financial documents and receipts render with the current identity without rewriting their saved financial data or appearance metadata. Delivery/return records use the same logo, typeface and colours. Order pop-up placement has one owner (FloatingMenus) to prevent click-through during submenu interaction.

Existing payments remain available as numbered quick slips. The invoice editor shows related receipts and projects available advances without counting drafts as financial invoices. A draft can retain explicit receipt selections; issuance links the same receipts with revision checks. Interrupted linking retains the exact invoice/receipt IDs in the document outbox for idempotent retry. Issued invoices and their amendment editor can associate missed receipts through the same audited linking API. Earlier standalone quick payments are marked as pre-invoice advances on linking, preserving actual dates, values and receipt numbers. Ordinary direct-receipt date guards and overpayment checks remain enforced.

Current payment QR images are resolved from Billing Settings for documents with the same UPI ID. Saved bank details and explicit QR visibility remain unchanged; preview, PDF and print share this resolution. Home and Orders summaries open in a keyboard-accessible dialog instead of a panel below the list. Label screen accents use the current brand palette; label canvas geometry and print setup remain unchanged. Delivery handovers remain saved in each shared order's commerce.fulfilment.batches events, accessible through Deliveries > delivery batch > Record Handover > Save Handover.
