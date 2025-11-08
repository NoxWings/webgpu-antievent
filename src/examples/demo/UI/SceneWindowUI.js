import { ImGui, ImVec2, ImTextureRef, Mod } from "@mori2003/jsimgui";

export class SceneWindowUI {
    constructor({ pass }) {
        this._enabled = [true]; // As an array for jsimgui indirection
        this.pass = pass;
        this._contentRegion; // We can't use ImVec2 until ImGUI wasm is loaded
    }

    get enabled() { return this._enabled[0]; }
    set enabled(v) { this.enabled[0] = v; }

    /**
     * @returns {{
     *  width: number,
     *  height: number,
     * }}
     */
    getContentSize() {
        return {
            width: this._contentRegion?.x || 1,
            height: this._contentRegion?.y || 1,
        };
    }

    begin() {
        this._enabledFrame = this.enabled;
        if (!this._enabledFrame)
            return;

        const width = document.body.clientWidth;
        const height = Math.max(document.body.clientHeight, window.innerHeight);

        ImGui.SetNextWindowPos(new ImVec2(0, 0), ImGui.Cond.FirstUseEver);
        ImGui.SetNextWindowSize(new ImVec2(width, height));

        ImGui.PushStyleVarX(ImGui.StyleVar.WindowPadding, 0.0);
        ImGui.PushStyleVarY(ImGui.StyleVar.WindowPadding, 0.0);
        ImGui.Begin("Scene", this._enabled, ImGui.WindowFlags.NoTitleBar);
        ImGui.PopStyleVar(2);

        this._contentRegion = ImGui.GetContentRegionAvail();
    }

    end() {
        if (!this._enabledFrame)
            return;

        // Setup updated texture on ImGui
        if (this.texture != this.pass.outputTexture) {
            console.log("Replacing scene texture");
            this.texture = this.pass.outputTexture;
            //this.textureView = this.texture.createView();
            this.textureView = this.pass.outputTextureView;

            if (this.textureId !== undefined) {
                Mod.export.WebGPU.mgrTexture.release(this.textureId);
                Mod.export.WebGPU.mgrTextureView.release(this.textureViewId);
            }

            this.textureId = Mod.export.WebGPU.mgrTexture.create(this.texture);
            this.textureViewId = Mod.export.WebGPU.mgrTextureView.create(this.textureView);
            this.textureRef = new ImTextureRef(this.textureViewId);
        }

        ImGui.Image(this.textureRef, this._contentRegion);

        ImGui.End();
    }
}
