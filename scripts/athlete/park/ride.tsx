// Career's ride with a message on the phone: park/ride.html?id=ride.friend.big[&said=a].
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { Ride } from "@/components/career/ride";
import { RIDE } from "@/lib/career/tale/ride";
import type { GameAsk } from "@/lib/career/contract";
const q = new URLSearchParams(location.search), message = RIDE.find((m) => m.id === q.get("id"));
const ask = { home: false, them: { name: "Northgate Herons", c: "#2f9e5a", c2: "#fff" }, us: { name: "Us", c: "#e8702a", c2: "#14110f" }, player: { num: 23 }, role: { starter: true, share: 0.8 } } as unknown as GameAsk;
document.documentElement.classList.add("dark");
createRoot(document.getElementById("root")!).render(<Ride ask={ask} message={message} onDone={() => undefined} />);
setTimeout(() => { if (q.get("said")) [...document.querySelectorAll("button")][0]!.click(); setTimeout(() => (document.title = "done"), 1500); }, 1800);
