import { Component } from "./Component";

export class MeshComponent extends Component {
    /**
     * @param {GPUDevice} device
     * @param {{
     *  indices: Uint32Array,
     *  vertices: Float32Array,
     * }} data
     */
    constructor(device, { indices, vertices }) {
        super();

        this.indexData = indices;
        this.vertexData = vertices;

        this.indexBuffer = device.createBuffer({
            size: this.indexData.byteLength,
            usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST,
        });
        this.vertexBuffer = device.createBuffer({
            size: this.vertexData.byteLength,
            usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
        });

        device.queue.writeBuffer(this.indexBuffer, 0, this.indexData, 0, this.indexData.length);
        device.queue.writeBuffer(this.vertexBuffer, 0, this.vertexData, 0, this.vertexData.length);
    }

    /**
     * @return {GPUIndexFormat}
     */
    get indexFormat() {
        if (this.indexData instanceof Uint32Array)
            return "uint32";
        if (this.indexData instanceof Uint16Array)
            return "uint16";

        throw new Error("Invalid index format");
    }

    /**
     * @returns {GPUVertexBufferLayout}
     */
    static getVertexBufferLayout() {
        /** @type {GPUVertexBufferLayout} */
        const layout = {
            arrayStride: 48, // 12 /* elements */ * 4 /* bytes */,
            stepMode: "vertex",
            attributes: [
                { // Position
                    shaderLocation: 0,
                    offset: 0,
                    format: "float32x3",
                },
                { // Normal
                    shaderLocation: 1,
                    offset: 12,
                    format: "float32x3"
                },
                { // Tangent
                    shaderLocation: 2,
                    offset: 24,
                    format: "float32x4"
                },
                { // TexCoord
                    shaderLocation: 3,
                    offset: 40,
                    format: "float32x2",
                },
            ]
        };
        return layout;
    }
}
