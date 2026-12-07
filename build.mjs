// Builds dot-field.global.js (plain <script>, works from file://) from dot-field.js.
// Usage: node build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const src = readFileSync(new URL('./dot-field.js', import.meta.url), 'utf8');
const [banner, ...rest] = src.split('*/');
const body = rest
  .join('*/')
  .replace(/^export default \w+;\s*$/m, '')
  .replace(/^export function /gm, 'function ');
const out = `${banner}*/
// Generated from dot-field.js by build.mjs. Do not edit. Exposes window.DotField.
(function () {${body.replace(/\n(?=.)/g, '\n  ')}
  window.DotField = { dotField };
})();
`;
writeFileSync(new URL('./dot-field.global.js', import.meta.url), out);
console.log('Wrote dot-field.global.js');
