import { metalRough } from "@gltf-transform/functions";

import { indices } from "./GltfIndices";
import { triangles } from "./GltfTriangles";
import { normals } from "./GltfNormals";
import { tangents } from "./GltfTrangents";

export function defaultTransforms() {
    return [
        // Mesh related
        indices(),      // Generate trivial indices for non-indexed meshes
        triangles(),    // Convert triangle strips and fans to lists
        normals(),      // Generate normals if not present
        tangents(),     // Generate tangents if not present
        // Material related
        metalRough(),   // Convert PBR materials to metal/roughness model
    ]
}
