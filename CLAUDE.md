# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Build & Development

<!-- TODO: Add build, dev server, and install commands -->

## Testing

<!-- TODO: Add test runner and single-test commands -->

## Linting & Formatting

<!-- TODO: Add lint/format commands -->

## Architecture

### Overview
A standalone, browser-based real estate investment analyzer. The entry point is `index.html`, which the user double-clicks to open in any modern browser. No build step, no server — just static files.

### File Structure
```
index.html          — Main entry point, page shell, and HTML structure
css/
  styles.css        — Dark-mode themed layout and component styles
  print.css         — Print-friendly stylesheet for PDF/print export
js/
  app.js            — App initialization, tab/section navigation, event wiring
  inputs.js         — Input form logic: property info, units, financing, expenses
  calculator.js     — Core financial engine: mortgage math, NOI, cash flow, metrics
  proforma.js       — 10-year proforma generation with annual growth projections
  disposition.js    — Exit/sale analysis: projected sale price, selling costs, capital gains, total return
  charts.js         — Chart.js integration for visual cash flow and equity charts
  storage.js        — LocalStorage auto-save + JSON export/import functionality
  utils.js          — Shared helpers (formatting, validation, currency math)
```

### Property Types Supported
- Residential (single-family, condo, townhouse)
- Multi-family (duplex, triplex, fourplex, small apartments)
- Commercial / mixed-use

### Input Sections
1. **Property Info** — Address, type, purchase price, after-repair value, square footage
2. **Rental Income** — User chooses between entering total monthly rent OR per-unit breakdown (unit name, rent, sq ft); app totals automatically for multi-unit
3. **Financing** — Toggle between all-cash and mortgage; mortgage fields: down payment %, interest rate, loan term, closing costs
4. **Expenses** — Preset categories (property tax, insurance, maintenance/repairs, vacancy %, HOA, property management %, utilities, capex reserves, advertising) plus user-defined custom expense line items (add/remove)
5. **Growth Assumptions** — Separate annual growth rates for: rent, expenses, and property value appreciation

### Output / Results
1. **Key Metrics Dashboard** — ROI, Cap Rate, Cash-on-Cash Return, NOI, Monthly/Annual Cash Flow
2. **10-Year Proforma Table** — Year-by-year breakdown: gross rent, vacancy loss, effective income, itemized expenses, NOI, debt service, cash flow, cumulative cash flow
3. **Disposition/Exit Analysis** — Projected sale price (based on appreciation rate), estimated selling costs (%), remaining loan balance, net proceeds, total profit, annualized return
4. **Charts** (Chart.js via CDN) — Annual cash flow bar chart, cumulative cash flow line chart, equity buildup over time

### Data Persistence
- **Auto-save**: All inputs automatically saved to `localStorage` on change; restored on page load
- **Export/Import**: User can export the full analysis as a `.json` file and re-import it later

### Styling & UX
- Dark mode theme throughout
- Dashboard-style card layout for metrics
- Tabbed or sectioned form for inputs vs. results
- Print stylesheet (`print.css`) for clean PDF/print output — hides UI chrome, uses light background, formats tables for paper

### External Dependencies
- **Chart.js** (loaded via CDN) — only external dependency
- Everything else is vanilla HTML/CSS/JS, no frameworks

### Key Design Decisions
- No build tools or bundlers — keeps the app truly standalone and portable
- Vanilla JS with IIFE modules and a `window.REA` global namespace — avoids ES modules which don't work with `file://` protocol
- All financial calculations use plain arithmetic (no floating-point currency issues — amounts stored in cents internally)
- Separation of concerns: input handling, calculation engine, rendering, and storage are independent modules

---

## Implementation TODO

### Phase 1: Project Scaffolding & Core Layout
- [x] Create directory structure (`css/`, `js/`) — DONE
- [x] Create `index.html` with page shell, CDN link for Chart.js, and module script imports — DONE
- [x] Create `js/utils.js` — currency formatting helpers, cents conversion, input validation helpers — DONE
- [x] Create `css/styles.css` — dark mode CSS variables, reset/base styles, typography, overall page layout grid — DONE
- [x] Create `js/app.js` — DOM ready initialization, tab/section navigation wiring — DONE

### Phase 2: Input Forms — Property Info & Rental Income
- [x] Build Property Info section in `index.html` — address, property type dropdown (residential/multi-family/commercial), purchase price, after-repair value, square footage — DONE
- [x] Build Rental Income section in `index.html` — toggle between "total monthly rent" and "per-unit breakdown" modes — DONE
- [x] Create `js/inputs.js` — handle property type selection, show/hide relevant fields — DONE
- [x] Implement per-unit UI: dynamically add/remove unit rows (unit name, monthly rent, sq ft), auto-sum total rent — DONE
- [x] Wire up input change listeners to trigger recalculation — DONE

### Phase 3: Input Forms — Financing
- [x] Build Financing section in `index.html` — toggle between all-cash and mortgage — DONE
- [x] Mortgage fields: down payment %, interest rate %, loan term (years), closing costs ($) — DONE
- [x] All-cash fields: purchase price summary, closing costs — DONE
- [x] In `js/inputs.js` — toggle logic to show/hide mortgage vs. cash fields — DONE
- [x] Display computed values inline: loan amount, monthly P&I payment, total cash needed to close — DONE

### Phase 4: Input Forms — Expenses & Growth Assumptions
- [x] Build Expenses section in `index.html` — preset expense rows: property tax ($/yr), insurance ($/yr), maintenance/repairs ($/yr), vacancy (%), HOA ($/mo), property management (%), utilities ($/mo), capex reserves ($/mo), advertising ($/yr) — DONE
- [x] Implement custom expense line items: "Add Expense" button, each row has name + amount + frequency (monthly/annual) + delete button — DONE
- [x] Build Growth Assumptions section — three input fields: annual rent growth %, annual expense growth %, annual property appreciation % — DONE
- [x] In `js/inputs.js` — handle add/remove custom expenses, normalize all expenses to annual totals for the calculator — DONE

### Phase 5: Calculation Engine
- [x] Create `js/calculator.js` — main `calculateAnalysis(inputs)` function that returns a full results object — DONE
- [x] Implement mortgage math: monthly payment (P&I), amortization schedule (principal vs. interest split per year), remaining balance at any year — DONE
- [x] Implement annual income calculation: gross rent, vacancy loss, effective gross income — DONE
- [x] Implement annual expense calculation: sum of all preset + custom expenses — DONE
- [x] Implement NOI calculation: effective gross income − total operating expenses — DONE
- [x] Implement cash flow calculation: NOI − annual debt service — DONE
- [x] Implement key metrics: Cap Rate (NOI / purchase price), Cash-on-Cash Return (annual cash flow / total cash invested), ROI, monthly cash flow — DONE
- [x] Handle all-cash scenario (no debt service, adjusted cash-on-cash denominator) — DONE

### Phase 6: 10-Year Proforma
- [x] Create `js/proforma.js` — `generateProforma(inputs, calculatorResults)` function — DONE
- [x] For each year 1–10, apply growth rates: rent grows by rent growth %, expenses grow by expense growth %, property value grows by appreciation % — DONE
- [x] Build year-by-year data: gross rent, vacancy loss, effective income, total expenses (itemized), NOI, debt service, cash flow, cumulative cash flow — DONE
- [x] Compute principal paydown and equity position for each year — DONE
- [x] Render proforma as an HTML table in the results section — scrollable horizontally if needed, with year columns — DONE

### Phase 7: Disposition / Exit Analysis
- [x] Create `js/disposition.js` — `calculateDisposition(inputs, proformaData, year)` function — DONE
- [x] Projected sale price: purchase price × (1 + appreciation rate) ^ hold years — DONE
- [x] Selling costs: user-configurable percentage (default 6%) applied to sale price — DONE
- [x] Remaining loan balance: pulled from amortization schedule at exit year — DONE
- [x] Net proceeds: sale price − selling costs − remaining loan balance — DONE
- [x] Total profit: net proceeds + cumulative cash flow − total cash invested — DONE
- [x] Annualized return (IRR approximation): total profit as annualized % over hold period — DONE
- [x] Render disposition summary as a card/section below the proforma table — DONE

### Phase 8: Charts
- [x] Create `js/charts.js` — initialize and update Chart.js charts — DONE
- [x] Annual cash flow bar chart: x-axis = years 1–10, y-axis = annual cash flow ($) — DONE
- [x] Cumulative cash flow line chart: x-axis = years 1–10, y-axis = running total ($) — DONE
- [x] Equity buildup chart: stacked bar showing principal paydown + appreciation over 10 years — DONE
- [x] Style charts to match dark mode theme (dark backgrounds, light gridlines, accent colors) — DONE
- [x] Ensure charts resize responsively — DONE
- [x] Destroy and recreate charts on recalculation to avoid stale data — DONE

### Phase 9: Data Persistence — LocalStorage & Export/Import
- [x] Create `js/storage.js` — `saveToLocalStorage(inputs)`, `loadFromLocalStorage()`, `clearLocalStorage()` — DONE
- [x] Auto-save: debounced save on every input change event (500ms debounce) — DONE
- [x] Auto-load: on page load, restore all input values from localStorage if present — DONE
- [x] Export: "Export JSON" button — serialize all inputs to a JSON file and trigger browser download — DONE
- [x] Import: "Import JSON" button / file input — read a `.json` file, validate structure, populate all input fields — DONE
- [x] Add "Clear / New Analysis" button that resets all inputs and clears localStorage — DONE

### Phase 10: Print Stylesheet
- [x] Create `css/print.css` — `@media print` rules — DONE
- [x] Hide navigation, buttons, import/export controls, and interactive elements — DONE
- [x] Switch to light background with dark text for readability on paper — DONE
- [x] Ensure proforma table fits on printed pages (adjust font size, margins) — DONE
- [x] Ensure charts render in print (Chart.js canvas → consider static sizing) — DONE
- [x] Add a header with property address and date for the printed report — DONE

### Phase 11: Polish & Final Integration
- [x] End-to-end testing: enter sample property data, verify all metrics match manual calculations — DONE
- [x] Input validation: prevent negative values where inappropriate, require key fields before calculating — DONE
- [x] Number formatting: currency ($1,234.56), percentages (5.25%), commas in large numbers throughout all outputs — DONE
- [x] Responsive design: ensure the app is usable on tablet-width screens (not mobile-priority, but not broken) — DONE
- [x] Tab/section navigation: smooth scroll or tab switching between inputs and results — DONE
- [x] Add tooltips or help text for financial terms (Cap Rate, NOI, DSCR, etc.) — DONE
- [x] Error states: show user-friendly messages if required inputs are missing — DONE
- [x] Final visual polish: consistent spacing, alignment, card shadows, accent colors for positive/negative cash flow — DONE

### Phase 12: Bug Fixes & Code Cleanup
- [x] Display whole dollars only — update `formatCurrency` in `utils.js` to round to nearest dollar (no cents) in all UI output — DONE
- [x] Deduplicate `calcMonthlyPayment` — remove the copy in `inputs.js`, expose the one in `calculator.js` via `REA.calcMonthlyPayment`, update `inputs.js` to call it — DONE
- [x] Differentiate ROI from Cash-on-Cash — update `calculator.js` so ROI factors in equity appreciation + principal paydown over hold period; Cash-on-Cash remains annual cash flow / total cash invested — DONE
- [x] Wrap `app.js` in an IIFE — move all functions inside an IIFE, attach only necessary references to `REA` — DONE

### Phase 13: Layout Overhaul — Sidebar + Collapsible Sections
- [x] Restructure `index.html` — inputs in a left sidebar (`<aside>`), results in a main content area (`<main>`) to the right — DONE
- [x] Update `css/styles.css` — sidebar layout using CSS flexbox, sidebar fixed/scrollable independently from results — DONE
- [x] Implement collapsible sidebar — sidebar collapses to a narrow icon strip (one icon per section); click icon or toggle button to expand back to full sidebar — DONE
- [x] Implement collapsible input sections — each section (Property Info, Rental Income, Financing, Expenses, Growth Assumptions) has a clickable header that collapses/expands its content; all sections start expanded — DONE
- [x] Update `css/print.css` — ensure print stylesheet still works correctly with the new sidebar layout (hide sidebar, full-width results) — DONE
- [x] Responsive adjustments — ensure sidebar and results don't break at tablet widths; sidebar auto-collapses on narrow screens with mobile overlay — DONE

### Phase 14: Input Enhancements — Name, Notes, Repair Costs
- [x] Add "Analysis Name" field to Property Info section — text input for naming/versioning analyses (e.g., "123 Main St — Scenario A") — DONE
- [x] Add "Notes" field to Property Info section — free-text textarea for observations/reminders, saved with the analysis — DONE
- [x] Add "Repair/Rehab Cost" field to Property Info section — single lump-sum dollar input for total repair costs; always paid out of pocket (added to total cash invested) — DONE
- [x] Update `js/inputs.js` — collect analysis name, notes, and repair cost in `collectInputs()`; include in storage serialization — DONE

### Phase 15: Calculation Engine Updates — ARV, Per-Sqft Metrics, Configurable Hold Period
- [x] Wire up ARV as post-repair property value — after Period 0, property value = ARV; appreciation in Year 1+ compounds from ARV, not purchase price — DONE
- [x] Add per-square-foot metrics to dashboard — price/sqft (purchase price / sqft), rent/sqft (monthly rent / sqft); display in key metrics section — DONE
- [x] Add configurable hold period — input field (default 10, range 1–30) in Growth Assumptions; proforma, charts, disposition, and amortization all use this value instead of hardcoded 10 — DONE
- [x] Update `calculator.js` — amortization schedule length respects hold period; ROI calculation uses hold period — DONE
- [x] Update disposition — projected sale price uses ARV as base with appreciation over hold period — DONE

### Phase 16: Proforma Enhancements — Acquisition Column, CapEx Row, Amortization Table
- [x] Add "Acquisition" column (Period 0) to proforma table — first column before Year 1 with the following non-zero values: — DONE
  - Property Value: purchase price
  - CapEx (new row below Operating Expenses): repair costs + CapEx from expenses section
  - Debt Service: down payment + closing costs
  - Cash Flow: negative total of (repair costs + down payment + closing costs)
  - Loan Balance: loan amount
  - Total Equity: computed sum as required
  - All other rows: $0
- [x] Add CapEx as a permanent row in the proforma table — below Operating Expenses; shows CapEx reserves from expenses for Year 1+, repair costs included only in Acquisition column — DONE
- [x] Add yearly amortization schedule — new results section/table showing year-by-year: beginning balance, annual principal paid, annual interest paid, ending balance; length matches hold period — DONE
- [x] Update `js/proforma.js` — `generateProforma` produces Acquisition column data + year data for full hold period — DONE
- [x] Update proforma rendering — table includes Acquisition column, CapEx row, and scrolls horizontally for long hold periods — DONE

### Phase 17: Auto-Calculate
- [x] Implement debounced auto-calculation — on any input change, debounce (500ms) then automatically run the full calculation pipeline and update results — DONE
- [x] Keep manual "Calculate" button as fallback — button still works for explicit recalculation — DONE
- [x] Ensure auto-calculate does not fire during bulk input restoration (e.g., loading a saved analysis or importing JSON) — DONE

### Phase 18: Analysis Management — Save, Load, List View
- [x] Refactor `js/storage.js` — support multiple named analyses in localStorage; each analysis stored under a unique key (e.g., `rea_analysis_{id}`); maintain an index of all saved analyses — DONE
- [x] Add "Save Analysis" button — saves current inputs + results under the analysis name; if name already exists, overwrite (with timestamp update) — DONE
- [x] Add "New Analysis" button — clears all inputs for a fresh analysis; prompts to save unsaved changes first — DONE
- [x] Implement saved analyses list view — separate full-screen page/view replacing main content; shows a table with columns: name, address, date saved, key metrics (Cap Rate, Cash-on-Cash, NOI, Monthly Cash Flow) — DONE
- [x] Add navigation to/from list view — button in sidebar or header to go to list view; clicking an analysis in the list loads it into the editor — DONE
- [x] Implement sortable columns — clicking column headers sorts the table ascending/descending — DONE
- [x] Implement search/filter bar — text input that filters the analyses table by name or address — DONE
- [x] Implement duplicate analysis — button per row that clones the analysis with " (Copy)" appended to the name — DONE
- [x] Implement delete analysis — button per row with confirmation dialog before removing from localStorage — DONE
- [x] Implement unsaved changes warning — when switching analyses or navigating to list view, detect if current inputs differ from last save; prompt to save or discard — DONE
