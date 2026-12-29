// The web and graphics processes' memory now, in MB (Chrome on Windows through its own process list, WebKit on a Mac by ps).
import { execSync } from "node:child_process";
export const reader = (cdp: any) => async () => {
  let web = 0, gpu = 0;
  try {
    if (cdp) {
      const list = (await cdp.send("SystemInfo.getProcessInfo")).processInfo.filter((x: any) => /renderer|gpu/i.test(x.type));
      const mem = new Map(execSync(`powershell -NoProfile -Command "Get-Process -Id ${list.map((x: any) => x.id).join(",")} -ErrorAction SilentlyContinue | % { '{0} {1}' -f $_.Id, $_.PrivateMemorySize64 }"`).toString().trim().split(/\r?\n/).map((l) => l.split(" ").map(Number) as [number, number]));
      for (const x of list) { const mb = Math.round((mem.get(x.id) ?? 0) / 1048576); if (/gpu/i.test(x.type)) gpu = Math.max(gpu, mb); else web = Math.max(web, mb); }
    } else for (const l of execSync("ps -axo rss=,command=").toString().split("\n")) { const mb = Math.round(Number(l.trim().split(" ")[0]) / 1024); if (/com\.apple\.WebKit\.WebContent|WebKitWebProcess/.test(l)) web = Math.max(web, mb); if (/com\.apple\.WebKit\.GPU|WebKitGPUProcess/.test(l)) gpu = Math.max(gpu, mb); }
  } catch {}
  return { web, gpu };
};
