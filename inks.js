// Eye studies for the opening sequence, also shown as an example print series.
// Row numbers are one-based. Colours are selected pigments, not pixel averages.
const inkStudies = (() => {
  const sheets = new Map();
  const pairs = [.28,.725];
  const list = [
    // atlas, row, name, ground, colour family, centres, half lid width
    ['e',2,'斜照', '#b0c0d4','blue', [.266,.74], .111],
    ['f',4,'午后', '#c88765','clay', pairs,.157],
    ['a',2,'正红', '#bf4130','red!', [.263,.728], .146],
    ['e',1,'风吹过来', '#e7d8a5','wheat', pairs,.10],
    ['b',5,'低分辨率', '#508f97','blue', [.297,.705],.13],
    ['f',8,'正午', '#e4ae29','wheat!', pairs,.168],
    ['c',7,'两端', '#b4c3a7','green', [.28,.713],.203],
    ['e',5,'借过', '#eae5d8','chalk', [.292,.70], .078],
    ['d',7,'不语', '#dac9b5','clay', [.254,.766],.164],
    ['f',1,'蓝移', '#697fa5','blue', pairs,.18],
    ['c',4,'独白', '#86627b','plum', [.50],.175],
    ['e',3,'仰望', '#edc9c6','pink', [.284,.719], .084],
    ['b',6,'着火', '#aa3b28','red!', [.311,.684],.125],
    ['c',2,'逆流', '#284560','blue!', [.26,.748],.184],
    ['d',5,'余烬', '#924736','red!', [.255,.749],.147],
    ['f',5,'向光', '#d98d92','pink', pairs,.153],
    ['e',6,'将眠', '#e3b795','clay', [.28,.722], .097],
    ['a',7,'青瓷', '#7fa6a0','green', [.29,.707], .121],
    ['f',7,'异瞳', '#af99bd','plum', pairs,.179],
    ['b',4,'涂鸦', '#d4bd71','wheat', [.29,.704],.123],
    ['e',8,'短暂停留', '#c3cad0','blue', [.29,.709],.118],
    ['c',6,'另一半', '#967b67','clay', [.298],.129],
    ['f',6,'浮光', '#98c9c1','green', pairs,.158],
    ['e',4,'醒着', '#bed1be','green', [.275,.732],.125],
    ['d',3,'琥珀', '#d59956','wheat', [.23,.765],.161],
    ['c',1,'折纸', '#ad6752','red', [.282,.742],.169],
    ['f',3,'春困', '#a3b38d','green', pairs,.149],
    ['e',7,'转念', '#c6b8d4','plum', [.28,.71], .094],
    ['b',3,'青苹果', '#a3b46e','green', [.297,.705],.143],
    ['f',2,'野火', '#dd653a','red!', [.284,.747],.176],
  ];

  const studies = list.map(([sheet, row, title, color, group, eyes = pairs, span = .145]) => {
    if (!sheets.has(sheet)) {
      const img = new Image();
      img.decoding = 'async';
      sheets.set(sheet, img);
    }
    const img = sheets.get(sheet);
    const draw = (ctx,x,y,w,h) => {
      if (!img.naturalWidth) return;
      const top = (row-1) * img.naturalHeight / 8;
      const bottom = row * img.naturalHeight / 8;
      const sw = Math.min(img.naturalWidth, (bottom - top - 4) * 8.5);
      const sh = sw / 8.5;
      ctx.drawImage(img, (img.naturalWidth - sw)/2, (top + bottom - sh)/2, sw, sh, x, y, w, h);
    };
    const rgb = color.slice(1).match(/../g).map(v => parseInt(v,16));
    const ink = rgb[0] + rgb[1] + rgb[2] < 300 ? '#e0d4ba' : 'rgb(' + rgb.map(c => Math.round(c*.29)).join(',') + ')';
    return {title, color, ink, eyes, span, draw, img, strong:group.endsWith('!'), family:group.replace('!','')};
  });

  let loading;
  function load() {
    if (!loading) {
      loading = Promise.all([...sheets].map(async ([key,img]) => {
        img.fetchPriority = 'low';
        img.src = 'assets/painting/eyes-' + key + '.jpg';
        try { await img.decode(); } catch { /* Skip a missing atlas, keep the route usable. */ }
      })).then(() => studies.filter(s => s.img.naturalWidth));
    }
    return loading;
  }
  return {load};
})();
