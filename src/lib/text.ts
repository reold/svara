// Decode HTML entities and strip any tags, returning plain text.
export function decodeHtml(value: unknown): string {
  if (value == null) return "";
  const str = String(value);

  if (typeof document !== "undefined") {
    const doc = new DOMParser().parseFromString(str, "text/html");
    return doc.documentElement.textContent ?? "";
  }

  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ");
}
