// ── Inputs Module ──
(function () {
  var unitCounter = 0;
  var incomeMode = 'total'; // 'total' or 'per-unit'

  // ── Income Mode Toggle ──

  function initIncomeModeToggle() {
    var toggle = document.getElementById('income-mode-toggle');
    if (!toggle) return;

    toggle.addEventListener('click', function (e) {
      var btn = e.target.closest('.toggle-option');
      if (!btn) return;

      var mode = btn.dataset.mode;
      if (mode === incomeMode) return;

      incomeMode = mode;

      // Update active button
      toggle.querySelectorAll('.toggle-option').forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');

      // Toggle panels
      document.getElementById('income-total').classList.toggle('hidden', mode !== 'total');
      document.getElementById('income-per-unit').classList.toggle('hidden', mode !== 'per-unit');
    });
  }

  // ── Per-Unit Management ──

  function createUnitRow() {
    unitCounter++;
    var id = unitCounter;
    var row = document.createElement('div');
    row.className = 'unit-row';
    row.dataset.unitId = id;
    row.innerHTML =
      '<div class="form-group">' +
        '<label for="unit-name-' + id + '">Unit Name</label>' +
        '<input type="text" id="unit-name-' + id + '" class="unit-name" placeholder="Unit ' + id + '">' +
      '</div>' +
      '<div class="form-group">' +
        '<label for="unit-rent-' + id + '">Monthly Rent ($)</label>' +
        '<input type="number" id="unit-rent-' + id + '" class="unit-rent" min="0" step="50" placeholder="1000">' +
      '</div>' +
      '<div class="form-group">' +
        '<label for="unit-sqft-' + id + '">Sq Ft</label>' +
        '<input type="number" id="unit-sqft-' + id + '" class="unit-sqft" min="0" step="50" placeholder="800">' +
      '</div>' +
      '<button class="btn-remove" title="Remove unit">&times;</button>';
    return row;
  }

  function updateUnitTotal() {
    var rentInputs = document.querySelectorAll('#unit-rows .unit-rent');
    var total = 0;
    rentInputs.forEach(function (input) {
      total += REA.parseNum(input.value);
    });
    var display = document.getElementById('unit-total-display');
    if (display) display.textContent = REA.formatCurrency(total);
  }

  function initUnitManagement() {
    var container = document.getElementById('unit-rows');
    var addBtn = document.getElementById('btn-add-unit');
    if (!container || !addBtn) return;

    // Add first unit by default
    container.appendChild(createUnitRow());
    updateUnitTotal();

    // Add unit button
    addBtn.addEventListener('click', function () {
      container.appendChild(createUnitRow());
      updateUnitTotal();
    });

    // Remove unit (delegated)
    container.addEventListener('click', function (e) {
      if (e.target.closest('.btn-remove')) {
        var row = e.target.closest('.unit-row');
        if (container.children.length > 1) {
          row.remove();
          updateUnitTotal();
        }
      }
    });

    // Rent change (delegated)
    container.addEventListener('input', function (e) {
      if (e.target.classList.contains('unit-rent')) {
        updateUnitTotal();
      }
    });
  }

  // ── Property Type Handling ──

  function initPropertyType() {
    var select = document.getElementById('property-type');
    if (!select) return;

    select.addEventListener('change', function () {
      var type = select.value;
      var isMultiUnit = type === 'multi-family' || type === 'commercial';

      if (isMultiUnit && incomeMode === 'total') {
        var perUnitBtn = document.querySelector('[data-mode="per-unit"]');
        if (perUnitBtn) perUnitBtn.click();
      }
    });
  }

  // ── Financing Toggle & Computed Values ──

  var financingMode = 'mortgage'; // 'mortgage' or 'cash'

  function initFinancingToggle() {
    var toggle = document.getElementById('financing-mode-toggle');
    if (!toggle) return;

    toggle.addEventListener('click', function (e) {
      var btn = e.target.closest('.toggle-option');
      if (!btn) return;

      var mode = btn.dataset.mode;
      if (mode === financingMode) return;

      financingMode = mode;

      toggle.querySelectorAll('.toggle-option').forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');

      document.getElementById('financing-mortgage').classList.toggle('hidden', mode !== 'mortgage');
      document.getElementById('financing-cash').classList.toggle('hidden', mode !== 'cash');

      updateFinancingComputed();
    });
  }

  function updateFinancingComputed() {
    var purchasePrice = REA.parseNum((document.getElementById('purchase-price') || {}).value);

    if (financingMode === 'mortgage') {
      var downPct = REA.parseNum((document.getElementById('down-payment-pct') || {}).value);
      var rate = REA.parseNum((document.getElementById('interest-rate') || {}).value);
      var term = REA.parseNum((document.getElementById('loan-term') || {}).value);
      var closingCosts = REA.parseNum((document.getElementById('closing-costs-mortgage') || {}).value);

      var downPayment = purchasePrice * (downPct / 100);
      var loanAmount = purchasePrice - downPayment;
      var monthlyPI = REA.calcMonthlyPayment(loanAmount, rate, term);
      var cashToClose = downPayment + closingCosts;

      var el;
      el = document.getElementById('computed-down-payment');
      if (el) el.textContent = REA.formatCurrency(downPayment);
      el = document.getElementById('computed-loan-amount');
      if (el) el.textContent = REA.formatCurrency(loanAmount);
      el = document.getElementById('computed-monthly-pi');
      if (el) el.textContent = REA.formatCurrency(monthlyPI);
      el = document.getElementById('computed-cash-to-close');
      if (el) el.textContent = REA.formatCurrency(cashToClose);
    } else {
      var closingCostsCash = REA.parseNum((document.getElementById('closing-costs-cash') || {}).value);
      var totalCash = purchasePrice + closingCostsCash;

      var elPrice = document.getElementById('computed-cash-price');
      if (elPrice) elPrice.textContent = REA.formatCurrency(purchasePrice);
      var elTotal = document.getElementById('computed-cash-total');
      if (elTotal) elTotal.textContent = REA.formatCurrency(totalCash);
    }
  }

  function initFinancingListeners() {
    // Update computed values when purchase price or financing fields change
    var fieldsToWatch = [
      'purchase-price', 'down-payment-pct', 'interest-rate',
      'loan-term', 'closing-costs-mortgage', 'closing-costs-cash'
    ];
    fieldsToWatch.forEach(function (id) {
      var el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', updateFinancingComputed);
      }
    });
  }

  // ── Custom Expenses Management ──

  var customExpenseCounter = 0;

  function createCustomExpenseRow() {
    customExpenseCounter++;
    var id = customExpenseCounter;
    var row = document.createElement('div');
    row.className = 'custom-expense-row';
    row.dataset.expenseId = id;
    row.innerHTML =
      '<div class="form-group">' +
        '<label for="custom-exp-name-' + id + '">Name</label>' +
        '<input type="text" id="custom-exp-name-' + id + '" class="custom-exp-name" placeholder="Expense name">' +
      '</div>' +
      '<div class="form-group">' +
        '<label for="custom-exp-amount-' + id + '">Amount ($)</label>' +
        '<input type="number" id="custom-exp-amount-' + id + '" class="custom-exp-amount" min="0" step="25" placeholder="0">' +
      '</div>' +
      '<div class="form-group">' +
        '<label for="custom-exp-freq-' + id + '">Frequency</label>' +
        '<select id="custom-exp-freq-' + id + '" class="custom-exp-freq">' +
          '<option value="monthly">Monthly</option>' +
          '<option value="annual">Annual</option>' +
        '</select>' +
      '</div>' +
      '<button class="btn-remove" title="Remove expense">&times;</button>';
    return row;
  }

  function initCustomExpenses() {
    var container = document.getElementById('custom-expense-rows');
    var addBtn = document.getElementById('btn-add-expense');
    if (!container || !addBtn) return;

    addBtn.addEventListener('click', function () {
      container.appendChild(createCustomExpenseRow());
      updateExpensesComputed();
    });

    container.addEventListener('click', function (e) {
      if (e.target.closest('.btn-remove')) {
        var row = e.target.closest('.custom-expense-row');
        if (row) {
          row.remove();
          updateExpensesComputed();
        }
      }
    });

    container.addEventListener('input', function () {
      updateExpensesComputed();
    });

    container.addEventListener('change', function () {
      updateExpensesComputed();
    });
  }

  function getCustomExpenses() {
    var rows = document.querySelectorAll('#custom-expense-rows .custom-expense-row');
    var expenses = [];
    rows.forEach(function (row) {
      var id = row.dataset.expenseId;
      var name = (document.getElementById('custom-exp-name-' + id) || {}).value || ('Custom ' + id);
      var amount = REA.parseNum((document.getElementById('custom-exp-amount-' + id) || {}).value);
      var freq = (document.getElementById('custom-exp-freq-' + id) || {}).value || 'monthly';
      var annual = freq === 'monthly' ? amount * 12 : amount;
      expenses.push({ name: name, amount: amount, frequency: freq, annual: annual });
    });
    return expenses;
  }

  /**
   * Calculate total annual operating expenses from all preset + custom fields.
   * Vacancy and management are percentage-based and depend on rent, so they
   * are returned separately for the calculator to handle.
   */
  function getPresetExpensesAnnual() {
    var propertyTax = REA.parseNum((document.getElementById('expense-property-tax') || {}).value);
    var insurance = REA.parseNum((document.getElementById('expense-insurance') || {}).value);
    var maintenance = REA.parseNum((document.getElementById('expense-maintenance') || {}).value);
    var hoa = REA.parseNum((document.getElementById('expense-hoa') || {}).value) * 12;
    var utilities = REA.parseNum((document.getElementById('expense-utilities') || {}).value) * 12;
    var capex = REA.parseNum((document.getElementById('expense-capex') || {}).value) * 12;
    var advertising = REA.parseNum((document.getElementById('expense-advertising') || {}).value);

    return {
      propertyTax: propertyTax,
      insurance: insurance,
      maintenance: maintenance,
      hoa: hoa,
      utilities: utilities,
      capex: capex,
      advertising: advertising,
      fixedTotal: propertyTax + insurance + maintenance + hoa + utilities + capex + advertising,
    };
  }

  function updateExpensesComputed() {
    var preset = getPresetExpensesAnnual();
    var custom = getCustomExpenses();
    var customTotal = 0;
    custom.forEach(function (exp) { customTotal += exp.annual; });

    // For display, estimate vacancy & mgmt using current rent
    var monthlyRent = incomeMode === 'total'
      ? REA.parseNum((document.getElementById('total-monthly-rent') || {}).value)
      : getPerUnitTotalRent();
    var annualRent = monthlyRent * 12;
    var vacancyPct = REA.parseNum((document.getElementById('expense-vacancy') || {}).value);
    var mgmtPct = REA.parseNum((document.getElementById('expense-mgmt') || {}).value);
    var vacancyCost = annualRent * (vacancyPct / 100);
    var mgmtCost = annualRent * (mgmtPct / 100);

    var totalEst = preset.fixedTotal + customTotal + vacancyCost + mgmtCost;

    var el = document.getElementById('computed-total-expenses');
    if (el) el.textContent = REA.formatCurrency(totalEst);
  }

  function initExpenseListeners() {
    var expenseFields = [
      'expense-property-tax', 'expense-insurance', 'expense-maintenance',
      'expense-vacancy', 'expense-hoa', 'expense-mgmt',
      'expense-utilities', 'expense-capex', 'expense-advertising',
      'total-monthly-rent'
    ];
    expenseFields.forEach(function (id) {
      var el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', updateExpensesComputed);
      }
    });

    // Also update when unit rents change (for vacancy/mgmt estimate)
    var unitRows = document.getElementById('unit-rows');
    if (unitRows) {
      unitRows.addEventListener('input', function (e) {
        if (e.target.classList.contains('unit-rent')) {
          updateExpensesComputed();
        }
      });
    }
  }

  // ── Collect All Inputs ──

  function getPerUnitTotalRent() {
    var total = 0;
    document.querySelectorAll('#unit-rows .unit-rent').forEach(function (input) {
      total += REA.parseNum(input.value);
    });
    return total;
  }

  function getUnitData() {
    var rows = document.querySelectorAll('#unit-rows .unit-row');
    var units = [];
    rows.forEach(function (row) {
      var id = row.dataset.unitId;
      units.push({
        name: (document.getElementById('unit-name-' + id) || {}).value || ('Unit ' + id),
        rent: REA.parseNum((document.getElementById('unit-rent-' + id) || {}).value),
        sqft: REA.parseNum((document.getElementById('unit-sqft-' + id) || {}).value),
      });
    });
    return units;
  }

  REA.collectInputs = function () {
    var monthlyRent = incomeMode === 'total'
      ? REA.parseNum((document.getElementById('total-monthly-rent') || {}).value)
      : getPerUnitTotalRent();

    var units = incomeMode === 'per-unit' ? getUnitData() : [];

    // Financing
    var purchasePrice = REA.parseNum((document.getElementById('purchase-price') || {}).value);
    var downPct = REA.parseNum((document.getElementById('down-payment-pct') || {}).value);
    var downPayment = purchasePrice * (downPct / 100);
    var loanAmount = purchasePrice - downPayment;
    var interestRate = REA.parseNum((document.getElementById('interest-rate') || {}).value);
    var loanTerm = REA.parseNum((document.getElementById('loan-term') || {}).value);
    var closingCosts = financingMode === 'mortgage'
      ? REA.parseNum((document.getElementById('closing-costs-mortgage') || {}).value)
      : REA.parseNum((document.getElementById('closing-costs-cash') || {}).value);
    var monthlyPI = financingMode === 'mortgage' ? REA.calcMonthlyPayment(loanAmount, interestRate, loanTerm) : 0;
    var repairCost = REA.parseNum((document.getElementById('repair-cost') || {}).value);
    var totalCashInvested = financingMode === 'mortgage'
      ? downPayment + closingCosts + repairCost
      : purchasePrice + closingCosts + repairCost;

    return {
      // Property
      analysisName: (document.getElementById('analysis-name') || {}).value || '',
      address: (document.getElementById('property-address') || {}).value || '',
      propertyType: (document.getElementById('property-type') || {}).value || 'residential',
      purchasePrice: purchasePrice,
      afterRepairValue: REA.parseNum((document.getElementById('after-repair-value') || {}).value),
      repairCost: repairCost,
      squareFootage: REA.parseNum((document.getElementById('square-footage') || {}).value),
      notes: (document.getElementById('analysis-notes') || {}).value || '',

      // Income
      incomeMode: incomeMode,
      monthlyRent: monthlyRent,
      annualRent: monthlyRent * 12,
      units: units,

      // Financing
      financingMode: financingMode,
      downPaymentPct: downPct,
      downPayment: downPayment,
      loanAmount: loanAmount,
      interestRate: interestRate,
      loanTerm: loanTerm,
      closingCosts: closingCosts,
      monthlyPI: monthlyPI,
      annualDebtService: monthlyPI * 12,
      totalCashInvested: totalCashInvested,

      // Expenses
      vacancyPct: REA.parseNum((document.getElementById('expense-vacancy') || {}).value),
      managementPct: REA.parseNum((document.getElementById('expense-mgmt') || {}).value),
      presetExpenses: getPresetExpensesAnnual(),
      customExpenses: getCustomExpenses(),

      // Growth Assumptions
      rentGrowth: REA.parseNum((document.getElementById('growth-rent') || {}).value),
      expenseGrowth: REA.parseNum((document.getElementById('growth-expenses') || {}).value),
      appreciationRate: REA.parseNum((document.getElementById('growth-appreciation') || {}).value),
      holdPeriod: REA.parseNum((document.getElementById('hold-period') || {}).value) || 10,
    };
  };

  // ── Input Change Event ──

  function fireInputChange() {
    document.dispatchEvent(new CustomEvent('inputs-changed', { detail: REA.collectInputs() }));
  }

  function initChangeListeners() {
    var sidebar = document.getElementById('sidebar');
    if (!sidebar) return;

    sidebar.addEventListener('input', function (e) {
      if (e.target.matches('input, select, textarea')) {
        fireInputChange();
      }
    });

    sidebar.addEventListener('change', function (e) {
      if (e.target.matches('select')) {
        fireInputChange();
      }
    });
  }

  // ── Refresh Computed Displays (called by storage module after restore) ──

  REA.refreshComputedDisplays = function () {
    updateFinancingComputed();
    updateExpensesComputed();
    updateUnitTotal();
  };

  // ── Initialize ──

  REA.initInputs = function () {
    initIncomeModeToggle();
    initUnitManagement();
    initPropertyType();
    initFinancingToggle();
    initFinancingListeners();
    updateFinancingComputed();
    initCustomExpenses();
    initExpenseListeners();
    updateExpensesComputed();
    initChangeListeners();
  };
})();
