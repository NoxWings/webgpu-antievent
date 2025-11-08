import { Component } from "./Component";
import { TransformComponent } from "./Transform";
import { GlobalTransformComponent } from "./GlobalTransform";

export class Entity {
    constructor(name) {
        this.name = name ?? "Entity";

        /** @type {Entity} */
        this._parent = undefined;
        /** @type {Entity[]} */
        this._children = [];

        this._components = {};
        this.addComponent(new TransformComponent());
        this.addComponent(new GlobalTransformComponent());
    }

    /**
     * @returns {TransformComponent}
     */
    get localTransform() { return this.getComponent(TransformComponent); }

    /**
     * @returns {GlobalTransformComponent}
     */
    get globalTransform() { return this.getComponent(GlobalTransformComponent); }

    addComponent(component) {
        if (!(component.ComponentName in this._components)) {
            this._components[component.ComponentName] = component;
        }
    }

    removeComponent(component) {
        if (component.ComponentName in this._components) {
            delete this._components[component.ComponentName];
        }
    }

    /**
     * @param {Component} ComponentType
     * @returns {ComponentType}
     */
    getComponent(ComponentType) {
        return this._components[ComponentType.ComponentName];
    }

    /**
     * @param {Entity} childEntity
     */
    addChild(childEntity) {
        if (!childEntity) { throw new Error("Adding undefined child"); return; }
        if (childEntity._parent == this) { throw new Error("Already parented"); return;}

        childEntity.removeFromParent();
        childEntity._parent = this;
        this._children.push(childEntity);
    }

    /**
     * @param {Entity} childEntity
     */
    removeChild(childEntity) {
        if (!childEntity) { throw new Error("removing undefined child"); return; }
        if (childEntity._parent !== this) { throw new Error("removing child from another parent"); return; }

        childEntity._parent = undefined;
        const index = this._children.findIndex(c => c === childEntity);
        if (index < 0) { throw new Error("removing child not found on list"); return; }

        this._children.splice(index, 1);
    }

    removeFromParent() {
        if (this._parent) {
            this._parent.removeChild(this);
        }
    }

    /**
     * @param {Entity} parent
     */
    update(parent) {
        if (parent) {
            this.globalTransform.mul(
                parent.globalTransform.transform,
                this.localTransform.transform
            );
        } else {
            this.globalTransform.transform.set(
                this.localTransform.transform
            );
        }
        // Forward update
        for (const child of this._children) {
            child.update(this);
        }
    }

    /**
     * @callback EntityVisitor
     * @param {Entity} e
     */
    /**
     * @param {EntityVisitor} f
     */
    traverse(f) {
        f(this);
        for (const child of this._children) {
            child.traverse(f);
        }
    }
}
