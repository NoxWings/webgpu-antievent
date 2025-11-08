import { quat } from "wgpu-matrix";

import {
    GltfLoader,
    ObjLoader,
    Entity,
    MeshComponent,
    CameraComponent,
    WebGPU,
    MaterialComponent,
} from "../../common/engine";

import {
    ImGuiPass,
    PostComputePass,
    SimpleRenderPass,
} from "./render";

import {
    SceneWindowUI
} from "./UI";

class Engine {
    /**
     * @param {{
     *  device: GPUDevice,
     *  canvas: HTMLCanvasElement,
     *  context: GPUCanvasContext
     * }} desc
     */
    constructor({ device, context }) {
        this.device = device;
        this.context = context;

        // Render Passes
        this.imguiPass = new ImGuiPass({ device, context });
        this.renderer = new SimpleRenderPass({ device, context });
        this.postEffects = new PostComputePass({ device, context, renderer: this.renderer });

        // UI windows
        this.sceneWindowUI = new SceneWindowUI({ pass: this.postEffects });

        // Resize
        const onCanvasResize = new ResizeObserver(() => {
            this.context.canvas.width = this.context.canvas.clientWidth * window.devicePixelRatio;
            this.context.canvas.height = this.context.canvas.clientHeight * window.devicePixelRatio;
        });
        onCanvasResize.observe(this.context.canvas);
    }

    async initialize() {
        await this.imguiPass.initialize();
    }

    /**
     * @param {Entity} scene
     */
    render(scene) {
        const drawData = this.processScene(scene);

        this.imguiPass.begin();
        this.sceneWindowUI.begin();

        const contentSize = this.sceneWindowUI.getContentSize();
        const size = {
            width: contentSize.width * window.devicePixelRatio,
            height: contentSize.height * window.devicePixelRatio,
        };

        this.renderer.renderFrame({ size }, drawData);
        this.postEffects.renderFrame({ size });

        this.sceneWindowUI.end();
        this.imguiPass.end();
    }

    /**
     * @param {Entity} scene
     * @returns {{
     *  camera: Entity,
     *  objects: Entity[],
     * }}
     */
    processScene(scene) {
        let camera = undefined;
        const objects = [];

        scene.traverse(entity => {
            if (!camera && entity.getComponent(CameraComponent)) { camera = entity; }
            if (entity.getComponent(MeshComponent)) { objects.push(entity); }
        });

        if (!camera) {
            throw new Error("No camera on the scene to render");
        }

        return { camera, objects };
    }
}

async function main(sceneName) {
    const canvas = document.body.querySelector(`section[data-state="${sceneName}"] canvas`);
    const device = await WebGPU.createDevice();
    const context = WebGPU.createContext(device, canvas);

    const engine = new Engine({ device, context });
    await engine.initialize();
    const gltfLoader = new GltfLoader({ device });

    // ---------

    const scene = new Entity();

    const meshData = await ObjLoader.loadFromURI("./media/models/statue.obj");
    //const gltfData = await gltfLoader.loadFromURI("./media/models/DamagedHelmet.glb");

    //gltfData.localTransform.position = [1.0, 1.0, 0.0];
    //gltfData.localTransform.scale = [0.5, 0.5, 0.5];
    //scene.addChild(gltfData);

    const meshEntity = new Entity();
    meshEntity.localTransform.position = [0, 0, 0];
    meshEntity.addComponent(new MeshComponent(engine.device, {
        indices: meshData.computeIndexData(),
        vertices: meshData.computeVertexData(["position", "normal", "tangent", "texCoord"]),
    }));
    meshEntity.addComponent(new MaterialComponent(engine.device));
    scene.addChild(meshEntity);

    const cameraPivot = new Entity();
    quat.rotateY(quat.identity(), Math.PI, cameraPivot.localTransform.rotation);
    scene.addChild(cameraPivot);

    const cameraEntity = new Entity();
    cameraEntity.localTransform.position = [0, 0.85, 1.8];
    cameraEntity.addComponent(new CameraComponent({
        vFov: 60,
        aspect: context.canvas.width / context.canvas.height,
        zNear: 0.1,
        zFar: 100,
    }));
    cameraPivot.addChild(cameraEntity);

    let prevTime = 0;
    const render = (time = 0) => {
        // Compute delta time
        const deltaTime = (time - prevTime) / 1000;
        prevTime = time;

        // Rotate camera around
        const camRotation = cameraPivot.localTransform.rotation;
        quat.rotateY(camRotation, deltaTime * 0.5, camRotation);

        // Update transforms
        scene.update();

        // Render the frame
        engine.render(scene);
    };

    const loop = (...args) => {
        if (document.body.classList.contains(sceneName)) {
            render(...args);
        }
        requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
}

main("demo");
