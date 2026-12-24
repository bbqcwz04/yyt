// 未列出的照片仍是单张。系列占第一张成员原来的位置，组内顺序按 files。
const photoSeries = [
  {title:'蓝墙自行车', files:['IMG_0678.JPG', 'IMG_0682.JPG']},
];

function photographyIndex(photos) {
  const files = new Map(photos.map(p => [p.file,p]));
  const groups = new Map();
  for (const group of photoSeries) {
    const pieces = [...new Set(group.files)].filter(f => !groups.has(f) && files.has(f)).map(f => files.get(f));
    if (pieces.length < 2) continue;
    const cover = {title:group.title, pieces};
    for (const p of pieces) groups.set(p.file,cover);
  }
  return [...new Set(photos.map(p => groups.get(p.file) || p))];
}

// 作品名、排列和系列在这里编辑。view 只限制网页上的可见范围。
function paintingIndex(eyes) {
  const painting = (name,title,view) => ({src:'assets/painting/works/' + name + '.jpg',title,view});
  return [
    painting('38fbfb','升旗'),
    {title:'眼睛', pieces:eyes},
    painting('6b01f4','浮游',{x:94,y:474,size:1263,w:1440,h:2072}),
    painting('94669e','暗处'),
    painting('7a184b','擦过'),
    painting('a14cf0','夜场'),
    painting('b7d550','回旋'),
  ];
}

// Both readers switch the list they browse, keeping all existing navigation
// and overview controls local to the currently open series.
function seriesReader(root, route, change) {
  const back = root.querySelector('.series-back');
  const home = root.querySelector('.home');
  let entries = [], active = null;

  function setActive(state) {
    active = state;
    home.hidden = Boolean(active);
    back.hidden = !active;
    if (active) back.title = '收起「' + entries[active.cover].title + '」系列';
  }

  function reset(list) {
    entries = list;
    setActive(null);
  }

  function move(state) {
    const parent = active;
    setActive(state);
    if (state) {
      change(entries[state.cover].pieces, 0, false, true);
    } else if (parent) {
      change(entries, parent.cover, parent.grid, false);
    }
  }

  function open(cover,grid = false) {
    if (active || !entries[cover]?.pieces) return;
    const series = {route,cover,grid};
    history.pushState({series}, '', location.href);
    move(series);
  }

  function close() {
    if (!active) return;
    if (history.state?.series?.route === route) history.back();
    else move(null);
  }

  window.addEventListener('popstate', event => {
    if (root.hidden || location.hash !== route) return;
    const state = event.state?.series;
    if (state?.route === route && entries[state.cover]?.pieces) move(state);
    else if (active) move(null);
  });
  back.addEventListener('click',close);
  return {reset, open, close, get title() {return active ? entries[active.cover].title : '';}};
}

// Covers use real members. In an overview they remain a single button.
function seriesPile(work, render, count) {
  const pile = document.createElement('span');
  pile.className = 'series-pile';
  pile.setAttribute('aria-hidden','true');
  const pieces = work.pieces;
  const indices = pieces.length === 2 ? [1,0] : [2,1,0];
  for (const i of indices) {
    const leaf = document.createElement('span');
    leaf.className = 'leaf';
    leaf.append(render(pieces[i]));
    pile.append(leaf);
  }
  if (count) {
    const size = document.createElement('span');
    size.className = 'pile-size';
    size.textContent = pieces.length;
    pile.append(size);
  }
  return pile;
}

function unfold(element, opening) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  element.animate([
    {opacity:.2, transform:opening ? 'scale(.91) rotate(-2deg)' : 'scale(1.04)'},
    {opacity:1, transform:'none'}
  ], {duration:390, easing:'cubic-bezier(.17,.72,.21,1)'});
}
