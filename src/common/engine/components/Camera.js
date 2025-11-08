import { mat4 } from "wgpu-matrix";
import { Component } from "./Component";

const deg2rad = (2.0 * Math.PI)/360.0;

export class CameraComponent extends Component {
    constructor(data) {
        super();

        this._projection = mat4.create();
        this.updateProjection(data);
    }

    updateProjection({ vFov, aspect, zNear, zFar } = {}) {
        this.vFov = vFov ?? this.vFov;
        this.aspect = aspect ?? this.aspect;
        this.zNear = zNear ?? this.zNear;
        this.zFar = zFar ?? this.zFar;

        mat4.perspective(this.vFov * deg2rad, this.aspect, this.zNear, this.zFar, this._projection);
    }

    get projection() { return this._projection; }
}
