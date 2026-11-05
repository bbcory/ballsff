import { describe, expect, it } from "vitest";
import { appWorkerUrl, loadedAssetUrls, shouldRegisterAppWorker } from "./app-worker";

describe("appWorkerUrl", () => {
  it("is plain without push config", () => {
    expect(appWorkerUrl({ apiKey: undefined, projectId: "p" })).toBe("/sw.js");
    expect(appWorkerUrl({})).toBe("/sw.js");
  });
  it("carries push config and drops empty values", () => {
    expect(appWorkerUrl({ apiKey: "k", projectId: "p", appId: "1:2:web", messagingSenderId: "" })).toBe("/sw.js?apiKey=k&projectId=p&appId=1%3A2%3Aweb");
  });
  it("is stable for the same config (push and start-up must match)", () => {
    const c = { apiKey: "k", projectId: "p", appId: "a", messagingSenderId: "2" };
    expect(appWorkerUrl(c)).toBe(appWorkerUrl({ ...c }));
  });
});

describe("shouldRegisterAppWorker", () => {
  const base = { dev: false, inFrame: false, hostname: "bbsports.app", supported: true };
  it("registers on the live site", () => {
    expect(shouldRegisterAppWorker(base)).toBe(true);
    expect(shouldRegisterAppWorker({ ...base, hostname: "www.ballsff.com" })).toBe(true);
  });
  it("skips dev, frames, unsupported and previews", () => {
    expect(shouldRegisterAppWorker({ ...base, dev: true })).toBe(false);
    expect(shouldRegisterAppWorker({ ...base, inFrame: true })).toBe(false);
    expect(shouldRegisterAppWorker({ ...base, supported: false })).toBe(false);
    expect(shouldRegisterAppWorker({ ...base, hostname: "localhost" })).toBe(false);
    expect(shouldRegisterAppWorker({ ...base, hostname: "abc.lovableproject.com" })).toBe(false);
    expect(shouldRegisterAppWorker({ ...base, hostname: "id-preview--abc.lovable.app" })).toBe(false);
  });
});

describe("loadedAssetUrls", () => {
  it("keeps same-origin /assets files only, without query strings", () => {
    const urls = loadedAssetUrls([
      { name: "https://bbsports.app/assets/index-abc.js" },
      { name: "https://bbsports.app/assets/index-abc.js?x=1" },
      { name: "https://bbsports.app/_serverFn/abc" },
      { name: "https://a.espncdn.com/assets/x.png" },
      { name: "/assets/route-def.css" },
    ], "https://bbsports.app");
    expect(urls).toEqual(["https://bbsports.app/assets/index-abc.js", "https://bbsports.app/assets/route-def.css"]);
  });
});
