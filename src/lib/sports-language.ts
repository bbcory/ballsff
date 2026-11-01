/** Provider requests must not inherit a data-centre's geographic language. */
export function englishSportsUrl(raw: string): string {
  const url = new URL(raw.replace(/^http:/, "https:"));
  if (url.hostname === "espn.com" || url.hostname.endsWith(".espn.com")) {
    url.searchParams.set("lang", "en");
    url.searchParams.set("region", "us");
  }
  return url.toString();
}