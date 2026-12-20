# Seiko Uniforms - locked brand library v1

This is the canonical production-artwork package for the approved **stacked B** direction, including all requested collar refinements and the stronger UNIFORMS descriptor. It supersedes earlier exploration boards and the provisional 100-unit specification.

## Use these files

- [Complete brand guide](Seiko-Uniforms-Brand-Standards-v1.pdf): 16 pages covering decisions, colour, geometry, typography, variants, small sizes, app, documents, packaging, exterior/interior concepts and production handoff.
- [Exact specification](brand-standard.json): machine-readable colour, geometry, font metadata and provenance.
- [Transparent black SVG master](assets/logo-black.svg): default reusable logo artwork; all lettering is outlined.
- [Black on lemon](assets/logo-on-lemon.svg), [black on white](assets/logo-on-white.svg), [lemon on black](assets/logo-on-black.svg).
- [Standalone collar icon](assets/icon.svg): responsive app-icon exception to the full stacked lockup.
- `assets/*.png`: high-resolution raster exports. Prefer SVG for production and large signage.
- `fonts/`: verified font files and their SIL Open Font License notices.
- `references/`: historical concepts and approved reference images. These are not master production artwork.

## Locked core colours

| Colour | HEX | RGB |
| --- | --- | --- |
| Lemon | #F5F238 | 245, 242, 56 |
| Deep black | #171A19 | 23, 26, 25 |
| White | #FFFFFF | 255, 255, 255 |

Functional UI neutrals are dividers #D4D7CF, secondary text #565B58 and light grey #F2F4F3. Use only #F5F238 for yellow. These neutrals support rather than replace the three identity colours. CMYK, spot ink and thread matches require physical sample approval; no unverified Pantone match is claimed.

## Locked geometry

| Element | Width | Visible height | Left | Top |
| --- | ---: | ---: | ---: | ---: |
| Collar | 36 | 23.4 | 31.5 | 0 |
| Seiko | 99 | 32.4 | 0 | 24.3 |
| UNIFORMS | 99 | 9.9 | 0 | 62.1 |
| Complete stacked artwork | 99 | 72 | 0 | 0 |

Vertical gaps: 0.9 and 5.4. Total: 23.4 + 0.9 + 32.4 + 5.4 + 9.9 = 72. Minimum clear space: 13.5 units. These are proportional construction units, not mandatory physical dimensions. The selected digital-root convention ignores decimal points; 99 and 9.9 reduce through 18 to 9. This is a symbolic design preference, not a promise of commercial outcomes.

The collar has inward tips closer together without touching, fine upper diagonal slits, and smaller button holes moved down and outward. Do not independently move or stretch its parts.

## Typography

- **Seiko:** custom outlined script reconstructed from the approved B reference. There is no verified stock-font name. Do not substitute a stock font or recreate the name using live text.
- **UNIFORMS:** Montserrat Bold **700** from the included, metadata-verified static font. Actual glyph curves are converted to outlines. The complete visible cap bounds are 9.9 units high; letter placement is fixed to 99 units wide. Do not rely on an arbitrary CSS tracking value to recreate the master.
- **App/supporting documents:** DM Sans 400 / 500 / 600 / 700. The PDF embeds verified static weights 400 and 600; app uses the self-hosted variable family. Logo words remain outlines.

Official font sources: [Montserrat](https://github.com/google/fonts/tree/main/ofl/montserrat) and [DM Sans](https://github.com/google/fonts/tree/main/ofl/dmsans). `brand-standard.json` records the exact descriptor font checksum.

## Integration status

The first app integration includes Seiko-scoped colour and typography rules, canonical business display name, stacked logo slots, install icons, theme metadata and service-worker asset versioning. Other businesses keep their own presets. Existing issued documents and saved label geometry are not rewritten. New financial documents now store the uniforms-v1 branding version, and new receipts keep their own appearance snapshot independently of the invoice. Existing issued documents retain their original branding, including during amendment. Production and delivery output also support the new identity. No financial-data migration or printer recalibration is required. Production release is tracked separately from the artwork package.

Desktop/mobile brand checks cover Home, Orders and Billing at 360, 390 and 1366 px. The general responsive audit covers 228 combinations. Actual local screenshots in the PDF use isolated demonstration records, not production data.

## Rebuilding

Run from the repository root with its locked dependencies installed. The artwork builder also uses the optional npm **opentype.js 1.3.4** font-conversion tool. Download `https://registry.npmjs.org/opentype.js/-/opentype.js-1.3.4.tgz` and unpack it so `work/brand-tooling/package/dist/opentype.js` exists; this is isolated development tooling, not an application dependency.

1. `node scripts/build-seiko-brand.mjs`
2. `node scripts/build-seiko-brand-guide.mjs`
3. Render the PDF using Poppler and visually inspect every page before distributing a revision.

Use versioned sibling folders for future approved revisions. Preserve prior versions for reference. Shop layouts assume approximately 7 m by 10 m and are illustrative, not surveyed construction drawings. Packaging and embroidery concepts require material-specific vendor proofs.
