/**
 * Security sanitization utilities for user-supplied URLs and spreadsheet exports.
 */

/**
 * Allows only safe http: / https: URLs to prevent javascript: / data: XSS in <a href>.
 */
export function sanitizeExternalUrl(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  // Reject control characters / whitespace obfuscation before scheme
  const cleaned = trimmed.replace(/[\u0000-\u001F\u007F]/g, "");
  try {
    const parsed = new URL(cleaned.startsWith("www.") ? `https://${cleaned}` : cleaned);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

/**
 * Allows only safe http:/https: URLs or safe base64 PDF/raster-image data URIs for resume/receipt downloads.
 * Blocks javascript:, data:text/html, and data:image/svg+xml.
 */
export function sanitizeDownloadUrl(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim().replace(/[\u0000-\u001F\u007F]/g, "");
  if (!trimmed) return undefined;

  if (/^data:application\/pdf;base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  return sanitizeExternalUrl(trimmed);
}

/**
 * Allows only safe http:/https: URLs, relative "/" asset paths, or raster-image base64 data URIs.
 * Blocks data:image/svg+xml, data:text/html, and javascript:.
 */
export function sanitizeMediaUrl(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim().replace(/[\u0000-\u001F\u007F]/g, "");
  if (!trimmed) return undefined;

  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  return sanitizeExternalUrl(trimmed);
}

/**
 * Neutralizes CSV/Excel formula injection (cells starting with =, +, -, @, tab, CR).
 */
export function sanitizeSpreadsheetCell(value: unknown): string | number | boolean {
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

/**
 * Sanitizes every string value in an array of row objects before SheetJS export.
 */
export function sanitizeExportRows<T extends Record<string, unknown>>(
  rows: T[]
): Array<Record<string, string | number | boolean>> {
  return rows.map((row) => {
    const safe: Record<string, string | number | boolean> = {};
    for (const [k, v] of Object.entries(row)) {
      safe[k] = sanitizeSpreadsheetCell(v);
    }
    return safe;
  });
}
