import {
    WebIO,
    Scene as GltfScene,
    Node as GltfNode,
    Primitive as GltfPrimitive,
    Material as GltfMaterial,
    Texture as GltfTexture,
    Accessor,
} from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { defaultTransforms } from "./transforms";

import {
    Entity,
    MaterialComponent,
    MeshComponent,
} from "../components";

export class GltfLoader {
    /**
     * @param {{
     *  device: GPUDevice
     * }} options
     */
    constructor({ device }) {
        this.device = device;
        this.io = new WebIO().registerExtensions(ALL_EXTENSIONS);
    }

    async loadFromURI(fileUri) {
        const document = await this.io.read(fileUri);

        await document.transform(...defaultTransforms());

        return this.processHierarchy(document.getRoot().getDefaultScene());
    }

    /**
     * @param {GltfScene|GltfNode} node
     * @returns {Entity}
     */
    async processHierarchy(node) {
        const entity = await this.processNode(node);

        for (const childNode of node.listChildren()) {
            const childEntity = await this.processHierarchy(childNode);
            entity.addChild(childEntity);
        }
        return entity;
    }

    /**
     * @param {GltfScene|GltfNode} node
     * @returns {Entity}
     */
    async processNode(node) {
        const entity = new Entity();
        entity.name = node.getName() || "Entity";

        if (node instanceof GltfNode) {
            // Setup local transform
            entity.localTransform.position = node.getTranslation();
            entity.localTransform.rotation = node.getRotation();
            entity.localTransform.scale = node.getScale();

            await this.processMesh(node, entity);
        }

        return entity;
    }

    /** Modifies the entity to add neccessary meshes
     * @param {GltfNode} node
     * @param {Entity} entity
     */
    async processMesh(node, entity) {
        const mesh = node.getMesh();
        if (!mesh)
            return;

        for (const primitive of mesh.listPrimitives()) {
            const meshEntity = new Entity(mesh.getName());
            const meshComponent = this.processPrimitive(primitive);
            meshEntity.addComponent(meshComponent);

            const materialComponent = await this.processMaterial(primitive.getMaterial());
            meshEntity.addComponent(materialComponent);

            entity.addChild(meshEntity);
        }
    }

    /**
     * @param {GltfPrimitive} primitive
     */
    processPrimitive(primitive) {
        const gltfIndices = primitive.getIndices();
        const indices = gltfIndices.getArray();

        const gltfPosition = primitive.getAttribute('POSITION');
        const gltfNormal = primitive.getAttribute('NORMAL');
        const gltfTangent = primitive.getAttribute('TANGENT');
        const gltfTexCoord0 = primitive.getAttribute('TEXCOORD_0');

        // Now interleave attributes as expected by the engine

        // Compute attribute offsets
        // offset and stride are in elements, not bytes
        let offset = 0;

        const positionOffset = offset;
        offset += gltfPosition.getElementSize();

        const normalOffset = offset;
        offset += gltfNormal.getElementSize();

        const tangentOffset = offset;
        offset += gltfTangent.getElementSize();

        const texcoordOffset = offset;
        offset += gltfTexCoord0.getElementSize();

        const stride = offset;

        const vertexCount = gltfPosition.getCount();
        const vertices = new Float32Array(vertexCount * stride);
        for (let i = 0; i < vertexCount; i++) {
            const baseOffset = i * stride;

            const pos = at(gltfPosition, i);
            const normal = at(gltfNormal, i);
            const tangent = at(gltfTangent, i);
            const texCoord0 = at(gltfTexCoord0, i);

            vertices.set(pos, baseOffset + positionOffset);
            vertices.set(normal, baseOffset + normalOffset);
            vertices.set(tangent, baseOffset + tangentOffset);
            vertices.set(texCoord0, baseOffset + texcoordOffset);
        }

        return new MeshComponent(this.device, { indices, vertices });
    }

    /**
     * @param {GltfMaterial} material
     */
    async processMaterial(material) {
        const color = material.getBaseColorFactor();
        const emissive = material.getEmissiveFactor();
        const metallic = material.getMetallicFactor();
        const roughness = material.getRoughnessFactor();

        const colorTexture = await this.decodeImage(material.getBaseColorTexture());
        const normalTexture = await this.decodeImage(material.getNormalTexture());
        const emissiveTexture = await this.decodeImage(material.getEmissiveTexture());
        const metallicRoughnessTexture = await this.decodeImage(material.getMetallicRoughnessTexture());

        return new MaterialComponent(this.device, {
            color,
            emissive,
            metallic,
            roughness,
            colorTexture,
            normalTexture,
            emissiveTexture,
            metallicRoughnessTexture,
        });
    }

    /**
     * @param {GltfTexture | null} texture
     */
    async decodeImage(texture) {
        if (texture) {
            const blob = new Blob([texture.getImage()], { type: texture.getMimeType() });
            return await createImageBitmap(blob);
        }
    }
}

/** Gets a view into an accessor elements at index
 * @param {Accessor} accesor
 * @param {number} index
 * @returns
 */
function at(accesor, index) {
    const begin = index * accesor.getElementSize();
    const end = begin + accesor.getElementSize();
    return accesor.getArray().subarray(begin, end);
}
