// ── Storage Module ──
(function () {

  var INDEX_KEY = 'rea_index';
  var ANALYSIS_PREFIX = 'rea_analysis_';
  var CURRENT_ID_KEY = 'rea_current_id';
  var LEGACY_KEY = 'rea-analysis-data';
  var saveTimer = null;
  var _listClickHandler = null; // stored reference for cleanup

  var _toastTimer = null;

  function showToast(message, duration) {
    var el = document.getElementById('toast');
    if (!el) return;
    if (_toastTimer) clearTimeout(_toastTimer);
    el.textContent = message;
    el.className = 'toast toast-success toast-visible';
    _toastTimer = setTimeout(function () {
      el.classList.remove('toast-visible');
    }, duration || 2000);
  }

  // Track current analysis state
  REA._currentAnalysisId = null;
  REA._lastSavedSnapshot = null;

  // ── Unique ID generator ──

  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  /**
   * Collect raw form field values for persistence.
   * Unlike collectInputs(), this saves the actual field values
   * so they can be restored exactly, including dynamic rows.
   */
  function collectRawData() {
    // Simple field IDs and their values
    var fields = [
      'analysis-name', 'property-address', 'property-type', 'purchase-price',
      'after-repair-value', 'repair-cost', 'square-footage', 'total-monthly-rent',
      'down-payment-pct', 'interest-rate', 'loan-term',
      'closing-costs-mortgage', 'closing-costs-cash',
      'expense-property-tax', 'expense-insurance', 'expense-maintenance',
      'expense-vacancy', 'expense-hoa', 'expense-mgmt',
      'expense-utilities', 'expense-capex', 'expense-advertising',
      'growth-rent', 'growth-expenses', 'growth-appreciation', 'hold-period',
      'analysis-notes'
    ];

    var data = { fields: {} };
    fields.forEach(function (id) {
      var el = document.getElementById(id);
      if (el) data.fields[id] = el.value;
    });

    // Income mode
    var incomeModeBtn = document.querySelector('#income-mode-toggle .toggle-option.active');
    data.incomeMode = incomeModeBtn ? incomeModeBtn.dataset.mode : 'total';

    // Financing mode
    var financingModeBtn = document.querySelector('#financing-mode-toggle .toggle-option.active');
    data.financingMode = financingModeBtn ? financingModeBtn.dataset.mode : 'mortgage';

    // Unit rows
    data.units = [];
    document.querySelectorAll('#unit-rows .unit-row').forEach(function (row) {
      var id = row.dataset.unitId;
      data.units.push({
        name: (document.getElementById('unit-name-' + id) || {}).value || '',
        rent: (document.getElementById('unit-rent-' + id) || {}).value || '',
        sqft: (document.getElementById('unit-sqft-' + id) || {}).value || '',
      });
    });

    // Custom expenses
    data.customExpenses = [];
    document.querySelectorAll('#custom-expense-rows .custom-expense-row').forEach(function (row) {
      var id = row.dataset.expenseId;
      data.customExpenses.push({
        name: (document.getElementById('custom-exp-name-' + id) || {}).value || '',
        amount: (document.getElementById('custom-exp-amount-' + id) || {}).value || '',
        freq: (document.getElementById('custom-exp-freq-' + id) || {}).value || 'monthly',
      });
    });

    return data;
  }

  /**
   * Restore raw form data into the DOM.
   * Recreates dynamic rows (units, custom expenses) and sets toggle states.
   */
  function restoreRawData(data) {
    if (!data || !data.fields) return;

    // Restore simple fields
    Object.keys(data.fields).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.value = data.fields[id];
    });

    // Restore financing mode
    if (data.financingMode) {
      var finBtn = document.querySelector('#financing-mode-toggle [data-mode="' + data.financingMode + '"]');
      if (finBtn) finBtn.click();
    }

    // Restore income mode
    if (data.incomeMode) {
      var incBtn = document.querySelector('#income-mode-toggle [data-mode="' + data.incomeMode + '"]');
      if (incBtn) incBtn.click();
    }

    // Restore unit rows
    if (data.units && data.units.length > 0) {
      var unitContainer = document.getElementById('unit-rows');
      var addUnitBtn = document.getElementById('btn-add-unit');
      if (unitContainer && addUnitBtn) {
        // Remove existing default unit row(s)
        unitContainer.innerHTML = '';

        data.units.forEach(function (unit) {
          // Click add button to create a new row via the existing mechanism
          addUnitBtn.click();
          // Get the last added row
          var rows = unitContainer.querySelectorAll('.unit-row');
          var lastRow = rows[rows.length - 1];
          if (lastRow) {
            var id = lastRow.dataset.unitId;
            var nameEl = document.getElementById('unit-name-' + id);
            var rentEl = document.getElementById('unit-rent-' + id);
            var sqftEl = document.getElementById('unit-sqft-' + id);
            if (nameEl) nameEl.value = unit.name;
            if (rentEl) rentEl.value = unit.rent;
            if (sqftEl) sqftEl.value = unit.sqft;
          }
        });
      }
    }

    // Restore custom expenses
    if (data.customExpenses && data.customExpenses.length > 0) {
      var expContainer = document.getElementById('custom-expense-rows');
      var addExpBtn = document.getElementById('btn-add-expense');
      if (expContainer && addExpBtn) {
        data.customExpenses.forEach(function (exp) {
          addExpBtn.click();
          var rows = expContainer.querySelectorAll('.custom-expense-row');
          var lastRow = rows[rows.length - 1];
          if (lastRow) {
            var id = lastRow.dataset.expenseId;
            var nameEl = document.getElementById('custom-exp-name-' + id);
            var amountEl = document.getElementById('custom-exp-amount-' + id);
            var freqEl = document.getElementById('custom-exp-freq-' + id);
            if (nameEl) nameEl.value = exp.name;
            if (amountEl) amountEl.value = exp.amount;
            if (freqEl) freqEl.value = exp.freq;
          }
        });
      }
    }
  }

  // ── Index Management ──

  /**
   * Get the index of all saved analyses.
   * Returns an array of metadata objects.
   */
  REA.getAnalysisIndex = function () {
    try {
      var json = localStorage.getItem(INDEX_KEY);
      return json ? JSON.parse(json) : [];
    } catch (e) {
      return [];
    }
  };

  /**
   * Save the index back to localStorage.
   */
  function saveIndex(index) {
    try {
      localStorage.setItem(INDEX_KEY, JSON.stringify(index));
    } catch (e) {
      // localStorage may be unavailable
    }
  }

  /**
   * Extract key metrics from current calculator results for index metadata.
   */
  function extractMetrics() {
    var r = REA.lastResults;
    if (!r) return { capRate: 0, cashOnCash: 0, noi: 0, monthlyCashFlow: 0 };
    return {
      capRate: r.capRate || 0,
      cashOnCash: r.cashOnCash || 0,
      noi: r.noi || 0,
      monthlyCashFlow: r.monthlyCashFlow || 0,
    };
  }

  // ── Save Analysis ──

  REA.saveAnalysis = function () {
    var data = collectRawData();
    var name = (data.fields['analysis-name'] || '').trim() || 'Untitled Analysis';
    var address = (data.fields['property-address'] || '').trim();
    var now = new Date().toISOString();

    var index = REA.getAnalysisIndex();
    var id = REA._currentAnalysisId;

    if (id) {
      // Update existing entry in index
      var found = false;
      for (var i = 0; i < index.length; i++) {
        if (index[i].id === id) {
          index[i].name = name;
          index[i].address = address;
          index[i].dateSaved = now;
          index[i].metrics = extractMetrics();
          found = true;
          break;
        }
      }
      if (!found) {
        // ID was set but not in index (shouldn't happen, but handle gracefully)
        index.push({ id: id, name: name, address: address, dateSaved: now, metrics: extractMetrics() });
      }
    } else {
      // New analysis
      id = generateId();
      REA._currentAnalysisId = id;
      index.push({ id: id, name: name, address: address, dateSaved: now, metrics: extractMetrics() });
    }

    // Save data under analysis-specific key
    try {
      localStorage.setItem(ANALYSIS_PREFIX + id, JSON.stringify(data));
      localStorage.setItem(CURRENT_ID_KEY, id);
    } catch (e) {
      // localStorage may be unavailable
    }

    saveIndex(index);

    // Update snapshot for unsaved changes detection
    REA._lastSavedSnapshot = JSON.stringify(data);

    // Update header save indicator
    REA._updateSaveIndicator(false);

    // Show toast (only for manual saves, not auto-saves)
    if (REA._showSaveToast) {
      showToast('Analysis saved');
      REA._showSaveToast = false;
    }

    return id;
  };

  // ── Load Analysis ──

  REA.loadAnalysis = function (id) {
    try {
      var json = localStorage.getItem(ANALYSIS_PREFIX + id);
      if (!json) return false;
      var data = JSON.parse(json);

      REA._suppressAutoCalc = true;
      REA.clearAllInputs(true); // silent clear (no confirmation)
      restoreRawData(data);
      REA.refreshComputedDisplays();

      REA._currentAnalysisId = id;
      localStorage.setItem(CURRENT_ID_KEY, id);

      REA._lastSavedSnapshot = JSON.stringify(data);
      REA._suppressAutoCalc = false;
      REA._updateSaveIndicator(false);

      REA.runCalculation();
      return true;
    } catch (e) {
      return false;
    }
  };

  // ── Delete Analysis ──

  REA.deleteAnalysis = function (id) {
    var index = REA.getAnalysisIndex();
    index = index.filter(function (entry) { return entry.id !== id; });
    saveIndex(index);

    try {
      localStorage.removeItem(ANALYSIS_PREFIX + id);
    } catch (e) {
      // ignore
    }

    // If deleting the currently loaded analysis, clear the current ID
    if (REA._currentAnalysisId === id) {
      REA._currentAnalysisId = null;
      localStorage.removeItem(CURRENT_ID_KEY);
    }
  };

  // ── Duplicate Analysis ──

  REA.duplicateAnalysis = function (id) {
    try {
      var json = localStorage.getItem(ANALYSIS_PREFIX + id);
      if (!json) return null;
      var data = JSON.parse(json);

      // Append " (Copy)" to the name
      var origName = (data.fields['analysis-name'] || '').trim() || 'Untitled Analysis';
      data.fields['analysis-name'] = origName + ' (Copy)';

      var newId = generateId();
      var address = (data.fields['property-address'] || '').trim();
      var now = new Date().toISOString();

      // Find original metrics from index
      var index = REA.getAnalysisIndex();
      var origMetrics = { capRate: 0, cashOnCash: 0, noi: 0, monthlyCashFlow: 0 };
      for (var i = 0; i < index.length; i++) {
        if (index[i].id === id) {
          origMetrics = index[i].metrics || origMetrics;
          break;
        }
      }

      index.push({
        id: newId,
        name: data.fields['analysis-name'],
        address: address,
        dateSaved: now,
        metrics: origMetrics,
      });

      localStorage.setItem(ANALYSIS_PREFIX + newId, JSON.stringify(data));
      saveIndex(index);

      return newId;
    } catch (e) {
      return null;
    }
  };

  // ── Unsaved Changes Detection ──

  REA.hasUnsavedChanges = function () {
    if (!REA._lastSavedSnapshot) {
      // Never saved — check if any meaningful data has been entered
      var data = collectRawData();
      var price = data.fields['purchase-price'] || '';
      var rent = data.fields['total-monthly-rent'] || '';
      var name = data.fields['analysis-name'] || '';
      var address = data.fields['property-address'] || '';
      return !!(price || rent || name || address);
    }
    var current = JSON.stringify(collectRawData());
    return current !== REA._lastSavedSnapshot;
  };

  /**
   * Prompt the user to save unsaved changes before proceeding.
   * Returns true if the user wants to proceed, false if they cancel.
   */
  REA.promptUnsavedChanges = function () {
    if (!REA.hasUnsavedChanges()) return true;
    var choice = confirm('You have unsaved changes. Do you want to save before continuing?');
    if (choice) {
      REA.saveAnalysis();
    }
    return true; // Always proceed (save or discard)
  };

  /**
   * Update the save indicator dot in the header.
   */
  REA._updateSaveIndicator = function (hasChanges) {
    var dot = document.getElementById('save-indicator');
    if (dot) {
      dot.classList.toggle('has-changes', hasChanges);
      dot.title = hasChanges ? 'Unsaved changes' : 'All changes saved';
    }
  };

  // ── Auto-Save (debounced) ──

  function debouncedSave() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      // Only auto-save if we have a current analysis ID (already saved once)
      if (REA._currentAnalysisId) {
        REA.saveAnalysis();
      } else {
        // Show unsaved indicator
        REA._updateSaveIndicator(true);
      }
    }, 500);
  }

  REA.initAutoSave = function () {
    document.addEventListener('inputs-changed', debouncedSave);
  };

  // ── Legacy Migration ──

  function migrateLegacyData() {
    try {
      var json = localStorage.getItem(LEGACY_KEY);
      if (!json) return false;
      var data = JSON.parse(json);
      if (!data.fields) return false;

      // Restore data into DOM first so we can save it properly
      restoreRawData(data);

      // Save as a new analysis
      var id = REA.saveAnalysis();

      // Remove legacy key
      localStorage.removeItem(LEGACY_KEY);

      return !!id;
    } catch (e) {
      return false;
    }
  }

  // ── LocalStorage (backwards compat wrappers) ──

  REA.saveToLocalStorage = function () {
    REA.saveAnalysis();
  };

  REA.loadFromLocalStorage = function () {
    // Try to load the last active analysis
    try {
      var currentId = localStorage.getItem(CURRENT_ID_KEY);
      if (currentId) {
        var json = localStorage.getItem(ANALYSIS_PREFIX + currentId);
        if (json) {
          var data = JSON.parse(json);
          restoreRawData(data);
          REA._currentAnalysisId = currentId;
          REA._lastSavedSnapshot = JSON.stringify(data);
          return true;
        }
      }

      // Try legacy migration
      return migrateLegacyData();
    } catch (e) {
      return false;
    }
  };

  REA.clearLocalStorage = function () {
    // Don't clear all analyses — just clear the current ID
    REA._currentAnalysisId = null;
    REA._lastSavedSnapshot = null;
    try {
      localStorage.removeItem(CURRENT_ID_KEY);
    } catch (e) {
      // ignore
    }
  };

  // ── Export JSON ──

  REA.exportJSON = function () {
    var data = collectRawData();
    data._exportVersion = 1;
    data._exportDate = new Date().toISOString();

    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);

    var a = document.createElement('a');
    a.href = url;
    var address = (document.getElementById('property-address') || {}).value || 'analysis';
    // Sanitize filename
    var filename = address.replace(/[^a-zA-Z0-9_-]/g, '_').substring(0, 50) || 'analysis';
    a.download = 'REA_' + filename + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // ── Import JSON ──

  REA.importJSON = function (file) {
    if (!file) return;

    var reader = new FileReader();
    reader.onload = function (e) {
      try {
        var data = JSON.parse(e.target.result);
        if (!data.fields) {
          alert('Invalid analysis file: missing field data.');
          return;
        }
        REA._suppressAutoCalc = true;
        REA._currentAnalysisId = null; // Imported as new unsaved analysis
        REA._lastSavedSnapshot = null;
        restoreRawData(data);
        REA.refreshComputedDisplays();
        REA._suppressAutoCalc = false;
        REA._updateSaveIndicator(true);
        REA.runCalculation();
      } catch (err) {
        alert('Error reading file: ' + err.message);
      }
    };
    reader.readAsText(file);
  };

  // ── Clear / New Analysis ──

  REA.clearAllInputs = function (silent) {
    if (!silent && REA.hasUnsavedChanges()) {
      var save = confirm('Save current analysis before starting a new one?');
      if (save) REA.saveAnalysis();
    }

    REA._suppressAutoCalc = true;

    // Reset all input/select/textarea elements in the sidebar
    var sidebar = document.getElementById('sidebar');
    if (sidebar) {
      sidebar.querySelectorAll('input[type="number"]').forEach(function (el) {
        el.value = el.defaultValue || '';
      });
      sidebar.querySelectorAll('input[type="text"]').forEach(function (el) {
        el.value = '';
      });
      sidebar.querySelectorAll('textarea').forEach(function (el) {
        el.value = '';
      });
      sidebar.querySelectorAll('select').forEach(function (el) {
        el.selectedIndex = 0;
      });
    }

    // Remove all custom expense rows
    var expContainer = document.getElementById('custom-expense-rows');
    if (expContainer) expContainer.innerHTML = '';

    // Reset unit rows to single empty row
    var unitContainer = document.getElementById('unit-rows');
    if (unitContainer) {
      unitContainer.innerHTML = '';
      var addUnitBtn = document.getElementById('btn-add-unit');
      if (addUnitBtn) addUnitBtn.click();
    }

    // Reset toggles to defaults
    var mortgageBtn = document.querySelector('#financing-mode-toggle [data-mode="mortgage"]');
    if (mortgageBtn) mortgageBtn.click();

    var totalBtn = document.querySelector('#income-mode-toggle [data-mode="total"]');
    if (totalBtn) totalBtn.click();

    // Update computed displays
    REA.refreshComputedDisplays();

    // Clear current analysis tracking
    REA._currentAnalysisId = null;
    REA._lastSavedSnapshot = null;
    REA.clearLocalStorage();

    // Clear results sections
    var sections = ['section-metrics', 'section-proforma', 'section-disposition', 'section-amortization', 'section-charts'];
    sections.forEach(function (id) {
      var el = document.getElementById(id);
      if (el) {
        var heading = el.querySelector('h2');
        var headingText = heading ? heading.textContent : '';
        el.innerHTML = headingText ? '<h2>' + headingText + '</h2>' : '';
      }
    });

    REA._suppressAutoCalc = false;
    REA._updateSaveIndicator(false);
  };

  // ── List View ──

  REA.showListView = function () {
    // Prompt to save before leaving
    if (REA.hasUnsavedChanges()) {
      var save = confirm('Save current analysis before viewing saved analyses?');
      if (save) REA.saveAnalysis();
    }

    var main = document.getElementById('main-content');
    if (!main) return;

    main.classList.add('list-view-active');

    var index = REA.getAnalysisIndex();

    var html = '<div class="list-view">';
    html += '<div class="list-view-header">';
    html += '<h2>Saved Analyses</h2>';
    html += '<div class="list-view-controls">';
    html += '<input type="text" id="list-search" class="list-search" placeholder="Search by name or address...">';
    html += '<button id="btn-list-close" class="btn btn-secondary btn-sm">Back to Editor</button>';
    html += '</div>';
    html += '</div>';

    if (index.length === 0) {
      html += '<div class="list-empty">';
      html += '<p>No saved analyses yet.</p>';
      html += '<p class="text-muted">Save your current analysis or import one to get started.</p>';
      html += '<div style="margin-top: 1rem;">';
      html += '<button id="btn-list-new" class="btn btn-primary">Create Your First Analysis</button>';
      html += '</div>';
      html += '</div>';
    } else {
      html += '<div class="table-wrapper">';
      html += '<table class="list-table" id="list-table">';
      html += '<thead><tr>';
      html += '<th class="sortable" data-sort="name">Name <span class="sort-arrow"></span></th>';
      html += '<th class="sortable" data-sort="address">Address <span class="sort-arrow"></span></th>';
      html += '<th class="sortable" data-sort="dateSaved">Date Saved <span class="sort-arrow"></span></th>';
      html += '<th class="sortable" data-sort="capRate">Cap Rate <span class="sort-arrow"></span></th>';
      html += '<th class="sortable" data-sort="cashOnCash">Cash-on-Cash <span class="sort-arrow"></span></th>';
      html += '<th class="sortable" data-sort="noi">NOI <span class="sort-arrow"></span></th>';
      html += '<th class="sortable" data-sort="monthlyCashFlow">Monthly CF <span class="sort-arrow"></span></th>';
      html += '<th>Actions</th>';
      html += '</tr></thead>';
      html += '<tbody id="list-tbody">';

      // Sort by date saved (most recent first) by default
      index.sort(function (a, b) {
        return new Date(b.dateSaved) - new Date(a.dateSaved);
      });

      index.forEach(function (entry) {
        html += buildListRow(entry);
      });

      html += '</tbody></table></div>';
    }

    html += '</div>';
    main.innerHTML = html;

    // Wire up list view events
    initListViewEvents();
  };

  function buildListRow(entry) {
    var m = entry.metrics || {};
    var dateStr = '';
    try {
      var d = new Date(entry.dateSaved);
      dateStr = d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      dateStr = entry.dateSaved || '';
    }

    var isCurrent = entry.id === REA._currentAnalysisId;

    var html = '<tr data-id="' + entry.id + '"' + (isCurrent ? ' class="current-analysis"' : '') + '>';
    html += '<td class="list-name-cell">' + escapeHtml(entry.name || 'Untitled') + (isCurrent ? ' <span class="current-badge">Current</span>' : '') + '</td>';
    html += '<td>' + escapeHtml(entry.address || '—') + '</td>';
    html += '<td>' + dateStr + '</td>';
    html += '<td>' + REA.formatPercent(m.capRate || 0) + '</td>';
    html += '<td class="' + (m.cashOnCash >= 0 ? 'text-success' : 'text-danger') + '">' + REA.formatPercent(m.cashOnCash || 0) + '</td>';
    html += '<td class="' + (m.noi >= 0 ? 'text-success' : 'text-danger') + '">' + REA.formatCurrency(m.noi || 0) + '</td>';
    html += '<td class="' + (m.monthlyCashFlow >= 0 ? 'text-success' : 'text-danger') + '">' + REA.formatCurrency(m.monthlyCashFlow || 0) + '</td>';
    html += '<td class="list-actions-cell">';
    html += '<button class="btn btn-secondary btn-sm btn-load" data-id="' + entry.id + '" title="Open this analysis">Open</button> ';
    html += '<button class="btn btn-secondary btn-sm btn-dup" data-id="' + entry.id + '" title="Duplicate this analysis">Dup</button> ';
    html += '<button class="btn btn-danger btn-sm btn-del" data-id="' + entry.id + '" title="Delete this analysis">Del</button>';
    html += '</td>';
    html += '</tr>';
    return html;
  }

  function escapeHtml(str) {
    var div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function cleanupListViewEvents() {
    var main = document.getElementById('main-content');
    if (main && _listClickHandler) {
      main.removeEventListener('click', _listClickHandler);
      _listClickHandler = null;
    }
  }

  function initListViewEvents() {
    var main = document.getElementById('main-content');

    // Close button
    var closeBtn = document.getElementById('btn-list-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', function () {
        REA.hideListView();
      });
    }

    // Empty-state CTA
    var newBtn = document.getElementById('btn-list-new');
    if (newBtn) {
      newBtn.addEventListener('click', function () {
        REA.clearAllInputs(true);
        REA.hideListView();
      });
    }

    // Search/filter
    var searchInput = document.getElementById('list-search');
    if (searchInput) {
      searchInput.addEventListener('input', function () {
        var query = searchInput.value.toLowerCase().trim();
        var rows = document.querySelectorAll('#list-tbody tr');
        rows.forEach(function (row) {
          var name = (row.children[0] || {}).textContent || '';
          var addr = (row.children[1] || {}).textContent || '';
          var match = !query || name.toLowerCase().indexOf(query) !== -1 || addr.toLowerCase().indexOf(query) !== -1;
          row.style.display = match ? '' : 'none';
        });
      });
    }

    // Sortable columns
    var currentSort = { key: 'dateSaved', asc: false };
    var sortHeaders = document.querySelectorAll('.list-table .sortable');
    sortHeaders.forEach(function (th) {
      th.addEventListener('click', function () {
        var key = th.dataset.sort;
        if (currentSort.key === key) {
          currentSort.asc = !currentSort.asc;
        } else {
          currentSort.key = key;
          currentSort.asc = true;
        }

        // Update sort arrow indicators
        sortHeaders.forEach(function (h) {
          var arrow = h.querySelector('.sort-arrow');
          if (h.dataset.sort === currentSort.key) {
            arrow.textContent = currentSort.asc ? '\u25B2' : '\u25BC';
          } else {
            arrow.textContent = '';
          }
        });

        // Sort the index and re-render
        var freshIndex = REA.getAnalysisIndex();
        var sorted = freshIndex.slice().sort(function (a, b) {
          var valA, valB;
          if (key === 'name' || key === 'address') {
            valA = (a[key] || '').toLowerCase();
            valB = (b[key] || '').toLowerCase();
            return currentSort.asc ? valA.localeCompare(valB) : valB.localeCompare(valA);
          } else if (key === 'dateSaved') {
            valA = new Date(a.dateSaved || 0).getTime();
            valB = new Date(b.dateSaved || 0).getTime();
          } else {
            valA = (a.metrics || {})[key] || 0;
            valB = (b.metrics || {})[key] || 0;
          }
          return currentSort.asc ? valA - valB : valB - valA;
        });

        var tbody = document.getElementById('list-tbody');
        if (tbody) {
          tbody.innerHTML = '';
          sorted.forEach(function (entry) {
            tbody.innerHTML += buildListRow(entry);
          });
        }
      });
    });

    // Remove old delegated handler before adding new one
    cleanupListViewEvents();

    // Row action buttons (delegated on main)
    _listClickHandler = function (e) {
      var loadBtn = e.target.closest('.btn-load');
      var dupBtn = e.target.closest('.btn-dup');
      var delBtn = e.target.closest('.btn-del');

      if (loadBtn) {
        e.stopPropagation();
        var id = loadBtn.dataset.id;
        REA.loadAnalysis(id);
        REA.hideListView();
        return;
      }

      if (dupBtn) {
        e.stopPropagation();
        var dupId = dupBtn.dataset.id;
        REA.duplicateAnalysis(dupId);
        // Refresh the list view by re-rendering tbody only
        refreshListTbody();
        return;
      }

      if (delBtn) {
        e.stopPropagation();
        var delId = delBtn.dataset.id;
        var freshIdx = REA.getAnalysisIndex();
        var entry = null;
        for (var i = 0; i < freshIdx.length; i++) {
          if (freshIdx[i].id === delId) { entry = freshIdx[i]; break; }
        }
        var entryName = entry ? entry.name : 'this analysis';
        if (confirm('Delete "' + entryName + '"? This cannot be undone.')) {
          REA.deleteAnalysis(delId);
          refreshListTbody();
        }
        return;
      }
    };

    if (main) {
      main.addEventListener('click', _listClickHandler);
    }
  }

  /**
   * Re-render only the list tbody without re-creating the entire view.
   * Avoids re-adding event listeners.
   */
  function refreshListTbody() {
    var tbody = document.getElementById('list-tbody');
    if (!tbody) return;
    var index = REA.getAnalysisIndex();
    index.sort(function (a, b) {
      return new Date(b.dateSaved) - new Date(a.dateSaved);
    });
    tbody.innerHTML = '';
    index.forEach(function (entry) {
      tbody.innerHTML += buildListRow(entry);
    });
  }

  REA.hideListView = function () {
    cleanupListViewEvents();

    var main = document.getElementById('main-content');
    if (!main) return;

    main.classList.remove('list-view-active');

    // Restore the standard results view
    main.innerHTML =
      '<div class="card" id="section-metrics"><h2>Key Metrics</h2><p class="text-muted">Enter property details and click Calculate to see results.</p></div>' +
      '<div class="card" id="section-proforma"><h2>Proforma</h2></div>' +
      '<div class="card" id="section-disposition"><h2>Disposition / Exit Analysis</h2></div>' +
      '<div class="card" id="section-amortization"><h2>Amortization Schedule</h2></div>' +
      '<div class="card" id="section-charts"><h2>Charts</h2>' +
        '<div class="charts-grid">' +
          '<div class="chart-container"><canvas id="chart-cashflow"></canvas></div>' +
          '<div class="chart-container"><canvas id="chart-cumulative"></canvas></div>' +
          '<div class="chart-container"><canvas id="chart-equity"></canvas></div>' +
        '</div>' +
      '</div>';

    // Re-run calculation if we have data
    if (REA._currentAnalysisId || REA.hasUnsavedChanges()) {
      REA.runCalculation();
    }
  };

  // ── Wire Up Header Buttons ──

  REA.initStorage = function () {
    // Auto-save
    REA.initAutoSave();

    // Save button
    var saveBtn = document.getElementById('btn-save');
    if (saveBtn) {
      saveBtn.addEventListener('click', function () {
        REA._showSaveToast = true;
        REA.saveAnalysis();
      });
    }

    // Export button
    var exportBtn = document.getElementById('btn-export');
    if (exportBtn) {
      exportBtn.addEventListener('click', REA.exportJSON);
    }

    // Import button
    var importInput = document.getElementById('btn-import');
    if (importInput) {
      importInput.addEventListener('change', function (e) {
        if (e.target.files && e.target.files[0]) {
          REA.importJSON(e.target.files[0]);
          // Reset file input so same file can be re-imported
          e.target.value = '';
        }
      });
    }

    // Clear / New Analysis button
    var clearBtn = document.getElementById('btn-clear');
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        REA.clearAllInputs();
      });
    }

    // Saved Analyses button
    var listBtn = document.getElementById('btn-saved-analyses');
    if (listBtn) {
      listBtn.addEventListener('click', function () {
        REA.showListView();
      });
    }
  };

})();
