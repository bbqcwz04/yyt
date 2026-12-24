// Keep the photograph in its original position. Each row is built from 17:2
// strips, all the way past the viewport edges. Only the order of arrival varies.
function makeEyeWall(canvas, studies) {
  const ctx = canvas.getContext('2d');
  const ratio = 17 / 2;
  const clamp = x => Math.min(1, Math.max(0, x));
  const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const closeAt = 2510, closedAt = 2840, fadeAt = 2990, end = 3380;
  let cells, width, height, request;
  let position = 0, count = 0;

  function layout(photo, origin) {
    stop();
    position = count = 0;
    width = Math.max(1,canvas.clientWidth);
    height = Math.max(1,canvas.clientHeight);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    // Separate the layout seed from the timing so the colour composition
    // stays stable on repeated visits.
    let seed = 164;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const h = Math.max(1, Math.round(origin.height || Math.min(width * .25, 360) / ratio));
    const w = Math.max(1, Math.round(origin.width || h * ratio));
    const x = Math.round(origin.width ? origin.left : width * .43 - w / 2);
    const y = Math.round(origin.height ? origin.top : height * .54 - h / 2);
    const anchor = { x, y, w, h, photo, color: '#949494', eyes: [.225,.782], span: .134, start: -200 };
    const strips = [];
    const row = (left, top, span, high, center = false) => {
      for (let j = left; j < width; j += span) {
        if (j + span <= 0 || (center && j === x)) continue;
        strips.push({ x: j, y: top, w: span, h: high });
      }
    };
    row(x - Math.ceil(x / w) * w, y, w, h, true);
    const base = Math.min(width, Math.max(width * .42, height * .8));
    for (const direction of [-1, 1]) {
      let edge = direction === -1 ? y : y + h;
      let i = 0;
      while (direction === -1 ? edge > 0 : edge < height) {
        const span = Math.max(1,Math.round(base * (.87 + random() * .22)));
        const high = Math.max(1, Math.round(span / ratio));
        const shift = span > width * .66 && i % 2 === 0 ? (width - span) / 2 : -span * (.08 + .78 * random());
        let start = Math.round(shift);
        while (start > 0) start -= span;
        if (direction === -1) edge -= high;
        row(start, edge, span, high);
        if (direction === 1) edge += high;
        i++;
      }
    }

    // Reserve the single eye and the patch for two fully visible strips.
    const visible = b => (Math.min(width, b.x + b.w) - Math.max(0, b.x)) / b.w *
      (Math.min(height, b.y + b.h) - Math.max(0, b.y)) / b.h;
    strips.sort((a, b) => visible(b) - visible(a));
    const regular = studies.filter(s => s.eyes.length === 2);
    const odd = studies.filter(s => s.eyes.length === 1);
    const assigned = [];
    const used = new Set();
    strips.forEach((b, rank) => {
      const neighbours = assigned.filter(a => Math.abs(a.x + a.w / 2 - b.x - b.w / 2) < (a.w + b.w) * .51 &&
        Math.abs(a.y + a.h / 2 - b.y - b.h / 2) < (a.h + b.h) * .51);
      if (used.size >= regular.length) used.clear();
      const score = s => (used.has(s) ? 12 : 0) + random() + neighbours.reduce((n, a) =>
        n + (a.art === s ? 40 : a.art.family === s.family ? 1.5 : 0) + (s.strong && a.art.strong ? 2 : 0), 0);
      const special = rank === 2 ? odd[0] : rank === 8 ? odd[1] : null;
      const art = special || regular.map(s => [score(s), s]).sort((a,b) => a[0] - b[0])[0][1];
      if (!special) used.add(art);
      // At cropped edges a very wide or tall viewport may need extra
      // fragments. Give those a reversed gaze and a second ink value.
      const reverse = assigned.some(a => a.art === art);
      const color = reverse ? art.color.replace(/\w\w/g, hex =>
        Math.round(parseInt(hex,16) * .84 + 34).toString(16)) : art.color;
      const eyes = reverse ? art.eyes.map(v => 1 - v) : art.eyes;
      Object.assign(b, {art, color, eyes, span:art.span, reverse});
      const distance = Math.hypot((b.x + b.w / 2 - x - w / 2) / width, (b.y + b.h / 2 - y - h / 2) / height);
      b.order = distance * .78 + Math.random() * .55 + (visible(b) < .2 ? .42 : 0);
      assigned.push(b);
    });
    strips.sort((a,b) => a.order - b.order);
    let weight = 0;
    strips.forEach((b,i) => {
      b.start = weight;
      weight += (.55 + Math.random()) * (.06 + (1 - i / strips.length) ** 4);
    });
    for (const b of strips) b.start = 240 + 1990 * b.start / weight;
    cells = [anchor, ...strips];
  }

  function block(b) {
    ctx.fillStyle = b.color;
    ctx.fillRect(b.x, b.y, b.w, b.h);
  }

  function draw(b) {
    if (b.photo) ctx.drawImage(b.photo, b.x, b.y, b.w, b.h);
    else if (b.reverse) {
      ctx.save();
      block(b);
      ctx.translate(b.x + b.w, b.y);
      ctx.scale(-1,1);
      ctx.globalAlpha = .84;
      b.art.draw(ctx, 0, 0, b.w, b.h);
      ctx.restore();
    }
    else b.art.draw(ctx, b.x, b.y, b.w, b.h);
  }

  // The pigment closes over each stationary iris. The upper lid travels
  // further than the lower one, ending on a curved dry-ink lash line.
  function lids(b, amount) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.beginPath();
    ctx.rect(0, 0, b.w, b.h);
    ctx.clip();
    const half = b.span * b.w;
    const line = b.h * .52;
    const tip = line - b.h * .065;
    const bow = line + b.h * .23;
    const top = bow - (1 - amount) * 1.74 * b.h;
    const bottom = bow + (1 - amount) * 1.08 * b.h;
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.rect(0, 0, b.w, b.h);
    for (const eye of b.eyes) {
      const cx = eye * b.w;
      ctx.moveTo(cx - half, tip);
      ctx.quadraticCurveTo(cx, top, cx + half, tip);
      ctx.quadraticCurveTo(cx, bottom, cx - half, tip);
      ctx.closePath();
    }
    ctx.globalAlpha = smooth(amount * 1.25);
    ctx.fill('evenodd');
    for (const eye of b.eyes) {
      const cx = eye * b.w;
      ctx.fillStyle = b.art?.ink || '#252325';
      ctx.beginPath();
      ctx.moveTo(cx - half, tip);
      ctx.quadraticCurveTo(cx, top, cx + half, tip);
      ctx.quadraticCurveTo(cx, top + b.h * .10, cx - half, tip);
      ctx.fill();
    }
    ctx.restore();
  }

  function stop() {
    cancelAnimationFrame(request);
  }

  function settle() {
    stop();
    position = end;
    count = cells.length;
    ctx.globalAlpha = 1;
    cells.forEach(block);
  }

  // A single timeline lets the same lids lift and the same strips leave in
  // reverse order, even when the visitor backs out halfway through the intro.
  function paint(time) {
    if (time >= closeAt || position >= closeAt) {
      const closed = smooth((time - closeAt) / (closedAt - closeAt));
      const fade = smooth((time - fadeAt) / (end - fadeAt));
      for (const b of cells) {
        draw(b);
        if (closed) lids(b, closed);
        if (fade) {
          ctx.globalAlpha = fade;
          block(b);
          ctx.globalAlpha = 1;
        }
      }
      count = cells.length;
    }
    // Only touch strips that cross the playhead. The photo starts before 0.
    while (count && cells[count - 1].start > time) {
      const b = cells[--count];
      ctx.clearRect(b.x, b.y, b.w, b.h);
    }
    while (count < cells.length && cells[count].start <= time) draw(cells[count++]);
    position = time;
  }

  function run(complete, reverse = false) {
    stop();
    const start = performance.now();
    const from = position;
    function frame(now) {
      const elapsed = Math.max(0, now - start);
      const time = reverse ? Math.max(0, from - elapsed * 1.5) : Math.min(end, from + elapsed);
      paint(time);
      if (time === (reverse ? 0 : end)) return complete();
      request = requestAnimationFrame(frame);
    }
    frame(start);
  }

  return {layout, run, settle, stop};
}
