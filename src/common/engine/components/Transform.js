import { vec3, quat, mat4 } from "wgpu-matrix";
import { Component } from "./Component";

export class TransformComponent extends Component {
    constructor() {
        super();

        this._position = vec3.create();
        this._rotation = quat.identity();
        this._scale = vec3.create();
        this._scale.set([1, 1, 1]);

        this._dirty = true;
        this._transform = mat4.identity();
    }

    // Setting dirty = true on getters because we could use any of the TypedArray functions to modify internals
    // Better safe than sorry

    get position() { this._dirty = true; return this._position; }
    set position(v) { this._dirty = true; this._position.set(v); }

    get rotation() { this._dirty = true; return this._rotation; }
    set rotation(v) { this._dirty = true; this._rotation.set(v); }

    get scale() { this._dirty = true; return this._scale; }
    set scale(v) { this._dirty = true; this._scale.set(v); }

    get transform() {
        if (this._dirty) {
            this._dirty = false;
            this._updateTransform();
        }
        return this._transform;
    }

    _updateTransform() {
        const t = mat4.translation(this._position);
        const r = mat4.fromQuat(this._rotation);
        const s = mat4.scaling(this._scale);
        mat4.mul(t, r, this._transform);
        mat4.mul(s, this._transform, this._transform);
    }
}
