// ── Global Namespace ──
window.REA = window.REA || {};

// ── Currency & Number Formatting ──

/**
 * Convert a dollar amount to cents (integer) to avoid floating-point issues.
 */
REA.toCents = function (dollars) {
  return Math.round(dollars * 100);
};

/**
 * Convert cents (integer) back to dollars.
 */
REA.toDollars = function (cents) {
  return cents / 100;
};

/**
 * Format a number as USD currency string.
 * Example: 1234.5 → "$1,234.50"
 */
REA.formatCurrency = function (value) {
  var num = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(num)) return '$0';
  return Math.round(num).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
};

/**
 * Format a number as a percentage string.
 * Example: 5.253 → "5.25%"
 */
REA.formatPercent = function (value, decimals) {
  decimals = decimals !== undefined ? decimals : 2;
  var num = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(num)) return '0.00%';
  return num.toFixed(decimals) + '%';
};

/**
 * Format a number with commas (no currency symbol).
 * Example: 123456.78 → "123,456.78"
 */
REA.formatNumber = function (value, decimals) {
  decimals = decimals !== undefined ? decimals : 0;
  var num = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(num)) return '0';
  return num.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
};

// ── Input Parsing ──

/**
 * Parse a numeric value from an input element.
 * Returns 0 if the value is empty or not a valid number.
 */
REA.parseNum = function (value) {
  var cleaned = typeof value === 'string' ? value.replace(/[^0-9.\-]/g, '') : value;
  var num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
};

/**
 * Get a numeric value from a DOM input by ID.
 */
REA.getInputValue = function (id) {
  const el = document.getElementById(id);
  if (!el) return 0;
  return REA.parseNum(el.value);
};

// ── Validation ──

/**
 * Check if a value is a positive number.
 */
REA.isPositive = function (value) {
  return typeof value === 'number' && value > 0;
};

/**
 * Check if a value is a non-negative number.
 */
REA.isNonNegative = function (value) {
  return typeof value === 'number' && value >= 0;
};

/**
 * Validate that required fields have positive values.
 * Returns an array of error messages (empty if all valid).
 * @param {Array<{id: string, label: string}>} fields
 */
REA.validateRequired = function (fields) {
  var errors = [];
  for (var i = 0; i < fields.length; i++) {
    var id = fields[i].id;
    var label = fields[i].label;
    var val = REA.getInputValue(id);
    if (!REA.isPositive(val)) {
      errors.push(label + ' is required and must be greater than 0.');
    }
  }
  return errors;
};
