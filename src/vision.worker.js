// Finds a hand, a mouth or faces away from the page, so nothing on it ever has to wait.
const here = self.location.origin, real = self.fetch.bind(self);
// The library tries to send a usage log to Google. The page's rules don't reach in here, so
// anything that isn't this site is refused before the library loads.
self.fetch = (what, how) => (new URL(what.url || what, self.location.href).origin === here ? real(what, how) : Promise.reject(new TypeError('Not allowed')));
self.XMLHttpRequest = undefined;

const KINDS = {
  // One hand. Looking for a second one doubles the work of every look.
  hands: {Kind: 'HandLandmarker', runningMode: 'VIDEO', numHands: 1},
  mouths: {Kind: 'FaceLandmarker', runningMode: 'VIDEO', numFaces: 2, outputFaceBlendshapes: true},
  faces: {Kind: 'FaceLandmarker', runningMode: 'VIDEO', numFaces: 4, minFaceDetectionConfidence: .35},
  photos: {Kind: 'FaceLandmarker', runningMode: 'IMAGE', numFaces: 6, minFaceDetectionConfidence: .35},
};
let finder = null, kind = '', last = 0;
// The models want a clock that always moves forward.
const tick = () => (last = Math.max(last + 1, Math.round(performance.now())));

async function load({files, model, delegate, kind: k}) {
  const {Kind, ...options} = KINDS[kind = k];
  const lib = await import('@mediapipe/tasks-vision');
  finder = await lib[Kind].createFromOptions(files, {baseOptions: {modelAssetPath: model, delegate}, ...options});
  postMessage({ready: true});
}

const FOUND = {
  hands: (r) => r.landmarks.map((points, i) => ({points, world: r.worldLandmarks[i]})),
  mouths: (r) => r.faceBlendshapes.map((f) => Object.fromEntries(f.categories.filter((c) => c.categoryName.startsWith('mouth')).map((c) => [c.categoryName, c.score]))),
  faces: (r) => r.faceLandmarks,
};

function look({picture, id}) {
  const began = performance.now();
  const r = kind === 'photos' ? finder.detect(picture) : finder.detectForVideo(picture, tick());
  picture.close();
  postMessage({id, found: (FOUND[kind] || FOUND.faces)(r), took: performance.now() - began});
}

// Pictures sent while the model is still loading wait for it.
let loading = null;
onmessage = async ({data}) => {
  try {
    if (data.files) await (loading = load(data));
    else { await loading; look(data); }
  } catch (e) { postMessage({id: data.id, failed: String(e)}); }
};
