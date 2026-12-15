# Prompt na moderní design SnapPrint Pro

Vlož celý text níže do nástroje na návrh (Claude, v0, Figma AI, Galileo, Uizard a podobně).
Je anglicky, protože tak mu tyhle nástroje rozumí nejlépe.

```text
You are a world-class product designer (think top-tier design studio, Apple Design Award level). Design the complete mobile app UI for "SnapPrint Pro", a premium photo app that opens straight into the camera, lets people play with their photos, and turns them into real prints: photo prints, posters, canvas and wall calendars, delivered to their door.

AUDIENCE AND FEELING
- 18 to 40, lives on their phone, makes stories and posts daily, wants something worth hanging on the wall.
- It should feel like a luxury camera and a playful creative studio at the same time: confident, joyful, never cluttered. Premium like a high-end fashion app, fun like a sticker sheet.

VISUAL DIRECTION (2026, original, not a copy of any existing app)
- Full-bleed photos are the hero. The interface floats over them on frosted glass panels (soft blur, 1 px light borders, gentle inner glow), with generous rounded corners (24 to 32 px) and soft, deep shadows.
- Colour: deep ink background (#0B0B12) in dark mode and warm paper white (#FAF8F5) in light mode. One signature gradient for primary actions and highlights: electric violet (#7C5CFF) to hot coral (#FF5C8A) to warm amber (#FFB547). Use it sparingly, like jewellery. Neutral greys with a slightly warm tint.
- Type: an expressive high-contrast display serif for big moments (for example Fraunces) and a clean geometric sans for everything else (for example Inter or Manrope). Big, editorial headlines, tight letter spacing, short words.
- Icons: rounded line icons, 1.75 px stroke, consistent 24 px grid.
- Motion: springy and physical. Shutter press with a soft flash and haptic, photos fly into the editor, frames snap on with a tiny bounce, layouts morph between shapes, the order timeline fills like a progress bar. Keep every animation under 350 ms and offer reduced motion.

SCREENS TO DESIGN (light and dark for each)
1. First-run tour: 4 full-screen cards with bold illustrations and a gradient progress line: Snap, Make it yours, Order, Follow it to your door. Skip is always visible.
2. Camera (start screen): edge-to-edge viewfinder, big glassy shutter with a gradient ring, flip camera, library thumbnail, a format switch (Story 9:16, Post 4:5, Square, Print), a quick frame carousel above the shutter, and a tiny account button.
3. Editor: preview on top, a floating glass tool dock below with tabs Presets, Frames, Collage, Format, Adjust, Stickers, Text. Sliders with value bubbles and haptic ticks. Undo and redo. Before/after by press and hold.
4. Fun frames: a carousel of live thumbnails on the user's own photo: Instant photo, Film strip, Camcorder REC, Story bars, Neon glow, Y2K Sparkle, Comic WOW, Scrapbook tape, Fine gold. Selected frame has a gradient outline.
5. Collage builder: layouts as animated mini diagrams (two stacked, side by side, one big two small, three columns, grid of four, photo booth strip). Empty places show a dashed "+" with a soft pulse. Spacing, background colour swatches and rounded corners as one-tap controls.
6. Choose product: large realistic mockups (canvas on a wall, framed poster, print on a table, calendar), size chips with price, and a live preview of the design on the chosen product.
7. Checkout with account gate: a calm card that explains in one line why an account is needed now (payment and delivery), with Sign in with Apple, Google and email. Then address, Apple Pay or Google Pay first, card second, clear total with shipping.
8. Account: profile header, "On the way" orders as rich cards with a live status timeline (Printing, Shipped, Out for delivery, Delivered) and tracking, "Sent before" history, saved designs grid, settings.
9. Empty, loading and error states that feel designed: skeleton shimmer, friendly copy, one clear action.

COMPONENT SYSTEM
- Deliver a small design system: colour tokens (light and dark), type scale, spacing scale (4 px base), radii, shadows, glass panel, buttons (primary gradient, secondary glass, ghost), chips, sliders, tabs, cards, bottom sheets, toasts, order status badge.
- Touch targets at least 44 px, contrast WCAG AA, Dynamic Type friendly, labels for screen readers.

CONSTRAINTS
- Built in React Native with Expo, so use only effects that work there (blur views, linear gradients, Reanimated springs).
- Everything must be original: no logos, names, icons or layouts copied from other apps. Story and post are generic formats, not brands.
- Output: high-fidelity screens at iPhone 16 Pro size (393 x 852), a component sheet, and short notes on motion for each screen.
```
