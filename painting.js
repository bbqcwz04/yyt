// Loose prints and bound series share the same reader.
const painting = (() => {
  const root = document.querySelector('main > .atelier');
  const find = selector => root.querySelector(selector);
  const canvas = find('.colour-wall');
  const skip = find('.skip');
  const stack = find('.stack');
  const prints = find('.prints');
  const proofs = find('.proofs');
  const folio = find('.folio');
  const status = find('[role="status"]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const number = i => String(i).padStart(2, '0');
  const series = seriesReader(root, '#painting', changeList);
  let works = [], wall, photo, exitAnimation;
  let index = 0, session = 0, turning = false;
  let touch, wheel = 0, lastWheel = 0, wheeled = false;

  function artwork(work) {
    if (work.src) {
      const img = new Image();
      img.alt = work.title;
      img.draggable = false;
      img.src = work.src;
      if (work.view) {
        const {x,y,size,w,h} = work.view;
        const viewport = document.createElement('span');
        viewport.className = 'drawing-window';
        img.style.width = (w / size * 100) + '%';
        img.style.height = (h / size * 100) + '%';
        img.style.left = (-x / size * 100) + '%';
        img.style.top = (-y / size * 100) + '%';
        viewport.append(img);
        return viewport;
      }
      return img;
    }
    const img = document.createElement('canvas');
    img.width = 1360;
    img.height = 160;
    img.setAttribute('aria-hidden', 'true');
    work.draw(img.getContext('2d'), 0, 0, img.width, img.height);
    return img;
  }

  function print(n) {
    const work = works[n];
    const paper = document.createElement('div');
    paper.className = 'impression';
    const display = document.createElement('button');
    display.className = 'study';
    const title = document.createElement('h1');
    title.textContent = work.title;
    if (work.pieces) {
      display.classList.add('album');
      display.setAttribute('aria-label','展开系列，' + work.title + '，共 ' + work.pieces.length + ' 幅');
      display.append(seriesPile(work,artwork,false));
      const size = document.createElement('span');
      size.className = 'series-size';
      size.textContent = work.pieces.length + ' 幅 ↗';
      title.append(size);
    } else {
      display.setAttribute('aria-label', work.title + '，切换白底看画');
      display.setAttribute('aria-pressed', String(root.classList.contains('focused')));
      display.append(artwork(work));
    }
    paper.append(display, title);
    return paper;
  }

  function controls() {
    const all = !proofs.hidden;
    find('.up').hidden = all || index === 0;
    find('.down').hidden = all || index === works.length - 1;
    folio.textContent = number(index+1) + ' / ' + number(works.length);
    folio.setAttribute('aria-expanded', String(all));
    folio.setAttribute('aria-label', (all ? '关闭绘画全览，' : '打开绘画全览，') + folio.textContent);
    status.textContent = series.title + (all ? '绘画全览' : works[index].title + '，' + folio.textContent);
  }

  function focusWork() {
    if (turning || !proofs.hidden) return;
    if (works[index].pieces) return series.open(index);
    const focused = root.classList.toggle('focused');
    find('.study').setAttribute('aria-pressed', String(focused));
  }

  function fitOverview() {
    const grid = find('.proof-grid');
    if (!grid) return;
    const {clientWidth:w, clientHeight:h} = grid;
    const columns = root.classList.contains('collected') ? (w < 500 ? 2 : 4) :
      w < 520 ? 1 : Math.ceil(Math.sqrt(works.length*w/(8.5*h)));
    grid.style.setProperty('--columns', columns);
  }

  function overview(open) {
    if (turning) return;
    stack.classList.toggle('all', open);
    proofs.hidden = !open;
    prints.hidden = open;
    proofs.replaceChildren();
    if (open) {
      root.classList.remove('focused');
      if (!works[index].pieces) find('.study').setAttribute('aria-pressed','false');
      const grid = document.createElement('div');
      grid.className = 'proof-grid';
      works.forEach((art,n) => {
        const pick = document.createElement('button');
        pick.setAttribute('aria-label', art.pieces ? '展开系列，' + art.title + '，共 ' + art.pieces.length + ' 幅' : '第 ' + (n+1) + ' 幅，' + art.title);
        pick.dataset.n = n;
        if (n === index) pick.setAttribute('aria-current','true');
        if (art.pieces) {
          pick.className = 'album';
          pick.append(seriesPile(art,artwork,true));
        } else pick.append(artwork(art));
        grid.append(pick);
      });
      proofs.append(grid);
      fitOverview();
      const selected = grid.querySelector('[aria-current]');
      grid.scrollTop = selected.getBoundingClientRect().top - grid.getBoundingClientRect().top - grid.clientHeight / 2;
    }
    controls();
  }

  function changeList(list,n,grid,opening) {
    session++;
    turning = false;
    touch = null;
    works = list;
    index = n;
    root.classList.remove('focused');
    root.classList.toggle('collected',works.some(w => w.src || w.pieces));
    prints.replaceChildren(print(index));
    overview(grid);
    unfold(stack, opening);
    (grid ? find('.proof-grid [aria-current]') : find('.study')).focus({preventScroll:true});
  }

  async function turn(target) {
    if (turning || stack.hidden || !proofs.hidden || target < 0 || target >= works.length || target === index) return;
    const token = session;
    turning = true;
    if (works[target].pieces) root.classList.remove('focused');
    const old = prints.firstElementChild;
    const next = print(target);
    const sign = Math.sign(target - index);
    index = target;
    const keepFocus = old.contains(document.activeElement);
    old.inert = true;
    prints.prepend(next);
    controls();
    if (!reduced.matches) {
      const opts = {duration: 490, fill: 'both', easing: 'cubic-bezier(.38,.05,.19,1)'};
      const solo = root.classList.contains('focused');
      const angle = (index % 2 ? 6 : -5) * sign;
      const lift = old.animate([
        {transform:'none', opacity:1},
        {transform: 'translateY(' + (-sign*65) + '%) rotate(' + (solo ? 0 : angle) + 'deg)', opacity:0}
      ],opts);
      const lower = next.animate([{transform:'translateY(' + sign*7 + '%)', opacity:.21}, {transform:'none', opacity:1}],opts);
      await Promise.allSettled([lift.finished,lower.finished]);
      if (token !== session) return;
      lift.cancel();
      lower.cancel();
    }
    old.remove();
    if (keepFocus) next.querySelector('button').focus({preventScroll:true});
    turning = false;
  }

  function showPrints() {
    if (!wall || !stack.hidden) return;
    wall.settle();
    skip.hidden = true;
    prints.replaceChildren(print(index));
    stack.hidden = false;
    controls();
    if (!reduced.matches) stack.animate([
      {opacity:0, transform:'translateY(6vh) rotate(-3deg)'},
      {opacity:1, transform:'none'}
    ],{duration:510, easing:'cubic-bezier(.19,.72,.19,1)'});
  }

  async function enter(image, animate) {
    const token = ++session;
    photo = image;
    const rect = image.getBoundingClientRect();
    index = 0;
    stack.hidden = true;
    status.textContent = '';
    root.classList.add('collected');
    canvas.width = canvas.clientWidth;
    canvas.height = canvas.clientHeight;
    // Keep the clicked strip still while any outstanding atlases decode.
    if (animate) canvas.getContext('2d').drawImage(photo, rect.left, rect.top, rect.width, rect.height);
    const loaded = await inkStudies.load();
    if (token !== session) return;
    works = paintingIndex(loaded);
    series.reset(works);
    const failed = !loaded.some(w => w.eyes.length === 2);
    folio.hidden = failed;
    if (failed) {
      stack.hidden = false;
      find('.down').hidden = find('.up').hidden = true;
      const warning = document.createElement('div');
      warning.className = 'impression';
      warning.textContent = '图集暂时未能载入，请刷新重试';
      prints.replaceChildren(warning);
      return;
    }
    wall = makeEyeWall(canvas,loaded);
    wall.layout(photo, photo.getBoundingClientRect());
    if (animate) {
      skip.hidden = false;
      wall.run(showPrints);
    } else showPrints();
  }

  function exit(complete) {
    const token = ++session;
    root.inert = true;
    skip.hidden = true;
    wall?.stop();

    // Once just the original photograph remains, fade the white canvas
    // into the matching strip on the index, revealing the letters around it.
    function revealIndex() {
      exitAnimation = root.animate({opacity:[1,0]}, {duration:310, easing:'ease-out', fill:'forwards'});
      exitAnimation.onfinish = complete;
    }
    function openEyes() {
      if (token !== session) return;
      stack.hidden = true;
      exitAnimation?.cancel();
      if (wall) wall.run(revealIndex, true);
      else revealIndex();
    }
    if (stack.hidden) return openEyes();
    const style = getComputedStyle(stack);
    exitAnimation = stack.animate([
      {opacity:style.opacity, transform:style.transform},
      {opacity:0, transform:'translateY(6vh) rotate(-3deg)'}
    ], {duration:310, easing:'ease-in', fill:'forwards'});
    exitAnimation.onfinish = openEyes;
  }

  function leave() {
    session++;
    exitAnimation?.cancel();
    exitAnimation = null;
    root.inert = false;
    wall?.stop();
    wall = null;
    touch = null;
    turning = false;
    root.classList.remove('focused');
    stack.classList.remove('all');
    skip.hidden = proofs.hidden = stack.hidden = true;
    prints.hidden = false;
    prints.replaceChildren();
    proofs.replaceChildren();
    canvas.width = 1;
    canvas.height = 1;
  }

  function resize() {
    if (!wall || root.hidden || root.inert) return;
    wall.layout(photo, photo.getBoundingClientRect());
    if (stack.hidden) showPrints();
    else wall.settle();
    fitOverview();
  }

  window.addEventListener('resize',resize);
  skip.addEventListener('click',showPrints);
  find('.up').addEventListener('click', () => turn(index - 1));
  find('.down').addEventListener('click', () => turn(index + 1));
  prints.addEventListener('click',e => {
    if (e.target.closest('.study, .series-size')) focusWork();
  });
  folio.addEventListener('click', () => overview(proofs.hidden));
  proofs.addEventListener('click',e => {
    const pick = e.target.closest('[data-n]');
    if (!pick) return;
    if (works[Number(pick.dataset.n)].pieces) return series.open(Number(pick.dataset.n),true);
    overview(false);
    folio.focus({preventScroll:true});
    turn(Number(pick.dataset.n));
  });
  root.addEventListener('wheel',e => {
    if (!wall || e.ctrlKey || e.metaKey || !proofs.hidden) return;
    e.preventDefault();
    const now = performance.now();
    if (now - lastWheel > 165) { wheel = 0; wheeled = false; }
    lastWheel = now;
    if (turning || stack.hidden || wheeled) return;
    wheel += e.deltaY * (e.deltaMode ? 18 : 1);
    if (Math.abs(wheel) >= 10) {
      wheeled = true;
      turn(index + Math.sign(wheel));
    }
  },{passive:false});
  root.addEventListener('touchstart',e => {
    touch = wall && e.touches.length === 1 && proofs.hidden && !stack.hidden ? e.touches[0] : null;
  },{passive:true});
  root.addEventListener('touchcancel', () => { touch = null; });
  root.addEventListener('touchend',e => {
    if (!touch) return;
    const delta = touch.clientY - e.changedTouches[0].clientY;
    const dx = touch.clientX - e.changedTouches[0].clientX;
    touch = null;
    if (Math.abs(delta) < Math.max(32, Math.abs(dx))) return;
    e.preventDefault();
    turn(index + Math.sign(delta));
  },{passive:false});
  document.addEventListener('keydown', e => {
    if (root.hidden || root.inert || !wall || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') {
      if (!proofs.hidden) { overview(false); folio.focus({preventScroll:true}); }
      else if (root.classList.contains('focused')) focusWork();
      else if (series.title && !stack.hidden) series.close();
      else return;
    } else if (stack.hidden && ['Enter',' '].includes(e.key)) {
      showPrints();
    } else if (!stack.hidden && proofs.hidden && ['ArrowDown','ArrowUp'].includes(e.key)) {
      if (!e.repeat) turn(index + (e.key === 'ArrowDown' ? 1 : -1));
    } else return;
    e.preventDefault();
  });
  return { root, enter, exit, leave };
})();
