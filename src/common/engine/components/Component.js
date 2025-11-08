export class Component {
    static get ComponentName() { return this.prototype.constructor.name; }
    get ComponentName() { return this.constructor.name; }
}
