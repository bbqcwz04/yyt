const signature = document.querySelector('.signature');
const switches = signature.querySelectorAll('.switch');
const links = [...signature.querySelectorAll('a')];
const cover = document.querySelector('main > .placeholder');
const back = cover.querySelector('#return');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
let activeLink = null;
let fromIndex = false;
let transition;

function setPanel(id) {
  if (id === 'left') inkStudies.load();
  for (const button of switches) {
    const panel = document.getElementById(button.getAttribute('aria-controls'));
    const open = panel.id === id;
    button.setAttribute('aria-expanded', String(open));
    panel.inert = !open;
  }
}

document.addEventListener('click', event => {
  if (signature.inert || event.target.closest('a, .scene')) return;
  const button = event.target.closest('.switch[aria-expanded="false"]');
  setPanel(button?.getAttribute('aria-controls'));
});

function screenFor(link) {
  if (link.hash === '#photography') return exhibition.root;
  if (link.hash === '#painting') return painting.root;
  if (link.hash === '#writing') return writing.root;
  cover.querySelector('img').src = link.querySelector('img').src;
  cover.querySelector('h1').textContent = link.querySelector(':scope > span').textContent;
  return cover;
}

// The reflection is a non-interactive copy of the destination's opening frame.
// Each coordinate is relative to the cropped 17:2 strip, not the viewport.
for (const link of links) {
  if (!link.hasAttribute('data-pupil')) continue;
  const [x, y] = link.dataset.pupil.split(' ').map(Number);
  const image = link.querySelector('img');
  const miniature = screenFor(link).cloneNode(true);
  miniature.hidden = false;
  miniature.inert = true;
  miniature.removeAttribute('aria-labelledby');
  miniature.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
  const eye = document.createElement('div');
  eye.className = 'eye';
  eye.setAttribute('aria-hidden','true');
  eye.style.setProperty('--px', x * 100 + '%');
  eye.style.setProperty('--py', y * 100 + '%');
  image.replaceWith(eye);
  eye.append(image, miniature);
}

function sizeReflections() {
  for (const eye of signature.querySelectorAll('.eye')) {
    const rect = eye.getBoundingClientRect();
    if (!rect.width) continue;
    const scale = Math.min(.058 * rect.width / innerWidth, .335 * rect.height / innerHeight);
    eye.style.setProperty('--mini', scale);
  }
}
sizeReflections();
window.addEventListener('resize', sizeReflections);
const resizeEyes = new ResizeObserver(sizeReflections);
signature.querySelectorAll('.eye').forEach(eye => resizeEyes.observe(eye));

// Keep the scene and its eye on one optical axis. Exponential scaling keeps
// the view travelling through the pupil even over a 100x change of scale.
function travelThroughEye(link, page, returning = false) {
  const eye = link.querySelector('.eye');
  const strip = eye.getBoundingClientRect();
  const pupil = eye.querySelector('.scene').getBoundingClientRect();
  if (reduceMotion.matches || !pupil.width) return false;

  const cx = pupil.left + pupil.width / 2;
  const cy = pupil.top + pupil.height / 2;
  const initial = pupil.width / innerWidth;
  const offsetX = cx - innerWidth / 2;
  const offsetY = cy - innerHeight / 2;
  const x = (cx - strip.left) * 1360 / strip.width;
  const y = (cy - strip.top) * 160 / strip.height;
  const lens = eye.querySelector('img').cloneNode();
  lens.className = 'zoom-eye';
  lens.style.left = -x + 'px';
  lens.style.top = -y + 'px';
  lens.style.transformOrigin = x + 'px ' + y + 'px';
  document.body.append(lens);
  // The moving strip replaces the still one until the two match exactly.
  eye.style.visibility = 'hidden';
  page.classList.add('developing');

  const eyeFrames = [];
  const pageFrames = [];
  for (let frame = 0; frame <= 60; frame++) {
    const t = frame / 60;
    const u = t * t * (3 - 2 * t);
    const scale = Math.pow(initial, 1 - u);
    const travel = Math.pow(1 - u, 3);
    const dx = offsetX * travel;
    const dy = offsetY * travel;
    const zoom = strip.width / 1360 * scale / initial;
    eyeFrames.push({transform: 'translate(' + (innerWidth / 2 + dx) + 'px,' + (innerHeight / 2 + dy) + 'px) scale(' + zoom + ')'});
    pageFrames.push({transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + scale + ')'});
  }
  // Begin with the identical soft reflection. Let the eye dissolve into
  // white before the outer edges of the page become fully visible.
  const options = {duration: 1250, fill: 'both', direction: returning ? 'reverse' : 'normal'};
  const eyeGone = .82;
  const animations = [
    lens.animate(eyeFrames, options),
    page.animate(pageFrames, options),
    lens.animate([{offset: .55, opacity: 1}, {offset: eyeGone, opacity: 0}, {opacity: 0}], options),
    page.animate([
      {offset: .23, opacity: getComputedStyle(page).opacity},
      {offset: .56, opacity: .51, filter: 'grayscale(.85) blur(1.25vmin)'},
      {offset: eyeGone, opacity: .96, '--focus': 0, filter: 'grayscale(.2) blur(.32vmin)'},
      {opacity: 1, '--focus': 1, filter: 'grayscale(0) blur(0px)'}
    ], options),
    signature.animate([{opacity:1},{opacity:0,offset:.16},{opacity:0}], options)
  ];
  playTransition(link, page, returning, animations, () => {
    page.classList.remove('developing');
    lens.remove();
    eye.style.removeProperty('visibility');
  });
  return true;
}

function travelToWriting(link, returning) {
  const image = link.querySelector('img');
  const animations = writing.develop(image, signature, returning);
  image.style.visibility = 'hidden';
  playTransition(link, writing.root, returning, animations, () => {
    image.style.removeProperty('visibility');
    writing.root.classList.remove('forming');
  });
}

// Keep the whole scene mounted until its last frame, including on history back.
function playTransition(link, page, returning, animations, cleanup) {
  page.inert = true;
  const finish = () => {
    if (transition?.finish !== finish) return;
    transition = null;
    page.inert = false;
    cleanup();
    animations.forEach(animation => animation.cancel());
    if (returning) restoreIndex(link);
  };
  transition = {
    finish,
    reverse() {
      returning = true;
      animations.forEach(animation => animation.reverse());
    }
  };
  animations[0].onfinish = finish;
}

function hideSections() {
  if (!painting.root.hidden) painting.leave();
  if (!writing.root.hidden) writing.leave();
  cover.hidden = exhibition.root.hidden = painting.root.hidden = writing.root.hidden = true;
}

function restoreIndex(link) {
  hideSections();
  if (link.hash === '#photography') exhibition.reset();
  signature.inert = false;
  link.focus({preventScroll:true});
}

function exitSection(link) {
  // Keep the current photograph (or its overview) intact until it is tiny.
  if (['#photography', '#writing'].includes(link.hash) && !reduceMotion.matches) {
    if (transition?.reverse) return transition.reverse();
    if (link.hash === '#writing') return travelToWriting(link, true);
    if (travelThroughEye(link, exhibition.root, true)) return;
  }
  transition?.finish();
  if (link.hash === '#painting' && !reduceMotion.matches) {
    const finish = () => {
      if (transition?.finish !== finish) return;
      transition = null;
      restoreIndex(link);
    };
    transition = {finish};
    painting.exit(finish);
  } else restoreIndex(link);
}

function showRoute(event) {
  const link = links.find(item => item.hash === location.hash);
  if (!link) {
    document.title = 'YYT';
    const previous = activeLink;
    activeLink = null;
    if (previous) exitSection(previous);
    return;
  }

  transition?.finish();
  const gap = link.closest('.gap');
  const entering = !activeLink && !gap.inert;
  hideSections();
  fromIndex = Boolean(event && !new URL(event.oldURL).hash);
  activeLink = link;
  // Leave the actual index laid out beneath the section. Even on a deep link
  // or after a resize, both animations can measure their real destination.
  signature.inert = true;
  if (gap.inert) setPanel(gap.id);
  sizeReflections();
  const page = screenFor(link);
  if (page === exhibition.root) {
    exhibition.reset();
    exhibition.loadOriginal();
  }
  page.hidden = false;
  document.title = link.querySelector(':scope > span').textContent + ' — YYT';
  if (page === painting.root) {
    painting.enter(link.querySelector('img'), entering && !reduceMotion.matches);
  } else if (page === writing.root) {
    writing.enter();
    if (entering && !reduceMotion.matches) travelToWriting(link, false);
  } else if (entering) {
    travelThroughEye(link, page);
  }
}

function returnToIndex() {
  if (!activeLink) return;
  if (fromIndex) {
    history.back();
    return;
  }
  history.replaceState(null, '', location.href.split('#')[0]);
  showRoute();
}

window.addEventListener('hashchange', showRoute);
window.addEventListener('resize', () => transition?.finish());
back.addEventListener('click', returnToIndex);
exhibition.root.querySelector('.home').addEventListener('click', returnToIndex);
painting.root.querySelector('.home').addEventListener('click', returnToIndex);
writing.root.querySelector('.home').addEventListener('click', returnToIndex);
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || event.defaultPrevented) return;
  if (activeLink) {
    returnToIndex();
  } else if (!signature.inert) {
    const open = signature.querySelector('[aria-expanded="true"]');
    setPanel();
    open?.focus({preventScroll:true});
  }
});
showRoute();
