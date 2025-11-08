@group(0) @binding(0) var inputTex: texture_2d<f32>;
@group(0) @binding(1) var outputTex: texture_storage_2d<bgra8unorm, write>;
@group(0) @binding(2) var linearSampler: sampler;

@compute @workgroup_size(8, 8)
fn compute_main(@builtin(global_invocation_id) gid: vec3<u32>) {
    let dims = textureDimensions(outputTex).xy;
    if (gid.x > dims.x || gid.y > dims.y) {
        return;
    }

    let uv = (vec2f(gid.xy) + vec2f(0.5, 0.5)) / vec2f(dims);
    var color = textureSampleLevel(inputTex, linearSampler, uv, 0.0);

    let gamma = 2.2;
    color = vec4f(pow(color.rgb, vec3f(1.0 / gamma)), color.a);

    textureStore(outputTex, gid.xy, color);
}
