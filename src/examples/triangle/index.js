import shaderCodeString from './shader.wgsl';

/**
 * @param {HTMLCanvasElement} canvas
 */
export async function triangle(sceneName) {
    /** @type {HTMLCanvasElement} */
    const canvas = document.body.querySelector(`section[data-state="${sceneName}"] canvas`);

    // Initialization
    const adapter = await navigator.gpu?.requestAdapter();
    const device = await adapter?.requestDevice();

    /** @type {GPUCanvasContext} */
    const context = canvas.getContext('webgpu');
    const canvasFmt = navigator.gpu.getPreferredCanvasFormat();
    context.configure({
        device,
        format: canvasFmt,
        alphaMode: "premultiplied",
    });

    // Buffer
    const vertexData = new Float32Array([
        0.0, 0.7, 0, 1,   // Position1 (x, y, z, w)
        1, 0, 0, 1,   // Color1    (r, g, b, a)
        -0.7, -0.7, 0, 1,   // Position2
        0, 1, 0, 1,   // Color2
        0.7, -0.7, 0, 1,   // Position3
        0, 0, 1, 1,   // Color3
    ]);
    const vertexBuffer = device.createBuffer({
        size: vertexData.byteLength,
        usage: GPUBufferUsage.VERTEX |
            GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(
        vertexBuffer, 0,  // Buffer destination + offset
        vertexData, 0,  // Data source + offset
        vertexData.length // Size to copy
    );

    // Shader
    const shaderModule = device.createShaderModule({
        code: shaderCodeString,
    });

    // Pipeline
    const renderPipeline = device.createRenderPipeline({
        primitive: {
            topology: "triangle-list",
            cullMode: "back",
            frontFace: "ccw",
        },
        vertex: {
            module: shaderModule,
            entryPoint: "vertex_main",
            buffers: [
                { // Buffer slot 0 layout
                    arrayStride: 32,
                    stepMode: "vertex",
                    attributes: [
                        { // Position
                            shaderLocation: 0,
                            offset: 0,
                            format: "float32x4",
                        },
                        { // Color
                            shaderLocation: 1,
                            offset: 16,
                            format: "float32x4"
                        },
                    ]
                }
            ]
        },
        fragment: {
            module: shaderModule,
            entryPoint: "fragment_main",
            targets: [{ format: canvasFmt }]
        },
        layout: "auto",
    });

    const render = (time = 0) => {
        requestAnimationFrame(render);
        if (!document.body.classList.contains(sceneName))
            return;

        const commandEncoder = device.createCommandEncoder();

        const passEncoder = commandEncoder.beginRenderPass({
            colorAttachments: [{
                loadOp: "clear",
                clearValue: [0.0, 0.0, 0.0, 0.0],
                storeOp: "store",
                view: context.getCurrentTexture().createView(),
            }]
        });
        passEncoder.setPipeline(renderPipeline);
        passEncoder.setVertexBuffer(0, vertexBuffer);
        passEncoder.draw(3);
        passEncoder.end();

        device.queue.submit([commandEncoder.finish()]);
    };

    render();
}
