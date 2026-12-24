import { chromium } from '/Users/edstudio/code/sapiensly/node_modules/playwright/index.mjs';
import fs from 'fs';
const svg = fs.readFileSync('niumans-src/Niumans/public/assets/simbolo.svg','utf8');
const b = await chromium.launch(); const p = await b.newPage({viewport:{width:512,height:512}});
await p.setContent(`<html><body style="margin:0;width:512px;height:512px;display:flex;align-items:center;justify-content:center;background:#ffffff">
<div style="width:440px;display:flex">${svg.replace('viewBox="0 0 360 360"','viewBox="27 28 306 306"').replace('<svg','<svg style="width:100%;height:auto"')}</div></body></html>`);
await p.screenshot({path:'niumans-icon-512.png'});
await b.close();
