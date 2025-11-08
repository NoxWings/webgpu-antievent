import { Document } from '@gltf-transform/core';
import { createTransform } from "@gltf-transform/functions";

const NAME = 'indices';

/**
 * Generates trivial indices when indices aren't present
 * @category Transforms
 */
export function indices() {
    return createTransform(NAME, async (document) => {
        /** @type {Document} document */

        const logger = document.getLogger();

        for (const mesh of document.getRoot().listMeshes()) {
            for (const prim of mesh.listPrimitives()) {
                if (prim.getIndices() != null)
                    continue;

                const indexCount = prim.getAttribute('POSITION').getCount();
                const array = (indexCount <= (1 << 16))
                    ? new Uint16Array(indexCount)
                    : new Uint32Array(indexCount);

                const indices = document.createAccessor().setArray(array).setType('SCALAR');

                for (let i = 0; i < indexCount; i++) {
                    indices.setElement(i, [i]);
                }

                prim.setIndices(indices);
            }
        }

        logger.debug(`${NAME}: Complete.`);
    });
}
