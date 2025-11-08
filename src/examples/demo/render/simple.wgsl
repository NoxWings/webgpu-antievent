struct Camera {
    viewMatrix: mat4x4f,
    projectionMatrix: mat4x4f,
    position: vec4f,
};

struct Material {
    color: vec4f,
    emissive: vec4f,
    metallic: f32,
    roughness: f32,
};

struct Object {
    modelMatrix: mat4x4f,
};

@group(0) @binding(0) var<uniform> camera: Camera;
@group(0) @binding(1) var linearSampler: sampler;

@group(1) @binding(0) var<uniform> material: Material;
@group(1) @binding(1) var colorTexture : texture_2d<f32>;
@group(1) @binding(2) var normalTexture : texture_2d<f32>;
@group(1) @binding(3) var emissiveTexture : texture_2d<f32>;
@group(1) @binding(4) var metallicRoughnessTexture : texture_2d<f32>;

@group(2) @binding(0) var<uniform> object: Object;

struct VertexInput {
    @location(0) position: vec3f,
    @location(1) normal: vec3f,
    @location(2) tangent: vec4f, // xyz = tangent, w = handedness
    @location(3) texCoord: vec2f,
}

struct VertexOut {
    @builtin(position) vposition : vec4f,
    @location(0) position : vec4f,
    @location(1) color : vec4f,
    @location(2) normal: vec3f,
    @location(3) tangent: vec3f,
    @location(4) bitangent: vec3f,
    @location(5) texCoord : vec2f,
}

@vertex
fn vertex_main(v: VertexInput) -> VertexOut
{
    var o : VertexOut;

    let mvp = camera.projectionMatrix * camera.viewMatrix * object.modelMatrix;
    o.vposition = mvp * vec4f(v.position.xyz, 1.0);

    o.position = object.modelMatrix * vec4f(v.position.xyz, 1.0);
    o.color = material.color;
    o.normal = v.normal;
    o.tangent = v.tangent.xyz;
    o.bitangent = normalize(cross(o.normal, o.tangent) * -v.tangent.w);
    o.texCoord = v.texCoord;

    return o;
}

@fragment
fn fragment_main(ps: VertexOut) -> @location(0) vec4f
{
    var eye = normalize((camera.position - ps.position).xyz);

    var normal : vec3f;
    {
        var normalOS = ps.normal;

        if (dot(ps.bitangent, ps.bitangent) > 0.0) {
            var normalTS = normalize((textureSampleLevel(normalTexture, linearSampler, ps.texCoord, 0.0) * 2.0 - 1.0).rgb);
            var TBN = mat3x3(ps.tangent, ps.bitangent, ps.normal);
            normalOS = TBN * normalTS;
        }

        normal = normalize(object.modelMatrix * vec4f(normalOS, 0.0)).xyz;
    }

    let texColor = textureSampleLevel(colorTexture, linearSampler, ps.texCoord, 0.0);
    let full_color = ps.color * texColor;
    let albedo = full_color.rgb;
    let alpha = full_color.a;

    let texEmissive = textureSampleLevel(emissiveTexture, linearSampler, ps.texCoord, 0.0);
    let emissiveColor = material.emissive.rgb * texEmissive.rgb;
    let emissiveAlpha = material.emissive.a * texEmissive.a;

    let texMetallicRoughness = textureSampleLevel(metallicRoughnessTexture, linearSampler, ps.texCoord, 0.0);
    let metallic = material.metallic * texMetallicRoughness.b;
    let roughness = material.roughness * texMetallicRoughness.g;

    let keyLigthDir = normalize(vec3f(-1.0, 1.0, 0.0));
    let keyLightColor = vec3f(0.6, 0.55, 0.5);

    let rimLigthDir = -keyLigthDir;
    let rimLightColor = vec3f(0.05, 0.1, 0.2);

    let constantFactor = 0.05;

    var diffuse = (
        max(0.0, dot(normal, keyLigthDir)) * keyLightColor +
        max(0.0, dot(normal, rimLigthDir)) * rimLightColor
    );

    var finalColor =
        constantFactor * albedo +
        (1.0 - constantFactor) * diffuse * albedo +
        emissiveColor;

    return vec4f(finalColor, alpha);
}
