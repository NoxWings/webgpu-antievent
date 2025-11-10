# webgpu-antievent

- Install first using: `npm i`
- Then run it using: `npm start`
- You can find the presentation at: http://localhost:8080/webgpu.html

## Code overview

- **src**
    - **common**: contains a few helper classes to help with the overal game engine architecture. Things such as:
        - Scene/entity/component definitions.
        - Some core components for memory management.
        - 3D Model loaders for obj and gltf2
    - **examples**: it contains all the demos in the presentation. here every folder will be compiled as its own project.
        - **Triangle**: an example of the most basic of webgpu working. No engine used just raw webgpu.
        - **Cube**: a slightly more complex demo with a rotating cube. Again no engine used here just raw webgpu.
        - **Demo**: this is a more complete example loading an .obj file and using more external libraries etc.
        - background/birds/cloth: are all just threejs examples I've imported here. They don't contain any webgpu code directly but are still using it via threejs.


## How the presentation works

This repo is prepared to work with multiple possible presentations inside `src/presentation`.

Each project there will automatically receive a `SLIDES` variable containing the list where all slides are located for that specific presentation (matched via folder name e.g. `webgpu`) and forward those to revealjs.

The actual slides are located on `static/slides`.
