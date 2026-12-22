# Research — Angle Hover Display

## Interior angle and arc

- **Decision** Reuse the ordered corner positions, existing angle measurement and display rounding, and corner-ID lock lookup in the canvas. Use the same winding and angle convention to choose the interior SVG sweep and badge position.
- **Rationale** The current renderer already displays constraint-consistent values. SVG flips the vertical coordinate, so both a convex fixture and a reflex fixture must verify the sweep and badge placement.
- **Alternatives considered** Measuring an unsigned angle from two wall vectors would lose the reflex side. Sampling wall footprints would risk measuring thickness geometry instead of the interior outline.

## Hover lifecycle and layer ownership

- **Decision** Resolve hover on the stable canvas using corner identity and explicit badge or control ownership. Reconcile from the current pointer position and scene when annotations are rebuilt. Suppress inspection during captured gestures and when the focused target is invalidated.
- **Rationale** Canvas rendering replaces SVG descendants. Stable targets and a reachable transition between the corner and badge prevent flicker and preserve existing drag and selection handling.
- **Alternatives considered** Per-node enter and leave state can be lost when a chip is replaced. Tying the overlay to selection would require a click and leave it active after hover ends. The existing corner controls live in the separate inspector and are shown for the selected corner. Coordinate pointer handoff only for controls that belong to the focused corner. Project replacement clears focus, while a revision caused by a lock action keeps it.

## Annotation visibility and lock treatment

- **Decision** Isolate room and partition length annotations as a group that can be temporarily suppressed. Replace the normal chips for the angles represented by the overlay and preserve unrelated normal annotations. Reuse the existing padlock glyph and lock actions, with an explicit locked or unlocked accessible name on inspection badges.
- **Rationale** Angle chips and boundary wall labels currently share generic dimension styles. Explicit grouping avoids accidentally hiding angles or non-measurement labels and keeps duplicate degree labels out of the overlay.
- **Alternatives considered** Hiding everything with the generic dimension class would also hide elements outside the requested length measurements. Adding a display preference would make temporary hover state persistent.

## Browser verification

- **Decision** Extend the existing Playwright local-server and project-fixture workflow. Exercise pointer travel and lock-state updates in the real SVG, with triangle, five-corner and concave fixtures.
- **Rationale** Unit tests alone cannot establish that the real pointer can reach a badge or control, or that suppressed labels disappear from pointer and keyboard navigation. The existing lock test covers offline loading, saving and reopening.
- **Alternatives considered** Screenshot-only verification would miss focus, accessible names and hover transitions.
