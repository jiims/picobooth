import {defineConfig} from 'vite';
// Relative paths, so the built folder works at any address.
export default defineConfig({base: './', build: {target: 'es2022', chunkSizeWarningLimit: 900}});
