import { ImGui, ImVec2, ImGuiImplWeb } from "@mori2003/jsimgui";

export class ImGuiPass {
    /**
     * @param {{
     *  device: GPUDevice,
     *  context: GPUCanvasContext,
     * }} desc
     */
    constructor({ device, context }) {
        this.device = device;
        this.context = context;

        this.waitInit = ImGuiImplWeb.InitWebGPU(this.context.canvas, this.device)
            .then(() => {
                const io = ImGui.GetIO();
                io.ConfigFlags |= ImGui.ConfigFlags.DockingEnable;
            });

        this.showDemo = [true];
    }

    async initialize() {
        await this.waitInit;
    }

    begin() {
        ImGuiImplWeb.BeginRenderWebGPU();

        this._mainDock();
        //ImGui.ShowDemoWindow(this.showDemo);
    }

    _mainDock() {
        const windowFlags = ImGui.WindowFlags.MenuBar |
            ImGui.WindowFlags.NoDocking |
            ImGui.WindowFlags.NoTitleBar |
            ImGui.WindowFlags.NoCollapse |
            ImGui.WindowFlags.NoResize |
            ImGui.WindowFlags.NoMove |
            ImGui.WindowFlags.NoBringToFrontOnFocus |
            ImGui.WindowFlags.NoNavFocus;

        ImGui.SetNextWindowPos(new ImVec2(0, 0));

        const width = this.context.canvas.width / window.devicePixelRatio;
        const height = this.context.canvas.height / window.devicePixelRatio;
        ImGui.SetNextWindowSize(new ImVec2(width, height));

        ImGui.PushStyleVar(ImGui.StyleVar.WindowRounding, 0.0);
        ImGui.PushStyleVar(ImGui.StyleVar.WindowBorderSize, 0.0);
        // Error pushing ImVec2 (workaround pushing each component individually)
        // ImGui.PushStyleVar(ImGui.StyleVar.WindowPadding, new ImVec2(0.0, 0.0));
        ImGui.PushStyleVarX(ImGui.StyleVar.WindowPadding, 0.0);
        ImGui.PushStyleVarY(ImGui.StyleVar.WindowPadding, 0.0);
        ImGui.Begin("DockSpace", [true], windowFlags);
        ImGui.PopStyleVar(2);
        ImGui.PopStyleVar(2);

        const dockSpaceId = ImGui.GetIDInt(0);
        const dockFlags = ImGui.DockNodeFlags.None;
        ImGui.DockSpace(dockSpaceId, new ImVec2(0.0, 0.0), dockFlags);

        ImGui.End();
    }

    end() {
        const commandList = this.device.createCommandEncoder();
        const passEncoder = commandList.beginRenderPass({
            colorAttachments: [{
                clearValue: [0.0, 0.0, 0.0, 0.0],
                loadOp: "clear",
                storeOp: "store",
                view: this.context.getCurrentTexture().createView(),
            }]
        });
        ImGuiImplWeb.EndRenderWebGPU(passEncoder);
        passEncoder.end();
        this.device.queue.submit([commandList.finish()]);
    }
}
