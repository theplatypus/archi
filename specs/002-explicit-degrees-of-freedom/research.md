# Research: Explicit Degrees of Freedom

## Lock semantics and numeric precision

- **Decision** — Keep the shared counterclockwise inside contour and its 0.001 mm point grid.
  Store explicit targets as whole millimetres or tenths of a degree. Measure the interior
  angle as 180° minus the signed turn from incoming to outgoing direction. Preserve
  270° at a reflex right angle and 180° at a straight corner. Keep the existing 0.01°
  tolerance for the existing right-angle tool and migrated perpendicular locks. Verify regular explicit locks by display-equivalent
  rounding after quantizing candidate coordinates.
- **Rationale** — One contour gives both labels and the solver the same measurements.
  The signed angle distinguishes a notch from a convex corner. A legacy perpendicular
  lock migrates to 90° or 270° without changing its coordinates. Capturing a displayed
  target also preserves a real laser reading independently of its lock state.
- **Alternatives considered** — Unsigned angles fold convex and reflex corners together.
  Storing a second set of wall positions creates two sources of validated geometry.
  Treating recorded measurements as hard locks would alter the behavior of older projects.

[CGAL contour orientation](https://doc.cgal.org/latest/Straight_skeleton_2/index.html) ·
[Existing survey data model](../001-local-floor-planning/data-model.md)

## Solving and choosing a compensation

- **Decision** — Keep fixed points and the requested edit as hard constraints. Use damped
  nonlinear least squares with `ml-matrix` SVD for rank-aware steps, deterministic seeds,
  and a scaled displacement objective. Try each unlocked side or corner as the main
  compensator, preferring to retain other free values. Deduplicate feasible results before
  ordering them by outline adjacency. Use the existing linear projection as a seed for
  bearing-preserving cases.
- **Rationale** — A bearing-only projection cannot satisfy arbitrary independent
  length and angle combinations. A small solver for one room can reuse the existing
  geometry and linear algebra package and return inspectable changes. A visible
  farthest reference corner and a rigid-motion check make a corner drag a shape edit.
- **Alternatives considered** — A full CAD solver or proof engine adds runtime and
  packaging complexity. Keeping only the minimum-motion solution hides meaningful
  choices. Relaxing locked targets as soft penalties can publish incorrect measurements.

[SolveSpace constraint solving](https://solvespace.com/tech.pl) ·
[Ceres nonlinear least-squares solving](https://ceres-solver.org/nnls_solving.html) ·
[ml-matrix decomposition and pseudoinverse](https://mljs.github.io/matrix/modules.html)

## Search limits and blocked edits

- **Decision** — Certify infeasibility only with a necessary condition such as the upper
  length of a locked path between forced points. Use the whole accepted precision
  intervals when proving a conflict. Treat exhaustion, ambiguous rank, and failure
  to converge as inconclusive. An incomplete search can offer verified candidates or
  explicitly offer drafting. It never silently applies a lone candidate.
- **Rationale** — Nonlinear least-squares convergence is local. A timeout cannot rule
  out a feasible geometry in another region. A triangle fixture gives an independent
  witness for the difference between mathematical infeasibility and numerical limits.
- **Alternatives considered** — Treating a failed step as proof mislabels some edits.
  Global interval search could certify more cases but would require a separate
  dependency and a larger performance budget.

[Ceres numerical convergence and trust regions](https://ceres-solver.org/nnls_solving.html) ·
[IBEX validated interval solving](https://ibex-team.github.io/ibex-lib/solver.html)

## Draft isolation and interoperability

- **Decision** — Extend the local project session to keep validated geometry and locks,
  plus an optional draft with tentative inside corners, working locks, and the active edit
  intent. Persist the aggregate in native `.archi` envelope v2. Keep the public
  Archi Plan JSON v1 geometry schema. Expose a draft status alongside validated MCP reads
  and reject write or export operations while a draft is unresolved.
- **Rationale** — The browser can display a crossed outline and flag a displaced opening
  without sending invalid geometry to the physical projection. Save and undo retain the
  user's work and the exact recovery plan. The native format can migrate v1 projects
  independently of geometry exchange. The planned MCP tool can add the status before
  publication.
- **Alternatives considered** — One permissive plan object would make callers infer whether
  geometry is valid. Keeping drafts only in memory would lose work on reopen. A second
  physical projection for drafts would have to invent geometry for impossible joints.

[Existing export contract](../001-local-floor-planning/contracts/archi-plan-v1.md) ·
[Existing MCP contract](../001-local-floor-planning/contracts/mcp.md)
