# The Trial of the Styles

Done on 2027-01-02, outside the project, to judge the look before writing the [specification](spec.md). None of its code is in Archi. What follows is a starting point for the plan, not a decision.

## Sample pictures

One living room of 6.4 × 4.4 m, with Archi's simple furniture shapes and materials made by code.

| Style | Inside | From above |
| --- | --- | --- |
| Pencil | ![Pencil, inside](samples/pencil-inside.jpg) | ![Pencil, from above](samples/pencil-above.jpg) |
| Coloured pencil | ![Coloured pencil, inside](samples/coloured-pencil-inside.jpg) | ![Coloured pencil, from above](samples/coloured-pencil-above.jpg) |
| Realistic | ![Realistic, inside](samples/realistic-inside.jpg) | ![Realistic, from above](samples/realistic-above.jpg) |
| Photo, after about a minute | ![Photo, inside](samples/photo-inside.jpg) | Not made |

## What was measured

Apple M3 Pro, Chrome, 1440 × 900, one room. Sizes are compressed and come on top of 138 kB for the basic parts of Three.js.

| | Pencil and Coloured pencil | Realistic | Photo |
| --- | --- | --- | --- |
| Added size | 37 kB, of which 33 kB are shared with Realistic | 33 kB | 42 kB with three-gpu-pathtracer 0.0.24, 345 kB with 0.0.31 |
| Before the finished first picture | 3.4 s. 1.4 s with a quarter of the light rays, still good | 12 to 13 s. 0.8 s without soft light, which looks flatter | 1.3 s for a very grainy one (0.0.31) |
| Turning, with the page slowed down 4 times | 58 to 60 images per second | 60 images per second | Starts again |
| Needs | What 3D needs | What 3D needs | 0.0.31 needs WebGPU. 0.0.24 doesn't, but is much slower |

## How they were made

- **Pencil**: strokes along the real edges, hatching attached to the surfaces and driven only by the light, and a separate flat picture for the colours.
- **Realistic**: shadows of the sun, and soft light worked out once for each corner of the shapes with three-mesh-bvh, in the page itself.
- **Photo**: three-gpu-pathtracer, which follows rays of light and adds up the results.

## Known problems

- The soft light of Realistic takes too long, and it was worked out in the page itself, which blocks it meanwhile. Working in the background, fewer rays or the graphics card are ways out. None was tried for Realistic.
- The ceiling is slightly blotchy in Realistic.
- Photo is still grainy after a minute. Its noise remover needs an extra trained model, which would have to come with Archi. It wasn't downloaded, and its size and licence weren't checked.
- three-gpu-pathtracer 0.0.31 calls itself not yet stable.

## Not tried

A whole home, several floors, an ordinary laptop, browsers other than Chrome, a room without windows, kitchens and bathrooms. The pencil was judged from still pictures, not while turning.
