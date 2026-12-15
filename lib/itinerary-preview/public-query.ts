type Query = Record<string, string | string[] | undefined>;

const campaignKeys = new Set(["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "utm_id"]);
const campaignValue = /^[A-Za-z0-9][A-Za-z0-9_. ~-]{0,79}$/;

// Campaign tags are only for the public landing page, never an order detail.
export function itineraryQueryRedirect(route: string, query: Query, id: string): string | null {
  const keys = Object.keys(query);
  if (Object.hasOwn(query, "id")) {
    return keys.some(key => key !== "id") ? (id ? route + "?id=" + id : route) : null;
  }
  const clean = new URLSearchParams();
  for (const key of keys) {
    const value = query[key];
    if (campaignKeys.has(key) && typeof value === "string" && campaignValue.test(value)) clean.set(key, value);
  }
  if (keys.length === clean.size) return null;
  const search = clean.toString();
  return search ? route + "?" + search : route;
}
