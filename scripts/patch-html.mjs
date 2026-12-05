// Expo's single-page export ignores +html, so add the colour-scheme tags to dist/index.html after the build.
import { readFileSync, writeFileSync } from 'node:fs';
const f = new URL('../dist/index.html', import.meta.url);
let h = readFileSync(f, 'utf8');
h = h.replace(/(<meta name="viewport" content="[^"]*)"/, '$1, viewport-fit=cover"');
const tags = `
    <meta name="color-scheme" content="light dark" />
    <meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)" />
    <meta name="theme-color" content="#08090a" media="(prefers-color-scheme: dark)" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-title" content="Snowball" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <link rel="manifest" href="/manifest.webmanifest" />
    <style>html,body{background-color:#ffffff}@media (prefers-color-scheme: dark){html,body{background-color:#08090a}}</style>`;
h = h.replace('<title>', tags + '\n    <title>');
writeFileSync(f, h);
