import { mkdir, copyFile, rm } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const dist = resolve(root, 'dist');
const files = ['index.html', 'style.css', 'app.js', 'game-logic.js', 'icon.svg', 'manifest.webmanifest', 'robots.txt', 'sitemap.xml'];
await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await Promise.all(files.map((name) => copyFile(resolve(root, name), resolve(dist, name))));
console.log(`Built ${files.length} static Brain Zap files into dist/.`);
