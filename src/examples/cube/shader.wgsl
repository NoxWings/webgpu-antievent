struct Uniforms {
    modelViewProjectionMatrix : mat4x4f,
}
@binding(0) @group(0) var<uniform> uniforms : Uniforms;

struct VertexInput {
    @location(0) position : vec4f,
    @location(1) uv : vec2f,
}

struct VertexOutput {
    @builtin(position) Position : vec4f,
    @location(0) fragUV : vec2f,
    @location(1) fragPosition: vec4f,
}

@vertex
fn vertex_main(input : VertexInput) -> VertexOutput {
    var output : VertexOutput;
    output.Position = uniforms.modelViewProjectionMatrix * input.position;
    output.fragUV = input.uv;
    output.fragPosition = 0.5 * (input.position + vec4(1.0, 1.0, 1.0, 1.0));
    return output;
}

@fragment
fn fragment_main(fragData : VertexOutput) -> @location(0) vec4f
{
    return fragData.fragPosition;
}
