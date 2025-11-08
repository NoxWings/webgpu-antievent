import { Document, Primitive } from '@gltf-transform/core';
import { createTransform, convertPrimitiveToTriangles } from "@gltf-transform/functions";

const NAME = 'triangles';

/**
 * Modifies triangle related primitives to be triangle list only
 * @category Transforms
 */
export function triangles() {
    return createTransform(NAME, transformTriangles);
}

/**
 * @param {Document} document
 */
async function transformTriangles(document) {
    const logger = document.getLogger();

    for (const mesh of document.getRoot().listMeshes()) {
        for (const prim of mesh.listPrimitives()) {

            if (prim.getMode() === Primitive.Mode.TRIANGLE_STRIP ||
                prim.getMode() === Primitive.Mode.TRIANGLE_FAN) {

                convertPrimitiveToTriangles(prim);
            }
        }
    }

    logger.debug(`${NAME}: Complete.`);
}
