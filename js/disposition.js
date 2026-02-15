// ── Disposition / Exit Analysis Module ──
(function () {

  /**
   * Calculate disposition/exit analysis for a given hold period.
   * Uses proforma data for cumulative cash flow and amortization for loan balance.
   *
   * @param {Object} inputs - Raw inputs from collectInputs()
   * @param {Object} results - Calculator results from calculateAnalysis()
   * @param {Array} proforma - 10-year proforma array from generateProforma()
   * @param {number} exitYear - Year of sale (1-10), defaults to 10
   * @param {number} sellingCostsPct - Selling costs as % of sale price, defaults to 6
   */
  REA.calculateDisposition = function (inputs, results, proforma, exitYear, sellingCostsPct) {
    var holdPeriod = inputs.holdPeriod || 10;
    exitYear = exitYear || holdPeriod;
    sellingCostsPct = sellingCostsPct !== undefined ? sellingCostsPct : 6;

    var yearData = proforma[exitYear - 1];
    if (!yearData) return null;

    // Projected sale price (from proforma property value)
    var salePrice = yearData.propertyValue;

    // Selling costs
    var sellingCosts = salePrice * (sellingCostsPct / 100);

    // Remaining loan balance
    var remainingBalance = results.isMortgage ? yearData.remainingBalance : 0;

    // Net proceeds from sale
    var netProceeds = salePrice - sellingCosts - remainingBalance;

    // Cumulative cash flow over the hold period
    var cumulativeCashFlow = yearData.cumulativeCashFlow;

    // Total cash invested at purchase
    var totalCashInvested = inputs.totalCashInvested;

    // Total profit = net proceeds + cumulative cash flow - total cash invested
    var totalProfit = netProceeds + cumulativeCashFlow - totalCashInvested;

    // Annualized return (simple CAGR-style)
    // total return ratio = (totalCashInvested + totalProfit) / totalCashInvested
    var totalReturnRatio = totalCashInvested > 0
      ? (totalCashInvested + totalProfit) / totalCashInvested
      : 0;
    var annualizedReturn = totalReturnRatio > 0
      ? (Math.pow(totalReturnRatio, 1 / exitYear) - 1) * 100
      : 0;

    return {
      exitYear: exitYear,
      salePrice: salePrice,
      sellingCostsPct: sellingCostsPct,
      sellingCosts: sellingCosts,
      remainingBalance: remainingBalance,
      netProceeds: netProceeds,
      cumulativeCashFlow: cumulativeCashFlow,
      totalCashInvested: totalCashInvested,
      totalProfit: totalProfit,
      annualizedReturn: annualizedReturn,
    };
  };

  /**
   * Render the disposition/exit analysis section.
   */
  REA.renderDisposition = function (inputs, results) {
    var container = document.getElementById('section-disposition');
    if (!container) return;

    var proforma = REA.lastProforma;
    if (!proforma) return;

    // Get selling costs % from input (or default 6)
    var holdPeriod = inputs.holdPeriod || 10;
    var sellingCostsPct = REA.parseNum((document.getElementById('selling-costs-pct') || {}).value) || 6;
    var exitYear = REA.parseNum((document.getElementById('exit-year') || {}).value) || holdPeriod;
    if (exitYear > holdPeriod) exitYear = holdPeriod;

    var dispo = REA.calculateDisposition(inputs, results, proforma, exitYear, sellingCostsPct);
    if (!dispo) return;

    REA.lastDisposition = dispo;

    var profitClass = dispo.totalProfit >= 0 ? 'positive' : 'negative';
    var returnClass = dispo.annualizedReturn >= 0 ? 'positive' : 'negative';

    var html = '<h2>Disposition / Exit Analysis</h2>';

    // Controls
    html += '<div class="form-row" style="margin-bottom: 1rem;">';
    html += '<div class="form-group">';
    html += '<label for="exit-year">Hold Period (years)</label>';
    html += '<input type="number" id="exit-year" min="1" max="' + holdPeriod + '" step="1" value="' + exitYear + '">';
    html += '</div>';
    html += '<div class="form-group">';
    html += '<label for="selling-costs-pct">Selling Costs (%)</label>';
    html += '<input type="number" id="selling-costs-pct" min="0" max="20" step="0.5" value="' + sellingCostsPct + '">';
    html += '</div>';
    html += '</div>';

    // Summary metrics
    html += '<div class="metrics-grid">';

    html += '<div class="metric-card">';
    html += '<div class="metric-label">Sale Price (Year ' + dispo.exitYear + ')</div>';
    html += '<div class="metric-value">' + REA.formatCurrency(dispo.salePrice) + '</div>';
    html += '</div>';

    html += '<div class="metric-card">';
    html += '<div class="metric-label">Selling Costs (' + REA.formatPercent(dispo.sellingCostsPct, 1) + ')</div>';
    html += '<div class="metric-value text-danger">' + REA.formatCurrency(dispo.sellingCosts) + '</div>';
    html += '</div>';

    if (results.isMortgage) {
      html += '<div class="metric-card">';
      html += '<div class="metric-label">Remaining Loan Balance</div>';
      html += '<div class="metric-value">' + REA.formatCurrency(dispo.remainingBalance) + '</div>';
      html += '</div>';
    }

    html += '<div class="metric-card">';
    html += '<div class="metric-label">Net Proceeds</div>';
    html += '<div class="metric-value">' + REA.formatCurrency(dispo.netProceeds) + '</div>';
    html += '</div>';

    html += '<div class="metric-card">';
    html += '<div class="metric-label">Cumulative Cash Flow</div>';
    html += '<div class="metric-value ' + (dispo.cumulativeCashFlow >= 0 ? 'positive' : 'negative') + '">' + REA.formatCurrency(dispo.cumulativeCashFlow) + '</div>';
    html += '</div>';

    html += '<div class="metric-card">';
    html += '<div class="metric-label">Total Profit</div>';
    html += '<div class="metric-value ' + profitClass + '">' + REA.formatCurrency(dispo.totalProfit) + '</div>';
    html += '</div>';

    html += '<div class="metric-card">';
    html += '<div class="metric-label">Annualized Return</div>';
    html += '<div class="metric-value ' + returnClass + '">' + REA.formatPercent(dispo.annualizedReturn) + '</div>';
    html += '</div>';

    html += '<div class="metric-card">';
    html += '<div class="metric-label">Total Cash Invested</div>';
    html += '<div class="metric-value">' + REA.formatCurrency(dispo.totalCashInvested) + '</div>';
    html += '</div>';

    html += '</div>';

    container.innerHTML = html;

    // Re-attach listeners for exit year and selling costs inputs
    var exitYearInput = document.getElementById('exit-year');
    var sellingCostsInput = document.getElementById('selling-costs-pct');

    if (exitYearInput) {
      exitYearInput.addEventListener('input', function () {
        REA.renderDisposition(REA.lastInputs, REA.lastResults);
      });
    }
    if (sellingCostsInput) {
      sellingCostsInput.addEventListener('input', function () {
        REA.renderDisposition(REA.lastInputs, REA.lastResults);
      });
    }
  };

})();
