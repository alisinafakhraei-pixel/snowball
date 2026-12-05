// Expo's single-page export ignores +html, so add the colour-scheme tags to dist/index.html after the build.
import { readFileSync, writeFileSync } from 'node:fs';
const f = new URL('../dist/index.html', import.meta.url);
let h = readFileSync(f, 'utf8');
h = h.replace(/(<meta name="viewport" content="[^"]*)"/, '$1, viewport-fit=cover"');
const tags = `
    <meta name="color-scheme" content="dark" />
    <meta name="theme-color" content="#08090a" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-title" content="Snowball" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <link rel="manifest" href="/manifest.webmanifest" />
    <style>html,body{background-color:#08090a;color-scheme:dark;overscroll-behavior:none}html,body{position:fixed;top:0;left:0;right:0;bottom:0;width:100%}#root{height:100%}</style>`;
h = h.replace('<title>', tags + '\n    <title>');
writeFileSync(f, h);
