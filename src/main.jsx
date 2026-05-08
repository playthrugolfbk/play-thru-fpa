import React, { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BarChart3,
  Building2,
  Calculator,
  ChevronDown,
  Copy,
  DollarSign,
  Download,
  FileSpreadsheet,
  LineChart,
  Plus,
  RefreshCcw,
  Save,
  Share2,
  Table2,
  Trash2,
  Upload
} from "lucide-react";
import "./styles.css";

const STORAGE_KEY = "brooklyn-golf-sim-fpa";

const EXPENSE_CATEGORIES = [
  { key: "rent", label: "Rent" },
  { key: "utilities", label: "Utilities" },
  { key: "insurance", label: "Insurance" },
  { key: "software", label: "Software" },
  { key: "maintenance", label: "Maintenance" },
  { key: "cleaning", label: "Cleaning" },
  { key: "marketing", label: "Marketing" },
  { key: "otherOpex", label: "Other opex" }
];

const defaultLocations = [
  {
    id: "brooklyn",
    name: "Brooklyn flagship",
    openMonth: 1,
    sims: 2,
    matureOccupancy: 68,
    rent: 9200,
    buildout: 0
  },
  {
    id: "store-2",
    name: "Store 2",
    openMonth: 13,
    sims: 3,
    matureOccupancy: 62,
    rent: 14500,
    buildout: 235000
  },
  {
    id: "store-3",
    name: "Store 3",
    openMonth: 22,
    sims: 3,
    matureOccupancy: 62,
    rent: 14500,
    buildout: 235000
  }
];

const defaults = {
  name: "Play Thru Golf",
  location: "Brooklyn, NY",
  simulators: 2,
  daysOpenPerMonth: 30,
  hoursPerDay: 12,
  avgHourlyRate: 72,
  startingOccupancy: 42,
  matureOccupancy: 68,
  monthlyMembers: 36,
  membershipPrice: 129,
  eventsPerMonth: 7,
  eventRevenue: 425,
  snacksPerBookedHour: 6,
  paymentFeePct: 3.1,
  rent: 9200,
  utilities: 1250,
  insurance: 650,
  software: 525,
  maintenance: 900,
  cleaning: 800,
  marketing: 1800,
  otherOpex: 700,
  monthlyDebtService: 0,
  openingCash: 95000,
  replacementCapex: 850,
  depreciationLifeMonths: 60,
  debtBalance: 0,
  taxRate: 26,
  annualPriceGrowth: 3,
  annualOpexInflation: 4,
  forecastMonths: 36,
  newStores: 2,
  firstNewStoreMonth: 13,
  monthsBetweenStores: 9,
  newStoreBuildout: 235000,
  newStoreSims: 3,
  newStoreMatureOccupancy: 62,
  newStoreRent: 14500,
  discountRate: 18,
  terminalGrowth: 3,
  exitEbitdaMultiple: 6.5,
  locations: defaultLocations
};

const emptyActuals = {
  incomeStatement: null,
  balanceSheet: null
};

function currency(value, compact = false) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
    notation: compact ? "compact" : "standard"
  }).format(Number.isFinite(value) ? value : 0);
}

function pct(value) {
  return `${Number(value || 0).toFixed(1)}%`;
}

function number(value) {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value || 0);
}

function monthLabel(index) {
  const date = new Date(2026, 0, 1);
  date.setMonth(date.getMonth() + index);
  return date.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
}

function normalizeModel(saved = {}) {
  const actuals = normalizeActuals(saved.actuals || emptyActuals);
  const importedCash = latestActualCash(actuals);
  const assumptions = {
    ...defaults,
    ...saved.assumptions,
    ...saved,
    openingCash: importedCash ?? saved.assumptions?.openingCash ?? saved.openingCash ?? defaults.openingCash
  };
  const companyName =
    !assumptions.name || assumptions.name === "Brooklyn Golf Sim Studio"
      ? defaults.name
      : assumptions.name;
  const locations =
    Array.isArray(assumptions.locations) && assumptions.locations.length
      ? assumptions.locations
      : buildLegacyLocations(assumptions);

  return {
    assumptions: {
      ...assumptions,
      name: companyName,
      simulators: locations[0]?.sims ?? assumptions.simulators,
      rent: locations[0]?.rent ?? assumptions.rent,
      matureOccupancy: locations[0]?.matureOccupancy ?? assumptions.matureOccupancy,
      locations: locations.map((location) => ({
        monthlyExpenses: {},
        ...location,
        monthlyExpenses: location.monthlyExpenses || {}
      }))
    },
    actuals
  };
}

function buildLegacyLocations(a) {
  const stores = [
    {
      ...defaultLocations[0],
      sims: a.simulators ?? 2,
      matureOccupancy: a.matureOccupancy ?? 68,
      rent: a.rent ?? 9200
    }
  ];

  for (let i = 0; i < (a.newStores ?? 0); i += 1) {
    stores.push({
      id: `store-${i + 2}`,
      name: `Store ${i + 2}`,
      openMonth: (a.firstNewStoreMonth ?? 13) + i * (a.monthsBetweenStores ?? 9),
      sims: a.newStoreSims ?? 3,
      matureOccupancy: a.newStoreMatureOccupancy ?? 62,
      rent: a.newStoreRent ?? 14500,
      buildout: a.newStoreBuildout ?? 235000
    });
  }

  return stores;
}

function getInitialModel() {
  const fromHash = window.location.hash.startsWith("#model=")
    ? window.location.hash.replace("#model=", "")
    : "";

  try {
    if (fromHash) {
      return normalizeModel(JSON.parse(atob(decodeURIComponent(fromHash))));
    }
  } catch {
    window.location.hash = "";
  }

  try {
    return normalizeModel(JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"));
  } catch {
    return normalizeModel({});
  }
}

function toNumber(value) {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const cleaned = String(value ?? "")
    .replace(/\$/g, "")
    .replace(/,/g, "")
    .replace(/\(([^)]+)\)/, "-$1")
    .trim();
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

function parseDelimitedText(text) {
  const delimiter = text.includes("\t") ? "\t" : ",";
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"' && next === '"') {
      cell += '"';
      i += 1;
    } else if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === delimiter && !inQuotes) {
      row.push(cell);
      cell = "";
    } else if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && next === "\n") i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  row.push(cell);
  rows.push(row);
  return rows;
}

function parseWorkbookRows(file, onComplete, onError) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      onComplete(parseDelimitedText(String(reader.result || "")));
    } catch (error) {
      onError(error);
    }
  };
  reader.onerror = onError;
  reader.readAsText(file);
}

function parseQuickBooksReport(rows, type, fileName) {
  const parsed = rows
    .map((row) => row.map((cell) => String(cell ?? "").trim()))
    .filter((row) => row.some(Boolean));
  const dataRows = [];
  const headerIndex = findHeaderRow(parsed);
  const headerRow = headerIndex >= 0 ? parsed[headerIndex] : [];
  const firstPeriodIndex = headerRow.findIndex((cell) => /jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|\d{4}|total|balance/i.test(cell));
  const valueHeaders = headerRow
    .slice(firstPeriodIndex > 0 ? firstPeriodIndex : 1)
    .map((cell, index) => normalizePeriodLabel(cell, index))
    .filter(Boolean);

  parsed.slice(headerIndex >= 0 ? headerIndex + 1 : 0).forEach((row) => {
    const labelIndex = row.findIndex((cell) => /[a-z]/i.test(cell));
    if (labelIndex === -1) return;
    const label = row[labelIndex];
    if (/^(total|date|account|ordinary income\/expense)$/i.test(label)) return;
    const cells = row.slice(labelIndex + 1);
    const values = {};
    let numericCount = 0;
    cells.forEach((cell, index) => {
      const value = toNumber(cell);
      const period = valueHeaders[index] || `Period ${index + 1}`;
      if (value !== 0) numericCount += 1;
      values[period] = value;
    });
    if (!numericCount) return;
    const totalPeriod = Object.keys(values).find((period) => /total|year/i.test(period));
    const nonTotalPeriods = Object.keys(values).filter((period) => !/total|year/i.test(period));
    const value = totalPeriod ? values[totalPeriod] : values[nonTotalPeriods.at(-1)] ?? Object.values(values).at(-1) ?? 0;
    dataRows.push({
      label,
      value,
      values
    });
  });

  return rebuildActualReport({
    type,
    fileName,
    importedAt: new Date().toISOString(),
    rows: dataRows
  });
}

function normalizeActuals(actuals = emptyActuals) {
  return {
    incomeStatement: rebuildActualReport(actuals.incomeStatement),
    balanceSheet: rebuildActualReport(actuals.balanceSheet)
  };
}

function rebuildActualReport(report) {
  if (!report?.rows?.length) return null;
  const periods = report.periods?.length ? report.periods : getActualPeriods(report.rows);
  return {
    ...report,
    periods,
    summary: summarizeActuals(report.rows, report.type),
    monthly: periods.map((period) => ({ period, ...summarizeActuals(report.rows, report.type, period) }))
  };
}

function findHeaderRow(rows) {
  let bestIndex = -1;
  let bestScore = 0;

  rows.forEach((row, index) => {
    const score = row.filter((cell) => /jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|\d{4}|total|balance/i.test(cell)).length;
    if (score > bestScore) {
      bestScore = score;
      bestIndex = index;
    }
  });

  return bestScore >= 2 ? bestIndex : -1;
}

function normalizePeriodLabel(label, index) {
  const value = String(label || "").trim();
  if (!value) return `Period ${index + 1}`;
  return value.replace(/\s+/g, " ");
}

function getActualPeriods(rows) {
  const periods = [];
  rows.forEach((row) => {
    Object.keys(row.values || {}).forEach((period) => {
      if (!/total|year/i.test(period) && !periods.includes(period)) periods.push(period);
    });
  });
  return periods;
}

function valueForPeriod(row, period) {
  if (!period) return row.value;
  return row.values?.[period] ?? 0;
}

function sumMatching(rows, patterns, period) {
  return rows
    .filter((row) => patterns.some((pattern) => pattern.test(row.label)))
    .reduce((sum, row) => sum + valueForPeriod(row, period), 0);
}

function firstMatchingValue(rows, patterns, period) {
  for (const pattern of patterns) {
    const row = rows.find((candidate) => pattern.test(candidate.label));
    if (row) return valueForPeriod(row, period);
  }
  return null;
}

function sumLeafMatching(rows, includePatterns, period) {
  return rows
    .filter((row) => includePatterns.some((pattern) => pattern.test(row.label)))
    .filter((row) => !/^total\b|^total for\b/i.test(row.label))
    .filter((row) => !/liabilities and equity/i.test(row.label))
    .reduce((sum, row) => sum + valueForPeriod(row, period), 0);
}

function summarizeActuals(rows, type, period) {
  if (type === "incomeStatement") {
    const revenue = sumMatching(rows, [/income/i, /sales/i, /revenue/i, /simulator/i, /rental/i], period);
    const cogs = Math.abs(sumMatching(rows, [/cost of goods/i, /cogs/i, /merchant fee/i, /payment/i], period));
    const rent = Math.abs(sumMatching(rows, [/rent/i, /lease/i], period));
    const payroll = Math.abs(sumMatching(rows, [/payroll/i, /wages/i, /salary/i], period));
    const marketing = Math.abs(sumMatching(rows, [/marketing/i, /advertising/i], period));
    const opex =
      Math.abs(sumMatching(rows, [/expense/i, /utilities/i, /insurance/i, /software/i, /maintenance/i, /cleaning/i], period)) +
      rent +
      marketing +
      payroll;
    const ebitda = revenue - cogs - opex;

    return { revenue, cogs, rent, payroll, marketing, opex, ebitda };
  }

  const cash =
    firstMatchingValue(
      rows,
      [
        /^total for bank accounts$/i,
        /^total bank accounts$/i,
        /^total cash and cash equivalents$/i,
        /^total for cash and cash equivalents$/i
      ],
      period
    ) ?? sumLeafMatching(rows, [/checking/i, /savings/i, /\bcash\b/i, /\bbank\b/i], period);
  const currentAssets =
    firstMatchingValue(rows, [/^total for current assets$/i, /^total current assets$/i], period) ??
    sumLeafMatching(rows, [/current asset/i, /accounts receivable/i, /inventory/i, /prepaid/i, /undeposited funds/i], period) + cash;
  const totalAssets =
    firstMatchingValue(rows, [/^total for assets$/i, /^total assets$/i], period) ??
    currentAssets + sumLeafMatching(rows, [/fixed assets?/i, /leasehold/i, /equipment/i, /furniture/i, /security deposit/i, /other assets?/i], period);
  const liabilities = Math.abs(
    firstMatchingValue(rows, [/^total for liabilities$/i, /^total liabilities$/i], period) ??
      sumLeafMatching(rows, [/liabilit/i, /loan/i, /credit card/i, /accounts payable/i], period)
  );
  const equity =
    firstMatchingValue(rows, [/^total for equity$/i, /^total equity$/i], period) ??
    totalAssets - liabilities;

  return { cash, currentAssets, totalAssets, liabilities, equity };
}

function calcStoreMonth(a, monthIndex, config) {
  const inflation = Math.pow(1 + a.annualOpexInflation / 100, monthIndex / 12);
  const priceGrowth = Math.pow(1 + a.annualPriceGrowth / 100, monthIndex / 12);
  const openIndex = Math.max(0, (config.openMonth || 1) - 1);
  const ramp = Math.min(1, Math.max(0.35, (monthIndex - openIndex + 1) / 12));
  const occupancy = (a.startingOccupancy + ((config.matureOccupancy || a.matureOccupancy) - a.startingOccupancy) * ramp) / 100;
  const bookedHours = (config.sims || 0) * a.daysOpenPerMonth * a.hoursPerDay * occupancy;
  const simulatorRevenue = bookedHours * a.avgHourlyRate * priceGrowth;
  const membershipRevenue = a.monthlyMembers * a.membershipPrice * priceGrowth * ramp;
  const eventRevenue = a.eventsPerMonth * a.eventRevenue * priceGrowth * ramp;
  const ancillaryRevenue = bookedHours * a.snacksPerBookedHour;
  const revenue = simulatorRevenue + membershipRevenue + eventRevenue + ancillaryRevenue;
  const variableCost = revenue * (a.paymentFeePct / 100) + ancillaryRevenue * 0.42;
  const monthKey = String(monthIndex + 1);
  const overrides = config.monthlyExpenses?.[monthKey] || {};
  const expenseValue = (key, base) => {
    const override = overrides[key];
    return override === undefined || override === "" ? base * inflation : Number(override) || 0;
  };
  const rent = expenseValue("rent", config.rent || 0);
  const utilities = expenseValue("utilities", a.utilities);
  const insurance = expenseValue("insurance", a.insurance);
  const software = expenseValue("software", a.software);
  const maintenance = expenseValue("maintenance", a.maintenance);
  const cleaning = expenseValue("cleaning", a.cleaning);
  const marketing = expenseValue("marketing", a.marketing);
  const otherOpex = expenseValue("otherOpex", a.otherOpex);
  const fixedOpex = rent + utilities + insurance + software + maintenance + cleaning + marketing + otherOpex;
  const ebitda = revenue - variableCost - fixedOpex;
  const capex = a.replacementCapex * inflation + (monthIndex === openIndex ? config.buildout || 0 : 0);

  return {
    revenue,
    simulatorRevenue,
    membershipRevenue,
    eventRevenue,
    ancillaryRevenue,
    bookedHours,
    occupancy: occupancy * 100,
    variableCost,
    fixedOpex,
    rent,
    utilities,
    insurance,
    software,
    maintenance,
    cleaning,
    marketing,
    otherOpex,
    ebitda,
    capex,
    taxes: 0,
    cashFlow: ebitda - capex
  };
}

function buildForecast(a) {
  const locations = (a.locations || defaultLocations).map((location) => ({
    ...location,
    openMonth: Math.max(1, Number(location.openMonth) || 1),
    sims: Math.max(0, Number(location.sims) || 0)
  }));

  let cash = a.openingCash;
  let grossFixedAssets = 0;
  let accumulatedDepreciation = 0;
  const months = Array.from({ length: a.forecastMonths }, (_, monthIndex) => {
    const activeLocations = locations.filter((location) => monthIndex >= location.openMonth - 1);
    const rows = activeLocations.map((location) => calcStoreMonth(a, monthIndex, location));
    const total = rows.reduce(
      (acc, row) => {
        Object.keys(acc).forEach((key) => {
          acc[key] += row[key] || 0;
        });
        return acc;
      },
      {
        revenue: 0,
        simulatorRevenue: 0,
        membershipRevenue: 0,
        eventRevenue: 0,
        ancillaryRevenue: 0,
        bookedHours: 0,
        variableCost: 0,
        fixedOpex: 0,
        rent: 0,
        utilities: 0,
        insurance: 0,
        software: 0,
        maintenance: 0,
        cleaning: 0,
        marketing: 0,
        otherOpex: 0,
        ebitda: 0,
        capex: 0,
        taxes: 0,
        cashFlow: 0
      }
    );
    total.occupancy = rows.length ? rows.reduce((sum, row) => sum + row.occupancy, 0) / rows.length : 0;
    total.sims = activeLocations.reduce((sum, location) => sum + location.sims, 0);
    grossFixedAssets += total.capex;
    total.depreciation = Math.min(grossFixedAssets - accumulatedDepreciation, grossFixedAssets / Math.max(1, a.depreciationLifeMonths));
    accumulatedDepreciation += total.depreciation;
    total.ebit = total.ebitda - total.depreciation;
    total.taxes = Math.max(0, total.ebit) * (a.taxRate / 100);
    total.netIncome = total.ebit - total.taxes;
    total.cashFlow = total.ebitda - total.taxes - total.capex - a.monthlyDebtService;
    total.grossFixedAssets = grossFixedAssets;
    total.accumulatedDepreciation = accumulatedDepreciation;
    total.netFixedAssets = Math.max(0, grossFixedAssets - accumulatedDepreciation);
    total.debt = Math.max(0, a.debtBalance - a.monthlyDebtService * (monthIndex + 1));
    total.totalAssets = total.cash + total.netFixedAssets;
    total.totalLiabilities = total.debt;
    total.equity = total.totalAssets - total.totalLiabilities;
    cash += total.cashFlow;
    total.cash = cash;
    total.totalAssets = total.cash + total.netFixedAssets;
    total.equity = total.totalAssets - total.totalLiabilities;

    return {
      month: monthIndex + 1,
      label: monthLabel(monthIndex),
      stores: activeLocations.length,
      ...total
    };
  });

  const years = Array.from({ length: Math.ceil(a.forecastMonths / 12) }, (_, year) => {
    const rows = months.slice(year * 12, year * 12 + 12);
    return rows.reduce(
      (acc, row) => {
        acc.revenue += row.revenue;
        acc.ebitda += row.ebitda;
        acc.cashFlow += row.cashFlow;
        acc.capex += row.capex;
        acc.bookedHours += row.bookedHours;
        acc.taxes += row.taxes;
        acc.endingCash = row.cash;
        acc.stores = Math.max(acc.stores, row.stores);
        acc.sims = Math.max(acc.sims, row.sims);
        return acc;
      },
      {
        year: year + 1,
        revenue: 0,
        ebitda: 0,
        cashFlow: 0,
        capex: 0,
        bookedHours: 0,
        taxes: 0,
        endingCash: 0,
        stores: 0,
        sims: 0
      }
    );
  });

  const lastTwelve = months.slice(-12);
  const lastYearEbitda = lastTwelve.reduce((sum, row) => sum + row.ebitda, 0);
  const exitValue = lastYearEbitda * a.exitEbitdaMultiple;
  const discount = a.discountRate / 100 / 12;
  const dcf = months.reduce((sum, row, index) => sum + row.cashFlow / Math.pow(1 + discount, index + 1), 0);
  const terminalCashFlow = lastTwelve.reduce((sum, row) => sum + row.cashFlow, 0) * (1 + a.terminalGrowth / 100);
  const annualDiscount = a.discountRate / 100;
  const terminalValue = terminalCashFlow / Math.max(0.01, annualDiscount - a.terminalGrowth / 100);
  const discountedTerminal = terminalValue / Math.pow(1 + annualDiscount, a.forecastMonths / 12);
  const impliedEquityValue = dcf + discountedTerminal + months.at(-1).cash;

  return {
    locations,
    months,
    years,
    valuation: {
      dcf,
      terminalValue,
      discountedTerminal,
      impliedEquityValue,
      exitValue,
      lastYearEbitda,
      cashEnding: months.at(-1).cash
    }
  };
}

function incomeStatementRows(months) {
  return [
    { key: "revenue", label: "Revenue" },
    { key: "simulatorRevenue", label: "Simulator rental revenue" },
    { key: "membershipRevenue", label: "Membership revenue" },
    { key: "eventRevenue", label: "Event revenue" },
    { key: "ancillaryRevenue", label: "Ancillary revenue" },
    { key: "variableCost", label: "Variable costs", invert: true },
    { key: "rent", label: "Rent", invert: true },
    { key: "utilities", label: "Utilities", invert: true },
    { key: "insurance", label: "Insurance", invert: true },
    { key: "software", label: "Software", invert: true },
    { key: "maintenance", label: "Maintenance", invert: true },
    { key: "cleaning", label: "Cleaning", invert: true },
    { key: "marketing", label: "Marketing", invert: true },
    { key: "otherOpex", label: "Other opex", invert: true },
    { key: "ebitda", label: "EBITDA" },
    { key: "depreciation", label: "Depreciation", invert: true },
    { key: "ebit", label: "EBIT" },
    { key: "taxes", label: "Taxes", invert: true },
    { key: "netIncome", label: "Net income" }
  ].map((row) => ({
    ...row,
    values: months.map((month) => (row.invert ? -Math.abs(month[row.key] || 0) : month[row.key] || 0))
  }));
}

function balanceSheetRows(months) {
  return [
    { key: "cash", label: "Cash" },
    { key: "netFixedAssets", label: "Net fixed assets" },
    { key: "totalAssets", label: "Total assets" },
    { key: "debt", label: "Debt" },
    { key: "totalLiabilities", label: "Total liabilities" },
    { key: "equity", label: "Equity" }
  ].map((row) => ({
    ...row,
    values: months.map((month) => month[row.key] || 0)
  }));
}

function cashFlowRows(months) {
  return [
    { key: "cash", label: "Ending cash balance" },
    { key: "cashFlow", label: "Monthly free cash flow" },
    { key: "capex", label: "Capex", invert: true },
    { key: "taxes", label: "Cash taxes", invert: true }
  ].map((row) => ({
    ...row,
    values: months.map((month) => (row.invert ? -Math.abs(month[row.key] || 0) : month[row.key] || 0))
  }));
}

function buildGroupedPeriods(months, grouping, visibleMonths) {
  const selected = months.slice(0, visibleMonths);
  if (grouping === "monthly") {
    return selected.map((month) => ({
      label: month.label,
      months: [month]
    }));
  }

  const size = grouping === "quarterly" ? 3 : 12;
  const groups = [];
  for (let i = 0; i < selected.length; i += size) {
    const groupMonths = selected.slice(i, i + size);
    const firstMonth = groupMonths[0];
    const year = firstMonth.label.slice(-2);
    const quarter = Math.floor(((firstMonth.month - 1) % 12) / 3) + 1;
    groups.push({
      label: grouping === "quarterly" ? `Q${quarter} ${year}` : `FY${year}`,
      months: groupMonths
    });
  }
  return groups;
}

function groupRows(rows, periods, mode = "flow") {
  return rows.map((row) => ({
    ...row,
    values: periods.map((period) => {
      const values = period.months.map((month) => row.values[month.month - 1] || 0);
      return mode === "balance" ? values.at(-1) || 0 : values.reduce((sum, value) => sum + value, 0);
    })
  }));
}

function actualStatementRows(report, type) {
  if (!report?.periods?.length) return [];
  const rows =
    type === "incomeStatement"
      ? [
          { key: "revenue", label: "Actual revenue" },
          { key: "cogs", label: "Actual COGS", invert: true },
          { key: "rent", label: "Actual rent", invert: true },
          { key: "payroll", label: "Actual payroll", invert: true },
          { key: "marketing", label: "Actual marketing", invert: true },
          { key: "opex", label: "Actual opex", invert: true },
          { key: "ebitda", label: "Actual EBITDA" }
        ]
      : [
          { key: "cash", label: "Actual cash" },
          { key: "currentAssets", label: "Actual current assets" },
          { key: "totalAssets", label: "Actual total assets" },
          { key: "liabilities", label: "Actual liabilities" },
          { key: "equity", label: "Actual equity" }
        ];

  return rows.map((row) => ({
    ...row,
    values: report.monthly.map((month) => (row.invert ? -Math.abs(month[row.key] || 0) : month[row.key] || 0))
  }));
}

function latestActualCash(actuals) {
  const monthly = actuals.balanceSheet?.monthly || [];
  const latest = [...monthly].reverse().find((month) => Number.isFinite(month.cash) && month.cash !== 0);
  return latest ? latest.cash : null;
}

function Field({ label, value, onChange, suffix, prefix, step = 1, min = 0 }) {
  return (
    <label className="field">
      <span>{label}</span>
      <div className="inputWrap">
        {prefix && <small>{prefix}</small>}
        <input
          type="number"
          value={value}
          min={min}
          step={step}
          onChange={(event) => onChange(Number(event.target.value))}
        />
        {suffix && <small>{suffix}</small>}
      </div>
    </label>
  );
}

function TextField({ label, value, onChange }) {
  return (
    <label className="field">
      <span>{label}</span>
      <div className="inputWrap">
        <input type="text" value={value} onChange={(event) => onChange(event.target.value)} />
      </div>
    </label>
  );
}

function Stat({ label, value, tone = "neutral" }) {
  return (
    <div className={`stat ${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function LabeledBarChart({ title, rows, metric, format = currency, color = "green" }) {
  const values = rows.map((row) => row[metric]);
  const max = Math.max(...values.map((value) => Math.abs(value)), 1);
  return (
    <div className="visualPanel">
      <div className="panelHeader">
        <BarChart3 size={18} />
        <h2>{title}</h2>
      </div>
      <div className="labeledBars" aria-label={`${title} chart`}>
        {rows.map((row) => {
          const height = Math.max(6, (Math.abs(row[metric]) / max) * 100);
          return (
            <div className="labeledBarSlot" key={`${metric}-${row.month || row.year}`}>
              <span className="barValue">{format(row[metric], true)}</span>
              <div
                className={`bar ${row[metric] < 0 ? "negative" : color}`}
                style={{ height: `${height}%` }}
                title={`${row.label || `Year ${row.year}`}: ${format(row[metric])}`}
              />
              <span className="barLabel">{row.label || `Y${row.year}`}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function HorizontalBars({ title, rows, metric, labelKey = "label", format = currency }) {
  const max = Math.max(...rows.map((row) => Math.abs(row[metric])), 1);
  return (
    <div className="visualPanel">
      <div className="panelHeader">
        <LineChart size={18} />
        <h2>{title}</h2>
      </div>
      <div className="horizontalBars">
        {rows.map((row) => (
          <div className="hbarRow" key={row[labelKey]}>
            <span>{row[labelKey]}</span>
            <div>
              <i className={row[metric] < 0 ? "negative" : ""} style={{ width: `${(Math.abs(row[metric]) / max) * 100}%` }} />
            </div>
            <strong>{format(row[metric], true)}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

function App() {
  const initialModel = useMemo(() => getInitialModel(), []);
  const [assumptions, setAssumptions] = useState(initialModel.assumptions);
  const [actuals, setActuals] = useState(initialModel.actuals);
  const [tab, setTab] = useState("forecast");
  const [shareStatus, setShareStatus] = useState("");
  const normalizedActuals = useMemo(() => normalizeActuals(actuals), [actuals]);
  const effectiveAssumptions = useMemo(() => {
    const cash = latestActualCash(normalizedActuals);
    return cash === null ? assumptions : { ...assumptions, openingCash: cash };
  }, [assumptions, normalizedActuals]);
  const forecast = useMemo(() => buildForecast(effectiveAssumptions), [effectiveAssumptions]);
  const currentYear = forecast.years[0];
  const finalYear = forecast.years.at(-1);
  const peakCashNeed = Math.min(...forecast.months.map((row) => row.cash));
  const isSpreadsheet = tab === "spreadsheet";

  function update(key, value) {
    setAssumptions((prev) => ({ ...prev, [key]: value }));
  }

  function updateLocation(index, key, value) {
    setAssumptions((prev) => {
      const locations = prev.locations.map((location, i) => (i === index ? { ...location, [key]: value } : location));
      return {
        ...prev,
        locations,
        simulators: locations[0]?.sims ?? prev.simulators,
        rent: locations[0]?.rent ?? prev.rent,
        matureOccupancy: locations[0]?.matureOccupancy ?? prev.matureOccupancy
      };
    });
  }

  function updateLocationExpense(index, month, key, value) {
    setAssumptions((prev) => ({
      ...prev,
      locations: prev.locations.map((location, i) => {
        if (i !== index) return location;
        return {
          ...location,
          monthlyExpenses: {
            ...(location.monthlyExpenses || {}),
            [month]: {
              ...(location.monthlyExpenses?.[month] || {}),
              [key]: value
            }
          }
        };
      })
    }));
  }

  function addLocation() {
    setAssumptions((prev) => ({
      ...prev,
      locations: [
        ...prev.locations,
        {
          id: `store-${Date.now()}`,
          name: `Store ${prev.locations.length + 1}`,
          openMonth: Math.max(1, prev.locations.at(-1).openMonth + 9),
          sims: prev.newStoreSims,
          matureOccupancy: prev.newStoreMatureOccupancy,
          rent: prev.newStoreRent,
          buildout: prev.newStoreBuildout
        }
      ]
    }));
  }

  function removeLocation(index) {
    setAssumptions((prev) => ({ ...prev, locations: prev.locations.filter((_, i) => i !== index) }));
  }

  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ assumptions: effectiveAssumptions, actuals: normalizedActuals }));
    setShareStatus("Saved in this browser");
  }

  async function copyShareLink() {
    const encoded = encodeURIComponent(btoa(JSON.stringify({ assumptions: effectiveAssumptions, actuals: normalizedActuals })));
    const url = `${window.location.origin}${window.location.pathname}#model=${encoded}`;
    await navigator.clipboard.writeText(url);
    setShareStatus("Scenario link copied");
  }

  function downloadModel() {
    const payload = {
      assumptions: effectiveAssumptions,
      actuals: normalizedActuals,
      annualForecast: forecast.years,
      monthlyForecast: forecast.months,
      valuation: forecast.valuation
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "brooklyn-golf-sim-fpa.json";
    link.click();
    URL.revokeObjectURL(link.href);
  }

  function importModel(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = normalizeModel(JSON.parse(reader.result));
        setAssumptions(parsed.assumptions);
        setActuals(parsed.actuals);
        setShareStatus("Imported model file");
      } catch {
        setShareStatus("That file was not a valid model");
      }
    };
    reader.readAsText(file);
  }

  function importActuals(type, file) {
    if (!file) return;
    parseWorkbookRows(
      file,
      (rows) => {
        const report = parseQuickBooksReport(rows, type, file.name);
        setActuals((prev) => ({
          ...prev,
          [type]: report
        }));
        if (type === "balanceSheet") {
          const cash = latestActualCash({ balanceSheet: report });
          if (cash !== null) {
            setAssumptions((prev) => ({ ...prev, openingCash: cash }));
            setShareStatus(`Balance sheet cash ${currency(cash)} is now the projection opening cash`);
          }
        }
        setTab("actuals");
      },
      () => setShareStatus("Could not read that QuickBooks export")
    );
  }

  return (
    <main className="wideMain">
      <header className="topbar">
        <div>
          <div className="eyebrow">{assumptions.location}</div>
          <h1>{assumptions.name}</h1>
        </div>
        <div className="actions">
          <button onClick={() => setAssumptions(normalizeModel({}).assumptions)} title="Reset">
            <RefreshCcw size={18} />
          </button>
          <button onClick={save} title="Save">
            <Save size={18} />
          </button>
          <button onClick={copyShareLink} title="Copy share link">
            <Share2 size={18} />
          </button>
          <button onClick={downloadModel} title="Download model">
            <Download size={18} />
          </button>
          <label className="iconUpload" title="Import model">
            <Upload size={18} />
            <input type="file" accept="application/json" onChange={importModel} />
          </label>
        </div>
      </header>

      <section className="compactSummary">
        <span>Y1 rev <strong>{currency(currentYear.revenue)}</strong></span>
        <span>Y1 EBITDA <strong>{currency(currentYear.ebitda)}</strong></span>
        <span>Locations <strong>{number(finalYear.stores)}</strong></span>
        <span>Sims <strong>{number(finalYear.sims)}</strong></span>
        <span className={peakCashNeed < 0 ? "red" : ""}>Low cash <strong>{currency(peakCashNeed)}</strong></span>
        <span>DCF <strong>{currency(forecast.valuation.impliedEquityValue, true)}</strong></span>
      </section>

      <section className={isSpreadsheet ? "workspace wideWorkspace" : "workspace"}>
        {!isSpreadsheet && (
        <aside className="panel assumptions">
          <div className="panelHeader">
            <Calculator size={18} />
            <h2>Assumptions</h2>
          </div>

          <details open>
            <summary>Unit economics <ChevronDown size={16} /></summary>
            <Field label="Open days / month" value={assumptions.daysOpenPerMonth} onChange={(v) => update("daysOpenPerMonth", v)} />
            <Field label="Hours / day" value={assumptions.hoursPerDay} onChange={(v) => update("hoursPerDay", v)} />
            <Field label="Avg hourly rate" prefix="$" value={assumptions.avgHourlyRate} onChange={(v) => update("avgHourlyRate", v)} />
            <Field label="Starting occupancy" suffix="%" value={assumptions.startingOccupancy} onChange={(v) => update("startingOccupancy", v)} />
            <Field label="Members / location" value={assumptions.monthlyMembers} onChange={(v) => update("monthlyMembers", v)} />
            <Field label="Membership price" prefix="$" value={assumptions.membershipPrice} onChange={(v) => update("membershipPrice", v)} />
            <Field label="Events / location" value={assumptions.eventsPerMonth} onChange={(v) => update("eventsPerMonth", v)} />
            <Field label="Avg event revenue" prefix="$" value={assumptions.eventRevenue} onChange={(v) => update("eventRevenue", v)} />
          </details>

          <details open>
            <summary>Monthly opex per location <ChevronDown size={16} /></summary>
            <Field label="Utilities" prefix="$" value={assumptions.utilities} onChange={(v) => update("utilities", v)} />
            <Field label="Insurance" prefix="$" value={assumptions.insurance} onChange={(v) => update("insurance", v)} />
            <Field label="Software" prefix="$" value={assumptions.software} onChange={(v) => update("software", v)} />
            <Field label="Maintenance" prefix="$" value={assumptions.maintenance} onChange={(v) => update("maintenance", v)} />
            <Field label="Cleaning" prefix="$" value={assumptions.cleaning} onChange={(v) => update("cleaning", v)} />
            <Field label="Marketing" prefix="$" value={assumptions.marketing} onChange={(v) => update("marketing", v)} />
            <Field label="Other opex" prefix="$" value={assumptions.otherOpex} onChange={(v) => update("otherOpex", v)} />
          </details>

          <details>
            <summary>Valuation <ChevronDown size={16} /></summary>
            <Field label="Opening cash" prefix="$" value={assumptions.openingCash} onChange={(v) => update("openingCash", v)} />
            <Field label="Debt balance" prefix="$" value={assumptions.debtBalance} onChange={(v) => update("debtBalance", v)} />
            <Field label="Monthly debt service" prefix="$" value={assumptions.monthlyDebtService} onChange={(v) => update("monthlyDebtService", v)} />
            <Field label="Replacement capex / location" prefix="$" value={assumptions.replacementCapex} onChange={(v) => update("replacementCapex", v)} />
            <Field label="Depreciation life" suffix="mo" value={assumptions.depreciationLifeMonths} onChange={(v) => update("depreciationLifeMonths", v)} />
            <Field label="Discount rate" suffix="%" value={assumptions.discountRate} onChange={(v) => update("discountRate", v)} />
            <Field label="Terminal growth" suffix="%" value={assumptions.terminalGrowth} onChange={(v) => update("terminalGrowth", v)} />
            <Field label="EBITDA multiple" suffix="x" step={0.1} value={assumptions.exitEbitdaMultiple} onChange={(v) => update("exitEbitdaMultiple", v)} />
          </details>
        </aside>
        )}

        <section className="model">
          <nav className="tabs" aria-label="Model views">
            <button className={tab === "forecast" ? "active" : ""} onClick={() => setTab("forecast")}>
              <BarChart3 size={17} /> Forecast
            </button>
            <button className={tab === "actuals" ? "active" : ""} onClick={() => setTab("actuals")}>
              <FileSpreadsheet size={17} /> Actuals
            </button>
            <button className={tab === "spreadsheet" ? "active" : ""} onClick={() => setTab("spreadsheet")}>
              <Table2 size={17} /> Spreadsheet
            </button>
            <button className={tab === "scenarios" ? "active" : ""} onClick={() => setTab("scenarios")}>
              <Building2 size={17} /> Locations
            </button>
            <button className={tab === "valuation" ? "active" : ""} onClick={() => setTab("valuation")}>
              <DollarSign size={17} /> Valuation
            </button>
            <button className={tab === "share" ? "active" : ""} onClick={() => setTab("share")}>
              <Copy size={17} /> Share
            </button>
          </nav>

          {tab === "forecast" && <ForecastView forecast={forecast} actuals={normalizedActuals} />}
          {tab === "actuals" && <ActualsView actuals={normalizedActuals} importActuals={importActuals} />}
          {tab === "spreadsheet" && <SpreadsheetView forecast={forecast} actuals={normalizedActuals} />}
          {tab === "scenarios" && (
            <LocationsView
              assumptions={assumptions}
              forecast={forecast}
              updateLocation={updateLocation}
              updateLocationExpense={updateLocationExpense}
              addLocation={addLocation}
              removeLocation={removeLocation}
            />
          )}
          {tab === "valuation" && <ValuationView assumptions={assumptions} forecast={forecast} />}
          {tab === "share" && (
            <ShareView
              shareStatus={shareStatus}
              copyShareLink={copyShareLink}
              save={save}
              downloadModel={downloadModel}
            />
          )}
        </section>
      </section>
    </main>
  );
}

function ForecastView({ forecast, actuals }) {
  const firstYearMonths = forecast.months.slice(0, 12);
  const revenueMix = [
    { label: "Simulator rental", value: firstYearMonths.reduce((sum, row) => sum + row.simulatorRevenue, 0) },
    { label: "Memberships", value: firstYearMonths.reduce((sum, row) => sum + row.membershipRevenue, 0) },
    { label: "Events", value: firstYearMonths.reduce((sum, row) => sum + row.eventRevenue, 0) },
    { label: "Ancillary", value: firstYearMonths.reduce((sum, row) => sum + row.ancillaryRevenue, 0) }
  ];
  const isActual = actuals.incomeStatement?.summary;

  return (
    <div className="view">
      {isActual && (
        <div className="actualBridge">
          <strong>QuickBooks actuals loaded</strong>
          <span>
            IS revenue {currency(isActual.revenue)} vs Year 1 forecast {currency(forecast.years[0].revenue)}
          </span>
        </div>
      )}

      <div className="chartPanel">
        <LabeledBarChart title="Monthly revenue" rows={firstYearMonths} metric="revenue" />
        <LabeledBarChart title="Monthly EBITDA" rows={firstYearMonths} metric="ebitda" />
      </div>

      <div className="chartPanel">
        <LabeledBarChart title="Annual free cash flow" rows={forecast.years} metric="cashFlow" />
        <HorizontalBars title="Year 1 revenue mix" rows={revenueMix} metric="value" />
      </div>

      <table>
        <thead>
          <tr>
            <th>Year</th>
            <th>Locations</th>
            <th>Sims</th>
            <th>Booked hours</th>
            <th>Revenue</th>
            <th>EBITDA</th>
            <th>EBITDA margin</th>
            <th>Capex</th>
            <th>Free cash flow</th>
            <th>Ending cash</th>
          </tr>
        </thead>
        <tbody>
          {forecast.years.map((year) => (
            <tr key={year.year}>
              <td>Year {year.year}</td>
              <td>{year.stores}</td>
              <td>{year.sims}</td>
              <td>{number(year.bookedHours)}</td>
              <td>{currency(year.revenue)}</td>
              <td className={year.ebitda < 0 ? "red" : "green"}>{currency(year.ebitda)}</td>
              <td>{pct((year.ebitda / Math.max(year.revenue, 1)) * 100)}</td>
              <td>{currency(year.capex)}</td>
              <td className={year.cashFlow < 0 ? "red" : "green"}>{currency(year.cashFlow)}</td>
              <td>{currency(year.endingCash)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="monthGrid">
        {firstYearMonths.map((month) => (
          <div className="miniMonth" key={month.month}>
            <span>{month.label}</span>
            <strong>{currency(month.revenue)}</strong>
            <small>{number(month.sims)} sims · {pct(month.occupancy)} occupancy</small>
          </div>
        ))}
      </div>
    </div>
  );
}

function SpreadsheetView({ forecast, actuals }) {
  const [visibleMonths, setVisibleMonths] = useState(12);
  const [grouping, setGrouping] = useState("monthly");
  const months = forecast.months;
  const cappedMonths = Math.min(visibleMonths, months.length);
  const periods = buildGroupedPeriods(months, grouping, cappedMonths);
  const headers = periods.map((period) => period.label);
  const actualIncomeRows = actualStatementRows(actuals.incomeStatement, "incomeStatement");
  const actualBalanceRows = actualStatementRows(actuals.balanceSheet, "balanceSheet");
  const cashRows = [
    groupRows(cashFlowRows(months).slice(0, 1), periods, "balance")[0],
    ...groupRows(cashFlowRows(months).slice(1), periods, "flow")
  ];
  const projectedIncomeRows = groupRows(incomeStatementRows(months), periods, "flow");
  const projectedBalanceRows = groupRows(balanceSheetRows(months), periods, "balance");

  return (
    <div className="view spreadsheetView">
      <div className="spreadsheetToolbar">
        <div>
          <strong>Monthly model</strong>
          <span>Actuals stay separate from projections; latest balance sheet cash sets opening cash.</span>
        </div>
        <div className="spreadsheetControls" aria-label="Spreadsheet period controls">
          <div className="segmented">
            {[12, 24, 36].map((count) => (
              <button key={count} className={cappedMonths === count ? "active" : ""} onClick={() => setVisibleMonths(count)}>
                {count} mo
              </button>
            ))}
          </div>
          <div className="segmented">
            {[
              ["monthly", "Month"],
              ["quarterly", "Quarter"],
              ["annual", "Year"]
            ].map(([value, label]) => (
              <button key={value} className={grouping === value ? "active" : ""} onClick={() => setGrouping(value)}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="spreadsheetBadges">
          <span>{headers.length} columns</span>
          <span>{cappedMonths} months</span>
          <span>Ending cash {currency(months[cappedMonths - 1]?.cash || 0, true)}</span>
          <span>IS + BS</span>
        </div>
      </div>

      <SpreadsheetTable title="Cash balance" headers={headers} rows={cashRows} />
      <SpreadsheetTable title="Projected income statement" headers={headers} rows={projectedIncomeRows} />
      <SpreadsheetTable title="Projected balance sheet" headers={headers} rows={projectedBalanceRows} />

      {actualIncomeRows.length > 0 && (
        <SpreadsheetTable title="Uploaded monthly actual income statement" headers={actuals.incomeStatement.periods} rows={actualIncomeRows} />
      )}
      {actualBalanceRows.length > 0 && (
        <SpreadsheetTable title="Uploaded monthly actual balance sheet" headers={actuals.balanceSheet.periods} rows={actualBalanceRows} />
      )}
    </div>
  );
}

function SpreadsheetTable({ title, headers, rows }) {
  return (
    <section className="spreadsheetPanel">
      <div className="panelHeader">
        <Table2 size={18} />
        <h2>{title}</h2>
      </div>
      <div className="spreadsheetScroll">
        <table className="spreadsheetTable">
          <thead>
            <tr>
              <th>Line item</th>
              {headers.map((header) => (
                <th key={header}>{header}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} className={/EBITDA|Net income|Total assets|Ending cash/i.test(row.label) ? "totalRow" : ""}>
                <td>{row.label}</td>
                {row.values.map((value, index) => (
                  <td key={`${row.label}-${headers[index]}`} className={value < 0 ? "red" : ""}>
                    {currency(value)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function ActualsView({ actuals, importActuals }) {
  return (
    <div className="view">
      <div className="actualFlow">
        <h2>How actuals flow through</h2>
        <p>
          Income statement uploads populate monthly actual rows and summary charts. Balance sheet uploads populate monthly balance sheet actuals,
          and the latest uploaded cash balance becomes the projection opening cash so future monthly cash balances start from the real bank position.
        </p>
      </div>

      <div className="uploadGrid">
        <ActualUploadCard
          title="Income statement"
          description="Upload a QuickBooks P&L or income statement export."
          report={actuals.incomeStatement}
          onUpload={(file) => importActuals("incomeStatement", file)}
        />
        <ActualUploadCard
          title="Balance sheet"
          description="Upload a QuickBooks balance sheet export."
          report={actuals.balanceSheet}
          onUpload={(file) => importActuals("balanceSheet", file)}
        />
      </div>

      <div className="chartPanel">
        <ActualSummary report={actuals.incomeStatement} title="Income statement summary" />
        <ActualSummary report={actuals.balanceSheet} title="Balance sheet summary" />
      </div>

      <div className="actualTables">
        <ActualRows report={actuals.incomeStatement} />
        <ActualRows report={actuals.balanceSheet} />
      </div>

      {actuals.incomeStatement?.monthly?.length > 0 && (
        <SpreadsheetTable
          title="Monthly actual income statement"
          headers={actuals.incomeStatement.periods}
          rows={actualStatementRows(actuals.incomeStatement, "incomeStatement")}
        />
      )}
      {actuals.balanceSheet?.monthly?.length > 0 && (
        <SpreadsheetTable
          title="Monthly actual balance sheet"
          headers={actuals.balanceSheet.periods}
          rows={actualStatementRows(actuals.balanceSheet, "balanceSheet")}
        />
      )}
    </div>
  );
}

function ActualUploadCard({ title, description, report, onUpload }) {
  return (
    <article className="uploadCard">
      <div>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      <label className="largeAction">
        <Upload size={20} />
        Upload .csv or .tsv
        <input type="file" accept=".csv,.tsv,text/csv,text/tab-separated-values" onChange={(event) => onUpload(event.target.files?.[0])} />
      </label>
      {report && (
        <small>
          Loaded {report.fileName} · {report.rows.length} rows
        </small>
      )}
    </article>
  );
}

function ActualSummary({ report, title }) {
  if (!report) {
    return (
      <div className="visualPanel emptyPanel">
        <div className="panelHeader">
          <Table2 size={18} />
          <h2>{title}</h2>
        </div>
        <p>No QuickBooks file uploaded yet.</p>
      </div>
    );
  }

  const rows = Object.entries(report.summary).map(([label, value]) => ({
    label: label.replace(/([A-Z])/g, " $1").replace(/^./, (char) => char.toUpperCase()),
    value
  }));

  return <HorizontalBars title={title} rows={rows} metric="value" />;
}

function ActualRows({ report }) {
  if (!report) return null;
  return (
    <div className="tablePanel">
      <div className="panelHeader">
        <FileSpreadsheet size={18} />
        <h2>{report.type === "incomeStatement" ? "Income statement rows" : "Balance sheet rows"}</h2>
      </div>
      <table>
        <thead>
          <tr>
            <th>Account / line</th>
            <th>Value</th>
          </tr>
        </thead>
        <tbody>
          {report.rows.slice(0, 60).map((row, index) => (
            <tr key={`${row.label}-${index}`}>
              <td>{row.label}</td>
              <td>{currency(row.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LocationsView({ assumptions, forecast, updateLocation, updateLocationExpense, addLocation, removeLocation }) {
  const [activeLocationIndex, setActiveLocationIndex] = useState(0);
  const [activeYear, setActiveYear] = useState(0);
  const activeLocation = assumptions.locations[activeLocationIndex] || assumptions.locations[0];
  const months = Array.from({ length: 12 }, (_, index) => activeYear * 12 + index + 1).filter((month) => month <= assumptions.forecastMonths);

  return (
    <div className="view">
      <div className="locationEditorHeader">
        <div>
          <h2>Location plan</h2>
          <p>Set the number of simulators, rent, opening month, buildout, and mature occupancy for each store.</p>
        </div>
        <button onClick={addLocation}>
          <Plus size={18} /> Add location
        </button>
      </div>

      <div className="locationCards">
        {assumptions.locations.map((location, index) => (
          <article className="locationCard" key={location.id}>
            <div className="locationCardTop">
              <h3>{location.name}</h3>
              {index > 0 && (
                <button onClick={() => removeLocation(index)} title="Remove location">
                  <Trash2 size={16} />
                </button>
              )}
            </div>
            <TextField label="Name" value={location.name} onChange={(v) => updateLocation(index, "name", v)} />
            <Field label="Opens in month" value={location.openMonth} onChange={(v) => updateLocation(index, "openMonth", v)} min={1} />
            <Field label="Simulators" value={location.sims} onChange={(v) => updateLocation(index, "sims", v)} min={0} />
            <Field label="Monthly rent" prefix="$" value={location.rent} onChange={(v) => updateLocation(index, "rent", v)} />
            <Field label="Buildout" prefix="$" value={location.buildout} onChange={(v) => updateLocation(index, "buildout", v)} />
            <Field label="Mature occupancy" suffix="%" value={location.matureOccupancy} onChange={(v) => updateLocation(index, "matureOccupancy", v)} />
          </article>
        ))}
      </div>

      <div className="storeTimeline">
        {forecast.locations.map((location) => (
          <div className="storeRow" key={location.id}>
            <div>
              <strong>{location.name}</strong>
              <span>Opens month {location.openMonth}</span>
            </div>
            <div className="timeline">
              <i style={{ left: `${Math.min(96, ((location.openMonth - 1) / assumptions.forecastMonths) * 100)}%` }} />
            </div>
            <div>
              <strong>{location.sims} sims</strong>
              <span>{currency(location.buildout)} buildout</span>
            </div>
          </div>
        ))}
      </div>

      <section className="expenseMatrixPanel">
        <div className="locationEditorHeader">
          <div>
            <h2>Monthly expenses by location</h2>
            <p>Cells start with the current plan plus inflation. Any edit overrides that expense for that location and month.</p>
          </div>
          <div className="pillControls">
            {assumptions.locations.map((location, index) => (
              <button key={location.id} className={activeLocationIndex === index ? "active" : ""} onClick={() => setActiveLocationIndex(index)}>
                {location.name}
              </button>
            ))}
          </div>
        </div>

        <div className="pillControls yearControls">
          {Array.from({ length: Math.ceil(assumptions.forecastMonths / 12) }, (_, index) => (
            <button key={index} className={activeYear === index ? "active" : ""} onClick={() => setActiveYear(index)}>
              Year {index + 1}
            </button>
          ))}
        </div>

        <div className="expenseMatrixScroll">
          <table className="expenseMatrix">
            <thead>
              <tr>
                <th>Expense</th>
                {months.map((month) => (
                  <th key={month}>{monthLabel(month - 1)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {EXPENSE_CATEGORIES.map((category) => (
                <tr key={category.key}>
                  <td>{category.label}</td>
                  {months.map((month) => {
                    const override = activeLocation.monthlyExpenses?.[month]?.[category.key];
                    const base = category.key === "rent" ? activeLocation.rent : assumptions[category.key];
                    const defaultValue = base * Math.pow(1 + assumptions.annualOpexInflation / 100, (month - 1) / 12);
                    return (
                      <td key={`${category.key}-${month}`}>
                        <input
                          type="number"
                          value={override ?? Math.round(defaultValue)}
                          onChange={(event) => updateLocationExpense(activeLocationIndex, String(month), category.key, Number(event.target.value))}
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="scenarioCards">
        <ScenarioCard title="Current locations only" assumptions={{ ...assumptions, locations: assumptions.locations.slice(0, 1) }} />
        <ScenarioCard title="Planned rollout" assumptions={assumptions} />
        <ScenarioCard
          title="Higher simulator density"
          assumptions={{ ...assumptions, locations: assumptions.locations.map((location, index) => ({ ...location, sims: index === 0 ? location.sims : location.sims + 1 })) }}
        />
      </div>
    </div>
  );
}

function ScenarioCard({ title, assumptions }) {
  const scenario = buildForecast(assumptions);
  const year3 = scenario.years.at(-1);
  return (
    <article className="scenario">
      <h3>{title}</h3>
      <div>
        <span>Year 3 revenue</span>
        <strong>{currency(year3.revenue)}</strong>
      </div>
      <div>
        <span>Year 3 EBITDA</span>
        <strong className={year3.ebitda < 0 ? "red" : "green"}>{currency(year3.ebitda)}</strong>
      </div>
      <div>
        <span>Locations / sims</span>
        <strong>{year3.stores} / {year3.sims}</strong>
      </div>
      <div>
        <span>Ending cash</span>
        <strong>{currency(year3.endingCash)}</strong>
      </div>
      <div>
        <span>DCF value</span>
        <strong>{currency(scenario.valuation.impliedEquityValue, true)}</strong>
      </div>
    </article>
  );
}

function ValuationView({ assumptions, forecast }) {
  const v = forecast.valuation;
  const multipleLow = v.lastYearEbitda * Math.max(0, assumptions.exitEbitdaMultiple - 1);
  const multipleHigh = v.lastYearEbitda * (assumptions.exitEbitdaMultiple + 1);
  const valuationRows = [
    { label: "DCF equity", value: v.impliedEquityValue },
    { label: "EBITDA exit", value: v.exitValue + v.cashEnding },
    { label: "Low multiple", value: multipleLow + v.cashEnding },
    { label: "High multiple", value: multipleHigh + v.cashEnding }
  ];

  return (
    <div className="view valuation">
      <div className="valuationGrid">
        <Stat label="DCF enterprise value" value={currency(v.dcf + v.discountedTerminal, true)} />
        <Stat label="Cash at exit" value={currency(v.cashEnding, true)} />
        <Stat label="Implied equity value" value={currency(v.impliedEquityValue, true)} tone="good" />
        <Stat label="EBITDA exit value" value={currency(v.exitValue, true)} />
      </div>

      <HorizontalBars title="Valuation comparison" rows={valuationRows} metric="value" />

      <table>
        <thead>
          <tr>
            <th>Method</th>
            <th>Key input</th>
            <th>Value</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Discounted cash flow</td>
            <td>{pct(assumptions.discountRate)} discount rate, {pct(assumptions.terminalGrowth)} terminal growth</td>
            <td>{currency(v.impliedEquityValue)}</td>
          </tr>
          <tr>
            <td>Exit EBITDA multiple</td>
            <td>{assumptions.exitEbitdaMultiple.toFixed(1)}x on final twelve months EBITDA</td>
            <td>{currency(v.exitValue + v.cashEnding)}</td>
          </tr>
          <tr>
            <td>Multiple sensitivity</td>
            <td>{(assumptions.exitEbitdaMultiple - 1).toFixed(1)}x to {(assumptions.exitEbitdaMultiple + 1).toFixed(1)}x</td>
            <td>{currency(multipleLow + v.cashEnding)} - {currency(multipleHigh + v.cashEnding)}</td>
          </tr>
        </tbody>
      </table>
      <p className="note">
        This is a founder-planning model, not a fairness opinion. The valuation is most useful for comparing scenarios,
        fundraising conversations, and understanding what needs to be true operationally.
      </p>
    </div>
  );
}

function ShareView({ shareStatus, copyShareLink, save, downloadModel }) {
  return (
    <div className="view shareView">
      <button className="largeAction" onClick={copyShareLink}>
        <Share2 size={20} />
        Copy scenario link
      </button>
      <button className="largeAction" onClick={save}>
        <Save size={20} />
        Save in browser
      </button>
      <button className="largeAction" onClick={downloadModel}>
        <Download size={20} />
        Download JSON model
      </button>
      {shareStatus && <p className="status">{shareStatus}</p>}
      <div className="hosting">
        <h2>Hosting path</h2>
        <p>
          This app is static, so it can be deployed to Vercel, Netlify, Cloudflare Pages, or GitHub Pages.
          For founder access, deploy the built site and send the shared URL. Scenario links preserve assumptions
          and imported actuals in the URL hash, while JSON export gives you a model snapshot.
        </p>
      </div>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
