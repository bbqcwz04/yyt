// The text travels under a stationary map of light and shade. Only the
// visible columns and their immediate neighbours need typesetting.
function writingPortrait(canvas, photo, entries) {
  const ctx = canvas.getContext('2d');
  const tones = document.createElement('canvas');
  const tiles = new Map();
  const step = 15;
  let count, rows, columns, tileWidth, offset = 0;
  const clamp = x => Math.min(1, Math.max(0, x));
  const item = n => entries[(n % entries.length + entries.length) % entries.length];

  function measure(visible) {
    const cols = canvas.clientWidth < 680 ? 136 : 204;
    if (cols === columns && count === visible) return;
    count = visible;
    columns = cols;
    rows = columns / 8.5;
    canvas.width = columns * step;
    canvas.height = rows * step;
    tileWidth = canvas.width / count;
    tiles.clear();
    expose();
  }

  function expose() {
    if (!columns || !photo.naturalWidth) return;
    const light = tones.getContext('2d');
    // Work on a tiny grid, one sample per character. The display canvas
    // never needs to be read back while the reader is scrolling.
    tones.width = columns;
    tones.height = rows;
    light.imageSmoothingQuality = 'high';
    light.drawImage(photo, 0, 0, columns, rows);
    let pixels;
    try {
      pixels = light.getImageData(0, 0, columns, rows).data;
    } catch {
      // A local file URL can block pixel reads. Blend the actual image
      // over the moving type in that case, keeping navigation usable.
      tones.width = canvas.width;
      tones.height = canvas.height;
      light.globalAlpha = .72;
      light.drawImage(photo, 0, 0, canvas.width, canvas.height);
      light.globalAlpha = 1;
      draw(offset);
      return;
    }
    tones.width = canvas.width;
    tones.height = canvas.height;
    for (let i = 0; i < columns * rows; i++) {
      const dark = clamp((198 - pixels[i * 4]) / 170);
      const paper = 1 - .91 * clamp((dark - .55) * 2.05);
      const ink = 1 - Math.max(.05,clamp(dark * 1.9));
      const alpha = 1 - paper + ink;
      if (alpha <= 0) continue;
      const v = Math.round(255 * ink / alpha);
      light.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + alpha + ')';
      light.fillRect((i % columns)*step, Math.floor(i/columns)*step, step, step);
    }
    draw(offset);
  }

  function tileFor(entry) {
    if (tiles.has(entry)) return tiles.get(entry);
    const tile = document.createElement('canvas');
    const cols = Math.round(columns/count);
    tile.width = step*cols;
    tile.height = canvas.height;
    const c = tile.getContext('2d');
    c.fillStyle = 'white';
    c.fillRect(0, 0, tile.width, tile.height);
    c.fillStyle = '#050505';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '600 15px "Songti SC", "STSong", serif';
    const text = writingText.plain(entry.body.slice(0, 5000));
    const letters = Array.from((entry.title + text).replace(/\s/g, ''));
    for (let i=0; i<cols*rows; i++) {
      c.fillText(letters[i % letters.length], (i%cols+.5)*step, (Math.floor(i/cols)+.54)*step);
    }
    // A bounded cache keeps looping independent of library size.
    if (tiles.size >= count+3) tiles.delete(tiles.keys().next().value);
    const tileInfo = {tile, cols, letters, cue: text.split('\n').find(line => line.trim())?.split(/(?<=[。！？!?])/)[0].trim()};
    tiles.set(entry,tileInfo);
    return tileInfo;
  }

  function draw(position, highlight=-1, lens=null) {
    offset = position;
    const start = Math.floor(position);
    const shift = position - start;
    for (let i=0; i<count+(shift>0?1:0); i++) {
      const x = Math.round((i-shift)*tileWidth);
      const right = Math.round((i+1-shift)*tileWidth);
      ctx.drawImage(tileFor(item(start+i)).tile, x, 0, right-x, canvas.height);
    }
    ctx.drawImage(tones, 0, 0);
    if (highlight < 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighten';
    ctx.fillStyle = '#142ce2';
    ctx.fillRect(highlight*tileWidth, 0, tileWidth, canvas.height);
    if (lens) {
      const x = canvas.width*lens.x, y = canvas.height*lens.y;
      const left = tileWidth*highlight;
      const zoom = 2.65;
      ctx.beginPath();
      ctx.arc(x,y,canvas.height*.47,0,2*Math.PI);
      ctx.clip();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#fff';
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(tileFor(item(start+highlight)).tile, x+(left-x)*zoom, y-y*zoom, tileWidth*zoom,canvas.height*zoom);
      ctx.globalCompositeOperation = 'lighten';
      ctx.fillStyle = '#142ce2';
      ctx.fillRect(0,0,canvas.width,canvas.height);
    }
    ctx.restore();
  }
  // Trace each title character back to a visible occurrence in its column.
  function origin(index, character, order) {
    const {cols,letters}=tileFor(item(index));
    const limit=cols*rows;
    const start=Math.floor(limit*((order+1)*.618%1));
    for(let j=0;j<limit;j++) {
      const p=(start+j)%limit;
      if(letters[p%letters.length]===character)
        return {x:(p%cols+.5)/cols,y:(Math.floor(p/cols)+.5)/rows};
    }
    return {x:.5,y:.5};
  }
  photo.addEventListener('load',expose);
  return {measure, draw, origin, cue: n => tileFor(item(n)).cue};
}
