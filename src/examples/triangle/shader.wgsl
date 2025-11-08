struct VertexInput
{
    @location(0) position : vec4f,
    @location(1) color : vec4f,
};

struct VertexOut
{
    @builtin(position) position : vec4f,
    @location(0) color : vec4f,
};

@vertex
fn vertex_main(input : VertexInput) -> VertexOut
{
    var output : VertexOut;
    output.position = input.position;
    output.color = input.color;
    return output;
}

struct FragOut {
    @location(0) color : vec4f,
};

@fragment
fn fragment_main(fragIn : VertexOut) -> FragOut
{
    var output : FragOut;
    output.color = fragIn.color;
    return output;
}
