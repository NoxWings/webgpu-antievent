import { Component } from "./Component";
import { MemoryLayout, MemoryStruct } from "../core";

export class MaterialComponent extends Component {
    /**
     * @param {GPUDevice} device
     * @param {{
     *  color: import("@gltf-transform/core").vec4,
     *  colorTexture: ImageBitmap,
     * }} param1
     */
    constructor(device, {
            color,
            emissive,
            metallic,
            roughness,
            colorTexture,
            normalTexture,
            emissiveTexture,
            metallicRoughnessTexture,
        } = {}) {
        super();

        this.device = device;

        this.materialData = new MemoryStruct(MemoryLayout.Uniform({
            color: 'vec4f',
            emissive: 'vec4f',
            metallic: 'f32',
            roughness: 'f32',
        }));
        this.materialData.color = color ?? [1.0, 1.0, 1.0, 1.0];
        this.materialData.emissive = emissive ?? [1.0, 1.0, 1.0, 1.0];
        this.materialData.metallic = metallic ?? 1.0;
        this.materialData.roughness = roughness ?? 1.0;
        this.materialBuffer = device.createBuffer({
            label: "MaterialBuffer",
            size: this.materialData._layout.byteSize,
            usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.UNIFORM,
        });
        device.queue.writeBuffer(this.materialBuffer, 0, this.materialData._memory);

        this.colorTexture = this._setupTexture({
            label: "AlbedoTexture",
            textureBitmap: colorTexture,
            defaultPixel: new Uint8Array([255, 255, 255, 255]),
            isRgb: true,
        });
        this.colorTextureView = this.colorTexture.createView();

        this.normalTexture = this._setupTexture({
            label: "NormalTexture",
            textureBitmap: normalTexture,
            defaultPixel: new Uint8Array([127, 127, 255, 255]),
            isRgb: false,
        });
        this.normalTextureView = this.normalTexture.createView();

        this.emissiveTexture = this._setupTexture({
            label: "EmissiveTexture",
            textureBitmap: emissiveTexture,
            defaultPixel: new Uint8Array([0, 0, 0, 0]),
            isRgb: true,
        });
        this.emissiveTextureView = this.emissiveTexture.createView();

        const defaultRoughness = 255;
        const defaultMetallic = 0;
        this.metallicRoughnessTexture = this._setupTexture({
            label: "MetallicRoughnessTexture",
            textureBitmap: metallicRoughnessTexture,
            defaultPixel: new Uint8Array([0, defaultRoughness, defaultMetallic, 0]),
            isRgb: true,
        });
        this.metallicRoughnessTextureView = this.metallicRoughnessTexture.createView();

        this.bindGroup = device.createBindGroup({
            label: "MaterialBindGroup",
            layout: MaterialComponent.getMaterialBindGroupLayout(device),
            entries: [{
                binding: 0,
                resource: this.materialBuffer,
            }, {
                binding: 1,
                resource: this.colorTextureView,
            }, {
                binding: 2,
                resource: this.normalTextureView,
            }, {
                binding: 3,
                resource: this.emissiveTextureView,
            }, {
                binding: 4,
                resource: this.metallicRoughnessTextureView,
            }]
        });
    }

    /**
     * @param {{
     *  label: string,              // name of the texture
     *  textureBitmap: ImageBitmap, // image to load
     *  defaultPixel: Uint8Array,   // data for single default pixel in case no bitmap is present
     *  isRgb: boolean,     // wether to load this image as srgb or non-srgb
     * }} param0
     */
    _setupTexture({ label, textureBitmap, defaultPixel, isRgb }) {
        let size = { width: 1, height: 1 };
        if (textureBitmap) {
            size.width = textureBitmap.width;
            size.height = textureBitmap.height;
        }
        const format = isRgb ? "rgba8unorm-srgb" : "rgba8unorm";
        const texture = this.device.createTexture({
            label,
            format,
            size,
            dimension: "2d",
            usage: GPUTextureUsage.COPY_DST |
                GPUTextureUsage.TEXTURE_BINDING |
                GPUTextureUsage.RENDER_ATTACHMENT, // attachment is needed to copyExternalImageToTexture
        });
        if (textureBitmap) {
            this.device.queue.copyExternalImageToTexture(
                { source: textureBitmap },
                { texture: texture },
                size
            );
        } else {
            this.device.queue.writeTexture(
                { texture },
                defaultPixel,
                { bytesPerRow: size.width * 4 },
                size
            );
        }
        return texture;
    }

    /**
     *
     * @param {GPUDevice} device
     * @returns {GPUBindGroupLayout}
     */
    static getMaterialBindGroupLayout(device) {
        if (!MaterialComponent.bindGroupLayout) {
            MaterialComponent.bindGroupLayout = device.createBindGroupLayout({
                label: "MaterialBindGroupLayout",
                entries: [{
                    // Material data
                    binding: 0,
                    visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
                    buffer: { type: "uniform" }
                }, {
                    // Color texture
                    binding: 1,
                    visibility: GPUShaderStage.FRAGMENT,
                    texture: {
                        sampleType: "float",
                        viewDimension: "2d",
                    }
                }, {
                    // Normal texture
                    binding: 2,
                    visibility: GPUShaderStage.FRAGMENT,
                    texture: {
                        sampleType: "float",
                        viewDimension: "2d",
                    }
                }, {
                    // Emissive texture
                    binding: 3,
                    visibility: GPUShaderStage.FRAGMENT,
                    texture: {
                        sampleType: "float",
                        viewDimension: "2d",
                    }
                }, {
                    // MetallicRoughness texture
                    binding: 4,
                    visibility: GPUShaderStage.FRAGMENT,
                    texture: {
                        sampleType: "float",
                        viewDimension: "2d",
                    }
                }]
            });
        }

        return MaterialComponent.bindGroupLayout;
    }
}
