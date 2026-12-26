// Park with friends on one computer: no app, no backend, no service. Never shipped.
//   /friends.html?name=Cory             one "phone". Open it again in another tab or window (?name=Sam) and they find each other.
//   /friends.html?phones=2              two phones side by side on one page (3 for three); sideways=1 lays them on their side.
//   ms=150&lost=0.2                     a bad line between them: delay each way, share of messages lost.
// The phones talk through the browser itself (src/lib/park/net/local-wire.ts). For scripts: `__room` is what the page shows.
import "@/styles.css";
import { createRoot } from "react-dom/client";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { ParkFriends } from "@/components/park/friends";
import { localWire } from "@/lib/park/net/local-wire";

const q = new URLSearchParams(location.search);
try {
  localStorage.setItem("bb-arcade", "1");
} catch {
  /* private mode */
}
const NAMES = ["Cory", "Sam", "Jo"];

function Phones({ n }: { n: number }) {
  const side = q.get("sideways") === "1";
  const [w, h] = side ? [844, 390] : [390, 844];
  const rest = `ms=${q.get("ms") ?? 0}&lost=${q.get("lost") ?? 0}${q.get("versus") === "1" ? "&versus=1" : ""}${q.get("to") ? `&to=${q.get("to")}` : ""}`;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 12, padding: 12, background: "#111" }}>
      {NAMES.slice(0, n).map((name) => (
        <iframe
          key={name}
          title={name}
          src={`friends.html?name=${name}&${rest}`}
          style={{ width: w, height: h, border: "1px solid #444", borderRadius: 18 }}
        />
      ))}
    </div>
  );
}

function Page() {
  return (
    <ParkFriends
      onClose={() => location.reload()}
      makeWire={() => localWire({ ms: Number(q.get("ms") ?? 0), lost: Number(q.get("lost") ?? 0) })}
      name={q.get("name") ?? "Player"}
      versus={q.get("versus") === "1"}
      {...(q.get("to") ? { to: Number(q.get("to")) } : {})}
    />
  );
}

const phones = Number(q.get("phones") ?? 0);
if (phones > 0)
  createRoot(document.getElementById("root")!).render(<Phones n={Math.min(3, phones)} />);
else {
  const router = createRouter({
    routeTree: createRootRoute({ component: Page }),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  createRoot(document.getElementById("root")!).render(<RouterProvider router={router as never} />);
}
