# FWAgritech Market Intelligence — Phase 1
Static prototype at /market-intelligence/. All 52 weeks of prices are deterministic synthetic fixtures, not real quotes. No credentials, subscriptions or live sync.
Serve the repository root with a static HTTP server (e.g. python -m http.server 8000), then open /market-intelligence/. ECharts loads from a pinned CDN; the table works if it fails.
The zone selector is schematic, not a geographic map. Verify real boundaries, market coverage and grades before launch. Google Sheets sync and alerts are later phases.
Preview checklist: homepage navigation, mobile menu, direct dashboard URL, all filters, sorting, four-market limit, missing data, keyboard controls, chart loading, mobile overflow. Do not merge until reviewed.