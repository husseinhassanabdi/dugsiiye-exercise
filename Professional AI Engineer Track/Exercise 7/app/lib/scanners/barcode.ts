export function normalizeProductCode(value: string) {
  const code = value.trim();
  if (/^\d{8,14}$/.test(code)) return code;

  try {
    const url = new URL(code);
    if (!["openfoodfacts.org", "www.openfoodfacts.org", "world.openfoodfacts.org"].includes(url.hostname)) {
      return null;
    }
    return url.pathname.match(/^\/product\/(\d{8,14})(?:\/|$)/)?.[1] ?? null;
  } catch {
    return null;
  }
}