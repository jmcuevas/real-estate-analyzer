// ── App Initialization ──
(function () {

  /**
   * Set up sidebar toggle (expand/collapse).
   */
  function initSidebar() {
    var sidebar = document.getElementById('sidebar');
    var toggle = document.getElementById('sidebar-toggle');
    if (!sidebar || !toggle) return;

    var isMobile = function () { return window.innerWidth <= 768; };

    toggle.addEventListener('click', function () {
      if (isMobile()) {
        // On mobile, toggle overlay mode
        sidebar.classList.toggle('mobile-expanded');
      } else {
        // On desktop, toggle collapsed mode
        sidebar.classList.toggle('collapsed');
      }
    });

    // Clicking an icon in the collapsed strip expands the sidebar and scrolls to that section
    var icons = document.getElementById('sidebar-icons');
    if (icons) {
      icons.addEventListener('click', function (e) {
        var iconBtn = e.target.closest('.sidebar-icon');
        if (!iconBtn) return;

        var sectionId = iconBtn.dataset.section;

        if (isMobile()) {
          sidebar.classList.add('mobile-expanded');
        } else {
          sidebar.classList.remove('collapsed');
        }

        // Wait for CSS transition, then scroll to section
        setTimeout(function () {
          var section = document.getElementById(sectionId);
          if (section) {
            // Expand the section if it was collapsed
            section.classList.remove('collapsed');
            section.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }, 280);
      });
    }
  }

  /**
   * Set up collapsible input sections.
   */
  function initCollapsibleSections() {
    var headers = document.querySelectorAll('.section-header');
    headers.forEach(function (header) {
      header.addEventListener('click', function () {
        var section = header.closest('.sidebar-section');
        if (section) {
          section.classList.toggle('collapsed');
        }
      });
    });
  }

  /**
   * Validate inputs before running the calculation.
   * Returns an array of error messages (empty if valid).
   */
  function validateInputs() {
    var errors = [];

    var price = REA.getInputValue('purchase-price');
    if (price <= 0) errors.push('Purchase Price is required.');

    // Check effective rent based on income mode
    var incomeMode = document.querySelector('#income-mode-toggle .toggle-option.active');
    var isPerUnit = incomeMode && incomeMode.dataset.mode === 'per-unit';
    var effectiveRent = 0;
    if (isPerUnit) {
      document.querySelectorAll('#unit-rows .unit-rent').forEach(function (input) {
        effectiveRent += REA.parseNum(input.value);
      });
    } else {
      effectiveRent = REA.getInputValue('total-monthly-rent');
    }
    if (effectiveRent <= 0) errors.push('Monthly Rent is required.');

    // Mortgage-specific validation
    var finMode = document.querySelector('#financing-mode-toggle .toggle-option.active');
    if (finMode && finMode.dataset.mode === 'mortgage') {
      if (REA.getInputValue('interest-rate') <= 0) errors.push('Interest Rate is required for mortgage financing.');
      if (REA.getInputValue('loan-term') <= 0) errors.push('Loan Term is required for mortgage financing.');
    }

    return errors;
  }

  /**
   * Show validation errors in the results area.
   */
  function showValidationErrors(errors) {
    var container = document.getElementById('section-metrics');
    if (!container) return;

    var html = '<h2>Key Metrics</h2>';
    html += '<div class="validation-errors">';
    html += '<p class="validation-title">Please fix the following before calculating:</p>';
    html += '<ul>';
    errors.forEach(function (msg) {
      html += '<li>' + msg + '</li>';
    });
    html += '</ul></div>';
    container.innerHTML = html;
  }

  /**
   * Run the full calculation pipeline and render results.
   */
  REA.runCalculation = function () {
    var errors = validateInputs();
    if (errors.length > 0) {
      showValidationErrors(errors);
      return;
    }

    var inputs = REA.collectInputs();
    var results = REA.calculateAnalysis(inputs);

    // Store on REA for other modules to access
    REA.lastInputs = inputs;
    REA.lastResults = results;

    // Render outputs
    REA.renderMetrics(results);

    REA.renderProforma(inputs, results);
    REA.renderDisposition(inputs, results);
    REA.renderAmortization(results);
    REA.renderCharts(inputs, results);
  };

  /**
   * Wire up the Calculate button.
   */
  function initCalculateButton() {
    var btn = document.getElementById('btn-calculate');
    if (!btn) return;

    btn.addEventListener('click', function () {
      REA.runCalculation();
    });
  }

  /**
   * Debounced auto-calculate on input changes.
   */
  var autoCalcTimer = null;

  function initAutoCalculate() {
    document.addEventListener('inputs-changed', function () {
      if (REA._suppressAutoCalc) return;
      if (autoCalcTimer) clearTimeout(autoCalcTimer);
      autoCalcTimer = setTimeout(function () {
        REA.runCalculation();
      }, 500);
    });
  }

  // ── Bootstrap ──
  document.addEventListener('DOMContentLoaded', function () {
    initSidebar();
    initCollapsibleSections();
    REA.initInputs();
    initCalculateButton();

    // Suppress auto-calc during initial data restore
    REA._suppressAutoCalc = true;

    // Restore saved data from localStorage
    REA.loadFromLocalStorage();
    REA.refreshComputedDisplays();

    // Wire up export, import, clear buttons and auto-save
    REA.initStorage();

    // Enable auto-calculate after restore is complete
    REA._suppressAutoCalc = false;
    initAutoCalculate();

    // Set print date on header before printing
    window.addEventListener('beforeprint', function () {
      var header = document.querySelector('.app-header');
      if (header) {
        var address = (document.getElementById('property-address') || {}).value || '';
        var date = new Date().toLocaleDateString();
        header.dataset.printDate = (address ? address + ' — ' : '') + date;
      }
    });
  });

})();
