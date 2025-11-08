import { Document, Primitive } from '@gltf-transform/core';
import { createTransform } from "@gltf-transform/functions";

import { vec2, vec3 } from "wgpu-matrix";

import { ChunkView } from "../../core/ChunkView";

const NAME = 'tangents';

const TANGENTS_DEFAULTS = {
    overwrite: false,
};

/**
 * Generates tangents when not present
 * https://terathon.com/blog/tangent-space.html
 * @category Transforms
 */
export function tangents(_options) {
    const options = { ...TANGENTS_DEFAULTS, ..._options };

    return createTransform(NAME, async (document) => {
        /** @type {Document} document */
        const logger = document.getLogger();

        for (const mesh of document.getRoot().listMeshes()) {
            for (const prim of mesh.listPrimitives()) {
                if (prim.getMode() !== Primitive.Mode.TRIANGLES) {
                    logger.debug(`${NAME}: Skipping primitive: only TRIANGLES primitive supported.`);
                    continue;
                }

                const existingTangents = prim.getAttribute('TANGENT');
                if (existingTangents && !options.overwrite) {
                    logger.debug(`${NAME}: Skipping primitive: TANGENT found.`);
                    continue;
                }

                if (existingTangents) {
                    existingTangents.dispose();
                }

                const indicesAccesor = prim.getIndices();
                const positionsAccesor = prim.getAttribute('POSITION');
                const normalsAccesor = prim.getAttribute('NORMAL');
                const texCoordsAccesor = prim.getAttribute('TEXCOORD_0');
                const allPrerequisites = indicesAccesor && positionsAccesor && normalsAccesor && texCoordsAccesor;

                if (!allPrerequisites) {
                    logger.debug(`${NAME}: Skipping primitive: (INDICES, POSITION, NORMAL or TEXCOORD_0) not found.`);
                    continue;
                }

                // Tangents will contain the normalized tangent (xyz) + handedness for bitangent (w)
                const tangentsData = new Float32Array(positionsAccesor.getCount() * 4);
                const tangents = document.createAccessor().setArray(tangentsData).setType('VEC4');

                const indices = new ChunkView(indicesAccesor.getArray(), indicesAccesor.getElementSize());
                const positions = new ChunkView(positionsAccesor.getArray(), positionsAccesor.getElementSize());
                const normals = new ChunkView(normalsAccesor.getArray(), normalsAccesor.getElementSize());
                const texCoords = new ChunkView(texCoordsAccesor.getArray(), texCoordsAccesor.getElementSize());

                const tan1Data = new Float32Array(positionsAccesor.getCount() * 3);
                const tan2Data = new Float32Array(positionsAccesor.getCount() * 3);
                const tan1 = new ChunkView(tan1Data, 3);
                const tan2 = new ChunkView(tan2Data, 3);

                // Temp intermediates variables (to speed things up)
                const v1 = vec3.create();   // p1 - p0
                const v2 = vec3.create();   // p2 - p0
                const st1 = vec2.create();  // w1 - w0
                const st2 = vec2.create();  // w2 - w0
                const sdir = vec3.create(); // (v1 * st2[1] - v2 * st1[1]) * r
                const tdir = vec3.create(); // (v2 * st1[0] - v1 * st2[0]) * r

                const chunkSize = 3; // indices per triangle
                for (let i = 0, il = indicesAccesor.getCount(); i < il; i += chunkSize) {
                    const i0 = indices[i + 0][0];
                    const i1 = indices[i + 1][0];
                    const i2 = indices[i + 2][0];

                    const p0 = positions[i0];
                    const p1 = positions[i1];
                    const p2 = positions[i2];

                    const w0 = texCoords[i0];
                    const w1 = texCoords[i1];
                    const w2 = texCoords[i2];

                    const t0 = tan1[i0];
                    const t1 = tan1[i1];
                    const t2 = tan1[i2];

                    const bt0 = tan2[i0];
                    const bt1 = tan2[i1];
                    const bt2 = tan2[i2];

                    {
                        vec3.sub(p1, p0, v1);
                        vec3.sub(p2, p0, v2);

                        vec3.sub(w1, w0, st1);
                        vec3.sub(w2, w0, st2);

                        const r = 1.0 / (st1[0] * st2[1] - st2[0] * st1[1]);

                        // sdir = (v1 * st2[1] - v2 * st1[1]) * r
                        vec3.zero(sdir);
                        vec3.addScaled(sdir, v1, st2[1], sdir);
                        vec3.addScaled(sdir, v2, -st1[1], sdir);
                        vec3.scale(sdir, r, sdir);

                        // tdir = (v2 * st1[0] - v1 * st2[0]) * r
                        vec3.zero(tdir);
                        vec3.addScaled(tdir, v2, st1[0], tdir);
                        vec3.addScaled(tdir, v1, -st2[0], tdir);
                        vec3.scale(tdir, r, tdir);

                        // accumulate sdir on vertex data
                        vec3.add(t0, sdir, t0);
                        vec3.add(t1, sdir, t1);
                        vec3.add(t2, sdir, t2);

                        // accumulate tdir on vertex data
                        vec3.add(bt0, tdir, bt0);
                        vec3.add(bt1, tdir, bt1);
                        vec3.add(bt2, tdir, bt2);
                    }
                }

                const nt = vec3.create();
                const tangent = vec3.create();
                for (let i = 0, il = positionsAccesor.getCount(); i < il; i++) {
                    const n = normals[i];
                    const t = tan1[i];
                    const bt = tan2[i];

                    // Gram-Schmidt orthogonalize
                    // tangent = (t - n * Dot(n, t)).Normalize();
                    vec3.addScaled(t, n, -vec3.dot(n, t), tangent);
                    vec3.normalize(tangent, tangent);

                    // Calculate handedness
                    vec3.cross(n, t, nt);
                    const handedness = Math.sign( vec3.dot(nt, bt) );

                    tangents.setElement(i, [...tangent, handedness]);
                }

                prim.setAttribute('TANGENT', tangents);
            }
        }

        logger.debug(`${NAME}: Complete.`);
    });
}
