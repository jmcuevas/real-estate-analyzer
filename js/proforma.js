// ── Proforma Module ──
(function () {

  /**
   * Generate a 10-year proforma projection.
   * Takes the raw inputs and Year-1 calculator results.
   * Returns an array of 10 yearly data objects.
   */
  REA.generateProforma = function (inputs, results) {
    var years = [];
    var rentGrowth = inputs.rentGrowth / 100;
    var expenseGrowth = inputs.expenseGrowth / 100;
    var appreciation = inputs.appreciationRate / 100;
    var holdPeriod = inputs.holdPeriod || 10;

    var annualRent = inputs.annualRent;
    // Operating expenses WITHOUT CapEx (CapEx tracked separately)
    var opExWithoutCapex = results.expenseBreakdown.propertyTax +
      results.expenseBreakdown.insurance +
      results.expenseBreakdown.maintenance +
      results.expenseBreakdown.hoa +
      results.expenseBreakdown.utilities +
      results.expenseBreakdown.advertising +
      results.expenseBreakdown.custom;
    var annualCapex = results.expenseBreakdown.capex;
    var vacancyPct = inputs.vacancyPct / 100;
    var mgmtPct = inputs.managementPct / 100;
    var annualDebtService = results.annualDebtService;
    var loanTerm = inputs.loanTerm || 30;
    var amortization = results.amortization;
    var isMortgage = inputs.financingMode === 'mortgage';

    // Use ARV as the post-repair property value base; fall back to purchase price
    var propertyValueBase = inputs.afterRepairValue > 0 ? inputs.afterRepairValue : inputs.purchasePrice;

    // ── Acquisition Column (Period 0) ──
    var repairCost = inputs.repairCost || 0;
    var acqCapex = repairCost;
    var acqDebtService = isMortgage
      ? inputs.downPayment + inputs.closingCosts
      : inputs.purchasePrice + inputs.closingCosts;
    var acqCashFlow = -(repairCost + acqDebtService);
    var acqLoanBalance = isMortgage ? inputs.loanAmount : 0;
    var acqEquity = inputs.totalCashInvested;

    var acquisition = {
      year: 0,
      grossRent: 0,
      vacancyLoss: 0,
      effectiveIncome: 0,
      operatingExpenses: 0,
      capex: acqCapex,
      totalExpenses: 0,
      noi: 0,
      debtService: acqDebtService,
      cashFlow: acqCashFlow,
      cumulativeCashFlow: acqCashFlow,
      propertyValue: inputs.purchasePrice,
      principalPaid: 0,
      remainingBalance: acqLoanBalance,
      totalEquity: acqEquity,
    };

    var cumulativeCashFlow = acqCashFlow;
    var totalEquityFromPaydown = 0;

    for (var y = 0; y < holdPeriod; y++) {
      var year = y + 1;

      // Apply growth (Year 1 = base, Year 2+ = compounded)
      var growthFactor = Math.pow(1 + rentGrowth, y);
      var expGrowthFactor = Math.pow(1 + expenseGrowth, y);
      var appFactor = Math.pow(1 + appreciation, year);

      var grossRent = annualRent * growthFactor;
      var vacancyLoss = grossRent * vacancyPct;
      var effectiveIncome = grossRent - vacancyLoss;

      var yearOpEx = opExWithoutCapex * expGrowthFactor;
      var managementCost = grossRent * mgmtPct;
      var yearCapex = annualCapex * expGrowthFactor;
      var operatingExpenses = yearOpEx + managementCost;
      var totalExpenses = operatingExpenses + yearCapex;

      var noi = effectiveIncome - totalExpenses;
      // Debt service stops after loan term expires
      var yearDebtService = (isMortgage && year <= loanTerm) ? annualDebtService : 0;
      var cashFlow = noi - yearDebtService;
      cumulativeCashFlow += cashFlow;

      // Property value — compounds from ARV (post-repair value)
      var yearPropertyValue = propertyValueBase * appFactor;

      // Equity from amortization
      var principalPaid = (amortization[y] && amortization[y].principalPaid) || 0;
      var remainingBalance = (amortization[y] && amortization[y].remainingBalance) || 0;
      totalEquityFromPaydown += principalPaid;

      // Total equity = appreciation + principal paydown
      var appreciationGain = yearPropertyValue - propertyValueBase;
      var totalEquity = inputs.totalCashInvested + appreciationGain + totalEquityFromPaydown;

      years.push({
        year: year,
        grossRent: grossRent,
        vacancyLoss: vacancyLoss,
        effectiveIncome: effectiveIncome,
        operatingExpenses: operatingExpenses,
        capex: yearCapex,
        totalExpenses: totalExpenses,
        noi: noi,
        debtService: yearDebtService,
        cashFlow: cashFlow,
        cumulativeCashFlow: cumulativeCashFlow,
        propertyValue: yearPropertyValue,
        principalPaid: principalPaid,
        remainingBalance: remainingBalance,
        totalEquity: totalEquity,
      });
    }

    return { acquisition: acquisition, years: years };
  };

  /**
   * Render the 10-year proforma table into the results section.
   */
  REA.renderProforma = function (inputs, results) {
    var proformaData = REA.generateProforma(inputs, results);
    var container = document.getElementById('section-proforma');
    if (!container) return;

    var acq = proformaData.acquisition;
    var proforma = proformaData.years;

    // Store for other modules (years array + acquisition)
    REA.lastProforma = proforma;
    REA.lastAcquisition = acq;

    var holdPeriod = inputs.holdPeriod || 10;
    var colCount = proforma.length + 2; // +1 for label column, +1 for acquisition column

    var html = '<h2>' + holdPeriod + '-Year Proforma</h2>';
    html += '<div class="table-wrapper">';
    html += '<table class="proforma-table">';

    // Header
    html += '<thead><tr>';
    html += '<th></th>';
    html += '<th>Acquisition</th>';
    for (var i = 0; i < proforma.length; i++) {
      html += '<th>Year ' + proforma[i].year + '</th>';
    }
    html += '</tr></thead>';

    // Body
    html += '<tbody>';

    // Row helper — includes acquisition column
    function addRow(label, key, format) {
      html += '<tr>';
      html += '<td>' + label + '</td>';

      // Acquisition column
      var acqVal = acq[key];
      var acqFormatted = format === 'currency' ? REA.formatCurrency(acqVal) : REA.formatNumber(acqVal, 0);
      if ((key === 'cashFlow' || key === 'cumulativeCashFlow') && acqVal < 0) {
        html += '<td class="text-danger">' + acqFormatted + '</td>';
      } else if ((key === 'cashFlow' || key === 'cumulativeCashFlow') && acqVal > 0) {
        html += '<td class="text-success">' + acqFormatted + '</td>';
      } else {
        html += '<td>' + acqFormatted + '</td>';
      }

      // Year columns
      for (var j = 0; j < proforma.length; j++) {
        var val = proforma[j][key];
        var formatted = format === 'currency' ? REA.formatCurrency(val) : REA.formatNumber(val, 0);
        if ((key === 'cashFlow' || key === 'cumulativeCashFlow') && val < 0) {
          html += '<td class="text-danger">' + formatted + '</td>';
        } else if ((key === 'cashFlow' || key === 'cumulativeCashFlow') && val > 0) {
          html += '<td class="text-success">' + formatted + '</td>';
        } else {
          html += '<td>' + formatted + '</td>';
        }
      }
      html += '</tr>';
    }

    function separator() {
      html += '<tr><td colspan="' + colCount + '" style="border-bottom: 2px solid var(--border);"></td></tr>';
    }

    addRow('Gross Rent', 'grossRent', 'currency');
    addRow('Vacancy Loss', 'vacancyLoss', 'currency');
    addRow('Effective Income', 'effectiveIncome', 'currency');

    separator();

    addRow('Operating Expenses', 'operatingExpenses', 'currency');
    addRow('CapEx', 'capex', 'currency');
    addRow('NOI', 'noi', 'currency');

    separator();

    addRow('Debt Service', 'debtService', 'currency');
    addRow('Cash Flow', 'cashFlow', 'currency');
    addRow('Cumulative Cash Flow', 'cumulativeCashFlow', 'currency');

    separator();

    addRow('Property Value', 'propertyValue', 'currency');
    addRow('Loan Balance', 'remainingBalance', 'currency');
    addRow('Total Equity', 'totalEquity', 'currency');

    html += '</tbody></table></div>';

    container.innerHTML = html;
  };

})();
