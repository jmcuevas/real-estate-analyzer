// ── Calculator Module ──
(function () {

  /**
   * Calculate monthly mortgage payment (P&I).
   */
  function calcMonthlyPayment(loanAmount, annualRate, termYears) {
    if (loanAmount <= 0 || annualRate <= 0 || termYears <= 0) return 0;
    var r = annualRate / 100 / 12;
    var n = termYears * 12;
    return loanAmount * (r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
  }

  // Expose for use by other modules (e.g., inputs.js inline computed values)
  REA.calcMonthlyPayment = calcMonthlyPayment;

  /**
   * Generate a full amortization schedule (year-by-year).
   * Returns an array of objects, one per year, with:
   *   { year, principalPaid, interestPaid, remainingBalance }
   */
  function buildAmortizationSchedule(loanAmount, annualRate, termYears, holdPeriod) {
    var schedule = [];
    var minYears = holdPeriod || 10;
    if (loanAmount <= 0 || annualRate <= 0 || termYears <= 0) {
      for (var y = 1; y <= minYears; y++) {
        schedule.push({ year: y, principalPaid: 0, interestPaid: 0, remainingBalance: 0 });
      }
      return schedule;
    }

    var r = annualRate / 100 / 12;
    var monthlyPayment = calcMonthlyPayment(loanAmount, annualRate, termYears);
    var balance = loanAmount;

    for (var year = 1; year <= Math.max(termYears, minYears); year++) {
      var yearPrincipal = 0;
      var yearInterest = 0;

      for (var month = 0; month < 12; month++) {
        if (balance <= 0) break;
        var interestPayment = balance * r;
        var principalPayment = Math.min(monthlyPayment - interestPayment, balance);
        yearPrincipal += principalPayment;
        yearInterest += interestPayment;
        balance -= principalPayment;
        if (balance < 0.01) balance = 0; // Avoid floating-point dust
      }

      schedule.push({
        year: year,
        principalPaid: yearPrincipal,
        interestPaid: yearInterest,
        remainingBalance: balance,
      });
    }

    return schedule;
  }

  /**
   * Calculate total annual operating expenses (fixed + percentage-based).
   */
  function calcAnnualExpenses(inputs, annualRent) {
    var preset = inputs.presetExpenses;
    var customTotal = 0;
    inputs.customExpenses.forEach(function (exp) {
      customTotal += exp.annual;
    });

    // Percentage-based expenses applied to gross rent
    var vacancyCost = annualRent * (inputs.vacancyPct / 100);
    var mgmtCost = annualRent * (inputs.managementPct / 100);

    return {
      fixed: preset.fixedTotal + customTotal,
      vacancy: vacancyCost,
      management: mgmtCost,
      total: preset.fixedTotal + customTotal + vacancyCost + mgmtCost,
      breakdown: {
        propertyTax: preset.propertyTax,
        insurance: preset.insurance,
        maintenance: preset.maintenance,
        hoa: preset.hoa,
        utilities: preset.utilities,
        capex: preset.capex,
        advertising: preset.advertising,
        custom: customTotal,
        vacancy: vacancyCost,
        management: mgmtCost,
      },
    };
  }

  /**
   * Main analysis function. Takes the full inputs object from collectInputs()
   * and returns a comprehensive results object.
   */
  REA.calculateAnalysis = function (inputs) {
    var purchasePrice = inputs.purchasePrice;
    var annualRent = inputs.annualRent;
    var isMortgage = inputs.financingMode === 'mortgage';

    // ── Income ──
    var vacancyLoss = annualRent * (inputs.vacancyPct / 100);
    var effectiveGrossIncome = annualRent - vacancyLoss;

    // ── Expenses ──
    var expenses = calcAnnualExpenses(inputs, annualRent);
    // Operating expenses exclude vacancy (already deducted from income)
    // but include management and all fixed costs
    var totalOperatingExpenses = expenses.fixed + expenses.management;

    // ── NOI ──
    var noi = effectiveGrossIncome - totalOperatingExpenses;

    // ── Debt Service ──
    var annualDebtService = isMortgage ? inputs.annualDebtService : 0;
    var monthlyDebtService = isMortgage ? inputs.monthlyPI : 0;

    // ── Cash Flow ──
    var annualCashFlow = noi - annualDebtService;
    var monthlyCashFlow = annualCashFlow / 12;

    // ── Amortization Schedule ──
    var holdPeriod = inputs.holdPeriod || 10;
    var amortization = isMortgage
      ? buildAmortizationSchedule(inputs.loanAmount, inputs.interestRate, inputs.loanTerm, holdPeriod)
      : buildAmortizationSchedule(0, 0, 0, holdPeriod);

    // ── Key Metrics ──
    var totalCashInvested = inputs.totalCashInvested;

    // Cap Rate = NOI / Purchase Price
    var capRate = purchasePrice > 0 ? (noi / purchasePrice) * 100 : 0;

    // Cash-on-Cash Return = Annual Cash Flow / Total Cash Invested
    var cashOnCash = totalCashInvested > 0 ? (annualCashFlow / totalCashInvested) * 100 : 0;

    // ROI = (Annual Cash Flow + Year 1 Principal Paydown + Year 1 Appreciation) / Total Cash Invested
    var year1Principal = amortization[0] ? amortization[0].principalPaid : 0;
    var year1Appreciation = purchasePrice * (inputs.appreciationRate / 100);
    var totalYear1Return = annualCashFlow + year1Principal + year1Appreciation;
    var roi = totalCashInvested > 0 ? (totalYear1Return / totalCashInvested) * 100 : 0;

    // DSCR = NOI / Annual Debt Service (mortgage only)
    var dscr = (isMortgage && annualDebtService > 0) ? noi / annualDebtService : 0;

    // Per-sqft metrics
    var sqft = inputs.squareFootage || 0;
    var pricePerSqft = sqft > 0 ? purchasePrice / sqft : 0;
    var rentPerSqft = sqft > 0 ? inputs.monthlyRent / sqft : 0;

    return {
      // Income
      grossRent: annualRent,
      vacancyLoss: vacancyLoss,
      effectiveGrossIncome: effectiveGrossIncome,

      // Expenses
      totalOperatingExpenses: totalOperatingExpenses,
      expenseBreakdown: expenses.breakdown,

      // NOI
      noi: noi,

      // Debt Service
      annualDebtService: annualDebtService,
      monthlyDebtService: monthlyDebtService,

      // Cash Flow
      annualCashFlow: annualCashFlow,
      monthlyCashFlow: monthlyCashFlow,

      // Metrics
      capRate: capRate,
      cashOnCash: cashOnCash,
      roi: roi,
      dscr: dscr,

      // Amortization
      amortization: amortization,

      // Financing
      totalCashInvested: totalCashInvested,
      isMortgage: isMortgage,

      // Per-sqft
      pricePerSqft: pricePerSqft,
      rentPerSqft: rentPerSqft,
      squareFootage: sqft,

      // Hold period
      holdPeriod: holdPeriod,
    };
  };

  /**
   * Render key metrics into the dashboard section.
   */
  REA.renderMetrics = function (results) {
    var container = document.getElementById('section-metrics');
    if (!container) return;

    var monthlyCF = results.monthlyCashFlow;
    var cfClass = monthlyCF >= 0 ? 'positive' : 'negative';

    function tip(text) {
      return '<span class="tip-icon">?<span class="tip-text">' + text + '</span></span>';
    }

    container.innerHTML =
      '<h2>Key Metrics</h2>' +
      '<div class="metrics-grid">' +
        '<div class="metric-card">' +
          '<div class="metric-label">Monthly Cash Flow ' + tip('Net income after all expenses and debt service, divided by 12.') + '</div>' +
          '<div class="metric-value ' + cfClass + '">' + REA.formatCurrency(monthlyCF) + '</div>' +
        '</div>' +
        '<div class="metric-card">' +
          '<div class="metric-label">Annual Cash Flow ' + tip('Total yearly income minus all operating expenses and debt service.') + '</div>' +
          '<div class="metric-value ' + cfClass + '">' + REA.formatCurrency(results.annualCashFlow) + '</div>' +
        '</div>' +
        '<div class="metric-card">' +
          '<div class="metric-label">Cap Rate ' + tip('Net Operating Income divided by purchase price. Measures property return independent of financing.') + '</div>' +
          '<div class="metric-value">' + REA.formatPercent(results.capRate) + '</div>' +
        '</div>' +
        '<div class="metric-card">' +
          '<div class="metric-label">Cash-on-Cash ' + tip('Annual cash flow divided by total cash invested. Measures the return on your actual cash outlay.') + '</div>' +
          '<div class="metric-value ' + (results.cashOnCash >= 0 ? 'positive' : 'negative') + '">' + REA.formatPercent(results.cashOnCash) + '</div>' +
        '</div>' +
        '<div class="metric-card">' +
          '<div class="metric-label">ROI ' + tip('Total Return on Investment: includes cash flow, principal paydown, and property appreciation relative to cash invested.') + '</div>' +
          '<div class="metric-value ' + (results.roi >= 0 ? 'positive' : 'negative') + '">' + REA.formatPercent(results.roi) + '</div>' +
        '</div>' +
        '<div class="metric-card">' +
          '<div class="metric-label">NOI ' + tip('Net Operating Income: effective gross income minus all operating expenses, before debt service.') + '</div>' +
          '<div class="metric-value ' + (results.noi >= 0 ? 'positive' : 'negative') + '">' + REA.formatCurrency(results.noi) + '</div>' +
        '</div>' +
        '<div class="metric-card">' +
          '<div class="metric-label">Total Cash Invested ' + tip('Total out-of-pocket cash: down payment (or full price) plus closing costs.') + '</div>' +
          '<div class="metric-value">' + REA.formatCurrency(results.totalCashInvested) + '</div>' +
        '</div>' +
        (results.isMortgage ? '<div class="metric-card">' +
          '<div class="metric-label">DSCR ' + tip('Debt Service Coverage Ratio: NOI divided by annual debt service. Lenders typically require 1.20 or higher.') + '</div>' +
          '<div class="metric-value ' + (results.dscr >= 1.2 ? 'positive' : results.dscr >= 1.0 ? '' : 'negative') + '">' + results.dscr.toFixed(2) + 'x</div>' +
        '</div>' : '') +
        (results.squareFootage > 0 ? '<div class="metric-card">' +
          '<div class="metric-label">Price / Sq Ft ' + tip('Purchase price divided by total square footage.') + '</div>' +
          '<div class="metric-value">' + REA.formatCurrency(results.pricePerSqft) + '</div>' +
        '</div>' +
        '<div class="metric-card">' +
          '<div class="metric-label">Rent / Sq Ft ' + tip('Monthly rent divided by total square footage.') + '</div>' +
          '<div class="metric-value">$' + results.rentPerSqft.toFixed(2) + '</div>' +
        '</div>' : '') +
      '</div>';
  };

  /**
   * Render the amortization schedule table.
   */
  REA.renderAmortization = function (results) {
    var container = document.getElementById('section-amortization');
    if (!container) return;

    if (!results.isMortgage) {
      container.innerHTML = '<h2>Amortization Schedule</h2>' +
        '<p class="text-muted">Not applicable for all-cash financing.</p>';
      return;
    }

    var schedule = results.amortization;
    var holdPeriod = results.holdPeriod || 10;
    var displayYears = Math.min(schedule.length, holdPeriod);

    var html = '<h2>Amortization Schedule</h2>';
    html += '<div class="table-wrapper">';
    html += '<table class="proforma-table">';

    // Header
    html += '<thead><tr>';
    html += '<th>Year</th>';
    html += '<th>Beginning Balance</th>';
    html += '<th>Principal Paid</th>';
    html += '<th>Interest Paid</th>';
    html += '<th>Ending Balance</th>';
    html += '</tr></thead>';

    html += '<tbody>';

    for (var i = 0; i < displayYears; i++) {
      var row = schedule[i];
      var beginBal = (i === 0)
        ? row.remainingBalance + row.principalPaid
        : schedule[i - 1].remainingBalance;

      html += '<tr>';
      html += '<td>' + row.year + '</td>';
      html += '<td>' + REA.formatCurrency(beginBal) + '</td>';
      html += '<td>' + REA.formatCurrency(row.principalPaid) + '</td>';
      html += '<td>' + REA.formatCurrency(row.interestPaid) + '</td>';
      html += '<td>' + REA.formatCurrency(row.remainingBalance) + '</td>';
      html += '</tr>';
    }

    html += '</tbody></table></div>';
    container.innerHTML = html;
  };

})();
