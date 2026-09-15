# Remove the black bar at the top of the screen

## What's happening

That black strip is not part of the web app. The app already paints its own background up into the notch area (the header stretches into the safe area), so the black band is the native status bar that Median draws above the app window. It's colored black by Median's own setting, which is why it doesn't match the dark navy header.

So this is fixed in two places: a small app-side change so the color underneath is guaranteed to match, and one setting in your Median dashboard.

## App side (small, safe changes)

1. Set the page background color explicitly on the page shell so there is never an unpainted strip behind the status bar on first paint or during scroll bounce.
2. Keep the existing notch padding on the header, and make sure the header's background extends the full width behind the status bar.
3. Confirm the theme color tag matches the header background exactly (`#0A0E16`), since Median can be told to use it for the status bar.

No layout, navigation, or feature changes.

## Median side (you do this)

In the Median dashboard for your app:

- Go to **Appearance / Styling → Status Bar**.
- Set **Status bar style** to **Light content** (white icons on dark).
- Set **Status bar background color** to `#0A0E16` so it blends into the header instead of showing black.
- If you want the app to truly run edge to edge under the clock and battery icons, enable **Overlay / translucent status bar** (sometimes labeled "Full screen" or "Draw under status bar"). With that on, the app's own notch padding takes over and there is no separate bar at all.
- Rebuild the app in Median and reinstall the test build to see the change.

If your Median plan doesn't expose the overlay option, the color match alone removes the visible black band — it will look like one continuous dark screen.

## Notes

Nothing here touches scores, data, or login. If after the Median rebuild you still see a band, send me a fresh screenshot and I'll check whether the header color and the status bar color differ by a shade.
