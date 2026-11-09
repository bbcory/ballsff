import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const Input = z.object({
  message: z.string().min(1).max(1000),
  stack: z.string().max(4000).nullable().optional(),
  route: z.string().max(300),
  userAgent: z.string().max(400).nullable().optional(),
});

/**
 * Browser error report. Open to signed-out visitors too (errors on the login
 * screen matter); the server groups repeats by message + screen and caps new
 * kinds per day, so it can't be used to flood the table.
 */
export const reportClientError = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data }) => {
    const { takeRate, clientIp } = await import("./rate-limit.server");
    if (!(await takeRate(`client-error:${clientIp()}`, 60, 30))) return { saved: false };
    const { recordClientError } = await import("./automation.server");
    return recordClientError({ message: data.message, stack: data.stack ?? null, route: data.route, userAgent: data.userAgent ?? null });
  });
