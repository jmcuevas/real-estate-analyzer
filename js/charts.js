// ── Charts Module ──
(function () {

  // Store chart instances so we can destroy before recreating
  var chartInstances = {
    cashflow: null,
    cumulative: null,
    equity: null,
  };

  // Dark mode color palette (matches CSS variables)
  var colors = {
    accent: '#4f8cff',
    success: '#34d399',
    danger: '#f87171',
    warning: '#fbbf24',
    textPrimary: '#e8eaed',
    textMuted: '#6b7280',
    gridLine: 'rgba(46, 49, 64, 0.8)',
    bgSecondary: '#1a1d27',
  };

  /**
   * Common Chart.js options for dark mode styling.
   */
  function baseOptions(titleText) {
    return {
      responsive: true,
      maintainAspectRatio: true,
      plugins: {
        title: {
          display: true,
          text: titleText,
          color: colors.textPrimary,
          font: { size: 14, weight: '600' },
          padding: { bottom: 12 },
        },
        legend: {
          labels: {
            color: colors.textMuted,
            font: { size: 11 },
          },
        },
        tooltip: {
          callbacks: {
            label: function (context) {
              var value = context.parsed.y;
              return context.dataset.label + ': ' + REA.formatCurrency(value);
            },
          },
        },
      },
      scales: {
        x: {
          ticks: { color: colors.textMuted },
          grid: { color: colors.gridLine },
        },
        y: {
          ticks: {
            color: colors.textMuted,
            callback: function (value) {
              return REA.formatCurrency(value);
            },
          },
          grid: { color: colors.gridLine },
        },
      },
    };
  }

  /**
   * Destroy a chart instance if it exists.
   */
  function destroyChart(key) {
    if (chartInstances[key]) {
      chartInstances[key].destroy();
      chartInstances[key] = null;
    }
  }

  /**
   * Build the annual cash flow bar chart.
   * Bars are green for positive, red for negative cash flow.
   */
  function renderCashFlowChart(proforma) {
    destroyChart('cashflow');
    var canvas = document.getElementById('chart-cashflow');
    if (!canvas) return;

    var labels = [];
    var data = [];
    var bgColors = [];
    var borderColors = [];

    for (var i = 0; i < proforma.length; i++) {
      labels.push('Year ' + proforma[i].year);
      data.push(proforma[i].cashFlow);
      if (proforma[i].cashFlow >= 0) {
        bgColors.push('rgba(52, 211, 153, 0.6)');
        borderColors.push(colors.success);
      } else {
        bgColors.push('rgba(248, 113, 113, 0.6)');
        borderColors.push(colors.danger);
      }
    }

    var opts = baseOptions('Annual Cash Flow');
    opts.plugins.legend.display = false;

    chartInstances.cashflow = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [{
          label: 'Cash Flow',
          data: data,
          backgroundColor: bgColors,
          borderColor: borderColors,
          borderWidth: 1,
          borderRadius: 4,
        }],
      },
      options: opts,
    });
  }

  /**
   * Build the cumulative cash flow line chart.
   */
  function renderCumulativeChart(proforma) {
    destroyChart('cumulative');
    var canvas = document.getElementById('chart-cumulative');
    if (!canvas) return;

    var labels = [];
    var data = [];

    for (var i = 0; i < proforma.length; i++) {
      labels.push('Year ' + proforma[i].year);
      data.push(proforma[i].cumulativeCashFlow);
    }

    chartInstances.cumulative = new Chart(canvas, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [{
          label: 'Cumulative Cash Flow',
          data: data,
          borderColor: colors.accent,
          backgroundColor: 'rgba(79, 140, 255, 0.1)',
          fill: true,
          tension: 0.3,
          pointBackgroundColor: colors.accent,
          pointRadius: 4,
          pointHoverRadius: 6,
        }],
      },
      options: baseOptions('Cumulative Cash Flow'),
    });
  }

  /**
   * Build the equity buildup chart.
   * Shows stacked areas: principal paydown (cumulative) + appreciation gain.
   */
  function renderEquityChart(proforma, inputs) {
    destroyChart('equity');
    var canvas = document.getElementById('chart-equity');
    if (!canvas) return;

    var labels = [];
    var appreciationData = [];
    var paydownData = [];
    var totalEquityData = [];
    var cumulativePrincipal = 0;

    for (var i = 0; i < proforma.length; i++) {
      labels.push('Year ' + proforma[i].year);

      var propertyValueBase = inputs.afterRepairValue > 0 ? inputs.afterRepairValue : inputs.purchasePrice;
      var appreciationGain = proforma[i].propertyValue - propertyValueBase;
      cumulativePrincipal += proforma[i].principalPaid;

      appreciationData.push(appreciationGain);
      paydownData.push(cumulativePrincipal);
      totalEquityData.push(proforma[i].totalEquity);
    }

    var opts = baseOptions('Equity Buildup');
    opts.scales.y.stacked = true;
    opts.scales.x.stacked = true;

    chartInstances.equity = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'Appreciation',
            data: appreciationData,
            backgroundColor: 'rgba(79, 140, 255, 0.5)',
            borderColor: colors.accent,
            borderWidth: 1,
            borderRadius: 4,
            stack: 'equity',
          },
          {
            label: 'Principal Paydown',
            data: paydownData,
            backgroundColor: 'rgba(52, 211, 153, 0.5)',
            borderColor: colors.success,
            borderWidth: 1,
            borderRadius: 4,
            stack: 'equity',
          },
        ],
      },
      options: opts,
    });
  }

  /**
   * Main render function — called from runCalculation() in app.js.
   * Generates proforma data and renders all three charts.
   */
  REA.renderCharts = function (inputs, results) {
    var proforma = REA.lastProforma;
    if (!proforma || proforma.length === 0) return;

    renderCashFlowChart(proforma);
    renderCumulativeChart(proforma);
    renderEquityChart(proforma, inputs);
  };

})();
