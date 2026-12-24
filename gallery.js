// A single reader is kept underneath the overview. Choosing a thumbnail first
// returns to that exact view (including its veil), then turns one page.
const exhibition = (() => {
  const root = document.querySelector('main > .gallery');
  const find = selector => root.querySelector(selector);
  const reader = find('.reader');
  const overview = find('.overview');
  const slides = find('.slides');
  const sheets = find('.sheets');
  const folio = find('.folio');
  const status = find('[role="status"]');
  const catalog = photographyIndex(window.YYTPhotos);
  const series = seriesReader(root, '#photography', changeList);
  let items = catalog;
  const perPage = 28;
  const lastPage = () => Math.ceil(items.length / perPage) - 1;
  const number = n => String(n).padStart(2, '0');
  const caption = n => items[n].title || window.YYTCaptions[items[n].file] || number(n + 1);
  const source = (size, item) => 'assets/' + size + '/' + encodeURIComponent(item.file);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const glide = 'cubic-bezier(.48,.02,.18,1)';
  let index = 0;
  let sheet = 0;
  let busy = false;
  let revision = 0;
  let touch = null;
  let wheelTotal = 0;
  let wheelDone = false;
  let lastWheel = 0;

  function thumbnail(item) {
    const img = new Image();
    img.alt = '';
    img.draggable = false;
    img.src = source('thumbs', item);
    return img;
  }

  function makeSlide(n) {
    const frame = document.createElement('div');
    frame.className = 'slide';
    const print = document.createElement('button');
    print.className = 'print';
    const work = items[n];
    const front = work.pieces?.[0] || work;
    print.style.setProperty('--ratio', front.width / front.height);
    const words = document.createElement('span');
    words.className = 'words';
    words.textContent = caption(n);
    if (work.pieces) {
      print.classList.add('album');
      print.setAttribute('aria-label', '展开系列，' + work.title + '，共 ' + work.pieces.length + ' 张');
      const size = document.createElement('span');
      size.className = 'series-size';
      size.textContent = work.pieces.length + ' 张 ↗';
      words.append(size);
      print.append(seriesPile(work,thumbnail,false), words);
    } else {
      print.setAttribute('aria-pressed', 'false');
      print.setAttribute('aria-label', caption(n) + '，查看原图');
      const veil = thumbnail(work);
      veil.className = 'veil';
      print.append(veil, words);
    }
    frame.append(print);
    return frame;
  }

  // Only load a full-size image for the current work, never for the grid.
  function loadOriginal() {
    if (items[index].pieces) return;
    const print = slides.querySelector('.print');
    if (print.querySelector('.original')) return;
    const img = new Image();
    img.className = 'original';
    img.alt = caption(index);
    img.draggable = false;
    img.onerror = () => {
      img.onerror = null;
      img.src = print.querySelector('.veil').src;
    };
    img.onload = () => {
      if (print.getAttribute('aria-pressed') === 'true') print.classList.add('clear');
    };
    print.querySelector('.words').before(img);
    img.src = source('full', items[index]);
  }

  function flipVeil() {
    if (busy || reader.hidden) return;
    if (items[index].pieces) return series.open(index);
    loadOriginal();
    const print = slides.querySelector('.print');
    const image = print.querySelector('.original');
    const reveal = print.getAttribute('aria-pressed') !== 'true';
    print.setAttribute('aria-pressed', String(reveal));
    print.setAttribute('aria-label', caption(index) + (reveal ? '，恢复文字' : '，查看原图'));
    print.classList.toggle('clear', reveal && image.naturalWidth > 0);
  }

  function makeSheet(page) {
    const grid = document.createElement('div');
    grid.className = 'sheet';
    for (let n = page * perPage; n < Math.min(items.length, (page + 1) * perPage); n++) {
      const tile = document.createElement('button');
      tile.className = 'thumb';
      tile.dataset.index = n;
      const item = items[n];
      tile.setAttribute('aria-label', item.pieces ? '展开系列，' + item.title + '，共 ' + item.pieces.length + ' 张' : '第 ' + (n + 1) + ' 张，' + caption(n));
      if (n === index) tile.setAttribute('aria-current', 'true');
      if (item.pieces) {
        tile.classList.add('album');
        const front = item.pieces[0];
        tile.style.setProperty('--ratio',front.width/front.height);
        tile.append(seriesPile(item,thumbnail,true));
      } else tile.append(thumbnail(item));
      grid.append(tile);
    }
    return grid;
  }

  function updateControls() {
    const grid = !overview.hidden;
    find('.up').hidden = index === 0;
    find('.down').hidden = index === items.length - 1;
    find('.prev').hidden = sheet === 0;
    find('.next').hidden = sheet === lastPage();
    folio.setAttribute('aria-expanded', String(grid));
    folio.textContent = grid
      ? number(sheet * perPage + 1) + '–' + number(Math.min(items.length, (sheet + 1) * perPage)) + ' / ' + number(items.length)
      : number(index + 1) + ' / ' + number(items.length);
    folio.setAttribute('aria-label', (grid ? '关闭全览，' : '打开全览，') + folio.textContent);
    status.textContent = series.title + (grid ? '全览，第 ' + (sheet + 1) + ' 页' : folio.textContent + ' ' + caption(index));
  }

  function reset() {
    series.reset(catalog);
    setList(catalog,0);
  }

  function setList(list,n) {
    revision++;
    busy = false;
    wheelTotal = lastWheel = 0;
    touch = null;
    wheelDone = false;
    items = list;
    index = n;
    sheet = Math.floor(n / perPage);
    reader.hidden = false;
    overview.hidden = true;
    sheets.replaceChildren();
    slides.replaceChildren(makeSlide(index));
    updateControls();
  }

  function changeList(list,n,grid,opening) {
    setList(list,n);
    if (grid) showOverview(true);
    else {
      loadOriginal();
      unfold(slides,opening);
    }
    (grid ? sheets.querySelector('[aria-current]') : slides.querySelector('button')).focus({preventScroll:true});
  }

  async function turn(target) {
    const grid = !overview.hidden;
    const current = grid ? sheet : index;
    if (busy || target < 0 || target === current || target > (grid ? lastPage() : items.length - 1)) return;
    busy = true;
    const token = revision;
    const container = grid ? sheets : slides;
    const was = container.firstElementChild;
    const next = grid ? makeSheet(target) : makeSlide(target);
    const sign = Math.sign(target - current);
    const shifted = d => grid ? `translateX(${d * 100}vw)` : `translateY(${d * 100}%)`;
    const hadFocus = was.contains(document.activeElement);
    was.inert = true;
    container.append(next);
    if (grid) sheet = target;
    else index = target;
    updateControls();
    if (!reduced.matches) {
      const options = { duration: grid ? 400 : 515, easing: glide, fill: 'both' };
      const outgoing = was.animate({transform: [shifted(0), shifted(-sign)]}, options);
      const incoming = next.animate({transform: [shifted(sign), shifted(0)]}, options);
      await Promise.allSettled([outgoing.finished, incoming.finished]);
      if (token !== revision) return;
      outgoing.cancel();
      incoming.cancel();
    }
    was.remove();
    if (!grid) loadOriginal();
    if (hadFocus) next.querySelector('button').focus({preventScroll:true});
    busy = false;
  }

  function step(direction) {
    turn((overview.hidden ? index : sheet) + direction);
  }

  function showOverview(open) {
    if (busy) return;
    reader.hidden = open;
    overview.hidden = !open;
    sheet = Math.floor(index / perPage);
    sheets.replaceChildren(...(open ? [makeSheet(sheet)] : []));
    updateControls();
    if (!reduced.matches) {
      (open ? sheets : slides).animate({opacity:[0, 1]}, {duration:200, easing:'ease-out'});
    }
  }

  async function choose(n) {
    if (busy) return;
    if (items[n].pieces) return series.open(n,true);
    const token = revision;
    showOverview(false);
    folio.focus({preventScroll:true});
    if (n === index) return;
    if (!reduced.matches) {
      busy = true;
      await new Promise(resolve => setTimeout(resolve, 385));
      if (token !== revision) return;
      busy = false;
    }
    turn(n);
  }

  slides.addEventListener('click', e => {
    if (e.target.closest('.print')) flipVeil();
  });
  sheets.addEventListener('click', e => {
    const tile = e.target.closest('.thumb');
    if (tile) choose(Number(tile.dataset.index));
  });
  folio.addEventListener('click', () => showOverview(overview.hidden));
  for (const bar of root.querySelectorAll('.bar')) {
    bar.addEventListener('click', () => step(bar.matches('.up, .prev') ? -1 : 1));
  }

  // A trackpad throws many momentum events after one gesture. Wait for rest.
  root.addEventListener('wheel', e => {
    if (e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    const now = performance.now();
    const delta = !overview.hidden && Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (now - lastWheel > 165) {
      wheelTotal = 0;
      wheelDone = false;
    }
    lastWheel = now;
    if (busy || wheelDone) return;
    wheelTotal += delta * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? innerHeight : 1);
    if (Math.abs(wheelTotal) >= 10) {
      wheelDone = true;
      step(Math.sign(wheelTotal));
    }
  }, {passive:false});

  root.addEventListener('touchstart', e => {
    touch = e.touches.length === 1 ? e.touches[0] : null;
  }, {passive:true});
  root.addEventListener('touchcancel', () => { touch = null; });
  root.addEventListener('touchend', e => {
    if (!touch) return;
    const dx = touch.clientX - e.changedTouches[0].clientX;
    const dy = touch.clientY - e.changedTouches[0].clientY;
    touch = null;
    const delta = overview.hidden ? dy : dx;
    if (Math.abs(delta) < 35 || Math.abs(delta) < Math.max(Math.abs(dx), Math.abs(dy))) return;
    e.preventDefault();
    step(Math.sign(delta));
  }, {passive:false});

  document.addEventListener('keydown', e => {
    if (root.hidden || root.inert || e.metaKey || e.altKey || e.ctrlKey) return;
    if (e.key === 'Escape' && !overview.hidden) {
      e.preventDefault();
      showOverview(false);
      folio.focus({preventScroll:true});
      return;
    }
    if (e.key === 'Escape' && series.title) {
      e.preventDefault();
      series.close();
      return;
    }
    const keys = overview.hidden ? ['ArrowUp','ArrowDown'] : ['ArrowLeft','ArrowRight'];
    if (keys.includes(e.key)) {
      e.preventDefault();
      if (!e.repeat) step(e.key === keys[0] ? -1 : 1);
    } else if (e.key === ' ' && overview.hidden && !e.target.closest('button')) {
      e.preventDefault();
      flipVeil();
    }
  });
  reset();
  return { root, reset, loadOriginal };
})();
