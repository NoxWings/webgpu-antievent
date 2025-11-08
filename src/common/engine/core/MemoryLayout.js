const MemoryType = {
    i32: { byteSize: 4, alignment: 4, view: Int32Array },
    u32: { byteSize: 4, alignment: 4, view: Uint32Array },
    f32: { byteSize: 4, alignment: 4, view: Float32Array },
    f16: { byteSize: 2, alignment: 2, view: Float16Array },
    vec2i: { byteSize: 8, alignment: 8, view: Int32Array },
    vec2u: { byteSize: 8, alignment: 8, view: Uint32Array },
    vec2f: { byteSize: 8, alignment: 8, view: Float32Array },
    vec2h: { byteSize: 4, alignment: 4, view: Float16Array },
    vec3i: { byteSize: 12, alignment: 16, view: Int32Array },
    vec3u: { byteSize: 12, alignment: 16, view: Uint32Array },
    vec3f: { byteSize: 12, alignment: 16, view: Float32Array },
    vec3h: { byteSize: 6, alignment: 8, view: Float16Array },
    vec4i: { byteSize: 16, alignment: 16, view: Int32Array },
    vec4u: { byteSize: 16, alignment: 16, view: Uint32Array },
    vec4f: { byteSize: 16, alignment: 16, view: Float32Array },
    vec4h: { byteSize: 8, alignment: 8, view: Float16Array },
    mat2x2f: { byteSize: 16, alignment: 8, view: Float32Array },
    mat2x2h: { byteSize: 8, alignment: 4, view: Float16Array },
    mat3x2f: { byteSize: 24, alignment: 8, view: Float32Array },
    mat3x2h: { byteSize: 12, alignment: 4, view: Float16Array },
    mat4x2f: { byteSize: 32, alignment: 8, view: Float32Array },
    mat4x2h: { byteSize: 16, alignment: 4, view: Float16Array },
    mat2x3f: { byteSize: 32, alignment: 16, view: Float32Array },
    mat2x3h: { byteSize: 16, alignment: 8, view: Float16Array },
    mat3x3f: { byteSize: 48, alignment: 16, view: Float32Array },
    mat3x3h: { byteSize: 24, alignment: 8, view: Float16Array },
    mat4x3f: { byteSize: 64, alignment: 16, view: Float32Array },
    mat4x3h: { byteSize: 32, alignment: 8, view: Float16Array },
    mat2x4f: { byteSize: 32, alignment: 16, view: Float32Array },
    mat2x4h: { byteSize: 16, alignment: 8, view: Float16Array },
    mat3x4f: { byteSize: 48, alignment: 16, view: Float32Array },
    mat3x4h: { byteSize: 24, alignment: 8, view: Float16Array },
    mat4x4f: { byteSize: 64, alignment: 16, view: Float32Array },
    mat4x4h: { byteSize: 32, alignment: 8, view: Float16Array },
}

function align(alignment, size) {
    return Math.ceil(size / alignment) * alignment;
}

function isObject(v) {
    return typeof v === 'object' && !Array.isArray(v) && v !== null;
}

function isString(v) {
    return typeof v === 'string' || v instanceof String;
}

export class MemoryLayout {
    constructor(options = {}, layoutObject) {
        this._options = Object.assign({ addressSpace: "uniform" }, options);
        this._options.isUniform = this._options.addressSpace === "uniform";

        this._internalByteSize = 0;  // starting size, will change
        this._alignment = this._options.isUniform ? 16 : 1; // starting alignment, will change as we add members
        this.members = [];

        if (layoutObject) {
            this.addObjectLayout(layoutObject);
        }
    }

    static DynamicUniform(layoutObject, count) {
        return new MemoryLayout({ addressSpace: "uniform", isDynamic: true })
            .addMember("dynamic", layoutObject, count);
    }
    static Uniform(layoutObject) { return new MemoryLayout({ addressSpace: "uniform" }, layoutObject); }
    static Storage(layoutObject) { return new MemoryLayout({ addressSpace: "storage" }, layoutObject); }

    /**
     * Alignment of the whole layout struct
     */
    get alignment() { return this._alignment; }
    /**
     * Byte size of the whole struct, aligned to internal alignment
     */
    get byteSize() { return align(this._alignment, this._internalByteSize); }

    get dynamicOffsetStride() { return align(256, this._internalByteSize); }

    /**
     * Create this layout in CPU memory with easy accessors.
     * Use this after having added all the members you need.
     *
     * @returns memory layout instance for easy access
     */
    createInstance() { return new MemoryStruct(this); }

    addObjectLayout(layout) {
        for (const [name, value] of Object.entries(layout)) {
            const definition = Array.isArray(value) ? value[0] : value;
            const count = Array.isArray(value) ? value[1] : 1;

            let member;
            if (definition instanceof MemoryLayout) {
                member = definition;
            } else if (isObject(definition)) {
                member = new MemoryLayout(this._options, definition);
            } else if (Array.isArray(definition)) {
                throw new Error(`Error processing: "${name}". Array of arrays is not allowed.`);
            } else if (isString(definition)) {
                member = MemoryType[definition];
            } else {
                throw new Error(`Error processing: "${name}". Only objects or strings are allowed as types.`);
            }

            if (!member) {
                throw new Error(`Error processing: "${name}". Memory type ${JSON.stringify(definition)} not found.`);
            }

            this.addMember(name, member, count);
        }
    }

    /**
     * General method to add a new member on the memory layout
     * @param {string} name name of the new member to add
     * @param {*} member member data layout info
     * @param {number} count >1 if this member is an array
     * @returns
     */
    addMember(name, member, count = 1) {
        this._updateAlignment(member.alignment);

        const byteSize = member.byteSize;

        let stride = byteSize;
        if (count > 1) {
            // Uniform space aligns arrays to 16 byte
            // and for dynamic uniforms case each slice needs to be 256 byte aligned
            const arrayAlignment = this._options.isUniform
                ? (this._options.isDynamic ? 256 : 16)
                : member.alignment;
            stride = align(arrayAlignment, byteSize);
        }

        this.members.push({
            name,
            byteSize,
            stride,
            count,
            localOffset: this._internalByteSize,
            view: member.view,          // View is specific to POD
            members: member.members,    // Members is specific to structs
        });

        this._internalByteSize += count * stride;
        return this;
    }

    /**
     * Alias to add another sub layout (see addMember)
     */
    addStruct(...args) { return this.addMember(...args); }

    // Scalars
    i32(name, count = 1) { return this.addMember(name, MemoryType.i32, count); }
    u32(name, count = 1) { return this.addMember(name, MemoryType.u32, count); }
    f32(name, count = 1) { return this.addMember(name, MemoryType.f32, count); }
    f16(name, count = 1) { return this.addMember(name, MemoryType.f16, count); }

    // Vectors
    vec2i(name, count = 1) { return this.addMember(name, MemoryType.vec2i, count); }
    vec2u(name, count = 1) { return this.addMember(name, MemoryType.vec2u, count); }
    vec2f(name, count = 1) { return this.addMember(name, MemoryType.vec2f, count); }
    vec2h(name, count = 1) { return this.addMember(name, MemoryType.vec2h, count); }
    vec3i(name, count = 1) { return this.addMember(name, MemoryType.vec3i, count); }
    vec3u(name, count = 1) { return this.addMember(name, MemoryType.vec3u, count); }
    vec3f(name, count = 1) { return this.addMember(name, MemoryType.vec3f, count); }
    vec3h(name, count = 1) { return this.addMember(name, MemoryType.vec3h, count); }
    vec4i(name, count = 1) { return this.addMember(name, MemoryType.vec4i, count); }
    vec4u(name, count = 1) { return this.addMember(name, MemoryType.vec4u, count); }
    vec4f(name, count = 1) { return this.addMember(name, MemoryType.vec4f, count); }
    vec4h(name, count = 1) { return this.addMember(name, MemoryType.vec4h, count); }

    vec2(...args) { return this.vec2f(...args); }
    vec3(...args) { return this.vec3f(...args); }
    vec4(...args) { return this.vec4f(...args); }

    // Matrices
    mat2x2f(name, count = 1) { return this.addMember(name, MemoryType.mat2x2f, count); }
    mat2x2h(name, count = 1) { return this.addMember(name, MemoryType.mat2x2h, count); }
    mat3x2f(name, count = 1) { return this.addMember(name, MemoryType.mat3x2f, count); }
    mat3x2h(name, count = 1) { return this.addMember(name, MemoryType.mat3x2h, count); }
    mat4x2f(name, count = 1) { return this.addMember(name, MemoryType.mat4x2f, count); }
    mat4x2h(name, count = 1) { return this.addMember(name, MemoryType.mat4x2h, count); }
    mat2x3f(name, count = 1) { return this.addMember(name, MemoryType.mat2x3f, count); }
    mat2x3h(name, count = 1) { return this.addMember(name, MemoryType.mat2x3h, count); }
    mat3x3f(name, count = 1) { return this.addMember(name, MemoryType.mat3x3f, count); }
    mat3x3h(name, count = 1) { return this.addMember(name, MemoryType.mat3x3h, count); }
    mat4x3f(name, count = 1) { return this.addMember(name, MemoryType.mat4x3f, count); }
    mat4x3h(name, count = 1) { return this.addMember(name, MemoryType.mat4x3h, count); }
    mat2x4f(name, count = 1) { return this.addMember(name, MemoryType.mat2x4f, count); }
    mat2x4h(name, count = 1) { return this.addMember(name, MemoryType.mat2x4h, count); }
    mat3x4f(name, count = 1) { return this.addMember(name, MemoryType.mat3x4f, count); }
    mat3x4h(name, count = 1) { return this.addMember(name, MemoryType.mat3x4h, count); }
    mat4x4f(name, count = 1) { return this.addMember(name, MemoryType.mat4x4f, count); }
    mat4x4h(name, count = 1) { return this.addMember(name, MemoryType.mat4x4h, count); }

    mat2(...args) { return this.mat2x2f(...args); }
    mat3(...args) { return this.mat3x3f(...args); }
    mat4(...args) { return this.mat4x4f(...args); }

    // Updates struct internal alignment & sets the size to be aligned for new member
    _updateAlignment(memberAlignment) {
        this._alignment = Math.max(this._alignment, memberAlignment);
        this._internalByteSize = align(memberAlignment, this._internalByteSize);
    }
};

export class MemoryStruct {
    constructor(layout, existingBuffer) {
        this._layout = layout;

        if (!this._layout || !(this._layout instanceof MemoryLayout)) {
            throw new Error("Memory struct invalid layout");
        }

        if (existingBuffer === undefined) {
            this._memory = new ArrayBuffer(this._layout.byteSize);
        } else if (existingBuffer instanceof ArrayBuffer) {
            if (this._memory.byteLength !== this._layout.byteSize) {
                throw new Error(
                    `MemoryLayoutInstance with existing backed memory: sizes do not match (${this._memory.byteLength} != ${this._layout.byteSize}). `,
                    `${this._memory.byteLength} bytes provided, but layout requires ${this._layout.byteSize} bytes.`
                );
            }

            this._memory = existingBuffer;
        } else {
            throw new Error("Invalid backing memory for MemoryStruct");
        }

        this._addMembers({ object: this, offset: 0 }, this._layout.members);
    }

    _addMembers(base, members) {
        for (const member of members) {
            if (member.members)
                this._addLayoutMember(base, member);
            if (member.view)
                this._addPodMember(base, member);
        }
    }

    _addLayoutMember(base, { name, stride, count, localOffset, members }) {
        const objects = [];

        for (let i = 0; i < count; i++) {
            const offset = base.offset + localOffset + stride * i;
            const object = {};

            this._addMembers({ object, offset }, members);

            objects.push(object);
        }

        this._defineProperty(base.object, name, objects);
    }

    _addPodMember(base, { name, byteSize, stride, count, localOffset, view }) {
        const elementCount = byteSize / view.BYTES_PER_ELEMENT;
        const objects = [];

        for (let i = 0; i < count; i++) {
            const offset = base.offset + localOffset + stride * i;

            const data = new view(this._memory, offset, elementCount);
            const podAccess = this._accessor(data);

            objects.push(podAccess);
        }

        // This proxy allows us to set elements in the array directly
        // Such as struct.position = [1, 2, 3];
        const proxy = this._arrayProxy(objects);

        this._defineProperty(base.object, name, proxy);
    }

    _defineProperty(baseObject, name, objects) {
        // Private raw view accessor
        // baseObject[`_${name}`] = objects;

        // Specific view for single objects
        Object.defineProperty(baseObject, name, this._accessor(objects));
    }

    _arrayProxy(array) {
        return new Proxy(array, {
            get(target, prop, receiver) {
                const index = Number(prop);
                const isIndex = Number.isInteger(index);
                const property = Reflect.get(target, prop, receiver);

                return (isIndex) ? property.get() : property;
            },
            set(target, prop, value, receiver) {
                const index = Number(prop);
                const isIndex = Number.isInteger(index);
                const property = Reflect.get(target, prop, receiver);

                if (isIndex) {
                    property.set(value);
                    return true;
                }
                return false;
            }
        });
    }

    _accessor(objects) {
        if (objects.length == 1) {
            return {
                get() { return objects[0]; },
                set(v) { objects[0] = v; },
                enumerable: true,
            }
        } else {
            return {
                get() { return objects; },
                set(v) { objects.set(v); },
                enumerable: true,
            }
        }
    }
}
