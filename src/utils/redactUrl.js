/**
 * Remove embedded credentials from a URL for safe API responses.
 * @param {string} url
 * @returns {string}
 */
export function redactUrl(url) {
  if (!url || typeof url !== "string") return "";
  try {
    const u = new URL(url);
    u.username = "";
    u.password = "";
    return u.href;
  } catch {
    return "[invalid-url]";
  }
}
