import { vec3n } from "wgpu-matrix";
import { MeshData } from "../core/MeshData";

/**
 * Loads OBJ file into engine agnostic MeshData
 */
export class ObjLoader {
    static loadFromText(text) {
        const lines = text.split("\n");

        // Raw data
        const positions = [];
        const texCoords = [];
        const normals = [];

        const handlePosition = ([_x, _y, _z, _w = '1.0']) => {
            const w = Number(_w);
            const x = Number(_x) / w;
            const y = Number(_y) / w;
            const z = Number(_z) / w;
            positions.push([x, y, z]);
        };
        const handleTexCoord = ([_u, _v = "0", w = "0"]) => {
            const u = Number(_u);
            const v = Number(_v);
            texCoords.push([u, v]);
        };
        const handleNormal = ([_x, _y, _z]) => {
            const normal = vec3n.create(
                Number(_x),
                Number(_y),
                Number(_z)
            );
            normals.push(vec3n.normalize(normal));
        };

        // Intermediate data
        const vertexToIndex = {};
        const vertices = [];
        const indices = [];

        const getVertexIndex = (vData) => {
            if (!(vData in vertexToIndex)) {
                const [posIndex, uvIndex, normalIndex] = vData.split("/").map(index => {
                    if (index.length == 0) return undefined;
                    return Number(index);
                });

                // Fetch attributes
                const vertex = { position: positions[posIndex - 1] };
                if (uvIndex != undefined)
                    vertex.texCoord = texCoords[uvIndex - 1];
                if (normalIndex != undefined) {
                    vertex.normal = normals[normalIndex - 1];
                    vertex.tangent = [0, 0, 0, 1];
                }

                // Create new vertex
                vertexToIndex[vData] = vertices.length;
                vertices.push(vertex);
            }

            return vertexToIndex[vData];
        }
        const handleFace = ([v1, v2, v3, ...others]) => {
            if (others.length) {
                throw new Error("ObjLoader Error: More than 3 vertices per face unsupported. Only triangles supported.");
            }
            indices.push(
                getVertexIndex(v1),
                getVertexIndex(v2),
                getVertexIndex(v3)
            );
        };

        const handlers = {
            "v": handlePosition,
            "vt": handleTexCoord,
            "vn": handleNormal,
            "vp": () => { },
            "f": handleFace,
        }
        for (const line of lines) {
            const [id, ...data] = line.trim().split(/\s+/);
            const handler = handlers[id];
            if (handler)
                handler(data);
        }

        return new MeshData({ indices, vertices });
    }

    static async loadFromURI(fileUri) {
        const response = await fetch(fileUri);
        const text = await response.text();

        return ObjLoader.loadFromText(text);
    }
}
