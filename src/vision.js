// The on-device models: person cut-out, hands and face. Each loads the first time it is needed,
// from this site only. No picture is sent anywhere.
import loader from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js?url';
import binary from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm?url';

const files = {wasmLoaderPath: loader, wasmBinaryPath: binary};
const model = (name) => new URL(`models/${name}`, document.baseURI).href;

const once = (make) => {
  let p = null;
  return () => (p ??= make().catch((e) => { p = null; throw e; }));
};

// Graphics card first, processor if that fails.
async function create(Kind, asset, options) {
  const lib = await import('@mediapipe/tasks-vision');
  const go = (delegate) => lib[Kind].createFromOptions(files, {
    baseOptions: {modelAssetPath: model(asset), delegate}, runningMode: 'VIDEO', ...options,
  });
  try { return await go('GPU'); } catch { return go('CPU'); }
}

export const loadCutout = once(() => create('ImageSegmenter', 'selfie_segmenter.tflite', {outputConfidenceMasks: true, outputCategoryMask: false}));
export const loadHands = once(() => create('HandLandmarker', 'hand_landmarker.task', {numHands: 2}));
export const loadFace = once(() => create('FaceLandmarker', 'face_landmarker.task', {numFaces: 2, outputFaceBlendshapes: true}));

// The models want a clock that always moves forward.
let last = 0;
export const tick = () => (last = Math.max(last + 1, Math.round(performance.now())));
