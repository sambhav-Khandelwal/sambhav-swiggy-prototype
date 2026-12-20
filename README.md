# DemandDrop

Team Eternal, IIM Bangalore — Swiggy Food for Thought 2.0 competition prototype.

DemandDrop checks whether an upcoming student meal can be served by the existing catalogue. Compatible residual requests can generate a merchant-approved, fixed-price offer. Students check out individually, and confirmed orders remain valid if actual purchases fall below the merchant's publication target.

## Open locally

Use Node.js 20 or later. The project has no runtime packages or build step.

```sh
npm run dev
```

Open the local URL printed in the terminal. Run the application checks with `npm test`. The source project uses browser ES modules, so serve it over HTTP. The separately packaged `DemandDrop_Demo.html` is designed to open directly as an offline file.

## Publish on GitHub Pages

With any applicable organiser approval, copy the extracted source folder's **contents** to the root of a GitHub repository. Keep `.nojekyll` in the repository. Push to `main`, then select **Settings → Pages → Deploy from a branch → main → /(root)**.

All assets, scripts and fonts are bundled locally. Paths are relative and workspace navigation uses URL hashes, so project sites work below the repository's subpath. No environment variables or API keys are needed for the static prototype. Consult [GitHub's Pages publishing guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) for publishing and visibility options.

## Walkthrough

1. Open **Student → Request a meal**. Leave the illustrative Cedar Campus vegetarian thali preset unchanged. Click **Check existing meals**, then **Create DemandDrop request**. Four seeded requests become five compatible requests.
2. Open **Merchant → Review and publish → Approve and publish**. The all-in offer is ₹105, based on ₹85 merchant settlement, ₹12 modelled fulfilment and ₹8 modelled fees and taxes.
3. Open **Student → View offer → Continue to demo checkout → Confirm demo payment**. An optional failure path releases the inventory hold so the payment can be retried. Copy the demo handover code from the confirmed order.
4. Open **Operations**. Assign the demo partner, advance the order through preparation and dispatch, then verify the individual handover code. A delay updates the student’s tracking. Cancellation initiates a simulated refund.
5. Open **Insights**. Marketplace counts update from the shared browser session. Economics and Pilot use adjustable assumptions. Research shows aggregate workbook figures. MCP Monitor shows menu checks and session events.
6. Open **Demo controls → Published offer underfills**. Four accepted orders remain on the preparation list against a five-order target. Other scenarios show the existing-catalogue path, gate delivery, strict Jain requirements, a budget miss, incompatible times, last-meal capacity, payment failure and MCP unavailability.

Use **Demo controls** to advance the fixed IST clock, jump to the next upcoming cutoff, switch scenarios or reset the session. Each scenario intentionally starts from a fresh state.

## Prototype scope and data

- Student, merchant, operations and insights share a browser-local state. Supporting browsers use Web Locks for same-origin cross-tab mutations. This is a single-device demonstration with a role switcher. Production identity, multi-user authorisation, multi-device storage and transactional inventory require a hosted service.
- The app applies locality, meal, dietary, timing, budget, receiving and merchant-capacity constraints. Written ingredient exclusions are treated as unverified by the sample catalogue. Merchant-approved capacity and checkout holds control availability.
- `discovery.js` follows the documented Swiggy Food `search_menu` request shape. The included injected adapter accepts an authorised server-side MCP `callTool` implementation. The browser application uses fixtures and simulates service failures. Authorised menu data is advisory until serviceability, timing and all-in charges are confirmed. [Swiggy Food MCP documentation](https://mcp.swiggy.com/builders/docs/reference/food/search_menu/)
- Campus and restaurant names, menu records, checkout, fulfilment, forecast inputs and pilot figures are illustrative. Sample offer amounts use workbook-inspired scenarios. The Research view contains descriptive counts only. Survey responses, order histories, merchant cost assumptions and commercial impact have different evidence bases. No raw survey data or respondent identifiers are shipped.
- Visual direction draws from the supplied Swiggy brand and website analyses. The DemandDrop mark and screen layouts are original. Prototype food photography is generated. The Figtree and Font Awesome font licences are included in `assets/`.

## Source map

| Path | Responsibility |
| --- | --- |
| `index.html`, `styles.css`, `assets/` | Application shell, responsive design and self-hosted assets |
| `app.js`, `ui.js` | Navigation, forms, dialogs and browser persistence |
| `student.js`, `staff.js` | Student, restaurant, operations, insights and demo workspaces |
| `data.js`, `discovery.js` | Illustrative marketplace data and menu discovery adapters |
| `engine.js` | Matching, merchant publication, reservations, orders and projections |
| `tests/` | Regression tests for the prototype’s shared business logic |
