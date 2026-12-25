// A small Markdown subset for prose and verse. Both views read the same tokens.
// Text always goes through DOM text nodes, including literal HTML and image tags.
const writingText = (() => {
  const inline = /\\([\\`*_#[\]>+-])|`([^`]+)`|(!?)\[([^\]]+)\]\((https?:\/\/[^\s()]+)\)|(\*{1,3}|(?<![\w_])_{1,3})(?!\s)(.+?)(?<!\s)\6/gi;

  function write(line, parent) {
    let pos = 0, plain = '';
    for (const token of line.matchAll(inline)) {
      const [raw, escape, code, image, label, href, mark, words] = token;
      const before = line.slice(pos, token.index);
      const value = image ? raw : escape ?? code ?? label ?? words;
      plain += before + value;
      pos = token.index + raw.length;
      if (!parent) continue;
      parent.append(before);
      if (escape || image) {
        parent.append(value);
        continue;
      }
      const tag = href ? 'a' : code ? 'code' : mark.length === 1 ? 'em' : 'strong';
      const el = document.createElement(tag);
      if (href) {
        el.href = href;
        el.target = '_blank';
        el.rel = 'noopener noreferrer';
      }
      if (mark?.length === 3) el.append(document.createElement('em'));
      (el.firstChild || el).textContent = value;
      parent.append(el);
    }
    const rest = line.slice(pos);
    parent?.append(rest);
    return plain + rest;
  }

  function parse(markdown, root) {
    const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
    let block, previous = '', blanks = 0;
    const plain = [];
    for (const line of lines) {
      if (!line.trim()) {
        blanks++;
        plain.push('');
        previous = '';
        continue;
      }
      // The first blank line separates paragraphs. Further blanks are poetic spacing.
      if (root) for (let n = 1; n < blanks; n++) root.append(document.createElement('br'));
      blanks = 0;
      const heading = line.match(/^(#{2,6})[ \t]+(.+)/);
      const quote = line.match(/^>[ \t]?(.*)/);
      const item = line.match(/^(?:[-*+]|(\d{1,9})[.)])[ \t]+(.+)/);
      let tag = 'p', text = line;
      if (/^(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
        tag = 'hr';
        text = '';
      } else if (heading) {
        tag = 'h' + heading[1].length;
        text = heading[2];
      } else if (quote) {
        tag = 'blockquote';
        text = quote[1];
      } else if (item) {
        tag = item[1] ? 'ol' : 'ul';
        text = item[2];
      }
      let target;
      if (root) {
        if (tag !== previous || tag.startsWith('h')) {
          block = document.createElement(tag);
          if (tag === 'ol') block.start = Number(item[1]);
          root.append(block);
        } else if (!item) {
          block.append(document.createElement('br'));
        }
        if (item) {
          target = document.createElement('li');
          block.append(target);
        } else if (tag !== 'hr') target = block;
      }
      previous = tag;
      plain.push(write(text.replace(/ {2,}$/, ''), target));
    }
    return plain.join('\n');
  }

  function render(markdown) {
    const fragment = document.createDocumentFragment();
    parse(markdown, fragment);
    return fragment;
  }
  return {plain: markdown => parse(markdown), render};
})();
