import { GPUTextureSampleType, GPUTextureViewDimension } from 'three/src/renderers/webgpu/utils/WebGPUConstants.js';
import shaderCode from './post.wgsl';

import { SimpleRenderPass } from "./SimpleRenderPass";

export class PostComputePass {
    /**
     * @param {{
     *  device: GPUDevice,
     *  context: GPUCanvasContext,
     *  renderer: SimpleRenderPass,
     * }} desc
     */
    constructor({ device, context, renderer }) {
        this.device = device;
        this.context = context;
        this.previousPass = renderer;
        this.renderSize = { width: 1, height: 1 };

        this._createPipeline();

        this._createSamplers();
        this._createTextures();
        this._createBindGroups();
    }

    _createPipeline() {
        // this._bindlayout = this.device.createBindGroupLayout({
        //     label: "manual bindgroup layout",
        //     entries: [
        //         {
        //             binding: 0,
        //             visibility: GPUShaderStage.COMPUTE,
        //             texture: {
        //                 sampleType: GPUTextureSampleType.Float,
        //                 multisampled: false,
        //                 viewDimension: GPUTextureViewDimension.TwoD,
        //             }
        //         },
        //         {
        //             binding: 1,
        //             visibility: GPUShaderStage.COMPUTE,
        //             storageTexture: {
        //                 format: "bgra8unorm",
        //                 access: 'write-only',
        //                 viewDimension: GPUTextureViewDimension.TwoD,
        //             }
        //         },
        //         {
        //             binding: 2,
        //             visibility: GPUShaderStage.COMPUTE,
        //             sampler: {
        //                 type: 'filtering'
        //             }
        //         }
        //     ]
        // });
        // this._pipelineLayout = this.device.createPipelineLayout({
        //     bindGroupLayouts: [this._bindlayout]
        // });
        // Pipeline
        const shaderModule = this.device.createShaderModule({ code: shaderCode });
        this.computePipeline = this.device.createComputePipeline({
            label: "ComputePipeline",
            layout: "auto",
            // layout: this._pipelineLayout,
            compute: {
                module: shaderModule,
                entryPoint: "compute_main",
            }
        });
    }

    _createSamplers() {
        this.linearSampler = this.device.createSampler({
            label: "LinearSampler",
            addressModeU: 'clamp-to-edge',
            addressModeV: 'clamp-to-edge',
            minFilter: 'linear',
            magFilter: 'linear',
        });
    }

    _createTextures() {
        this.outputTexture = this.device.createTexture({
            label: "FinalTexture",
            format: this.context.getConfiguration().format, // Same format as swapchain
            size: this.renderSize,
            dimension: '2d',
            usage: GPUTextureUsage.COPY_SRC | GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
        });
        this.outputTextureView = this.outputTexture.createView();
    }

    _createBindGroups() {
        this.globalBindGroup = this.device.createBindGroup({
            layout: this.computePipeline.getBindGroupLayout(0),
            // layout: this._bindlayout,
            entries: [
                { binding: 0, resource: this.previousPass.colorTextureView },
                { binding: 1, resource: this.outputTextureView },
                { binding: 2, resource: this.linearSampler }
            ]
        });
    }

    _onResize(size) {
        if (this.renderSize.width == size.width &&
            this.renderSize.height == size.height)
            return;

        this.renderSize = size;

        this._createTextures();
        this._createBindGroups();
    }

    /**
     * @param {{
     *  size: { width: number, height: number },
     * }} data
     */
    renderFrame({ size }) {
        this._onResize(size);

        const commandList = this.device.createCommandEncoder();
        const passEncoder = commandList.beginComputePass();

        passEncoder.setBindGroup(0, this.globalBindGroup);
        passEncoder.setPipeline(this.computePipeline);

        const workgroupSizeX = 8;
        const workgroupSizeY = 8;
        const workgroupCountX = Math.ceil(this.renderSize.width / workgroupSizeX);
        const workgroupCountY = Math.ceil(this.renderSize.height / workgroupSizeY);

        passEncoder.dispatchWorkgroups(workgroupCountX, workgroupCountY)

        passEncoder.end();

        // Blit texture to swapchain
        // commandList.copyTextureToTexture(
        //     { texture: this.outputTexture },
        //     { texture: this.context.getCurrentTexture() },
        //     {
        //         width: this.context.canvas.width,
        //         height: this.context.canvas.height,
        //     });

        this.device.queue.submit([commandList.finish()]);
    }
}
