# Contract: Project File, Version 6

It replaces [version 5](../../contracts/project-file.md). Its [schema](project-file.schema.json) and an [example](example.archi) are beside this page.

- `version` is `6`.
- Each floor also has `steps`, after `openings`, and `levels`, after `rooms`. Both are required, and may be empty. Their fields are in [data-model.md](../data-model.md#stored).
- Every opening has `bottom`, after `height`. `aboveFloor` of windows is gone: see [data-model.md](../data-model.md#opening).
- A step and a level each have a line of their own, as everything else.

```json
"steps": [
  { "id": "t1", "points": [ { "x": 4000, "y": 0 }, { "x": 4000, "y": 8000 } ], "closed": false, "from": { "wall": "w1" }, "to": { "wall": "w3" } }
],
"levels": [
  { "x": 2000, "y": 4000, "height": -300 }
]
```

A file is refused as damaged when a height is out of its limits, when a step isn't possible by the rules, when it is attached to something that isn't there, when two levels have their point in the same space, or when a level reaches the ceiling that it follows.

**Not written**: heights of 0 without a ceiling of their own, areas, differences, and which side of a step is lower.

A project in version 1 to 5 gives the existing message, and the file isn't touched.
