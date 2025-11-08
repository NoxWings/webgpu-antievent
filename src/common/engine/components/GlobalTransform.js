import { vec3, vec4, mat4 } from "wgpu-matrix";
import { Component } from "./Component";

export class GlobalTransformComponent extends Component {
    constructor() {
        super();

        this._transform = mat4.identity();
    }

    get position() {
        return vec3.getTranslation(this._transform);
    }

    get transform() {
        return this._transform;
    }

    mul(parentGlobalTransform, localTransform) {
        return mat4.mul(
            parentGlobalTransform,
            localTransform,
            this._transform
        );
    }

    calculateInverse() {
        return mat4.inverse(this._transform);
    }
}
