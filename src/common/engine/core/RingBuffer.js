export class RingBuffer {
    constructor(size) {
        this._index = 0;
        this._buffer = Array(size).fill(undefined);
    }

    get last() {
        return this.getRelative(-1);
    }

    getRelative(indexDelta = 0) {
        const index = mod(this._index + indexDelta, this._buffer.length);
        return this._buffer[index];
    }

    get buffer() {
        return this._buffer;
    }

    push(v) {
        this._buffer[this._index] = v;
        this._next();
    }

    _next() {
        this._index = (this._index + 1) % this._buffer.length;
    }
}

/**
 * Returns propper modulus even for negative numbers
 * @param {number} x
 * @param {number} n
 * @returns
 */
function mod(x, n) {
    return ((x % n) + n) % n;
}
