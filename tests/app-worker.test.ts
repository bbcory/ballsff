import { describe, expect, it } from "vitest";
import { appCacheMessage, appWorkerUrl, loadedAssetUrls, shouldRegisterAppWorker, workerStatus } from "@/lib/app-worker";

describe("app worker page side", () => {
  it("tells the worker on only when both the code switch and the admin switch say so", () => {
    expect(appCacheMessage({ enabled: true, switchOn: true })).toBe("on");
    expect(appCacheMessage({ enabled: true, switchOn: false })).toBe("off");
    expect(appCacheMessage({ enabled: false, switchOn: true })).toBe("off");
  });
  it("names the worker state for the readout", () => {
    expect(workerStatus({ supported: false, controlled: false, caching: true })).toBe("n/a");
    expect(workerStatus({ supported: true, controlled: false, caching: true })).toBe("off");
    expect(workerStatus({ supported: true, controlled: true, caching: false })).toBe("idle");
    expect(workerStatus({ supported: true, controlled: true, caching: true })).toBe("on");
  });
  it("keeps one worker address for push and caching", () => {
    expect(appWorkerUrl({})).toBe("/sw.js");
    expect(appWorkerUrl({ apiKey: "k", projectId: "p" })).toBe("/sw.js?apiKey=k&projectId=p");
  });
  it("only lists this site's code files and never registers in previews", () => {
    expect(loadedAssetUrls([{ name: "https://bbsports.app/assets/a-1.js?x=1" }, { name: "https://other.com/assets/b.js" }, { name: "https://bbsports.app/api/x" }], "https://bbsports.app")).toEqual(["https://bbsports.app/assets/a-1.js"]);
    expect(shouldRegisterAppWorker({ dev: false, inFrame: false, hostname: "preview--x.lovable.app", supported: true })).toBe(false);
    expect(shouldRegisterAppWorker({ dev: false, inFrame: false, hostname: "bbsports.app", supported: true })).toBe(true);
  });
});
