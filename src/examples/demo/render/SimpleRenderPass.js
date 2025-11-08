import shaderCode from './simple.wgsl';
import {
    MemoryLayout,
    MemoryStruct,
    Entity,
    CameraComponent,
    MeshComponent,
    MaterialComponent,
} from "../../../common/engine";

export class SimpleRenderPass {
    /**
     * @param {{
     *  device: GPUDevice,
     *  context: GPUCanvasContext
     * }} desc
     */
    constructor({ device, context }) {
        this.device = device;
        this.context = context;
        this.renderSize = { width: 1, height: 1 };

        this._createPipeline();

        this._createSamplers();
        this._createBuffers();
        this._createTextures();
        this._createBindGroups();
    }

    _createPipeline() {
        // ***************
        // Pipeline layout
        // ***************
        // BG0 Globals
        this.globalBindGroupLayout = this.device.createBindGroupLayout({
            label: "GlobalBindGrouLayout",
            entries: [{
                // Camera
                binding: 0,
                visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
                buffer: { type: "uniform" },
            }, {
                // Linear
                binding: 1,
                visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
                sampler: { type: 'filtering' }
            }]
        });
        // BG1 Materials
        this.materialBindGroupLayout = MaterialComponent.getMaterialBindGroupLayout(this.device);
        // BG2 Draws
        this.drawBindGroupLayout = this.device.createBindGroupLayout({
            label: "DrawBindGroupLayout",
            entries: [{
                // Draw Data (model matrix etc) dynamic
                binding: 0,
                visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
                buffer: {
                    type: "uniform",
                    hasDynamicOffset: true,
                }
            }]
        });

        this.pipelineLayout = this.device.createPipelineLayout({
            label: "PipelineLayout",
            bindGroupLayouts: [
                this.globalBindGroupLayout,    // group 0
                this.materialBindGroupLayout,  // group 1
                this.drawBindGroupLayout,      // group 2
            ]
        });

        // ***************
        // Pipeline
        // ***************
        const shaderModule = this.device.createShaderModule({ code: shaderCode });
        this.renderPipeline = this.device.createRenderPipeline({
            label: "SimpleRenderPipeline",
            primitive: {
                topology: "triangle-list",
                frontFace: "ccw",
                cullMode: "back",
            },
            vertex: {
                module: shaderModule,
                entryPoint: "vertex_main",
                buffers: [MeshComponent.getVertexBufferLayout()]
            },
            fragment: {
                module: shaderModule,
                entryPoint: "fragment_main",
                targets: [
                    {
                        format: "rgba16float",
                        blend: {
                            color: {
                                srcFactor: 'src-alpha',
                                dstFactor: 'one-minus-src-alpha',
                                operation: 'add',
                            },
                            alpha: {
                                srcFactor: 'one',
                                dstFactor: 'one-minus-src-alpha',
                                operation: 'add',
                            },
                        },
                        writeMask: GPUColorWrite.ALL,
                    },
                ]
            },
            depthStencil: {
                depthWriteEnabled: true,
                depthCompare: "less",
                format: "depth32float",
            },
            layout: this.pipelineLayout,
        });
    }

    _createSamplers() {
        this.linearSampler = this.device.createSampler({
            label: "linearSampler",
            addressModeU: 'repeat',
            addressModeV: 'repeat',
            addressModeW: 'repeat',
            magFilter: 'linear',
            minFilter: 'linear',
        });
    }

    _createTextures() {
        this.colorTexture = this.device.createTexture({
            format: "rgba16float",
            size: this.renderSize,
            usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC | GPUTextureUsage.TEXTURE_BINDING
        });
        this.colorTextureView = this.colorTexture.createView();

        this.depthTexture = this.device.createTexture({
            format: "depth32float",
            size: this.renderSize,
            usage: GPUTextureUsage.RENDER_ATTACHMENT
        });
        this.depthTextureView = this.depthTexture.createView();
    }

    _createBuffers() {
        // Group 0, binding 0
        this.cameraBufferData = new MemoryStruct(MemoryLayout.Uniform({
            view: 'mat4x4f',
            projection: 'mat4x4f',
            position: 'vec4f',
        }));
        this.cameraBuffer = this.device.createBuffer({
            label: "CameraBuffer",
            size: this.cameraBufferData._layout.byteSize,
            usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
        });

        // Group 2, binding 0
        this.drawBufferElementLayout = MemoryLayout.Uniform({
            modelMatrix: 'mat4x4f',
        });
        this.drawBufferData = new MemoryStruct(
            MemoryLayout.DynamicUniform(this.drawBufferElementLayout, 100)
        );
        this.drawBuffer = this.device.createBuffer({
            label: "DrawBuffer",
            size: this.drawBufferData._layout.byteSize,
            usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
        });
    }

    _createBindGroups() {
        // BG0 Globals
        this.globalBindGroup = this.device.createBindGroup({
            label: "Pass Global",
            layout: this.globalBindGroupLayout,
            entries: [{
                binding: 0,
                resource: this.cameraBuffer,
            }, {
                binding: 1,
                resource: this.linearSampler,
            }]
        });

        // BG2 Draws
        this.drawBindGroup = this.device.createBindGroup({
            label: "DrawBindGroup",
            layout: this.drawBindGroupLayout,
            entries: [{
                binding: 0,
                resource: {
                    buffer: this.drawBuffer,
                    size: this.drawBufferElementLayout.byteSize,
                }
            }]
        });
    }

    _onResize(size) {
        if (this.renderSize.width === size.width &&
            this.renderSize.height === size.height)
            return;

        this.renderSize = size;

        // No need to recreate bindings as textures are not referenced there, only used as targets
        this._createTextures();
    }

    /**
     * @param {
     *  size: { width: number, height: number },
     * } renderOptions
     * @param {{
     *  camera: Entity,
     *  objects: Entity[]
     * }} sceneData
     */
    renderFrame({ size }, { camera, objects }) {
        this._onResize(size);

        // Update camera buffer
        this.cameraBufferData.view.set(camera.globalTransform.calculateInverse());
        const cameraComponent = camera.getComponent(CameraComponent);
        cameraComponent.updateProjection({ aspect: size.width / size.height });
        this.cameraBufferData.projection.set(cameraComponent.projection);
        this.cameraBufferData.position.set(camera.globalTransform.position);
        this.device.queue.writeBuffer(this.cameraBuffer, 0, this.cameraBufferData._memory);

        // Update model transform buffers
        objects.forEach((object, i) => {
            const globalTransform = object.globalTransform.transform;
            this.drawBufferData.dynamic[i].modelMatrix.set(globalTransform);
        });
        this.device.queue.writeBuffer(this.drawBuffer, 0, this.drawBufferData._memory);

        ///

        const commandList = this.device.createCommandEncoder();

        const passEncoder = commandList.beginRenderPass({
            colorAttachments: [{
                loadOp: "clear",
                storeOp: "store",
                clearValue: [0.0, 0.0, 0.0, 0.0],
                view: this.colorTextureView,
            }],
            depthStencilAttachment: {
                depthLoadOp: "clear",
                depthStoreOp: "store",
                depthClearValue: 1.0,
                view: this.depthTextureView,
            }
        });

        passEncoder.setBindGroup(0, this.globalBindGroup);
        passEncoder.setPipeline(this.renderPipeline);

        objects.forEach((object, i) => {
            const material = object.getComponent(MaterialComponent);
            passEncoder.setBindGroup(1, material.bindGroup);

            const drawDynamicOffset = this.drawBufferElementLayout.dynamicOffsetStride * i;
            passEncoder.setBindGroup(2, this.drawBindGroup, [drawDynamicOffset]);

            const mesh = object.getComponent(MeshComponent);

            passEncoder.setIndexBuffer(mesh.indexBuffer, mesh.indexFormat);
            passEncoder.setVertexBuffer(0, mesh.vertexBuffer);
            passEncoder.drawIndexed(mesh.indexData.length);
        });

        passEncoder.end();

        this.device.queue.submit([commandList.finish()]);
    }
}
