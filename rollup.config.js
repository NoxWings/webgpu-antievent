import commonjs from "@rollup/plugin-commonjs";
import resolve from "@rollup/plugin-node-resolve";
import json from "@rollup/plugin-json";
import livereload from "rollup-plugin-livereload";
import serve from "rollup-plugin-serve";
import { importAsString } from 'rollup-plugin-string-import';
import { importMetaAssets } from '@web/rollup-plugin-import-meta-assets';
import fs from "fs";

const DEV = !!process.env.ROLLUP_WATCH;

const commonPlugins = () => [
    json(),
    resolve({ preferBuiltins: false }),
    commonjs(),
    importAsString({ include: ["**/*.wgsl"] }),
    importMetaAssets(),
    // importMetaAssets({
    //     transform: (assetBuffer, assetPath) => {
    //         if (assetPath.endsWith('.wasm')) {
    //             console.log(`Detected async WASM file: ${assetPath}`);
    //         }
    //         return assetBuffer;
    //     },
    // }),
    // glslify({ transform: [glslifyImport] }),
    DEV && livereload({ watch: ["dist", "static"] }),
];

const buildPresentation = (presentationName) => {
    const SLIDES = fs.readdirSync(`static/slides/${presentationName}`)
        .map(slideFilename => `./${presentationName}/${slideFilename}`);

    return [{
        input: `src/presentation/${presentationName}/index.js`,
        output: [{
            name: `presentation-${presentationName}`,
            file: `dist/presentation-${presentationName}.js`,
            format: "es",
            sourcemap: true,
            intro: () => `const SLIDES = ${JSON.stringify(SLIDES)};`,
        }],
        plugins: [
            ...commonPlugins(),
            DEV && serve({
                contentBase: ["dist", "static", "node_modules/reveal.js"],
                host: "0.0.0.0",
                port: 8080
            }),
        ]
    }];
}

const buildExamples = () => {
    const EXAMPLES = fs.readdirSync("src/examples");
    return EXAMPLES.map(exampleName => ({
        input: `src/examples/${exampleName}/index.js`,
        output: [{
            name: exampleName,
            file: `dist/${exampleName}.js`,
            format: "es",
            sourcemap: true,
        }],
        plugins: [...commonPlugins()]
    }));
}

export default [
    ...buildPresentation("webgpu"),
    ...buildExamples(),
];
