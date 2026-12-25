// Each position is one article wide. Keep the fractional part for the
// moving titles and the canvas, then wrap the article number at either end.
const writing = (() => {
  const root = document.querySelector('main > .writing');
  const find = s => root.querySelector(s);
  const strip = find('.word-strip');
  const eye = find('.word-eye');
  const canvas = find('canvas');
  const track = find('.word-titles');
  const cue = find('.word-cue');
  const label = find('.writing-label');
  const reader = find('.word-reader');
  const article = find('article');
  const home = find('.home');
  const back = find('.series-back');
  const pages = find('.word-pages');
  const [prev,next] = pages.querySelectorAll('button');
  const [left,right] = strip.querySelectorAll('.bar');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const sample = window.YYTWritings.length === 0;
  const entries = sample ? writingSamples() : window.YYTWritings;
  const length = entries.length;
  const count = Math.min(6,length);
  const normal = n => ((n % length)+length) % length;
  const number = n => String(n+1).padStart(2,'0');
  const portrait = writingPortrait(canvas, find('img'), entries);
  const glide = 'cubic-bezier(.23,.75,.22,1)';
  const buttons = [];
  let position=0, target=0, lastStart, frame=0, lastFrame=0;
  let reading=-1, hover=-1, drag=null, suppressClick=false, wheelEnd;
  let lensFrame=0;
  const slotWidth = () => strip.getBoundingClientRect().width/count;
  const ready = () => !root.hidden && !root.inert;

  strip.style.setProperty('--count',count);
  left.hidden=right.hidden=length<2;
  for (let n=0;n<=count;n++) {
    const b=document.createElement('button');
    if(n===count){
      b.tabIndex=-1;
      b.setAttribute('aria-hidden','true');
    }
    b.append(document.createElement('b'),document.createElement('span'));
    track.append(b);
    buttons.push(b);
  }

  function paint(value) {
    const start=Math.floor(value);
    const shift=value-start;
    position=value;
    if (start!==lastStart) {
      buttons.forEach((btn,i)=>{
        const n=normal(start+i);
        btn.dataset.n=n;
        btn.firstElementChild.textContent=number(n);
        btn.lastElementChild.textContent=entries[n].title;
        btn.setAttribute('aria-label',entries[n].title);
      });
      lastStart=start;
    }
    buttons[count].hidden=shift===0;
    track.style.transform='translateX('+(-shift*100/count)+'%)';
    const current=reading<0 ? hover : normal(reading-start);
    portrait.draw(value,current);
  }

  function clearHint(){
    cancelAnimationFrame(lensFrame);
    if(hover<0)return;
    buttons[hover].classList.remove('active');
    hover=-1;
    cue.textContent='';
    portrait.draw(position);
  }
  function hint(button,event){
    if (reading>=0 || frame || drag || position%1 || !button || root.inert) return;
    const i=buttons.indexOf(button);
    if(i<0 || i>=count)return;
    if(i!==hover){
      clearHint();
      hover=i;
      button.classList.add('active');
      const title=button.lastElementChild;
      const clipped=title.scrollWidth>title.clientWidth || title.scrollHeight>title.clientHeight;
      cue.textContent=clipped ? title.textContent : portrait.cue(+button.dataset.n) || '';
      if(!reduced.matches)cue.animate({opacity:[0,1]},{duration:235});
    }
    const r=canvas.getBoundingClientRect();
    const lens=event && event.clientY<r.bottom && event.clientY>=r.y ?
      {x:(event.clientX-r.x)/r.width,y:(event.clientY-r.y)/r.height}:null;
    cancelAnimationFrame(lensFrame);
    lensFrame=requestAnimationFrame(()=>portrait.draw(position,i,lens));
  }

  function stop() {
    clearTimeout(wheelEnd);
    cancelAnimationFrame(frame);
    frame=lastFrame=0;
    drag=null;
    root.classList.remove('moving');
    clearHint();
  }

  function tick(now) {
    const dt=lastFrame?Math.min(50,now-lastFrame):16;
    lastFrame=now;
    const delta=target-position;
    if(Math.abs(delta)<.001 || reduced.matches){
      paint(target);
      frame=lastFrame=0;
      if(!drag && Number.isInteger(target))root.classList.remove('moving');
      return;
    }
    paint(position+delta*(1-Math.exp(-dt/92)));
    frame=requestAnimationFrame(tick);
  }
  function slide(to) {
    if(length<2)return;
    clearHint();
    root.classList.add('moving');
    target=to;
    if(!frame)frame=requestAnimationFrame(tick);
  }
  function step(direction) {
    clearTimeout(wheelEnd);
    slide(Math.round(target)+direction);
  }
  function settle(){
    stop();
    target=Math.round(position);
    paint(target);
  }

  // A mouse wheel, a horizontal trackpad, and dragging all use the
  // same unbounded coordinate. Snap only after the gesture ends.
  root.addEventListener('wheel',e=>{
    if(!ready() || reading>=0 || drag || e.ctrlKey || e.metaKey || length<2)return;
    e.preventDefault();
    const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
    if(!delta)return;
    const pixels=delta*(e.deltaMode===1?25:e.deltaMode===2?innerWidth:1);
    const move=Math.max(-2,Math.min(2,pixels/Math.max(90,slotWidth()*.78)));
    slide(target+move);
    clearTimeout(wheelEnd);
    wheelEnd=setTimeout(()=>slide(Math.round(target)),130);
  },{passive:false});

  root.addEventListener('pointerdown',e=>{
    if(!ready() || !e.isPrimary || e.button!==0 || e.target.closest('.bar,.home'))return;
    suppressClick=false;
    if(reading>=0 || length<2)return;
    settle();
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:position};
  });
  root.addEventListener('pointermove',e=>{
    if(!ready())return;
    if(!drag){
      if(e.pointerType!=='touch')hint(e.target.closest('.word-titles button'),e);
      return;
    }
    if(e.pointerId!==drag.id)return;
    const dx=drag.x-e.clientX,dy=drag.y-e.clientY;
    if(!drag.axis){
      if(Math.max(Math.abs(dx),Math.abs(dy))<6)return;
      drag.axis=Math.abs(dx)>=Math.abs(dy)?'x':'y';
      root.setPointerCapture(e.pointerId);
      suppressClick=true;
      root.classList.add('moving');
    }
    const amount=drag.axis==='x'?dx:dy;
    paint(drag.start+amount/slotWidth());
  });
  function release(e){
    if(!drag || drag.id!==e.pointerId)return;
    const {start,axis}=drag;
    drag=null;
    if(axis){
      const distance=position-start;
      slide(Math.abs(distance)>.22 && Math.abs(distance)<.5?start+Math.sign(distance):Math.round(position));
    }
  }
  root.addEventListener('pointerup',release);
  root.addEventListener('pointercancel',release);
  root.addEventListener('lostpointercapture',e=>{if(e.target===root)release(e)});
  root.addEventListener('pointerleave',release);
  track.addEventListener('pointerleave',clearHint);
  track.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))hint(e.target)});
  track.addEventListener('focusout',clearHint);
  left.onclick=()=>step(-1);
  right.onclick=()=>step(1);

  function display(index) {
    settle();
    const from=eye.getBoundingClientRect();
    const first=reading<0;
    reading=index;
    if(normal(index-target)>=count)target=index;
    const slot=normal(index-target);
    root.classList.add('reading');
    home.hidden=true;
    back.hidden=reader.hidden=false;
    pages.hidden=length<2;
    paint(target);
    const work=entries[index];
    label.textContent=work.title;
    const title=document.createElement('h1');
    if(!reduced.matches && /^\p{Script=Han}{2,24}$/u.test(work.title)){
      title.setAttribute('aria-label',work.title);
      for(const char of work.title){
        const glyph=document.createElement('span');
        glyph.textContent=char;
        title.append(glyph);
      }
    }else title.textContent=work.title;
    article.replaceChildren(title,writingText.render(work.body));
    reader.scrollTop=0;
    prev.disabled=index===0;
    next.disabled=index===length-1;
    pages.querySelector('span').textContent=number(index)+' / '+number(length-1);
    buttons.forEach((b,i)=>b.setAttribute('aria-current',String(i===slot)));
    find('[role="status"]').textContent=work.title+'，'+pages.textContent;
    if(first)reader.focus({preventScroll:true,focusVisible:false});
    if(reduced.matches)return;
    const after=eye.getBoundingClientRect();
    if(first)eye.animate([{transform:mapRect(from,after)},{transform:'none'}],{duration:670,easing:glide});
    const glyphs=title.childElementCount ? Array.from(title.children) : [title];
    glyphs.forEach((el,i)=>{
      const origin=portrait.origin(index,el.textContent,i);
      const r=el.getBoundingClientRect();
      const dx=from.x+from.width*(slot+origin.x)/count-r.left-r.width/2;
      const dy=from.y+from.height*origin.y-r.top-r.height/2;
      el.animate([
        {opacity:0,transform:'translate('+dx+'px,'+dy+'px) scale(.24)',color:'#142ce2'},
        {opacity:1,transform:'none',color:'#070707'}
      ],{duration:first?635:350,delay:i*Math.min(first?48:22,260/glyphs.length),easing:glide,fill:'backwards'});
    });
    // Long manuscripts should not have to wait for all paragraphs to enter.
    Array.from(article.children).slice(1,9).forEach((p,n)=>{
      p.animate([{opacity:0,transform:'translateY(-7px)'},{opacity:1,transform:'none'}],
        {duration:390,delay:(first?300:35)+50*n,easing:glide,fill:'backwards'});
    });
  }

  function showIndex(animate=false) {
    const from=eye.getBoundingClientRect();
    const selected=reading;
    reading=-1;
    root.classList.remove('reading');
    home.hidden=false;
    back.hidden=pages.hidden=reader.hidden=true;
    label.textContent=sample?'试读　·　字像':'字　像';
    buttons.forEach(b=>b.removeAttribute('aria-current'));
    article.replaceChildren();
    portrait.measure(count);
    paint(target);
    if(selected<0 || !animate)return;
    buttons[normal(selected-target)]?.focus({preventScroll:true});
    if(!reduced.matches){
      const after=eye.getBoundingClientRect();
      eye.animate([{transform:mapRect(from,after)},{transform:'none'}],{duration:545,easing:glide});
      track.animate({opacity:[0,1]},{duration:330,delay:210,fill:'backwards'});
    }
  }

  // A single extra history step represents the reader, like a series.
  // Switching texts replaces that step. Back returns to the same part of the strip.
  function open(index) {
    if(index<0 || index>=length || index===reading)return;
    const state={writing:entries[index].id};
    if(reading<0)history.pushState(state,'',location.href);
    else history.replaceState(state,'',location.href);
    display(index);
  }
  function close(){
    if(history.state?.writing)history.back();
    else showIndex(true);
  }
  window.addEventListener('popstate',e=>{
    if(root.hidden || location.hash!=='#writing')return;
    const n=entries.findIndex(w=>w.id===e.state?.writing);
    if(n>=0)display(n);
    else if(reading>=0)showIndex(true);
  });
  track.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b || (suppressClick && e.detail))return;
    const n=+b.dataset.n;
    if(n===reading)close();
    else open(n);
  });
  back.onclick=close;
  prev.onclick=()=>open(reading-1);
  next.onclick=()=>open(reading+1);
  document.addEventListener('keydown',e=>{
    if(!ready() || e.ctrlKey || e.altKey || e.metaKey)return;
    const direction={ArrowLeft:-1,ArrowRight:1}[e.key];
    if(e.key==='Escape' && reading>=0)close();
    else if(direction){
      if(reading<0)step(direction);
      else if(!e.repeat)open(reading+direction);
    }else return;
    e.preventDefault();
  });
  function mapRect(a,b){
    return 'translate('+(a.x-b.x)+'px,'+(a.y-b.y)+'px) scale('+(a.width/b.width)+')';
  }
  // The photo and its typeset counterpart share one optical transform.
  // While both are still moving, individual strokes come into focus.
  function develop(image, signature, returning){
    settle();
    root.classList.add('forming');
    const from=image.getBoundingClientRect(),to=eye.getBoundingClientRect();
    const options={duration:1760,fill:'both',direction:returning?'reverse':'normal'};
    const animations=[
      eye.animate([{transform:mapRect(from,to)},{transform:'none'}],
        {...options,easing:'cubic-bezier(.48,.06,.16,1)'}),
      canvas.animate([
        {opacity:0,filter:'blur(1.8px)'},
        {offset:.18,opacity:.03,filter:'blur(1.45px)'},
        {offset:.48,opacity:.52,filter:'blur(.85px)'},
        {offset:.76,opacity:.94,filter:'blur(.18px)'},
        {opacity:1,filter:'blur(0px)'}
      ],options),
      signature.animate([{opacity:1},{opacity:0,offset:.2},{opacity:0}],options)
    ];
    for(const el of [home,label,left,right,track]){
      animations.push(el.animate([{opacity:0},{offset:.66,opacity:0},{opacity:1}],options));
    }
    return animations;
  }
  function enter(){
    target=0;
    showIndex();
    const initial=entries.findIndex(w=>w.id===history.state?.writing);
    if(initial>=0)display(initial);
  }
  function leave(){
    stop();
    reading=-1;
    article.replaceChildren();
  }
  window.addEventListener('resize',()=>{
    if(root.hidden)return;
    settle();
    if(reading<0)portrait.measure(count);
    paint(target);
  });
  return {root,enter,leave,develop};
})();

// Only used until Writing/ has a first manuscript. Never mixed with the real catalog.
function writingSamples() {
  return [
    {
      "id": "sample-0",
      "title": "雨停以前",
      "body": "一阵雨落在马路对面。我站的这一边，有人在晒被子。\n\n卖报纸的人用一只手收摊，另一只手还在替我指路。我点头。他接着指。\n\n绿灯亮了两次。过街的人纷纷到了我这里，把伞合起来，仿佛交出一件证物。\n\n在第三次绿灯以前，我决定相信他。"
    },
    {
      "id": "sample-1",
      "title": "鲸在八楼",
      "body": "八楼住着一头鲸。大家都知道，只有物业一直说是水管。\n\n每周三的下午，它贴着天花板缓慢地游过去。我家的吊灯就开始往南边倒。\n\n今年春天，楼里换了新的水管。那天晚上，整栋楼出奇地安静。\n\n快睡着的时候，楼下有人拿扫帚柄敲了敲我家的地板。"
    },
    {
      "id": "sample-2",
      "title": "岛上来信",
      "body": "寄信的人把邮票贴在了海上。\n\n小岛印在明信片的右上角，被一枚方方正正的鸟盖住了一半。\n\n我从水壶里倒了点热水，用蒸气把邮票揭下来，想看看他现在住的地方。\n\n底下还有一层海。"
    },
    {
      "id": "sample-3",
      "title": "信号不好",
      "body": "有半句话一直没到。你那边的风倒是一阵接一阵，过得很顺利。\n\n我把电话举到窗边。两阵风遇见了，我在旁边等着。\n\n很久以后电话响起来，屏幕上是一个陌生号码。\n\n“……也可以。”"
    },
    {
      "id": "sample-4",
      "title": "零点零一分",
      "body": "钟慢了一分钟。为了等它，饭桌上的人又坐了一会儿。\n\n有人剥了一只橘子，分给还没有睡着的人。一共七瓣，刚好。\n\n楼下的人已经开始过明年了。烟花的光一闪一闪，把每个人的手照得很亮。\n\n我用这一分钟记住了他们的手。"
    },
    {
      "id": "sample-5",
      "title": "梦的收据",
      "body": "请保留这张收据。墨水会在醒来后的十五分钟内慢慢消失。\n\n您借走的物品如下。一辆没有刹车的自行车，两条上坡路，一整个下午。\n\n自行车已经归还。路也已经收好。\n\n下午呢？"
    }
  ];
}
