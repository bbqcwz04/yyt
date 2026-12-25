// Run node tools/writing-index.mjs after editing Writing/0001-标题.md.
// The static site reads the generated script without fetching individual files.
import { existsSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { join, parse } from 'node:path';
import { fileURLToPath } from 'node:url';

const directory = fileURLToPath(new URL('../Writing/', import.meta.url));
const output = fileURLToPath(new URL('../writing-index.js', import.meta.url));
const decoder = new TextDecoder('utf-8', { fatal: true });
const prefix = /^(\d+)-/;

function readArticle(name) {
  const id = parse(name).name.normalize('NFC');
  const raw = readFileSync(join(directory, name));
  let text;
  try {
    text = decoder.decode(raw);
  } catch {
    throw new Error(name + ' 不是有效的 UTF-8 文本。');
  }
  const heading = /^#[ \t]+([^\r\n]*)(?:\r\n?|\n|$)/.exec(text);
  const title = heading?.[1].trim() || id.replace(prefix, '').trim() || id;
  const body = text.slice(heading?.[0].length || 0);
  if (!body.trim()) throw new Error(name + ' 缺少正文。草稿请在文件名前加 _。');
  return { id, title, body };
}

function build() {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length && args[0] !== '--check')) {
    throw new Error('用法：node tools/writing-index.mjs [--check]');
  }
  const entries = readdirSync(directory, { withFileTypes: true })
    .filter(f => f.isFile() && !/^[._~]|^README\.md$/i.test(f.name) && /\.md$/i.test(f.name))
    .map(f => readArticle(f.name));
  const number = id => Number(prefix.exec(id)?.[1] ?? -1);
  entries.sort((a, b) => number(b.id) - number(a.id) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  if (new Set(entries.map(e => e.id)).size !== entries.length) {
    throw new Error('存在同名的 Markdown 作品，请先区分文件名。');
  }

  const content = 'window.YYTWritings = ' + JSON.stringify(entries, null, 2) + ';\n';
  const previous = existsSync(output) ? readFileSync(output, 'utf8') : null;
  if (previous !== content) {
    if (args[0] === '--check') throw new Error('索引需要更新，请运行 node tools/writing-index.mjs');
    const temp = output + '.' + process.pid + '.tmp';
    writeFileSync(temp, content, { flag: 'wx' });
    renameSync(temp, output);
  }
  console.log('writing-index.js 与 Writing/ 一致，共 ' + entries.length + ' 篇。');
}

try {
  build();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
