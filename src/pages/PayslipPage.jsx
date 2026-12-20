import React, { useState, useCallback, useEffect, useMemo } from "react";
import axios from "axios";
import {
  FiFileText, FiDownload, FiEye, FiChevronRight, FiCalendar,
  FiPrinter, FiX, FiFilter, FiRefreshCw, FiChevronDown,
  FiChevronLeft, FiChevronsLeft, FiChevronsRight,
} from "react-icons/fi";
import { baseURI, getAxiosInstance } from "../settings/settings";

// ─── Constants ────────────────────────────────────────────────────────────────

const MONTHS = [
  "فروردین","اردیبهشت","خرداد","تیر","مرداد","شهریور",
  "مهر","آبان","آذر","دی","بهمن","اسفند",
];
const YEARS = ["۱۴۰۴","۱۴۰۳","۱۴۰۲","۱۴۰۱","۱۴۰۰"];
const PAGE_SIZE_OPTIONS = [5, 10, 20];

const EMPLOYEE_DEFAULTS = {
  name: "—", code: "—",
  account: "—", bank: "—", insuranceNo: "—",
};

const DEFAULT_FILTERS = {
  year: "all", month: "all",
  sort: "date_desc", minAmount: "", maxAmount: "",
};

const SORT_OPTIONS = [
  { value: "date_desc",   label: "جدیدترین" },
  { value: "date_asc",    label: "قدیمی‌ترین" },
  { value: "amount_desc", label: "بیشترین مبلغ" },
  { value: "amount_asc",  label: "کمترین مبلغ" },
];

// ✅ SECURITY: Amount validation constraints
const AMOUNT_VALIDATION = {
  MIN: 0,
  MAX: 1000000000, // 1 billion - reasonable upper bound for Iranian salaries
  STEP: 1000000,   // 1 million rial steps
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const toPersian = (s) => String(s).replace(/\d/g, (d) => PERSIAN_DIGITS[d]);
const formatAmount = (n) => toPersian(Math.round(n).toLocaleString("en-US"));
const sum = (arr) => (arr ?? []).reduce((a, b) => a + (b.amount ?? 0), 0);

function parseIssueDate(issueDate) {
  const [y, m] = (issueDate ?? "0/1/1").split("/").map(Number);
  return {
    year: toPersian(y), yearRaw: y,
    month: MONTHS[(m || 1) - 1] ?? "",
    monthIndex: m,
    date: toPersian(issueDate),
  };
}

// Map raw API payslip → normalised shape used everywhere in the UI
function normalizePayslip(raw) {
  const { year, yearRaw, month, monthIndex, date } = parseIssueDate(raw.issueDate);
  const pd = raw.payrollData ?? {};

  const benefits   = (pd.benefits   ?? []).map((r) => ({ label: r.title, value: formatAmount(r.amount) }));
  const deductions = (pd.deductions ?? []).map((r) => ({ label: r.title, value: formatAmount(r.amount) }));
  const work       = (pd.workSummary ?? []).map((r) => ({ label: r.title, value: toPersian(r.amount) }));

  const totalBenefits   = formatAmount(sum(pd.benefits));
  const totalDeductions = formatAmount(sum(pd.deductions));

  return {
    id: raw.id,
    year, yearRaw, month, monthIndex, date,
    netRaw: raw.netPayment,
    amount: formatAmount(raw.netPayment),
    status: "پرداخت شده",
    // structured detail for the modal
    detail: { benefits, deductions, work, totalBenefits, totalDeductions, net: formatAmount(raw.netPayment) },
  };
}

// ✅ SECURITY: Input validation for amount filters
// Validates and sanitizes amount input before filtering
function validateAmount(value) {
  // Empty string is valid (means no filter)
  if (value === "" || value === null) {
    return { valid: true, error: null, value: "" };
  }

  // Try to parse
  const num = parseFloat(value);

  // Check for NaN
  if (isNaN(num)) {
    return { valid: false, error: "مقدار معتبری نیست", value };
  }

  // Check for negative numbers
  if (num < AMOUNT_VALIDATION.MIN) {
    return { valid: false, error: "مبلغ نمی‌تواند منفی باشد", value };
  }

  // Check for unrealistic amounts (upper bound)
  if (num > AMOUNT_VALIDATION.MAX) {
    return { 
      valid: false, 
      error: `مبلغ نباید بیشتر از ${formatAmount(AMOUNT_VALIDATION.MAX)} باشد`, 
      value 
    };
  }

  // All checks passed
  return { valid: true, error: null, value: String(num) };
}

// ✅ SECURITY: Safe filter application with validation
function applyAmountFilter(list, minAmount, maxAmount) {
  let filtered = [...list];

  // Validate and apply minAmount filter
  if (minAmount !== "") {
    const { valid, value } = validateAmount(minAmount);
    if (valid) {
      const min = parseFloat(value);
      filtered = filtered.filter((p) => p.netRaw >= min);
    }
    // If invalid, skip filter (don't break, just ignore)
  }

  // Validate and apply maxAmount filter
  if (maxAmount !== "") {
    const { valid, value } = validateAmount(maxAmount);
    if (valid) {
      const max = parseFloat(value);
      filtered = filtered.filter((p) => p.netRaw <= max);
    }
    // If invalid, skip filter (don't break, just ignore)
  }

  return filtered;
}

// ─── Print ────────────────────────────────────────────────────────────────────

function buildPrintHTML(payslip, employee) {
  const { benefits, deductions, work, totalBenefits, totalDeductions, net } = payslip.detail;
  const maxRows = Math.max(work.length, benefits.length, deductions.length);

  const rows = Array.from({ length: maxRows }, (_, i) => {
    const w = work[i]       ?? { label: "", value: "" };
    const b = benefits[i]   ?? { label: "", value: "" };
    const d = deductions[i] ?? { label: "", value: "" };
    return `<tr>
      <td>${w.label}</td><td>${w.value}</td>
      <td>${b.label}</td><td class="pos">${b.value}</td>
      <td>${d.label}</td><td class="neg">${d.value}</td>
    </tr>`;
  }).join("");

  return `<!DOCTYPE html><html dir="rtl">
<head><meta charset="utf-8"><title>فیش حقوقی ${payslip.month} ${payslip.year}</title>
<link href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;600;800&display=swap" rel="stylesheet">
<style>
  *{margin:0;padding:0;box-sizing:border-box;font-family:'Vazirmatn',sans-serif}
  body{padding:20px;color:#1f2937;font-size:12px}
  h1{font-size:18px;color:#1e40af;text-align:center;margin-bottom:4px}
  .sub{text-align:center;color:#6b7280;font-size:11px;margin-bottom:16px}
  .bank{text-align:center;font-weight:800;color:#f97316;font-size:13px;margin-bottom:4px}
  .info-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:12px;margin-bottom:14px}
  .info-grid .lbl{font-size:10px;color:#6b7280;margin-bottom:2px}
  .info-grid .val{font-size:12px;font-weight:700}
  table{width:100%;border-collapse:collapse;margin-bottom:14px}
  th,td{border:1px solid #d1d5db;padding:6px 8px;text-align:right}
  thead th{background:#f3f4f6;font-weight:700;font-size:11px}
  .pos{color:#16a34a;font-weight:600} .neg{color:#dc2626;font-weight:600}
  tr.total{background:#e0f2fe;font-weight:800}
  .summary{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:14px}
  .card{padding:10px;border-radius:8px;border:1px solid #d1d5db}
  .card .lbl{font-size:10px;color:#6b7280;margin-bottom:3px} .card .val{font-size:15px;font-weight:900}
  .card.g{background:#f0fdf4;border-color:#86efac}.card.g .val{color:#16a34a}
  .card.r{background:#fef2f2;border-color:#fca5a5}.card.r .val{color:#dc2626}
  .card.b{background:#eff6ff;border-color:#93c5fd}.card.b .val{color:#2563eb}
  footer{text-align:center;color:#9ca3af;font-size:10px;margin-top:16px;border-top:1px solid #e5e7eb;padding-top:8px}
  @media print{body{padding:0}@page{size:A4;margin:15mm}}
</style></head><body>
  <div class="bank">بانک ملی ایران</div>
  <h1>فیش حقوقی ${payslip.month} ${payslip.year}</h1>
  <p class="sub">شماره فیش: ${payslip.id} | تاریخ پرداخت: ${payslip.date}</p>
  <div class="info-grid">
    <div><div class="lbl">نام و نام خانوادگی</div><div class="val">${employee.name}</div></div>
    <div><div class="lbl">کد پرسنلی</div><div class="val">${employee.code}</div></div>
    <div><div class="lbl">ماه حقوق</div><div class="val">${payslip.month} ${payslip.year}</div></div>
    <div><div class="lbl">تاریخ پرداخت</div><div class="val">${payslip.date}</div></div>
  </div>
  <table>
    <thead>
      <tr><th colspan="2">کارکرد</th><th colspan="2">مزایا</th><th colspan="2">کسور</th></tr>
      <tr><th>عنوان</th><th>مقدار</th><th>عنوان</th><th>مقدار (ریال)</th><th>عنوان</th><th>مقدار (ریال)</th></tr>
    </thead>
    <tbody>
      ${rows}
      <tr class="total">
        <td>جمع کارکرد</td><td>—</td>
        <td>جمع مزایا</td><td class="pos">${totalBenefits}</td>
        <td>جمع کسورات</td><td class="neg">${totalDeductions}</td>
      </tr>
    </tbody>
  </table>
  <div class="summary">
    <div class="card g"><div class="lbl">جمع مزایا</div><div class="val">${totalBenefits} ریال</div></div>
    <div class="card r"><div class="lbl">جمع کسورات</div><div class="val">${totalDeductions} ریال</div></div>
    <div class="card b"><div class="lbl">خالص دریافتی</div><div class="val">${net} ریال</div></div>
  </div>
  <footer>
    <p>این فیش به‌صورت خودکار توسط سامانه بانک ملی ایران صادر شده است.</p>
    <p>تاریخ چاپ: ${new Date().toLocaleDateString("fa-IR")}</p>
  </footer>
</body></html>`;
}

function printPayslip(payslip, employee) {
  const win = window.open("", "_blank");
  win.document.write(buildPrintHTML(payslip, employee));
  win.document.close();
  win.onload = () => setTimeout(() => { win.print(); win.close(); }, 400);
}

// ─── Small shared components ──────────────────────────────────────────────────

function StatCard({ label, value, color = "text-gray-900" }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
      <p className="text-xs text-gray-500 mb-1">{label}</p>
      <p className={`text-base font-bold ${color}`}>{value}</p>
    </div>
  );
}

function SummaryCard({ label, value, variant }) {
  const styles = {
    green: "from-green-50 to-emerald-50 border-green-200 text-green-700",
    red:   "from-red-50 to-rose-50 border-red-200 text-red-700",
    blue:  "from-blue-50 to-indigo-50 border-blue-200 text-blue-700",
  };
  return (
    <div className={`bg-gradient-to-br ${styles[variant]} rounded-xl p-4 border text-right`}>
      <p className="text-xs text-gray-500 mb-1">{label}</p>
      <p className="text-lg font-black">{value}</p>
      <p className="text-xs text-gray-400 mt-0.5">ریال</p>
    </div>
  );
}

function Chip({ label, onRemove }) {
  return (
    <span className="inline-flex items-center gap-1 bg-blue-50 border border-blue-200 text-blue-700 text-xs rounded-full px-2.5 py-0.5">
      {label}
      <button onClick={onRemove} className="hover:text-blue-900"><FiX size={11} /></button>
    </span>
  );
}

// ─── Filter Panel ─────────────────────────────────────────────────────────────

function FilterPanel({ filters, onChange, onReset, total, filtered }) {
  const [open, setOpen] = useState(false);
  // ✅ SECURITY: Track validation errors for display
  const [amountErrors, setAmountErrors] = useState({ min: null, max: null });

  const activeCount =
    (filters.year !== "all" ? 1 : 0) +
    (filters.month !== "all" ? 1 : 0) +
    (filters.minAmount !== "" || filters.maxAmount !== "" ? 1 : 0);
  const hasActive = activeCount > 0 || filters.sort !== "date_desc";

  // ✅ SECURITY: Handle min amount change with validation
  const handleMinAmountChange = (value) => {
    const validation = validateAmount(value);
    setAmountErrors(prev => ({ ...prev, min: validation.error }));
    
    if (validation.valid || value === "") {
      onChange({ ...filters, minAmount: value });
    }
  };

  // ✅ SECURITY: Handle max amount change with validation
  const handleMaxAmountChange = (value) => {
    const validation = validateAmount(value);
    setAmountErrors(prev => ({ ...prev, max: validation.error }));
    
    if (validation.valid || value === "") {
      onChange({ ...filters, maxAmount: value });
    }
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="flex items-center gap-3 px-4 py-3">
        <div className="flex items-center gap-2 flex-1">
          <label className="text-xs text-gray-500 whitespace-nowrap">مرتب‌سازی:</label>
          <div className="relative">
            <select
              value={filters.sort}
              onChange={(e) => onChange({ ...filters, sort: e.target.value })}
              className="appearance-none bg-gray-50 border border-gray-200 rounded-lg py-1.5 pl-7 pr-3 text-xs text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-400 cursor-pointer"
            >
              {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <FiChevronDown className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
          </div>
        </div>

        <span className="text-xs text-gray-400 hidden sm:block">
          {toPersian(filtered)} از {toPersian(total)} فیش
        </span>

        {hasActive && (
          <button onClick={onReset} className="flex items-center gap-1 text-xs text-red-500 hover:text-red-700 transition-colors">
            <FiRefreshCw size={12} />
            <span className="hidden sm:inline">پاک‌کردن</span>
          </button>
        )}

        <button
          onClick={() => setOpen((v) => !v)}
          className={`flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border transition-colors ${
            activeCount > 0 ? "bg-blue-50 border-blue-200 text-blue-700" : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
          }`}
        >
          <FiFilter size={12} />
          فیلتر
          {activeCount > 0 && (
            <span className="w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] flex items-center justify-center">
              {toPersian(activeCount)}
            </span>
          )}
          <FiChevronDown size={12} className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
        </button>
      </div>

      {open && (
        <div className="border-t border-gray-100 px-4 py-4 grid grid-cols-2 sm:grid-cols-4 gap-3 bg-gray-50/60">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1.5">سال</label>
            <div className="relative">
              <select
                value={filters.year}
                onChange={(e) => onChange({ ...filters, year: e.target.value, month: "all" })}
                className="w-full appearance-none bg-white border border-gray-200 rounded-lg py-2 pl-7 pr-3 text-xs focus:outline-none focus:ring-2 focus:ring-blue-400"
              >
                <option value="all">همه سال‌ها</option>
                {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
              <FiChevronDown className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1.5">ماه</label>
            <div className="relative">
              <select
                value={filters.month}
                onChange={(e) => onChange({ ...filters, month: e.target.value })}
                className="w-full appearance-none bg-white border border-gray-200 rounded-lg py-2 pl-7 pr-3 text-xs focus:outline-none focus:ring-2 focus:ring-blue-400"
              >
                <option value="all">همه ماه‌ها</option>
                {MONTHS.map((m, i) => <option key={i} value={String(i + 1)}>{m}</option>)}
              </select>
              <FiChevronDown className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1.5">حداقل مبلغ (ریال)</label>
            <input
              type="number"
              placeholder="مثلاً 10000000"
              value={filters.minAmount}
              onChange={(e) => handleMinAmountChange(e.target.value)}
              min={AMOUNT_VALIDATION.MIN}
              max={AMOUNT_VALIDATION.MAX}
              step={AMOUNT_VALIDATION.STEP}
              className={`w-full bg-white border rounded-lg py-2 px-3 text-xs focus:outline-none focus:ring-2 focus:ring-blue-400 ${
                amountErrors.min ? "border-red-400" : "border-gray-200"
              }`}
              dir="ltr"
              aria-invalid={!!amountErrors.min}
              aria-describedby={amountErrors.min ? "min-error" : undefined}
            />
            {amountErrors.min && (
              <p id="min-error" className="text-xs text-red-500 mt-1">{amountErrors.min}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1.5">حداکثر مبلغ (ریال)</label>
            <input
              type="number"
              placeholder="مثلاً 50000000"
              value={filters.maxAmount}
              onChange={(e) => handleMaxAmountChange(e.target.value)}
              min={AMOUNT_VALIDATION.MIN}
              max={AMOUNT_VALIDATION.MAX}
              step={AMOUNT_VALIDATION.STEP}
              className={`w-full bg-white border rounded-lg py-2 px-3 text-xs focus:outline-none focus:ring-2 focus:ring-blue-400 ${
                amountErrors.max ? "border-red-400" : "border-gray-200"
              }`}
              dir="ltr"
              aria-invalid={!!amountErrors.max}
              aria-describedby={amountErrors.max ? "max-error" : undefined}
            />
            {amountErrors.max && (
              <p id="max-error" className="text-xs text-red-500 mt-1">{amountErrors.max}</p>
            )}
          </div>
        </div>
      )}

      {activeCount > 0 && (
        <div className="flex flex-wrap gap-2 px-4 pb-3">
          {filters.year !== "all" && (
            <Chip label={`سال: ${filters.year}`} onRemove={() => onChange({ ...filters, year: "all" })} />
          )}
          {filters.month !== "all" && (
            <Chip label={`ماه: ${MONTHS[parseInt(filters.month) - 1]}`} onRemove={() => onChange({ ...filters, month: "all" })} />
          )}
          {(filters.minAmount !== "" || filters.maxAmount !== "") && (
            <Chip
              label={`مبلغ: ${filters.minAmount || "۰"} — ${filters.maxAmount || "∞"}`}
              onRemove={() => onChange({ ...filters, minAmount: "", maxAmount: "" })}
            />
          )}
        </div>
      )}
    </div>
  );
}

// ─── Pagination ───────────────────────────────────────────────────────────────

function Pagination({ page, pageSize, total, onPageChange, onPageSizeChange }) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  // Build page number window: always show first, last, current ±1
  const pages = useMemo(() => {
    const s = new Set([1, totalPages, page, page - 1, page + 1].filter((p) => p >= 1 && p <= totalPages));
    const arr = [...s].sort((a, b) => a - b);
    // Insert ellipsis markers
    const result = [];
    for (let i = 0; i < arr.length; i++) {
      if (i > 0 && arr[i] - arr[i - 1] > 1) result.push("…");
      result.push(arr[i]);
    }
    return result;
  }, [page, totalPages]);

  const btnBase = "w-8 h-8 flex items-center justify-center rounded-lg text-xs font-medium transition-colors";
  const btnActive = "bg-blue-600 text-white shadow-sm";
  const btnIdle   = "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50";
  const btnDisabled = "bg-gray-50 border border-gray-100 text-gray-300 cursor-not-allowed";

  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to   = Math.min(page * pageSize, total);

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-gray-100 bg-gray-50/50">
      {/* Left: showing info + page size */}
      <div className="flex items-center gap-3 text-xs text-gray-500">
        <span>نمایش {toPersian(from)}–{toPersian(to)} از {toPersian(total)}</span>
        <div className="flex items-center gap-1.5">
          <span>تعداد در صفحه:</span>
          <div className="relative">
            <select
              value={pageSize}
              onChange={(e) => { onPageSizeChange(Number(e.target.value)); onPageChange(1); }}
              className="appearance-none bg-white border border-gray-200 rounded-lg py-1 pl-6 pr-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-400 cursor-pointer"
            >
              {PAGE_SIZE_OPTIONS.map((n) => <option key={n} value={n}>{toPersian(n)}</option>)}
            </select>
            <FiChevronDown className="absolute left-1.5 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Right: page buttons */}
      <div className="flex items-center gap-1">
        <button
          onClick={() => onPageChange(1)}
          disabled={page === 1}
          className={page === 1 ? btnDisabled + " " + btnBase : btnIdle + " " + btnBase}
          aria-label="اول"
        >
          <FiChevronsRight size={13} />
        </button>
        <button
          onClick={() => onPageChange(page - 1)}
          disabled={page === 1}
          className={page === 1 ? btnDisabled + " " + btnBase : btnIdle + " " + btnBase}
          aria-label="قبلی"
        >
          <FiChevronRight size={13} />
        </button>

        {pages.map((p, i) =>
          p === "…" ? (
            <span key={`e${i}`} className="w-8 text-center text-gray-400 text-xs">…</span>
          ) : (
            <button
              key={p}
              onClick={() => onPageChange(p)}
              className={`${btnBase} ${p === page ? btnActive : btnIdle}`}
            >
              {toPersian(p)}
            </button>
          )
        )}

        <button
          onClick={() => onPageChange(page + 1)}
          disabled={page === totalPages}
          className={page === totalPages ? btnDisabled + " " + btnBase : btnIdle + " " + btnBase}
          aria-label="بعدی"
        >
          <FiChevronLeft size={13} />
        </button>
        <button
          onClick={() => onPageChange(totalPages)}
          disabled={page === totalPages}
          className={page === totalPages ? btnDisabled + " " + btnBase : btnIdle + " " + btnBase}
          aria-label="آخر"
        >
          <FiChevronsLeft size={13} />
        </button>
      </div>
    </div>
  );
}

// ─── Detail table inside modal (uses live API data) ───────────────────────────

function DetailTable({ work, benefits, deductions, totalBenefits, totalDeductions }) {
  const maxRows = Math.max(work.length, benefits.length, deductions.length);
  const rows = Array.from({ length: maxRows }, (_, i) => ({
    w: work[i]       ?? { label: "", value: "" },
    b: benefits[i]   ?? { label: "", value: "" },
    d: deductions[i] ?? { label: "", value: "" },
  }));

  return (
    <div className="overflow-x-auto rounded-xl border border-gray-300 mb-5">
      <table className="w-full text-xs" style={{ direction: "rtl", borderCollapse: "collapse" }}>
        <thead>
          <tr className="bg-gray-100">
            <th colSpan={2} className="border border-gray-300 px-3 py-2.5 text-center text-blue-700 font-bold">کارکرد</th>
            <th colSpan={2} className="border border-gray-300 px-3 py-2.5 text-center text-green-700 font-bold">مزایا</th>
            <th colSpan={2} className="border border-gray-300 px-3 py-2.5 text-center text-red-700 font-bold">کسور</th>
          </tr>
          <tr className="bg-gray-50 text-gray-600">
            {["عنوان","مقدار","عنوان","مقدار (ریال)","عنوان","مقدار (ریال)"].map((h, i) => (
              <th key={i} className="border border-gray-300 px-3 py-2 text-right font-semibold">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ w, b, d }, i) => (
            <tr key={i} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
              <td className="border border-gray-300 px-3 py-2.5 text-blue-700">{w.label}</td>
              <td className="border border-gray-300 px-3 py-2.5 text-blue-700 font-medium">{w.value}</td>
              <td className="border border-gray-300 px-3 py-2.5 text-gray-800">{b.label}</td>
              <td className="border border-gray-300 px-3 py-2.5 text-green-700 font-semibold">{b.value}</td>
              <td className="border border-gray-300 px-3 py-2.5 text-gray-800">{d.label}</td>
              <td className="border border-gray-300 px-3 py-2.5 text-red-600 font-semibold">{d.value}</td>
            </tr>
          ))}
          <tr className="bg-blue-50 font-bold">
            <td className="border border-gray-300 px-3 py-3 text-blue-800">جمع کارکرد</td>
            <td className="border border-gray-300 px-3 py-3 text-blue-800">—</td>
            <td className="border border-gray-300 px-3 py-3 text-gray-800">جمع مزایا</td>
            <td className="border border-gray-300 px-3 py-3 text-green-700 text-sm">{totalBenefits}</td>
            <td className="border border-gray-300 px-3 py-3 text-gray-800">جمع کسورات</td>
            <td className="border border-gray-300 px-3 py-3 text-red-700 text-sm">{totalDeductions}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

// ─── Modal ────────────────────────────────────────────────────────────────────

function PayslipModal({ payslip, employee, onClose }) {
  const { benefits, deductions, work, totalBenefits, totalDeductions, net } = payslip.detail;

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ fontFamily: "Vazirmatn, Vazir, sans-serif" }}>
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden" style={{ width: "min(900px, 100%)", maxHeight: "90vh" }} dir="rtl">

        {/* Header */}
        <div className="flex items-center gap-3 px-5 py-4 bg-gradient-to-l from-blue-600 to-blue-500 text-white flex-shrink-0">
          <FiFileText size={22} />
          <h2 className="flex-1 text-base font-bold">فیش حقوقی {payslip.month} {payslip.year}</h2>
          <span className="text-xs text-blue-200">شماره فیش: {toPersian(payslip.id)}</span>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/20 transition-colors" aria-label="بستن">
            <FiX size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1 p-5">
          {/* Employee info */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-blue-50 border border-blue-100 rounded-xl p-4 mb-5">
            {[
              { label: "نام و نام خانوادگی", value: employee.name },
              { label: "کد پرسنلی",          value: employee.code },
              { label: "ماه حقوق",           value: `${payslip.month} ${payslip.year}` },
              { label: "تاریخ پرداخت",        value: payslip.date },
            ].map(({ label, value }) => (
              <div key={label} className="text-right">
                <p className="text-xs text-gray-500 mb-0.5">{label}</p>
                <p className="text-sm font-bold text-gray-900">{value}</p>
              </div>
            ))}
          </div>

          {/* Detail table — driven entirely by API data */}
          <DetailTable
            work={work}
            benefits={benefits}
            deductions={deductions}
            totalBenefits={totalBenefits}
            totalDeductions={totalDeductions}
          />

          {/* Summary cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
            <SummaryCard label="جمع مزایا" value={totalBenefits} variant="green" />
            <SummaryCard label="جمع کسورات" value={totalDeductions} variant="red" />
            <SummaryCard label="خالص دریافتی" value={net} variant="blue" />
          </div>

          {/* Payment info */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 bg-gray-50 border border-gray-200 rounded-xl p-4 mb-5">
            {[
              { label: "شماره حساب", value: employee.account },
              { label: "بانک",       value: employee.bank },
              { label: "شماره بیمه", value: employee.insuranceNo },
            ].map(({ label, value }) => (
              <div key={label} className="text-right">
                <p className="text-xs text-gray-500 mb-0.5">{label}</p>
                <p className="text-sm font-bold text-gray-900">{value}</p>
              </div>
            ))}
          </div>

          {/* Actions */}
          <div className="flex gap-3">
            <button
              onClick={() => printPayslip(payslip, employee)}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-700 text-sm font-medium transition-colors"
            >
              <FiPrinter size={16} />چاپ
            </button>
            <button className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors">
              <FiDownload size={16} />دانلود PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function PayslipPage() {
  const [activePayslip, setActivePayslip] = useState(null);
  const [fullname,      setFullname]      = useState("");
  const [personnelCode, setPersonnelCode] = useState("");
  const [payslips,      setPayslips]      = useState([]);
  const [loadingSlips,  setLoadingSlips]  = useState(true);
  const [slipsError,    setSlipsError]    = useState(null);
  const [filters,       setFilters]       = useState(DEFAULT_FILTERS);
  const [page,          setPage]          = useState(1);
  const [pageSize,      setPageSize]      = useState(10);

  const employee = {
    ...EMPLOYEE_DEFAULTS,
    name: fullname      || EMPLOYEE_DEFAULTS.name,
    code: personnelCode || EMPLOYEE_DEFAULTS.code,
  };

  useEffect(() => {
    // ✅ SECURITY: Use sessionStorage instead of localStorage
    const token = sessionStorage.getItem("temp_auth_token");
    if (!token) return;
    
    // ✅ SECURITY: Use secure axios instance with interceptors
    const axiosInstance = getAxiosInstance();

    axiosInstance.get(`${baseURI}/api/v1/users/me`)
      .then((res) => {
        setFullname(`${res.data.firstName} ${res.data.lastName}`);
        setPersonnelCode(res.data.personnelCode);
      })
      .catch((err) => {
        // ✅ SECURITY: Don't log full error objects, just error message
        if (process.env.VITE_DEBUG_MODE === 'true') {
          console.error("Failed to fetch user info");
        }
      });

    axiosInstance.get(`${baseURI}/api/v1/payroll-slips/user`)
      .then((res) => {
        setPayslips((res.data ?? []).map(normalizePayslip));
        setLoadingSlips(false);
      })
      .catch((err) => {
        // ✅ SECURITY: Generic error message, no API details
        if (process.env.VITE_DEBUG_MODE === 'true') {
          console.error("Failed to fetch payslips");
        }
        setSlipsError("دریافت اطلاعات با خطا مواجه شد.");
        setLoadingSlips(false);
      });
  }, []);

  // Reset to page 1 whenever filters change
  useEffect(() => { setPage(1); }, [filters]);

  const filteredPayslips = useMemo(() => {
    let list = [...payslips];
    if (filters.year !== "all")    list = list.filter((p) => p.year === filters.year);
    if (filters.month !== "all")   list = list.filter((p) => p.monthIndex === parseInt(filters.month));
    
    // ✅ SECURITY: Use safe filter function with validation
    list = applyAmountFilter(list, filters.minAmount, filters.maxAmount);
    
    list.sort((a, b) => {
      const da = a.yearRaw * 100 + a.monthIndex;
      const db = b.yearRaw * 100 + b.monthIndex;
      if (filters.sort === "date_asc")    return da - db;
      if (filters.sort === "date_desc")   return db - da;
      if (filters.sort === "amount_asc")  return a.netRaw - b.netRaw;
      if (filters.sort === "amount_desc") return b.netRaw - a.netRaw;
      return 0;
    });
    return list;
  }, [payslips, filters]);

  const pagedPayslips = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredPayslips.slice(start, start + pageSize);
  }, [filteredPayslips, page, pageSize]);

  const latest = useMemo(() =>
    payslips.length === 0 ? null :
    payslips.reduce((a, b) => (a.yearRaw * 100 + a.monthIndex) > (b.yearRaw * 100 + b.monthIndex) ? a : b),
  [payslips]);

  const openModal  = useCallback((p) => setActivePayslip(p), []);
  const closeModal = useCallback(() => setActivePayslip(null), []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50" dir="rtl" style={{ fontFamily: "Vazirmatn, Vazir, sans-serif" }}>

      {/* ── Header ── */}
      <header className="bg-white border-b border-gray-200 shadow-sm sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button onClick={() => history.back()} className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800 transition-colors">
              <FiChevronRight size={16} />
              <span className="hidden sm:inline">بازگشت</span>
            </button>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                <FiFileText size={16} className="text-white" />
              </div>
              <div>
                <h1 className="text-sm font-bold text-gray-900 leading-none">فیش حقوقی</h1>
                <p className="text-xs text-gray-400 hidden sm:block">مشاهده و دانلود</p>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-4">

        {/* ── Stats ── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatCard label="آخرین فیش"    value={latest ? `${latest.month} ${latest.year}` : "—"} />
          <StatCard label="خالص دریافتی" value={latest ? latest.amount : "—"} color="text-green-600" />
          <StatCard label="تعداد فیش‌ها"  value={loadingSlips ? "..." : toPersian(payslips.length)} color="text-blue-600" />
          <StatCard label="نتایج فیلتر"  value={loadingSlips ? "..." : toPersian(filteredPayslips.length)} color="text-gray-700" />
        </div>

        {/* ── Filters ── */}
        <FilterPanel
          filters={filters}
          onChange={setFilters}
          onReset={() => setFilters(DEFAULT_FILTERS)}
          total={payslips.length}
          filtered={filteredPayslips.length}
        />

        {/* ── Table ── */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-100">
              <thead className="bg-gray-50">
                <tr>
                  {["ردیف","ماه","سال","مبلغ (ریال)","تاریخ پرداخت","عملیات"].map((h) => (
                    <th key={h} className="px-4 py-3 text-right text-xs font-semibold text-gray-500 tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loadingSlips ? (
                  <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-gray-400">در حال بارگذاری...</td></tr>
                ) : slipsError ? (
                  <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-red-500">{slipsError}</td></tr>
                ) : pagedPayslips.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-sm text-gray-400">
                      {payslips.length === 0 ? "فیش حقوقی یافت نشد." : "هیچ فیشی با این فیلترها پیدا نشد."}
                    </td>
                  </tr>
                ) : (
                  pagedPayslips.map((p, idx) => (
                    <tr key={p.id} className="hover:bg-blue-50/40 transition-colors">
                      <td className="px-4 py-3 text-xs text-gray-500">{toPersian((page - 1) * pageSize + idx + 1)}</td>
                      <td className="px-4 py-3 text-xs font-medium text-gray-900">{p.month}</td>
                      <td className="px-4 py-3 text-xs text-gray-700">{p.year}</td>
                      <td className="px-4 py-3 text-xs font-semibold text-gray-900">{p.amount}</td>
                      <td className="px-4 py-3 text-xs text-gray-500">{p.date}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <button onClick={() => openModal(p)} className="flex items-center gap-1 text-blue-600 hover:text-blue-800 text-xs font-medium transition-colors">
                            <FiEye size={13} />
                            <span className="hidden sm:inline">مشاهده</span>
                          </button>
                          <button className="flex items-center gap-1 text-emerald-600 hover:text-emerald-800 text-xs font-medium transition-colors">
                            <FiDownload size={13} />
                            <span className="hidden sm:inline">PDF</span>
                          </button>
                          <button onClick={() => printPayslip(p, employee)} className="text-gray-500 hover:text-gray-800 transition-colors">
                            <FiPrinter size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* ── Pagination ── */}
          {!loadingSlips && !slipsError && filteredPayslips.length > 0 && (
            <Pagination
              page={page}
              pageSize={pageSize}
              total={filteredPayslips.length}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          )}
        </div>
      </main>

      {activePayslip && (
        <PayslipModal payslip={activePayslip} employee={employee} onClose={closeModal} />
      )}
    </div>
  );
}
