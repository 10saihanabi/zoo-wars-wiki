(() => {
  'use strict';
  const $ = id => document.getElementById('rel-'+id);
  const cards = new Map(window.ZOO_WIKI.cards.map(c => [c.slug,c]));
  const images = window.CARD_IMAGES || {};
  const colors = ['#334155','#dc2626','#2563eb','#16803d','#ca8a04','#9333ea','#64748b'];
  const NS = 'http://www.w3.org/2000/svg', W=1000,H=730, key='zoo-correlation-shared-draft-v1';
  const canvas=$('canvas'), title=$('title'), version=$('version');
  const copy = d => JSON.parse(JSON.stringify(d));
  const str = (v,max) => typeof v==='string'?v.slice(0,max):'';
  const uid = () => globalThis.crypto?.randomUUID?.() || 'n'+Date.now().toString(36)+Math.random().toString(36).slice(2,10);
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const blank=()=>({title:'環境相関図',version:window.ZOO_WIKI.currentVersion||'',nodes:[],edges:[]});
  function valid(raw) {
    if(!raw||!Array.isArray(raw.nodes)||!Array.isArray(raw.edges)||raw.nodes.length>65||raw.edges.length>100) throw Error('図のデータが無効です。');
    const result={title:str(raw.title,80),version:str(raw.version,20),nodes:[],edges:[]}, ids=new Set();
    for(const n of raw.nodes) {
      if(!n||typeof n.id!=='string'||!/^[a-zA-Z0-9_-]{1,64}$/.test(n.id)||ids.has(n.id)||!['card','text','group'].includes(n.type)||!Number.isFinite(n.x)||!Number.isFinite(n.y)||(n.type==='card'&&!cards.has(n.slug))) throw Error('素材のデータが無効です。');
      ids.add(n.id); result.nodes.push({id:n.id,type:n.type,slug:n.type==='card'?n.slug:'',x:clamp(n.x,25,W-25),y:clamp(n.y,25,H-25),label:str(n.label,100),color:colors.includes(n.color)?n.color:colors[0],size:[.75,1,1.3,1.7,2.2].includes(n.size)?n.size:1});
    }
    const edgeIds=new Set();
    for(const e of raw.edges) {
      if(!e||typeof e.id!=='string'||!/^[a-zA-Z0-9_-]{1,64}$/.test(e.id)||ids.has(e.id)||edgeIds.has(e.id)||!ids.has(e.from)||!ids.has(e.to)||e.from===e.to) throw Error('矢印のデータが無効です。');
      edgeIds.add(e.id); result.edges.push({id:e.id,from:e.from,to:e.to,label:str(e.label,100),color:colors.includes(e.color)?e.color:colors[0],style:['solid','dashed','double','line'].includes(e.style)?e.style:'solid'});
    }
    return result;
  }
  let data=blank(),selected=null,mode='select',from=null,undo=[],redo=[],drag=null,edgeDrag=null,remote=null,available=false,busy=false,dirty=false;
  const setStatus = s => $('status').textContent=s;
  const endpoint=window.ZOO_CORRELATION_CONFIG?.endpoint;
  function saveDraft(){try{localStorage.setItem(key,JSON.stringify({data,remote,dirty}));}catch{}}
  function setData(d,r=null,unsaved=true){data=valid(d); remote=r;dirty=unsaved;title.value=data.title;version.value=data.version;undo=[];redo=[];selected=null;from=null;setTool('select');saveDraft();render();}
  try{const saved=JSON.parse(localStorage.getItem(key)||'null');if(saved){data=valid(saved.data);remote=saved.remote||null;dirty=!!saved.dirty;}}catch{}
  title.value=data.title;version.value=data.version;
  function snapshot(){undo.push(copy(data));if(undo.length>80)undo.shift();redo=[];}
  function changed(){dirty=true;saveDraft();render();}
  function mutate(fn){snapshot();fn();changed();}
  function el(tag, attrs={}, txt){const n=document.createElementNS(NS,tag);for(const[k,v]of Object.entries(attrs))n.setAttribute(k,String(v));if(txt!==undefined)n.textContent=txt;return n;}
  function text(parent,x,y,label,attrs={}){parent.append(el('text',{x,y,'text-anchor':'middle','font-family':'sans-serif','font-size':15,fill:'#243647',...attrs},label));}
  const nodeOf=id=>data.nodes.find(n=>n.id===id);
  const obj=()=>selected?(selected.type==='edge'?data.edges.find(e=>e.id===selected.id):nodeOf(selected.id)):null;
  function dims(n){if(n.type==='group')return [250*n.size,165*n.size];if(n.type==='text')return [Math.max(80,n.label.length*16)*n.size,34*n.size];return [76*n.size,76*n.size];}
  function boundary(a,b){const dx=b.x-a.x,dy=b.y-a.y,[w,h]=dims(a),s=Math.min(dx?((w/2+5)/Math.abs(dx)):Infinity,dy?((h/2+5)/Math.abs(dy)):Infinity,.46);return [a.x+dx*s,a.y+dy*s];}
  function draw(){
    canvas.replaceChildren();
    canvas.append(el('rect',{width:W,height:H,fill:'#ffffff'}));
    const defs=el('defs');
    colors.forEach((c,i)=>{const m=el('marker',{id:'rel-head-'+i,viewBox:'0 0 10 10',refX:9,refY:5,markerWidth:7,markerHeight:7,orient:'auto-start-reverse'});m.append(el('path',{d:'M 0 0 L 10 5 L 0 10 z',fill:c}));defs.append(m);});canvas.append(defs);
    if(data.title)text(canvas,24,30,data.title,{'text-anchor':'start','font-size':22,'font-weight':700});
    if(data.version)text(canvas,W-24,28,'Ver. '+data.version.replace(/^Ver\.?\s*/i,''),{'text-anchor':'end','font-size':14,fill:'#657080'});
    const isSelected=(type,id)=>selected?.type===type&&selected.id===id;
    for(const n of data.nodes.filter(n=>n.type==='group')){
      const [w,h]=dims(n),g=el('g',{'data-node':n.id,class:'rel-selectable',transform:'translate('+n.x+' '+n.y+')'});
      g.append(el('rect',{x:-w/2,y:-h/2,width:w,height:h,rx:16,fill:n.color,'fill-opacity':.10,stroke:n.color,'stroke-opacity':.7,'stroke-width':isSelected('node',n.id)?4:2,'pointer-events':'stroke'}));
      text(g,0,-h/2+23,n.label||'グループ',{'font-size':17,'font-weight':700,fill:n.color,'pointer-events':'auto'});canvas.append(g);
    }
    for(const e of data.edges){
      const a=nodeOf(e.from),b=nodeOf(e.to);if(!a||!b)continue;
      const [x1,y1]=boundary(a,b),[x2,y2]=boundary(b,a),g=el('g',{'data-edge':e.id,class:'rel-arrow'});
      const mark='url(#rel-head-'+colors.indexOf(e.color)+')',line={x1,y1,x2,y2,stroke:e.color,'stroke-width':isSelected('edge',e.id)?4:2.6,fill:'none'};
      if(e.style==='dashed')line['stroke-dasharray']='8 6';
      if(e.style!=='line')line['marker-end']=mark;if(e.style==='double')line['marker-start']=mark;
      g.append(el('line',line),el('line',{x1,y1,x2,y2,stroke:'transparent','stroke-width':18,'data-export-hide':'true'}));
      if(e.label){const lx=(x1+x2)/2,ly=(y1+y2)/2;g.append(el('rect',{x:lx-Math.min(380,e.label.length*7.5)-5,y:ly-15,width:Math.min(760,e.label.length*15)+10,height:22,rx:4,fill:'white','fill-opacity':.94}));text(g,lx,ly+1,e.label,{'font-size':14,fill:e.color,'font-weight':600});}
      canvas.append(g);
    }
    for(const n of data.nodes.filter(n=>n.type!=='group')){
      const g=el('g',{'data-node':n.id,class:'rel-selectable',transform:'translate('+n.x+' '+n.y+')'});
      const active=isSelected('node',n.id)||from===n.id,[w,h]=dims(n);
      if(active)g.append(el('rect',{x:-w/2-5,y:-h/2-5,width:w+10,height:h+10,fill:'#e5efff',stroke:'#1e63bf','stroke-width':3,rx:9,'data-export-hide':'true'}));
      if(n.type==='card'){
        if(images[n.slug])g.append(el('image',{href:images[n.slug],x:-w/2,y:-h/2,width:w,height:h,'pointer-events':'all'}));else g.append(el('rect',{x:-w/2,y:-h/2,width:w,height:h,rx:8,fill:'#e2e8f0',stroke:n.color}));
        text(g,0,h/2+15*n.size,n.label||cards.get(n.slug).name,{'font-size':14*n.size,'font-weight':700,fill:n.color,'paint-order':'stroke',stroke:'white','stroke-width':3});
      }else{text(g,0,6*n.size,n.label||'文字',{'font-size':19*n.size,fill:n.color,'font-weight':600});}
      canvas.append(g);
    }
    const edge=selected?.type==='edge'?obj():null;
    if(edge){const a=nodeOf(edge.from),b=nodeOf(edge.to);if(a&&b){for(const [side,p] of [['from',boundary(a,b)],['to',boundary(b,a)]]){const h=el('circle',{cx:p[0],cy:p[1],r:12,fill:'white',stroke:'#2563eb','stroke-width':3,'data-endpoint':side,'data-export-hide':'true',style:'cursor:grab;touch-action:none'});canvas.append(h);}}}
    if(edgeDrag?.p){const e=data.edges.find(e=>e.id===edgeDrag.id),n=e&&nodeOf(e[edgeDrag.side==='from'?'to':'from']);if(n)canvas.append(el('line',{x1:n.x,y1:n.y,x2:edgeDrag.p.x,y2:edgeDrag.p.y,stroke:'#2563eb','stroke-width':3,'stroke-dasharray':'6 4','pointer-events':'none','data-export-hide':'true'}));}
    if(!data.nodes.length){text(canvas,W/2,H/2,'下のカードをタップして追加',{'font-size':24,fill:'#8b9baa','data-export-hide':'true'});}
  }
  function render(){draw();const o=obj(),isEdge=selected?.type==='edge';$('inspector').hidden=!o;
    if(o){$('current').textContent=isEdge?'矢印を編集中':o.type==='card'?cards.get(o.slug).name+' を編集中':o.type==='text'?'文字を編集中':'グループ枠を編集中';$('label').value=o.label;$('color').value=o.color;$('style-wrap').hidden=!isEdge;$('size-wrap').hidden=isEdge;$('duplicate').hidden=isEdge;if(isEdge)$('style').value=o.style;else $('size').value=String(o.size);}
    $('undo').disabled=!undo.length;$('redo').disabled=!redo.length;$('publish').disabled=!available||busy||reading||!remote||!dirty||!data.nodes.length;$('refresh').disabled=busy||reading;
  }
  function setTool(t){mode=t;from=null;document.querySelectorAll('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool===t)));canvas.classList.toggle('rel-tool-placement',t!=='select');setStatus({select:'カードをタップで追加、ドラッグで移動。',arrow:'矢印の始点になる素材をタップしてください。',text:'文字を置く場所をタップしてください。',group:'グループ枠を置く場所をタップしてください。'}[t]);}
  document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>{setTool(b.dataset.tool);render();});
  $('fit').onclick=()=>{const fit=canvas.classList.toggle('rel-fit');$('fit').setAttribute('aria-pressed',String(fit));$('fit').textContent=fit?'拡大表示':'全体表示';};
  function point(ev){const b=canvas.getBoundingClientRect();return {x:clamp((ev.clientX-b.left)*W/b.width,25,W-25),y:clamp((ev.clientY-b.top)*H/b.height,25,H-25)};}
  function add(type,slug,p){if(data.nodes.length>=65)return setStatus('素材は65個までです。');const n={id:uid(),type,slug:slug||'',x:p.x,y:p.y,label:type==='text'?'説明':type==='group'?'グループ':'',color:colors[0],size:1};mutate(()=>{data.nodes.push(n);selected={type:'node',id:n.id};});setTool('select');render();if(type!=='card')$('label').focus();}
  function addCard(slug,p){if(!p){const sc=canvas.parentElement,b=canvas.getBoundingClientRect();const center=(sc.scrollLeft+sc.clientWidth/2)*W/b.width;const i=data.nodes.length;p={x:clamp(center+(i%5-2)*70,50,950),y:140+((Math.floor(i/5)%5)*100)};}add('card',slug,p);}
  const palette=$('palette');
  for(const c of cards.values()){
    const b=document.createElement('button');b.type='button';b.title=c.name;b.draggable=true;
    if(images[c.slug]){const im=new Image();im.src=images[c.slug];im.alt='';b.append(im);}
    b.append(document.createTextNode(c.name));b.onclick=()=>addCard(c.slug);b.ondragstart=e=>e.dataTransfer.setData('application/zoo-card',c.slug);palette.append(b);
  }
  canvas.ondragover=e=>e.preventDefault();canvas.ondrop=e=>{e.preventDefault();const slug=e.dataTransfer.getData('application/zoo-card');if(cards.has(slug))addCard(slug,point(e));};
  canvas.addEventListener('pointerdown',ev=>{
    if(ev.button!==0)return;const handle=ev.target.closest('[data-endpoint]');if(handle&&selected?.type==='edge'&&mode==='select'){edgeDrag={id:selected.id,side:handle.getAttribute('data-endpoint'),p:point(ev)};try{canvas.setPointerCapture(ev.pointerId);}catch{}ev.preventDefault();setStatus('別の素材へドラッグして矢印の接続先を変更します。');return;}const element=ev.target.closest('[data-node],[data-edge]'),nid=element?.getAttribute('data-node'),eid=element?.getAttribute('data-edge'),p=point(ev);
    if(mode==='arrow'){if(!nid)return setStatus('素材を選択してください。');if(!from){from=nid;setStatus('矢印の終点をタップしてください。');draw();return;}if(from===nid)return setStatus('別の素材を選択してください。');if(data.edges.length>=100)return setStatus('矢印は100本までです。');const ed={id:uid(),from,to:nid,label:'',color:colors[0],style:'solid'};mutate(()=>{data.edges.push(ed);selected={type:'edge',id:ed.id};});setTool('select');render();return;}
    if(mode==='text'||mode==='group'){add(mode,'',p);return;}
    selected=nid?{type:'node',id:nid}:eid?{type:'edge',id:eid}:null;
    if(nid){const n=nodeOf(nid);drag={id:nid,dx:p.x-n.x,dy:p.y-n.y,initial:copy(data),moved:false};try{canvas.setPointerCapture(ev.pointerId);}catch{}ev.preventDefault();}
    render();
  });
  canvas.addEventListener('pointermove',ev=>{if(edgeDrag){edgeDrag.p=point(ev);draw();return;}if(!drag)return;const n=nodeOf(drag.id),p=point(ev);if(!drag.moved&&Math.hypot(p.x-drag.dx-n.x,p.y-drag.dy-n.y)<3)return;drag.moved=true;n.x=clamp(p.x-drag.dx,25,W-25);n.y=clamp(p.y-drag.dy,25,H-25);draw();});
  function endDrag(){if(!drag)return;if(drag.moved){undo.push(drag.initial);if(undo.length>80)undo.shift();redo=[];drag=null;changed();}else drag=null;}
  canvas.addEventListener('pointerup',ev=>{if(!edgeDrag)return endDrag();const d=edgeDrag;edgeDrag=null;const e=data.edges.find(e=>e.id===d.id),p=point(ev);const target=document.elementFromPoint(ev.clientX,ev.clientY)?.closest('[data-node]')?.getAttribute('data-node');const candidates=data.nodes.filter(n=>{const [w,h]=dims(n);return Math.abs(n.x-p.x)<=w/2+5&&Math.abs(n.y-p.y)<=h/2+5;}).sort((a,b)=>(a.type==='group')-(b.type==='group')||Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y));const id=target||candidates[0]?.id;if(e&&id&&id!==e[d.side==='from'?'to':'from']&&id!==e[d.side]){mutate(()=>{e[d.side]=id;});setStatus('矢印の接続先を変更しました。');}else{render();setStatus('接続先は変更されませんでした。');}});canvas.addEventListener('pointercancel',()=>{if(edgeDrag){edgeDrag=null;render();}else endDrag();});
  for(const [id,k]of [['label','label'],['color','color'],['style','style'],['size','size']])$(id).onchange=()=>{const o=obj();if(o)mutate(()=>{o[k]=k==='size'?Number($(id).value):$(id).value;});};
  title.onchange=()=>mutate(()=>data.title=str(title.value,80));version.onchange=()=>mutate(()=>data.version=str(version.value,20));
  function clearSelection(){selected=null;from=null;}
  $('delete').onclick=()=>{const o=obj();if(!o)return;mutate(()=>{if(selected.type==='edge')data.edges=data.edges.filter(e=>e.id!==o.id);else{data.nodes=data.nodes.filter(n=>n.id!==o.id);data.edges=data.edges.filter(e=>e.from!==o.id&&e.to!==o.id);}clearSelection();});};
  $('duplicate').onclick=()=>{const o=obj();if(!o||selected.type!=='node'||data.nodes.length>=65)return;const n={...o,id:uid(),x:clamp(o.x+38,25,W-25),y:clamp(o.y+38,25,H-25)};mutate(()=>{data.nodes.push(n);selected={type:'node',id:n.id};});};
  function history(back){const a=back?undo:redo,b=back?redo:undo;if(!a.length)return;b.push(copy(data));data=a.pop();title.value=data.title;version.value=data.version;clearSelection();changed();}
  $('undo').onclick=()=>history(true);$('redo').onclick=()=>history(false);
  document.addEventListener('keydown',e=>{if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;if(e.key==='Delete'&&obj())$('delete').click();if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();history(!e.shiftKey);}});
  function discard(){return !dirty||confirm('現在の編集中の図を置き換えますか？ 必要なら先にデータ保存してください。');}
  $('new').onclick=()=>{if(discard())setData(blank(),remote);};
  $('example').onclick=()=>{if(!discard())return;const d=blank();d.title='操作例（架空の関係・攻略情報ではありません）';d.nodes=[{id:'a',type:'card',slug:'nezumi',x:260,y:210,label:'',color:colors[0],size:1},{id:'b',type:'card',slug:'usagi',x:525,y:210,label:'',color:colors[0],size:1},{id:'c',type:'card',slug:'saru',x:740,y:455,label:'',color:colors[0],size:1},{id:'d',type:'card',slug:'ringo',x:310,y:495,label:'',color:colors[0],size:.75},{id:'g',type:'group',x:285,y:220,label:'グループ枠',color:colors[5],size:1.3},{id:'t',type:'text',x:500,y:620,label:'カードを移動すると矢印が追従します',color:colors[0],size:1}];d.edges=[{id:'e1',from:'b',to:'a',label:'片方向の例',color:colors[1],style:'solid'},{id:'e2',from:'c',to:'b',label:'点線の例',color:colors[2],style:'dashed'},{id:'e3',from:'d',to:'c',label:'双方向の例',color:colors[3],style:'double'}];setData(d);};
  const download=(blob,name)=>{const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);};
  $('json').onclick=()=>download(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),'zoo-correlation.json');
  $('import').onclick=()=>$('file').click();$('file').onchange=async()=>{const f=$('file').files[0];if(!f)return;try{if(f.size>40000)throw Error('ファイルが大きすぎます。');const next=valid(JSON.parse(await f.text()));if(discard())setData(next,remote);}catch(e){setStatus(e.message);}finally{$('file').value='';}};
  $('png').onclick=async()=>{try{const svg=canvas.cloneNode(true);svg.querySelectorAll('[data-export-hide]').forEach(n=>n.remove());svg.setAttribute('width',W);svg.setAttribute('height',H);const uri=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml;charset=utf-8'}));try{const img=new Image();await new Promise((yes,no)=>{img.onload=yes;img.onerror=no;img.src=uri;});const c=document.createElement('canvas');c.width=W*2;c.height=H*2;c.getContext('2d').drawImage(img,0,0,c.width,c.height);const blob=await new Promise(r=>c.toBlob(r,'image/png'));if(!blob)throw Error();download(blob,'zoo-correlation.png');}finally{URL.revokeObjectURL(uri);}}catch{setStatus('画像保存に失敗しました。データ保存をご利用ください。');}};
  $('share').onclick=async()=>{if(window.REL_PREVIEW)return setStatus('試作版はデータ保存で受け渡しできます。公開後は全員が同じURLで編集できます。');const url=new URL(location.href);url.search='';url.hash='';try{await navigator.clipboard.writeText(url.href);setStatus('共有図のURLをコピーしました。');}catch{prompt('共有URLをコピーしてください。',url.href);}};
  async function api(action,payload){if(!endpoint)throw Error('公開機能は未接続です。');const url=new URL(endpoint);const options={};if(payload){options.method='POST';options.body=new URLSearchParams({payload:JSON.stringify({action,...payload})});}else{url.searchParams.set('action',action);url.searchParams.set('ts',Date.now());}const res=await fetch(url,options);if(!res.ok)throw Error('通信に失敗しました。');const out=await res.json();if(out.error)throw Error(out.error);if(out.feature!=='correlation-v1')throw Error('公開機能は未接続です。');return out;}
  function showRemote(record,manual=false){
    const latest=record?.rev||0, current={rev:latest,token:record?.token||'0:0'};
    if(manual||!dirty){
      if(manual||remote?.token!==current.token||!remote){setData(record?.data||blank(),current,false);}
      $('online').textContent=latest?'共有図（第'+latest+'版） · 誰でも編集できます':'まだ相関図が登録されていません。最初の図を作り、共有図を保存してください。';
    }else if(!remote&&latest===0){remote=current;saveDraft();$('online').textContent='最初の共有図を編集中です。';}
    else if(!remote||remote.token!==current.token){$('online').textContent='他の人が共有図を更新しました。編集中の内容は保持されています。データ保存後、最新を読み込んで確認してください。';}
    else $('online').textContent='共有図（第'+latest+'版） · 編集中（未保存）';
  }
  let reading=false;
  async function refresh(manual=false){
    if(reading||busy)return;reading=true;render();
    try{const r=await api('correlationRead');available=true;showRemote(r.diagram,manual);}
    catch{$('online').textContent='共有図の保存先に接続できません。編集内容は端末に保存されます。';}
    finally{reading=false;render();}
  }
  $('refresh').onclick=()=>{if(!dirty||confirm('最新の共有図を読み込むと、未保存の編集内容は置き換わります。必要なら先にデータ保存してください。'))refresh(true);};
  $('publish').onclick=async()=>{
    if(!available||busy||reading||!remote)return;if(!data.title.trim())return setStatus('タイトルを入力してください。');
    if(JSON.stringify(data).length>14000)return setStatus('公開可能なデータサイズを超えています。');
    if(!confirm('みんなが見る共有相関図を更新しますか？'))return;
    const sent=copy(data);busy=true;render();
    try{const r=await api('correlationSave',{rev:remote.rev,token:remote.token,data:sent});remote={rev:r.diagram.rev,token:r.diagram.token};dirty=JSON.stringify(data)!==JSON.stringify(sent);saveDraft();$('online').textContent='共有図（第'+remote.rev+'版）'+(dirty?' · 追加の未保存編集あり':' · 誰でも編集できます');setStatus(dirty?'共有図を更新しました。追加編集はまだ保存されていません。':'共有図を更新しました。全員に反映されます。');}
    catch(e){setStatus(e.message+' 下書きは保存されています。');}
    finally{busy=false;render();}
  };
  render();if(endpoint&&location.protocol!=='file:'&&!window.REL_PREVIEW){$('new').hidden=true;$('example').hidden=true;refresh();setInterval(()=>{if(!document.hidden)refresh();},45000);}else{$('online').textContent='試作版：共同編集の保存先は未接続です。';$('refresh').disabled=true;}
})();
