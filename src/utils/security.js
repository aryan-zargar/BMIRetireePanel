// src/utils/security.js

// الگوهای خطرناک: فقط تگ‌های HTML، اسکریپت و پروتکل‌های خطرناک
const DANGEROUS_PATTERNS = [
  /<\s*script[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi, // تگ کامل script
  /<\s*\/?\s*[a-z][^>]*>/gi,                      // هر تگ HTML
  /javascript\s*:/gi,                             // پروتکل javascript:
  /data\s*:\s*text\/html/gi,                      // data:text/html
  /\bon\w+\s*=/gi,                                // رویدادهای inline مثل onload=, onclick=
];

/**
 * پاک‌سازی تگ‌ها و عبارات خطرناک از متن
 * کاراکترهای عادی مثل ; - . @ _ / : و کلمات معمولی حفظ می‌شوند
 */
export const sanitizeInput = (value) => {
  if (typeof value !== "string") return value;

  let cleaned = value.replace(/[<>]/g, "");
  DANGEROUS_PATTERNS.forEach((pattern) => {
    cleaned = cleaned.replace(pattern, "");
  });

  return cleaned;
};

/**
 * بررسی وجود محتوای مخرب (HTML/اسکریپت)
 */
export const containsMaliciousContent = (value) => {
  if (typeof value !== "string") return false;

  if (/[<>]/.test(value)) return true;

  return DANGEROUS_PATTERNS.some((pattern) => pattern.test(value));
};
