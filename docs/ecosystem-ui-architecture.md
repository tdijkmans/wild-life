# Ecosystem UI boundaries (roadmap step 6)

The ecosystem feature separates three concerns without introducing a global store:

- `ecosystem.ts`: route-level composition, Simulation Runner, statistics,
  history, chart coordination, keyboard shortcuts and navigation.
- `shared/world-experience/aquarium.controller.ts`: Aquarium/Zen state, card presets,
  temporary HUD controls, native fullscreen with CSS fallback, body overflow,
  fullscreen event lifecycle and disposal. A stable document-level fullscreen
  target allows routed worlds to change without exiting fullscreen.
- `shared/world-experience/aquarium-navigation.ts`: a one-shot handoff of the
  original scroll lock, display preferences and opt-in sound during Aquarium
  navigation. The destination starts a fresh world and owns its own audio and
  simulation lifecycle; no inactive world keeps running. Unclaimed or canceled
  handoffs release the previous session. The active catalogue defines order.
- `shared/world-experience/aquarium-controls.ts`: one menu with world selection,
  Previous/Next, individual Sound/Mix buttons, and drill-in Mix/Display views.
  Pointer and keyboard operation hold the inactivity timer; Escape or Back
  returns one menu level (native fullscreen Escape remains browser-controlled).
- `controllers/world-pointer.controller.ts`: pointer/touch gestures, pinch
  zoom, continuous food/climate painting, inspection and tool selection
  dispatch into the WorldEngine.
- `components/`: visual timeline and insights cards (unchanged).
- `domain/`: deterministic biological rules (unchanged).
- `rendering/`: Canvas draw code (unchanged).

Controllers are **feature-scoped class instances**, not application singletons:
each page owns and disposes its controllers. The page provides a small set of
callbacks so controllers can update UI signals without importing the page.
The navigation handoff is transient and intentionally not persisted. Audio
remains opt-in: the destination may restart sound only after an explicit
Aquarium navigation from a world with sound already enabled; browsers can
still reject audio playback. Presets transfer, custom card IDs are matched when
available, and environmental interaction returns to view-only for safety.

## Boundary and regression tests

The Aquarium controller tests cover presets, settings idle timeouts,
interaction gating, fullscreen fallback, exiting/restoring scroll state and
cleanup. The pointer controller tests cover food, climate, current,
inspection, pause, zoom and reset behavior with seeded worlds.

Run `npm run typecheck`, `npm run lint`, `npm run format:check`,
`npm run test:ci` and `npm run build`.

The focus is maintainability. This change does not modify the biological
model or promise a performance improvement.
