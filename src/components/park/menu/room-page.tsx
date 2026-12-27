/**
 * The app's page over the page, for the friends' rooms: held sideways it keeps clear of the notch and of the other end (Back lay 46 px under it), and Back is as big as a finger.
 */
import type { ComponentProps, CSSProperties } from "react";
import { Page as Frame } from "@/components/rebuild/app/frame";

/** `--ends`: what both ends take together, for whatever in the page reckons with the width of the screen. */
const CLEAR = { "--ends": "calc(env(safe-area-inset-left, 0px) + env(safe-area-inset-right, 0px))", paddingLeft: "env(safe-area-inset-left, 0px)", paddingRight: "env(safe-area-inset-right, 0px)" } as CSSProperties;
export function Page({ style, children, ...p }: ComponentProps<typeof Frame>) {
  return (
    <Frame {...p} style={{ ...CLEAR, ...style }}>
      <i className="pk-room" hidden />
      {children}
    </Frame>
  );
}
