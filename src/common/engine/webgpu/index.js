export class WebGPU {
    /**
     * @returns {Promise<GPUDevice>}
     */
    static async createDevice() {
        const adapter = await navigator.gpu?.requestAdapter({ powerPreference: "high-performance" });
        const device = await adapter?.requestDevice({
            requiredFeatures: ["bgra8unorm-storage"]
        });
        if (!device) {
            throw new Error("WebGPU not supported: device not found.")
        }
        return device;
    }

    /**
     * @param {HTMLCanvasElement} canvas
     * @returns {GPUCanvasContext}
     */
    static createContext(device, canvas) {
        const context = canvas.getContext("webgpu");
        if (!context) {
            throw new Error("WebGPU not supported: context not found.")
        }
        context.configure({
            device,
            format: navigator.gpu.getPreferredCanvasFormat(),
            alphaMode: "premultiplied",
            usage: GPUTextureUsage.COPY_DST |
                GPUTextureUsage.RENDER_ATTACHMENT |
                GPUTextureUsage.STORAGE_BINDING,
        })
        return context;
    }
}
