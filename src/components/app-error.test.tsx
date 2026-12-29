// The root's error screen is drawn outside the query provider: it has to draw there.
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({ useRouter: () => ({ options: {}, invalidate: () => Promise.resolve() }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: {} } }));

import { AppError } from "./app-error";

describe("the app's error screen", () => {
  it("draws with no query provider around it, with its reload", () => {
    const html = renderToString(<AppError error={new Error("Something broke")} reset={() => {}} boundary="tanstack_root_error_component" />);
    expect(html).toContain("load");
    expect(html).toContain("Something broke");
    expect(html).toContain("Reload app");
  });
});
