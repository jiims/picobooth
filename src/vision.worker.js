// Finds hands and faces away from the page, so drawing never has to wait for it.
const here = self.location.origin, real = self.fetch.bind(self);
// The library tries to send a usage log to Google. The page's rules don't reach in here, so
// anything that isn't this site is refused before the library loads.
self.fetch = (what, how) => (new URL(what.url || what, self.location.href).origin === here ? real(what, how) : Promise.reject(new TypeError('Not allowed')));
self.XMLHttpRequest = undefined;

let hand = null, face = null, last = 0;
// The models want a clock that always moves forward.
const tick = () => (last = Math.max(last + 1, Math.round(performance.now())));

// Graphics card first, processor if that fails.
async function create(Kind, files, modelAssetPath, options) {
  const go = (delegate) => Kind.createFromOptions(files, {baseOptions: {modelAssetPath, delegate}, runningMode: 'VIDEO', ...options});
  try { return await go('GPU'); } catch { return go('CPU'); }
}

async function load({files, hands, faces}) {
  const {HandLandmarker, FaceLandmarker} = await import('@mediapipe/tasks-vision');
  hand = await create(HandLandmarker, files, hands, {numHands: 2});
  postMessage({ready: true});
  try { face = await create(FaceLandmarker, files, faces, {numFaces: 2, outputFaceBlendshapes: true}); } catch { /* the Blow button still works */ }
}

function look({picture, mouths}) {
  const began = performance.now(), found = {hands: hand.detectForVideo(picture, tick()).landmarks};
  if (face && mouths) {
    found.mouths = face.detectForVideo(picture, tick()).faceBlendshapes
      .map((f) => Object.fromEntries(f.categories.filter((c) => c.categoryName.startsWith('mouth')).map((c) => [c.categoryName, c.score])));
  }
  picture.close();
  postMessage({found, took: performance.now() - began});
}

onmessage = async ({data}) => {
  try { await (data.files ? load(data) : look(data)); } catch (e) { postMessage({failed: String(e)}); }
};
