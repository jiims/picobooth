import {finding} from './finder.js';

// Runs the finder away from the page, so nothing on it ever has to wait.
const here = self.location.origin, real = self.fetch.bind(self);
// The library tries to send a usage log to Google. The page's rules don't reach in here, so
// anything that isn't this site is refused before the library loads.
self.fetch = (what, how) => (new URL(what.url || what, self.location.href).origin === here ? real(what, how) : Promise.reject(new TypeError('Not allowed')));
self.XMLHttpRequest = undefined;

const take = finding((m) => postMessage(m));
onmessage = ({data}) => take(data);
