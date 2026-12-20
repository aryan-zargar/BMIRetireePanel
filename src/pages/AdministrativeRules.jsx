import React, { useState, useEffect, useCallback, useMemo } from "react";
import axios from "axios";
import {
  FiClipboard, FiDownload, FiEye, FiChevronRight,
  FiCheckCircle, FiClock, FiAlertCircle, FiX,
  FiFilter, FiRefreshCw, FiChevronDown,
  FiChevronLeft, FiChevronsLeft, FiChevronsRight,
  FiFileText, FiUser, FiCalendar, FiDollarSign, FiPrinter,
} from "react-icons/fi";
import { baseURI, getAxiosInstance } from "../settings/settings";
// ─── Constants ────────────────────────────────────────────────────────────────

const PD = "۰۱۲۳۴۵۶۷۸۹";
const toPersian   = (s) => String(s ?? "—").replace(/\d/g, (d) => PD[d]);
const formatMoney = (n) => n != null ? toPersian(Math.round(n).toLocaleString("en-US")) + " ریال" : "—";
const formatDate  = (s) => s ? toPersian(s) : "—";

const PAGE_SIZE_OPTIONS = [5, 10, 20];

const DEFAULT_FILTERS = {
  retirementType: "all",
  education:      "all",
  issueYear:      "all",
  sort:           "date_desc",
};

const SORT_OPTIONS = [
  { value: "date_desc", label: "جدیدترین" },
  { value: "date_asc",  label: "قدیمی‌ترین" },
  { value: "num_asc",   label: "شماره حکم (صعودی)" },
];

const TYPE_COLORS = {
  "بازنشستگی": "bg-emerald-100 text-emerald-700",
  "افزایش":   "bg-blue-100 text-blue-700",
  "اصلاح":    "bg-amber-100 text-amber-700",
  "کارگزینی": "bg-violet-100 text-violet-700",
  "تطبیق":   "bg-rose-100 text-rose-700",
};

const STATUS_STYLES = {
  "فعال":      "bg-emerald-100 text-emerald-700",
  "منقضی":    "bg-gray-100 text-gray-500",
  "در انتظار": "bg-amber-100 text-amber-700",
};

const EDUCATION_LEVELS = [
  "سیکل","دیپلم","کاردانی","کارشناسی","کارشناسی ارشد","دکتری","فوق دکتری",
];

// ─── API ──────────────────────────────────────────────────────────────────────

function normalizeDecree(raw, idx) {
  return {
    _idx:          idx,
    id:            raw.id,
    decreeNumber:  raw.decreeNumber ?? "—",
    title:         raw.lastJobTitle ?? raw.hrPositionTitle ?? `حکم ${idx + 1}`,
    issueDate:     raw.issueDate ?? "",
    effectiveDate: raw.effectiveDate ?? "",
    retirementDate:raw.retirementDate ?? "",
    retirementType:raw.retirementType ?? "",
    organization:  raw.executiveOrganization ?? "—",
    grade:         raw.grade ?? "—",
    jobTitle:      raw.lastJobTitle ?? "—",
    hrTitle:       raw.hrPositionTitle ?? "—",
    calcMethod:    raw.salaryCalculationMethod ?? "—",
    education:     raw.higherEducationDegree ?? raw.educationDegree ?? "—",
    employmentDate:raw.employmentDate ?? "",
    veteranStatus: raw.veteranStatus ?? null,
    acceptedYears: raw.acceptedServiceYears ?? null,
    bonusYears:    raw.bonusServiceYears ?? null,
    totalYears:    raw.totalServiceYears ?? null,
    salaryItems:   raw.salaryItems ?? null,
    status:        raw.retirementDate ? "فعال" : "فعال",
    raw,
  };
}

// ─── Shared UI ────────────────────────────────────────────────────────────────

function Badge({ label, className = "" }) {
  return (
    <span className={`inline-block px-2.5 py-0.5 text-[11px] font-semibold rounded-full ${className}`}>
      {label}
    </span>
  );
}

function Chip({ label, onRemove }) {
  return (
    <span className="inline-flex items-center gap-1 bg-green-50 border border-green-200 text-green-700 text-xs rounded-full px-2.5 py-0.5">
      {label}
      <button onClick={onRemove} className="hover:text-green-900"><FiX size={11} /></button>
    </span>
  );
}

function StatCard({ label, value, color = "text-gray-900" }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
      <p className="text-xs text-gray-500 mb-1">{label}</p>
      <p className={`text-base font-bold ${color}`}>{value}</p>
    </div>
  );
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function SkeletonRow() {
  return (
    <tr className="animate-pulse">
      {[40, 120, 120, 90, 70, 60, 80].map((w, i) => (
        <td key={i} className="px-4 py-3">
          <div className="h-3 bg-gray-200 rounded" style={{ width: w }} />
        </td>
      ))}
    </tr>
  );
}

// ─── Filter panel ─────────────────────────────────────────────────────────────

function FilterPanel({ filters, onChange, onReset, retirementTypes, total, filtered }) {
  const [open, setOpen] = useState(false);
  const activeCount =
    (filters.retirementType !== "all" ? 1 : 0) +
    (filters.education      !== "all" ? 1 : 0) +
    (filters.issueYear      !== "all" ? 1 : 0);
  const hasActive = activeCount > 0 || filters.sort !== "date_desc";

  const Sel = ({ label, value, onVal, children }) => (
    <div>
      <label className="block text-xs font-medium text-gray-600 mb-1.5">{label}</label>
      <div className="relative">
        <select value={value} onChange={(e) => onVal(e.target.value)}
          className="w-full appearance-none bg-white border border-gray-200 rounded-lg py-2 pl-7 pr-3 text-xs focus:outline-none focus:ring-2 focus:ring-green-400"
        >
          {children}
        </select>
        <FiChevronDown className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
      </div>
    </div>
  );

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="flex items-center gap-3 px-4 py-3">
        <div className="flex items-center gap-2 flex-1">
          <label className="text-xs text-gray-500 whitespace-nowrap">مرتب‌سازی:</label>
          <div className="relative">
            <select value={filters.sort} onChange={(e) => onChange({ ...filters, sort: e.target.value })}
              className="appearance-none bg-gray-50 border border-gray-200 rounded-lg py-1.5 pl-7 pr-3 text-xs focus:outline-none focus:ring-2 focus:ring-green-400 cursor-pointer"
            >
              {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <FiChevronDown className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
          </div>
        </div>
        <span className="text-xs text-gray-400 hidden sm:block">{toPersian(filtered)} از {toPersian(total)} حکم</span>
        {hasActive && (
          <button onClick={onReset} className="flex items-center gap-1 text-xs text-red-500 hover:text-red-700 transition-colors">
            <FiRefreshCw size={12} /><span className="hidden sm:inline">پاک‌کردن</span>
          </button>
        )}
        <button onClick={() => setOpen((v) => !v)}
          className={`flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border transition-colors ${activeCount > 0 ? "bg-green-50 border-green-200 text-green-700" : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"}`}
        >
          <FiFilter size={12} />فیلتر
          {activeCount > 0 && (
            <span className="w-4 h-4 rounded-full bg-green-600 text-white text-[10px] flex items-center justify-center">{toPersian(activeCount)}</span>
          )}
          <FiChevronDown size={12} className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
        </button>
      </div>

      {open && (
        <div className="border-t border-gray-100 px-4 py-4 grid grid-cols-1 sm:grid-cols-3 gap-3 bg-gray-50/60">
          <Sel label="سال صدور" value={filters.issueYear} onVal={(v) => onChange({ ...filters, issueYear: v })}>
            <option value="all">همه سال‌ها</option>
            {retirementTypes.years.map((y) => <option key={y} value={y}>{toPersian(y)}</option>)}
          </Sel>
          <Sel label="نوع بازنشستگی" value={filters.retirementType} onVal={(v) => onChange({ ...filters, retirementType: v })}>
            <option value="all">همه انواع</option>
            {retirementTypes.types.map((t) => <option key={t} value={t}>{t}</option>)}
          </Sel>
          <Sel label="مدرک تحصیلی" value={filters.education} onVal={(v) => onChange({ ...filters, education: v })}>
            <option value="all">همه مدارک</option>
            {EDUCATION_LEVELS.map((e) => <option key={e} value={e}>{e}</option>)}
          </Sel>
        </div>
      )}

      {activeCount > 0 && (
        <div className="flex flex-wrap gap-2 px-4 pb-3">
          {filters.issueYear      !== "all" && <Chip label={`سال: ${toPersian(filters.issueYear)}`}    onRemove={() => onChange({ ...filters, issueYear: "all" })} />}
          {filters.retirementType !== "all" && <Chip label={`نوع: ${filters.retirementType}`}           onRemove={() => onChange({ ...filters, retirementType: "all" })} />}
          {filters.education      !== "all" && <Chip label={`تحصیلات: ${filters.education}`}            onRemove={() => onChange({ ...filters, education: "all" })} />}
        </div>
      )}
    </div>
  );
}


// ─── Pagination ───────────────────────────────────────────────────────────────

function Pagination({ page, pageSize, total, onPageChange, onPageSizeChange }) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const pages = useMemo(() => {
    const s = new Set([1, totalPages, page, page - 1, page + 1].filter((p) => p >= 1 && p <= totalPages));
    const arr = [...s].sort((a, b) => a - b);
    const result = [];
    for (let i = 0; i < arr.length; i++) {
      if (i > 0 && arr[i] - arr[i - 1] > 1) result.push("…");
      result.push(arr[i]);
    }
    return result;
  }, [page, totalPages]);

  const base = "w-8 h-8 flex items-center justify-center rounded-lg text-xs font-medium transition-colors";
  const active   = "bg-green-600 text-white shadow-sm";
  const idle     = "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50";
  const disabled = "bg-gray-50 border border-gray-100 text-gray-300 cursor-not-allowed";

  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to   = Math.min(page * pageSize, total);

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-gray-100 bg-gray-50/50">
      <div className="flex items-center gap-3 text-xs text-gray-500">
        <span>نمایش {toPersian(from)}–{toPersian(to)} از {toPersian(total)}</span>
        <div className="flex items-center gap-1.5">
          <span>تعداد در صفحه:</span>
          <div className="relative">
            <select
              value={pageSize}
              onChange={(e) => { onPageSizeChange(Number(e.target.value)); onPageChange(1); }}
              className="appearance-none bg-white border border-gray-200 rounded-lg py-1 pl-6 pr-2 text-xs focus:outline-none focus:ring-2 focus:ring-green-400 cursor-pointer"
            >
              {PAGE_SIZE_OPTIONS.map((n) => <option key={n} value={n}>{toPersian(n)}</option>)}
            </select>
            <FiChevronDown className="absolute left-1.5 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1">
        <button onClick={() => onPageChange(1)} disabled={page === 1} className={`${base} ${page === 1 ? disabled : idle}`}><FiChevronsRight size={13} /></button>
        <button onClick={() => onPageChange(page - 1)} disabled={page === 1} className={`${base} ${page === 1 ? disabled : idle}`}><FiChevronRight size={13} /></button>
        {pages.map((p, i) =>
          p === "…"
            ? <span key={`e${i}`} className="w-8 text-center text-gray-400 text-xs">…</span>
            : <button key={p} onClick={() => onPageChange(p)} className={`${base} ${p === page ? active : idle}`}>{toPersian(p)}</button>
        )}
        <button onClick={() => onPageChange(page + 1)} disabled={page === totalPages} className={`${base} ${page === totalPages ? disabled : idle}`}><FiChevronLeft size={13} /></button>
        <button onClick={() => onPageChange(totalPages)} disabled={page === totalPages} className={`${base} ${page === totalPages ? disabled : idle}`}><FiChevronsLeft size={13} /></button>
      </div>
    </div>
  );
}

// ─── Detail Modal ─────────────────────────────────────────────────────────────

function printDecree(decree, employee = {}) {
  const si = decree.salaryItems;
  const rows = si ? [
    ["حقوق پایه بازنشستگی", si.baseRetirementSalary],
    ["حق اولاد",            si.childAllowance],
    ["حق عائله‌مندی",       si.familyAllowance],
    ["کمک رفاهی",           si.welfareAllowance],
    ["جمع کل",              si.total],
  ] : [];

  const tableRows = rows.map(([label, val]) =>
    `<tr><td class="lbl">${label}</td><td class="val">${formatMoney(val)}</td></tr>`
  ).join("");

  const infoRows = [
    ["شماره حکم",       decree.decreeNumber],
    ["سازمان اجرایی",  decree.organization],
    ["گروه شغلی",      toPersian(decree.grade)],
    ["تاریخ صدور",     formatDate(decree.issueDate)],
    ["تاریخ اجرا",     formatDate(decree.effectiveDate)],
    ["تاریخ بازنشستگی",formatDate(decree.retirementDate)],
    ["نوع بازنشستگی",  decree.retirementType || "—"],
    ["عنوان شغلی",     decree.jobTitle],
    ["سمت منابع انسانی",decree.hrTitle],
    ["روش محاسبه",     decree.calcMethod],
    ["مدرک تحصیلی",   decree.education],
    ["تاریخ استخدام",  formatDate(decree.employmentDate)],
    ["سنوات پذیرفته",  decree.acceptedYears != null ? toPersian(decree.acceptedYears) + " سال" : "—"],
    ["سنوات پاداش",    decree.bonusYears    != null ? toPersian(decree.bonusYears)    + " سال" : "—"],
    ["جمع سنوات",      decree.totalYears    != null ? toPersian(decree.totalYears)    + " سال" : "—"],
    ["وضعیت ایثارگری", decree.veteranStatus || "—"],
  ].map(([l, v]) => `<tr><td class="lbl">${l}</td><td class="val">${v || "—"}</td></tr>`).join("");

  const html = `<!DOCTYPE html><html dir="rtl">
<head><meta charset="utf-8"><title>حکم کارگزینی - ${decree.decreeNumber}</title>
<link href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;600;800&display=swap" rel="stylesheet">
<style>
  *{margin:0;padding:0;box-sizing:border-box;font-family:'Vazirmatn',sans-serif}
  body{padding:24px;color:#1f2937;font-size:12px}
  .header{text-align:center;margin-bottom:20px;padding-bottom:14px;border-bottom:3px solid #059669}
  .org{font-size:15px;font-weight:800;color:#f97316;margin-bottom:4px}
  h1{font-size:18px;color:#065f46;margin-bottom:3px}
  .sub{font-size:11px;color:#6b7280}
  h2{font-size:13px;font-weight:700;color:#065f46;margin:16px 0 8px;border-right:3px solid #059669;padding-right:8px}
  table{width:100%;border-collapse:collapse;margin-bottom:6px}
  td{padding:5px 10px;border:1px solid #d1fae5;font-size:11.5px}
  td.lbl{background:#f0fdf4;color:#374151;font-weight:600;width:38%}
  td.val{color:#111827}
  .total-row td{background:#059669;color:white;font-weight:800;font-size:13px}
  .footer{text-align:center;color:#9ca3af;font-size:10px;margin-top:20px;border-top:1px solid #e5e7eb;padding-top:10px}
  @media print{body{padding:0}@page{size:A4;margin:15mm}}
</style></head>
<body>
  <div class="header">
    <div class="org">${decree.organization || "بانک ملی ایران"}</div>
    <h1>حکم کارگزینی</h1>
    <p class="sub">شماره حکم: ${decree.decreeNumber} | تاریخ صدور: ${formatDate(decree.issueDate)}</p>
  </div>
  <h2>مشخصات حکم و شغلی</h2>
  <table>${infoRows}</table>
  ${si ? `<h2>اقلام حقوقی</h2><table>${tableRows.slice(0, -tableRows.split("</tr>").length + 5)}${
    `<tr class="total-row"><td class="lbl">جمع کل</td><td class="val">${formatMoney(si.total)}</td></tr>`
  }</table>` : ""}
  <div class="footer">
    <p>این حکم به‌صورت خودکار توسط سامانه بانک ملی ایران صادر شده است.</p>
    <p>تاریخ چاپ: ${new Date().toLocaleDateString("fa-IR")}</p>
  </div>
</body></html>`;

  const win = window.open("", "_blank");
  win.document.write(html);
  win.document.close();
  win.onload = () => setTimeout(() => { win.print(); win.close(); }, 400);
}

function DecreeModal({ decree, onClose }) {
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  useEffect(() => {
    const fn = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, [onClose]);

  const si = decree.salaryItems;

  // compact label/value row
  const R = ({ label, value, span = false, green = false }) => (
    <div className={`flex flex-col gap-0.5 ${span ? "col-span-2 sm:col-span-3" : ""}`}>
      <span className="text-[10px] text-gray-400 font-medium">{label}</span>
      <span className={`text-xs font-semibold leading-snug ${green ? "text-emerald-700" : "text-gray-900"}`}>{value || "—"}</span>
    </div>
  );

  const salaryRows = si ? [
    { label: "حقوق پایه بازنشستگی", value: si.baseRetirementSalary, main: true },
    { label: "حق اولاد",            value: si.childAllowance },
    { label: "حق عائله‌مندی",       value: si.familyAllowance },
    { label: "کمک رفاهی",           value: si.welfareAllowance },
  ] : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4" style={{ fontFamily: "Vazirmatn, Vazir, sans-serif" }}>
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden" style={{ width: "min(680px, 100%)", maxHeight: "92vh" }} dir="rtl">

        {/* Header */}
        <div className="flex items-center gap-3 px-4 py-3.5 bg-gradient-to-l from-emerald-600 to-green-500 text-white flex-shrink-0">
          <FiClipboard size={18} />
          <div className="flex-1 min-w-0">
            <h2 className="text-sm font-bold truncate leading-tight">{decree.jobTitle}</h2>
            <p className="text-[11px] text-emerald-200 font-mono mt-0.5">{decree.decreeNumber}</p>
          </div>
          <button onClick={() => printDecree(decree)} className="p-1.5 rounded-lg hover:bg-white/20 transition-colors" title="چاپ">
            <FiPrinter size={16} />
          </button>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/20 transition-colors">
            <FiX size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1 p-4 space-y-4">

          {/* ── Decree & job info: compact grid ── */}
          <div className="bg-gray-50 rounded-xl p-4">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-3">مشخصات حکم و شغلی</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3">
              <R label="شماره حکم"        value={decree.decreeNumber} />
              <R label="سازمان اجرایی"   value={decree.organization} />
              <R label="گروه شغلی"        value={toPersian(decree.grade)} />
              <R label="تاریخ صدور"       value={formatDate(decree.issueDate)} />
              <R label="تاریخ اجرا"       value={formatDate(decree.effectiveDate)} />
              <R label="تاریخ بازنشستگی"  value={formatDate(decree.retirementDate)} />
              <R label="نوع بازنشستگی"    value={decree.retirementType} />
              <R label="روش محاسبه حقوق"  value={decree.calcMethod} />
              <R label="مدرک تحصیلی"      value={decree.education} />
              <R label="تاریخ استخدام"    value={formatDate(decree.employmentDate)} />
              <R label="عنوان شغلی"       value={decree.jobTitle} />
              <R label="سمت منابع انسانی" value={decree.hrTitle} />
              {decree.veteranStatus && <R label="وضعیت ایثارگری" value={decree.veteranStatus} green />}
            </div>
          </div>

          {/* ── Service years ── */}
          {decree.totalYears != null && (
            <div className="bg-gray-50 rounded-xl p-4">
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-3">سنوات خدمت</p>
              <div className="grid grid-cols-3 gap-3 mb-3">
                {[
                  { label: "پذیرفته‌شده", value: decree.acceptedYears, color: "text-blue-700" },
                  { label: "پاداش",       value: decree.bonusYears,    color: "text-amber-600" },
                  { label: "جمع کل",      value: decree.totalYears,    color: "text-gray-900" },
                ].map(({ label, value, color }) => (
                  <div key={label} className="text-center bg-white rounded-lg py-2.5 border border-gray-200">
                    <p className="text-[10px] text-gray-400 mb-0.5">{label}</p>
                    <p className={`text-base font-black ${color}`}>{toPersian(value)}<span className="text-[10px] font-normal mr-0.5">سال</span></p>
                  </div>
                ))}
              </div>
              {decree.totalYears > 0 && (
                <div className="h-2 rounded-full bg-gray-200 overflow-hidden flex">
                  <div className="h-full bg-blue-500" style={{ width: `${(decree.acceptedYears / decree.totalYears) * 100}%` }} />
                  <div className="h-full bg-amber-400" style={{ width: `${(decree.bonusYears / decree.totalYears) * 100}%` }} />
                </div>
              )}
            </div>
          )}

          {/* ── Salary items: key-value table ── */}
          {si && (
            <div className="bg-gray-50 rounded-xl p-4">
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-3">اقلام حقوقی</p>
              <table className="w-full text-xs" style={{ borderCollapse: "collapse" }}>
                <tbody>
                  {salaryRows.map(({ label, value }) => (
                    <tr key={label} className="border-b border-gray-100 last:border-0">
                      <td className="py-2 pr-1 text-gray-500 font-medium">{label}</td>
                      <td className="py-2 pl-1 text-left font-semibold text-gray-900 tabular-nums" dir="ltr">{formatMoney(value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {/* Total */}
              <div className="mt-3 bg-emerald-600 rounded-xl px-4 py-3 flex items-center justify-between text-white">
                <span className="text-xs font-semibold text-emerald-200">جمع کل حقوق</span>
                <span className="text-base font-black tabular-nums" dir="ltr">{formatMoney(si.total)}</span>
              </div>
            </div>
          )}

          {/* ── Actions ── */}
          <div className="flex gap-2.5 pt-0.5">
            <button
              onClick={() => printDecree(decree)}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl border border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-700 text-sm font-medium transition-colors"
            >
              <FiPrinter size={14} />چاپ
            </button>
            <button className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors">
              <FiDownload size={14} />دانلود
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}


// ─── Main page ────────────────────────────────────────────────────────────────

export default function AdministrativeRules() {
  const [decrees,      setDecrees]      = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [error,        setError]        = useState(null);
  const [selected,     setSelected]     = useState(null);
  const [filters,      setFilters]      = useState(DEFAULT_FILTERS);
  const [page,         setPage]         = useState(1);
  const [pageSize,     setPageSize]     = useState(10);

  const fetchDecrees = useCallback(() => {
    setLoading(true);
    setError(null);

    // ✅ FIXED: Use axios instance with automatic token handling
    const axiosInstance = getAxiosInstance();

    // The API returns either an array or a single object — handle both
    axiosInstance
      .get(`/api/v1/salary-decrees/user`)
      .then((res) => {
        const raw = Array.isArray(res.data) ? res.data : [res.data];
        setDecrees(raw.map(normalizeDecree));
        setLoading(false);
      })
      .catch((err) => {
        // ✅ FIXED: Removed console.error (security issue)
        if (import.meta.env.DEV) {
          console.error("Failed to fetch decrees:", err);
        }
        setError("دریافت اطلاعات احکام با خطا مواجه شد.");
        setLoading(false);
      });
  }, []);

  useEffect(() => { fetchDecrees(); }, [fetchDecrees]);
  useEffect(() => { setPage(1); }, [filters]);

  // Derive dynamic filter options from live data
  const filterOptions = useMemo(() => {
    const uniq = (arr) => [...new Set(arr.filter(Boolean))].sort();
    return {
      years: uniq(decrees.map((d) => d.issueDate?.split("-")[0] || d.issueDate?.split("/")[0])),
      types: uniq(decrees.map((d) => d.retirementType)),
    };
  }, [decrees]);

  const filtered = useMemo(() => {
    let list = [...decrees];

    if (filters.retirementType !== "all")
      list = list.filter((d) => d.retirementType === filters.retirementType);

    if (filters.education !== "all")
      list = list.filter((d) => d.education === filters.education);

    if (filters.issueYear !== "all")
      list = list.filter((d) => {
        const y = d.issueDate?.split("-")[0] || d.issueDate?.split("/")[0];
        return y === filters.issueYear;
      });

    list.sort((a, b) => {
      if (filters.sort === "date_asc")  return (a.issueDate ?? "").localeCompare(b.issueDate ?? "");
      if (filters.sort === "date_desc") return (b.issueDate ?? "").localeCompare(a.issueDate ?? "");
      if (filters.sort === "num_asc")   return (a.decreeNumber ?? "").localeCompare(b.decreeNumber ?? "");
      return 0;
    });
    return list;
  }, [decrees, filters]);

  const paged = useMemo(() => {
    const s = (page - 1) * pageSize;
    return filtered.slice(s, s + pageSize);
  }, [filtered, page, pageSize]);

  const activeCount = decrees.filter((d) => d.status === "فعال").length;
  const latest      = decrees.length > 0
    ? decrees.reduce((a, b) => a.issueDate > b.issueDate ? a : b)
    : null;

  const openModal  = useCallback((d) => setSelected(d), []);
  const closeModal = useCallback(() => setSelected(null), []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-emerald-50/40" dir="rtl" style={{ fontFamily: "Vazirmatn, Vazir, sans-serif" }}>

      {/* ── Header ── */}
      <header className="bg-white border-b border-gray-200 shadow-sm sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button onClick={() => history.back()} className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800 transition-colors">
              <FiChevronRight size={16} />
              <span className="hidden sm:inline">بازگشت</span>
            </button>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-emerald-600 rounded-lg flex items-center justify-center">
                <FiClipboard size={16} className="text-white" />
              </div>
              <div>
                <h1 className="text-sm font-bold text-gray-900 leading-none">احکام اداری</h1>
                <p className="text-xs text-gray-400 hidden sm:block">سوابق و تاریخچه احکام</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-gray-400">
            <FiCalendar size={13} />
            <span className="hidden sm:block">آخرین بروزرسانی: امروز</span>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-4">

        {/* ── Stats ── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatCard label="کل احکام"       value={loading ? "..." : toPersian(decrees.length)} />
          <StatCard label="احکام فعال"     value={loading ? "..." : toPersian(activeCount)} color="text-emerald-600" />
          <StatCard label="آخرین حکم"      value={latest ? latest.jobTitle : "—"} color="text-blue-700" />
          <StatCard label="نتایج فیلتر"   value={loading ? "..." : toPersian(filtered.length)} color="text-gray-600" />
        </div>

        {/* ── Filters ── */}
        <FilterPanel
          filters={filters}
          onChange={setFilters}
          onReset={() => setFilters(DEFAULT_FILTERS)}
          retirementTypes={filterOptions}
          total={decrees.length}
          filtered={filtered.length}
        />

        {/* ── Table ── */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-100">
              <thead className="bg-gray-50">
                <tr>
                  {["ردیف","عنوان شغلی","شماره حکم","تاریخ صدور","تاریخ اجرا","وضعیت","عملیات"].map((h) => (
                    <th key={h} className="px-4 py-3 text-right text-xs font-semibold text-gray-500 tracking-wide whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loading ? (
                  Array.from({ length: 4 }).map((_, i) => <SkeletonRow key={i} />)
                ) : error ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center">
                      <div className="flex flex-col items-center gap-2">
                        <FiAlertCircle size={24} className="text-red-400" />
                        <p className="text-sm text-red-500">{error}</p>
                        <button onClick={fetchDecrees} className="mt-1 px-4 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-lg transition-colors">
                          تلاش مجدد
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : paged.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-sm text-gray-400">
                      {decrees.length === 0 ? "حکمی یافت نشد." : "هیچ حکمی با این فیلترها پیدا نشد."}
                    </td>
                  </tr>
                ) : (
                  paged.map((d, idx) => (
                    <tr key={d.id ?? idx} className="hover:bg-emerald-50/30 transition-colors">
                      <td className="px-4 py-3 text-xs text-gray-500">{toPersian((page - 1) * pageSize + idx + 1)}</td>
                      <td className="px-4 py-3 text-xs font-medium text-gray-900 max-w-[160px] truncate">{d.jobTitle}</td>
                      <td className="px-4 py-3 text-xs font-mono text-gray-600">{d.decreeNumber}</td>
                      <td className="px-4 py-3 text-xs text-gray-500">{formatDate(d.issueDate)}</td>
                      <td className="px-4 py-3 text-xs text-gray-500">{formatDate(d.effectiveDate)}</td>
                      <td className="px-4 py-3">
                        <Badge
                          label={d.status}
                          className={STATUS_STYLES[d.status] ?? "bg-gray-100 text-gray-600"}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => openModal(d)}
                            className="flex items-center gap-1 text-emerald-600 hover:text-emerald-800 text-xs font-medium transition-colors"
                          >
                            <FiEye size={13} />
                            <span className="hidden sm:inline">مشاهده</span>
                          </button>
                          <button className="flex items-center gap-1 text-blue-600 hover:text-blue-800 text-xs font-medium transition-colors">
                            <FiDownload size={13} />
                            <span className="hidden sm:inline">دانلود</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {!loading && !error && filtered.length > 0 && (
            <Pagination
              page={page}
              pageSize={pageSize}
              total={filtered.length}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          )}
        </div>
      </main>

      {selected && <DecreeModal decree={selected} onClose={closeModal} />}
    </div>
  );
}