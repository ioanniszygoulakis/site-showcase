#!/usr/bin/env node
// Command-line front end for the recorder, so Site Showcase can run without the app.
//   node cli.js <url> [--key=value ...] [--out=dir]     render (prints JSON with absolute output paths)
//   node cli.js <url> --scan [--out=dir]                 save one JPG per detected section + print their y positions
// Any render option works as a flag: --style=macbook --format=9:16 --thumbnails=false --no-video --sections='[...]'
import fs from 'node:fs/promises';
import path from 'node:path';
import { render, scan } from './recorder.js';

// Same defaults as the app (public/index.html DEFAULTS).
const opts = {
  device: 'desktop', style: 'browser-light', format: '16:9', background: 'aurora',
  speed: 600, startDelay: 2, sectionPause: 1.5, endPause: 1, scrollBack: true, retina: true, fps: 60, method: 'smooth',
  hideCookies: true, maxDuration: 30, video: true, fullscreen: true, thumbnails: true, shotAt: 0,
  out: path.join(import.meta.dirname, 'output'),
};
const coerce = (v) => { try { return JSON.parse(v); } catch { return v; } };
for (const arg of process.argv.slice(2)) {
  const m = /^--(no-)?([\w-]+)(?:=(.*))?$/s.exec(arg);
  if (!m) opts.url = /^https?:\/\//.test(arg) ? arg : `https://${arg}`;
  else opts[m[2]] = m[1] ? false : m[3] === undefined ? true : coerce(m[3]);
}
if (!opts.url) {
  console.error('Usage: node cli.js <url> [--scan] [--style=…] [--format=…] [--out=dir] …');
  process.exit(1);
}

const report = (msg) => console.error(msg);
if (opts.scan) {
  const { sections, max, width, height } = await scan(opts);
  const host = new URL(opts.url).hostname.replace(/^www\./, '');
  const dir = path.resolve(opts.out, `${host}-scan-${opts.device}`);
  await fs.mkdir(dir, { recursive: true });
  const list = await Promise.all(sections.map(async ({ y, thumb }, i) => {
    const file = path.join(dir, `section-${i}-y${y}.${thumb.slice(11, thumb.indexOf(';'))}`);
    await fs.writeFile(file, Buffer.from(thumb.split(',')[1], 'base64'));
    return { index: i, y, file };
  }));
  console.log(JSON.stringify({ max, width, height, sections: list }, null, 2));
} else {
  const { dir, outputs } = await render(opts, opts.out, report);
  console.log(JSON.stringify({ dir, outputs: outputs.map((o) => ({ ...o, file: path.resolve(opts.out, o.file) })) }, null, 2));
}
