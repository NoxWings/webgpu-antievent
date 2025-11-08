export class ChunkView {
    /**
     * @param {Float32Array} array
     * @param {number} chunkSize
     * @returns
     */
    constructor(array, chunkSize) {
        this.array = array;
        this.chunkSize = chunkSize;

        return new Proxy(this, {
            get: function(target, prop) {
                const index = Number(prop);

                if (Number.isInteger(index)) {
                    const begin = index * chunkSize;
                    const end = begin + chunkSize;
                    return target.array.subarray(begin, end);
                }

                return Reflect.get(target, prop);
            }
        })
    }

    get length() {
        return this.array.length / this.chunkSize;
    }
}
