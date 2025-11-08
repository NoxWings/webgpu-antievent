import { Accessor, Document } from '@gltf-transform/core';
import { createTransform } from "@gltf-transform/functions";

import { vec3 } from "wgpu-matrix";

const NAME = 'normals';

const NORMALS_DEFAULTS = {
    overwrite: false,
};

/**
 * Calculates normals for each vertex.
 * When a vertex is shared, normals are an average of all the faces contributing to them.
 * @category Transforms
 */
export function normals(_options) {
    const options = { ...NORMALS_DEFAULTS, ..._options };

    return createTransform(NAME, async (document) => {
        /** @type {Document} document */

        const logger = document.getLogger();

        for (const mesh of document.getRoot().listMeshes()) {
            for (const prim of mesh.listPrimitives()) {
                const existingNormals = prim.getAttribute('NORMAL');

                if (existingNormals && options.overwrite) {
                    existingNormals.dispose();
                } else if (existingNormals) {
                    logger.debug(`${NAME}: Skipping primitive: NORMAL found.`);
                    continue;
                }

                const indices = prim.getIndices();

                // Create as many normals as positions
                const positions = prim.getAttribute('POSITION');
                const normals = document.createAccessor()
                    .setArray(new Float32Array(positions.getArray().length))
                    .setType('VEC3');

                // Temp intermediates variables (to speed things up)
                const v10 = vec3.create(); // p1 - p0
                const v20 = vec3.create(); // p2 - p0
                const n = vec3.create();

                const chunkSize = 3; // indices per triangle
                for (let i = 0; i < indices.getCount(); i += chunkSize) {
                    // Get triangle indices
                    const i0 = at(indices, i + 0)[0];
                    const i1 = at(indices, i + 1)[0];
                    const i2 = at(indices, i + 2)[0];

                    // Get positions
                    const p0 = at(positions, i0);
                    const p1 = at(positions, i1);
                    const p2 = at(positions, i2);

                    // Get normals (current accumulation)
                    const n0 = at(normals, i0);
                    const n1 = at(normals, i1);
                    const n2 = at(normals, i2);

                    // Compute Triangle Normal
                    {
                        vec3.sub(p1, p0, v10);    // ba = b - a
                        vec3.sub(p2, p0, v20);    // ca = c - a
                        vec3.cross(v10, v20, n);  // faceNormal = ba x ca
                        vec3.normalize(n, n);     // faceNormal = faceNormal / |faceNormal|
                    }

                    // Accumulate normals
                    // since we already have views into the actual data we accumulate directly
                    vec3.add(n0, n, n0);
                    vec3.add(n1, n, n1);
                    vec3.add(n2, n, n2);
                }

                // Do another pass to normalize normals after accumulation
                // The accumulation + final normalization makes normals shared
                // across multiple triangles point in the avg direction correctly
                for (let i = 0; i < normals.getCount(); i++) {
                    const normal = at(normals, i);
                    vec3.normalize(normal, normal);
                }

                prim.setAttribute('NORMAL', normals);
            }
        }

        logger.debug(`${NAME}: Complete.`);
    });
}

/** Gets a view into an accessor elements at index
 * @param {Accessor} accesor
 * @param {number} index
 * @returns
 */
function at(accesor, index) {
    const begin = index * accesor.getElementSize();
    const end = begin + accesor.getElementSize();
    return accesor.getArray().subarray(begin, end);
}
