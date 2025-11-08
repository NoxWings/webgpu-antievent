/**
 * MeshData is the agnostic format to represent Index and Vertex data
 *
 * It is meant to store indices and vertex data by semantic names.
 *
 * Later on you can compose multiple vertex streams by calling
 * `meshData.computeVertexData([attribute1, attribute2]);`
 * which will interleave said attributes into a single Float32Array.
 */
export class MeshData {
    /**
     * vertices has a bunch of Vertex
     * and each Vertex is an Object with key, values.
     * Each key is the attribute name and each value is an arry of n floats
     * E.g.
     *  {
     *      "position": [0,0,0],
     *      "texCoord": [0,0],
     *      "normal": [0, 1, 0],
     *  }
     */
    constructor({ indices = [], vertices = [] } = {}) {
        this.indices = indices;
        // { "position": [], "texCoord": [], "normal": [] };
        this.vertices = vertices;

        for (const vertex of this.vertices) {
            // Assert position is present
            if (!vertex.position) {
                throw new Error("Vertex position missing {}", vertex.position);
            }

            // Fill missing texCoords
            if (vertex.texCoord === undefined) {
                vertex.texCoord = [0, 0];
            }

            // Calculate normals if not present
            // TODO
        }
    }

    computeIndexData() {
        return new Uint32Array(this.indices);
    }

    computeVertexData(attributeNames) {
        // Find out how much a vertex will ocupy
        let elementsInVertex = 0;
        attributeNames
            .map(attributeName => this.vertices[0][attributeName])
            .forEach(attribute => elementsInVertex += attribute.length);

        const vertexData = new Float32Array(this.vertices.length * elementsInVertex);
        this.vertices.forEach((vertex, i) => {
            let offset = i * elementsInVertex;

            attributeNames
                .map(attributeName => vertex[attributeName])
                .forEach(attribute => {
                    vertexData.set(attribute, offset);
                    offset += attribute.length;
                });
        });
        return vertexData;
    }
};
