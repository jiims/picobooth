// Finds a hand, a mouth or faces in pictures. Runs in a worker, or in the page where workers can't do it.
const KINDS = {
  // One hand. Looking for a second one doubles the work of every look.
  hands: {Kind: 'HandLandmarker', runningMode: 'VIDEO', numHands: 1},
  // Both hands of two people, only while the 6 7 effect is on.
  pairs: {Kind: 'HandLandmarker', runningMode: 'VIDEO', numHands: 4},
  handphotos: {Kind: 'HandLandmarker', runningMode: 'IMAGE', numHands: 4},
  mouths: {Kind: 'FaceLandmarker', runningMode: 'VIDEO', numFaces: 2, outputFaceBlendshapes: true},
  faces: {Kind: 'FaceLandmarker', runningMode: 'VIDEO', numFaces: 4, minFaceDetectionConfidence: .35},
  photos: {Kind: 'FaceLandmarker', runningMode: 'IMAGE', numFaces: 6, minFaceDetectionConfidence: .35},
};
const hands = (r) => r.landmarks.map((points, i) => ({points, world: r.worldLandmarks[i]}));
const FOUND = {
  hands, pairs: hands, handphotos: hands,
  mouths: (r) => r.faceBlendshapes.map((f) => Object.fromEntries(f.categories.filter((c) => /^(mouth|jawOpen)/.test(c.categoryName)).map((c) => [c.categoryName, c.score]))),
  faces: (r) => r.faceLandmarks,
};

let turn = Promise.resolve();

// `answer` gets what the worker would post. Returns the function that takes what the worker would be sent.
export function finding(answer) {
  let finder = null, kind = '', last = 0, loading = null;
  // The models want a clock that always moves forward.
  const tick = () => (last = Math.max(last + 1, Math.round(performance.now())));

  async function load({files, model, delegate, kind: k}) {
    const {Kind, ...options} = KINDS[kind = k];
    const lib = await import('@mediapipe/tasks-vision');
    // The library makes its canvas with `document` in browsers it doesn't know, such as Chrome on an
    // iPhone. A worker has no document, so it gets a canvas from here.
    const inPage = typeof document !== 'undefined', canvas = inPage ? document.createElement('canvas') : new OffscreenCanvas(1, 1);
    // Even the plain kind needs WebGL, which some browsers only have in the page.
    if (!inPage && !new OffscreenCanvas(1, 1).getContext('webgl2')) throw new Error('No WebGL in a worker here');
    const make = async () => {
      let from = files;
      if (inPage) {
        // In a page the library adds its loader as an old kind of script, which this build isn't.
        self.ModuleFactory = (await import(/* @vite-ignore */ files.wasmLoaderPath)).default;
        from = {wasmBinaryPath: files.wasmBinaryPath};
      }
      return lib[Kind].createFromOptions(from, {canvas, baseOptions: {modelAssetPath: model, delegate}, ...options});
    };
    // The loader is handed over in one shared place, so two finders in a page start one by one.
    finder = await (turn = turn.catch(() => {}).then(make));
    answer({ready: true});
  }

  function look({picture, id}) {
    const began = performance.now();
    const r = KINDS[kind].runningMode === 'IMAGE' ? finder.detect(picture) : finder.detectForVideo(picture, tick());
    picture.close();
    answer({id, found: (FOUND[kind] || FOUND.faces)(r), took: performance.now() - began});
  }

  return async (data) => {
    try {
      if (data.files) await (loading = load(data));
      // Pictures sent while the model is still loading wait for it.
      else { await loading; look(data); }
    } catch (e) { answer({id: data.id, failed: String(e)}); }
  };
}
