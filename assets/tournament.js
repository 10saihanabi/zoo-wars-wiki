(()=>{
'use strict';
function rounds(state){
  if(!state.slots.length)return [];
  const known=new Set(state.players.map(p=>p.id));
  const out=[];
  let next=state.slots.map(id=>({known:true,id:known.has(id)?id:null}));
  for(let r=0;next.length>1;r++){
    const list=[],advance=[];
    for(let i=0;i<next.length;i+=2){
      const a=next[i],b=next[i+1],id=r+'-'+i/2;
      const playable=a.known&&b.known&&a.id!==null&&b.id!==null;
      const bye=a.known&&b.known&&((a.id===null)!==(b.id===null));
      const candidate=state.results[id],pending=state.pending[id];
      const approved=playable&&(candidate===a.id||candidate===b.id)?candidate:null;
      const reported=playable&&!approved&&(pending===a.id||pending===b.id)?pending:null;
      const winner=bye?(a.id||b.id):approved;
      const settled=Boolean(winner)||(a.known&&b.known&&!a.id&&!b.id);
      list.push({id,r,n:i/2,a,b,playable,bye,winner,reported,approved,settled});
      advance.push({known:settled,id:settled?winner:null});
    }
    out.push(list);next=advance;
  }
  return out;
}
const allMatches=state=>rounds(state).flat();
const findMatch=(state,id)=>allMatches(state).find(m=>m.id===id);
const unreported=state=>allMatches(state).filter(m=>m.playable&&!m.approved&&!m.reported);


const $=id=>document.getElementById(id);
const MAX=32;
const empty={id:'',title:'第1回 ランダムデッキ杯（仮）',date:'調整中',prize:'検討中',rules:'対戦本数・ランダム編成のタイミングなどはDiscordでご案内します。',phase:'preparing',players:[],slots:[],results:{},pending:{},decks:{},rev:0};
const cards=Object.entries({nezumi:'ネズミ',koumori:'コウモリ',usagi:'ウサギ',mogura:'モグラ',saru:'サル',shirokuma:'シロクマ',taka:'タカ',koala:'コアラ',niwatori:'ニワトリ',inoshishi:'イノシシ',panda:'パンダ',tora:'トラ',fukurou:'フクロウ',lion:'ライオン',gorilla:'ゴリラ',kirin:'キリン',zou:'ゾウ',ringo:'リンゴ',lemon:'レモン',melon:'メロン',pine:'パイナポー',budou:'ブドウ',suika:'スイカ'});
const cardNames=new Map(cards);
const endpoint=window.ZOO_DECK_CONFIG?.endpoint||'';
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const clear=e=>{e.replaceChildren();return e;};
const btn=(text,fn,cls='tour-secondary')=>{const b=node('button',text,'tour-btn '+cls);b.type='button';b.addEventListener('click',fn);return b;};
const status=message=>{$('tourFeedback').textContent=message;};
function option(select,value,label){const o=node('option',label);o.value=value;select.append(o);}
const phaseLabels={preparing:'開催準備中',open:'参加受付中',closed:'参加受付終了',running:'対戦進行中',finished:'大会終了'};
const hex=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>x.toString(16).padStart(2,'0')).join('');
let state=empty,connected=false,hasCurrent=true,past=[],pendingRead=false,entryEvent='',metaKey='',archiveSignature='',hasRendered=false;
function key(){return 'zoo-tournament-participant-v2-'+state.id;}
function identity(){try{return JSON.parse(localStorage.getItem(key())||'null');}catch{return null;}}
function saveIdentity(user){localStorage.setItem(key(),JSON.stringify(user));}
function registered(){const u=identity();return u&&state.players.some(p=>p.id===u.id)?u:null;}
function name(id,source=state){return source.players.find(p=>p.id===id)?.name||'未定';}
function roundName(index,total){if(index===total-1)return '決勝';if(index===total-2)return '準決勝';return (index+1)+'回戦';}
function matchName(m,total,source=state){return roundName(m.r,total)+'・第'+(m.n+1)+'試合：'+name(m.a.id,source)+' / '+name(m.b.id,source);}
function jsonp(archive=''){
  return new Promise((resolve,reject)=>{
    if(!endpoint){reject(Error('API未設定'));return;}
    const callback='zooTourReceive_'+hex(12),script=document.createElement('script'),url=new URL(endpoint);
    let settled=false,timer;
    const done=(error,data)=>{if(settled)return;settled=true;clearTimeout(timer);delete window[callback];script.remove();error?reject(error):resolve(data);};
    url.searchParams.set('action','tourRead');url.searchParams.set('callback',callback);url.searchParams.set('ts',Date.now());
    if(archive)url.searchParams.set('archive',archive);
    window[callback]=data=>data?.api===1&&Array.isArray(data.past)?done(null,data):done(Error('大会API未設定'));
    script.src=url.toString();script.onerror=()=>done(Error('通信エラー'));script.onload=()=>{if(!settled)done(Error('大会API未設定'));};
    timer=setTimeout(()=>done(Error('通信タイムアウト')),12000);document.head.append(script);
  });
}
async function refresh(force=false){
  if(pendingRead)return;pendingRead=true;
  try{
    const d=await jsonp(),old=state.id+':'+state.rev+':'+connected,next=d.current||{...empty,title:'次回大会は準備中'};
    hasCurrent=Boolean(d.current);state=next;connected=true;past=d.past;
    if(force||!hasRendered||old!==state.id+':'+state.rev+':'+connected)render();
    renderPast();
    $('tourConnection').hidden=true;
  }catch(e){
    connected=false;
    $('tourConnection').hidden=false;
    $('tourConnection').textContent='大会受付の接続ができていません。時間をおいてから表示を更新してください。';
    if(!hasRendered||force){render();renderPast();}else disableWrites();
  }finally{pendingRead=false;}
}
function disableWrites(){
  for(const id of ['tourEntry','tourReport','tourDeckForm','tourMeta'])$(id).querySelectorAll('input,button,select').forEach(e=>e.disabled=true);
  for(const id of ['tourOpen','tourClose','tourDraw','tourFinish','tourCreate','tourWithdraw'])$(id).disabled=true;
  $('tourAdminRoster').querySelectorAll('button').forEach(e=>e.disabled=true);
  $('tourAdminReports').querySelectorAll('button,select').forEach(e=>e.disabled=true);
}
function post(payload){
  if(!connected){status('大会情報に接続されていません。表示を更新してください。');return false;}
  const f=node('form');f.method='POST';f.action=endpoint;f.target='_blank';f.hidden=true;
  const input=node('input');input.type='hidden';input.name='payload';input.value=JSON.stringify(payload);
  f.append(input);document.body.append(f);f.submit();f.remove();
  status('別タブの受付結果をご確認ください。大会ページに戻ると表示を更新します。');return true;
}
function admin(action,extra={}){
  const password=$('tourPassword').value;
  if(!password){status('運営者用パスワードを入力してください。');$('tourPassword').focus();return false;}
  return post({action,eventId:state.id,rev:state.rev,password,...extra});
}
function participant(action,extra={}){
  const u=registered();if(!u){status('参加登録を行った端末から操作してください。');return false;}
  return post({action,eventId:state.id,playerId:u.id,token:u.token,...extra});
}
function slotRow(slot,match,source){
  const row=node('div',undefined,'tour-slot');
  if(!slot.known||!slot.id)row.classList.add('tour-slot-pending');
  if(slot.id&&match.winner===slot.id)row.classList.add('tour-slot-next');
  const label=!slot.known?'結果待ち':slot.id?name(slot.id,source):'不戦枠';
  row.append(node('span',label,'tour-slot-name'));return row;
}
function renderBracket(root,source){
  clear(root);const list=rounds(source);
  if(!list.length){root.style.removeProperty('--bracket-height');root.append(node('p','組み合わせは参加受付終了後に発表します。','tour-empty-bracket'));return;}
  root.style.setProperty('--bracket-height',Math.max(216,list[0].length*107+Math.max(0,list[0].length-1)*13)+'px');
  for(const [r,matches] of list.entries()){
    const col=node('div',undefined,'tour-round'),heading=node('div',roundName(r,list.length),'tour-round-title'),body=node('div',undefined,'tour-round-body');
    for(const match of matches){
      const card=node('article',undefined,'tour-match'),label=node('div',undefined,'tour-match-label');
      label.append(node('span','第'+(match.n+1)+'試合'),node('span',match.bye?'不戦通過':match.approved?'確定':match.reported?'確認待ち':match.playable?'対戦可能':'組み合わせ待ち','tour-match-wait'));
      card.append(label,slotRow(match.a,match,source),slotRow(match.b,match,source));body.append(card);
    }
    col.append(heading,body);root.append(col);
  }
}
function renderDecks(root,source){
  clear(root);const rows=rounds(source),records=[];
  for(const m of rows.flat())for(const id of [m.a.id,m.b.id]){
    const deck=source.decks?.[m.id]?.[id];
    if(!Array.isArray(deck)||deck.length!==6)continue;
    const row=node('div',undefined,'tour-deck-record');
    row.append(node('strong',roundName(m.r,rows.length)+'・第'+(m.n+1)+'試合　'+name(id,source)),node('div',deck.map(x=>cardNames.get(x)||'—').join(' / ')));records.push(row);
  }
  if(records.length){root.append(node('h3','使用デッキ','tour-deck-list-title'),...records);}
}
function renderEntry(){
  const form=$('tourEntry'),u=registered(),previous=identity();
  if(entryEvent!==state.id){entryEvent=state.id;form.reset();if(previous){form.elements.hideDeck.checked=Boolean(previous.hideDeck);form.elements.anonymous.checked=Boolean(previous.anonymous);}}
  const canEnter=connected&&hasCurrent&&state.phase==='open'&&state.players.length<MAX;
  const canPrefs=connected&&Boolean(u)&&hasCurrent&&state.phase!=='finished';
  form.elements.name.disabled=!canEnter||Boolean(u);
  if(u)form.elements.name.value=name(u.id);
  form.elements.hideDeck.disabled=form.elements.anonymous.disabled=!(canEnter||canPrefs);
  $('tourEntryButton').disabled=!(canEnter||canPrefs);
  $('tourEntryButton').textContent=u?'表示設定を保存':'参加登録する';
  $('tourWithdraw').hidden=!u||!['preparing','open','closed'].includes(state.phase);
  $('tourWithdraw').disabled=!connected;
  $('tourEntryHint').textContent=u?'この端末で参加登録済みです。大会終了前まで表示設定を変更できます。':canEnter?'登録した端末から対戦結果・使用デッキの登録ができます。':state.phase==='open'&&state.players.length>=MAX?'参加人数の上限（32名）に達しました。':'参加受付開始までお待ちください。';
  clear($('tourRoster'));
  for(const p of state.players)$('tourRoster').append(node('li',p.name));
  $('tourRosterEmpty').hidden=state.players.length>0;
  $('tourRosterCount').textContent='（'+state.players.length+'名）';
  $('tourCount').textContent=state.players.length+'名登録 / 最大'+MAX+'名';
}
function playerMatches(){const u=registered();return connected&&u&&state.phase==='running'?allMatches(state).filter(m=>m.playable&&[m.a.id,m.b.id].includes(u.id)):[];}
function renderWinner(){
  const select=$('tourWinner'),prior=select.value;clear(select);option(select,'','勝者を選択');
  const m=playerMatches().find(x=>x.id===$('tourMatch').value&&!x.approved&&!x.reported);
  if(m){for(const id of [m.a.id,m.b.id])option(select,id,name(id));if([m.a.id,m.b.id].includes(prior))select.value=prior;}
  select.disabled=!m;$('tourReport').querySelector('button').disabled=!m||!select.value;
}
function renderReport(){
  const available=playerMatches().filter(m=>!m.approved&&!m.reported),select=$('tourMatch'),previous=select.value;clear(select);
  option(select,'',available.length?'対戦を選択':'報告できる対戦はありません');
  const total=rounds(state).length;
  for(const m of available)option(select,m.id,matchName(m,total));
  if(available.some(m=>m.id===previous))select.value=previous;else if(available.length===1)select.value=available[0].id;
  select.disabled=!available.length;renderWinner();
  $('tourReportHint').textContent=available.length?'勝者を選んで報告してください。':!registered()?'参加登録した端末から結果を報告できます。':'組み合わせ・結果確認の状況に応じて報告できる対戦が表示されます。';
}
function renderDeckChoices(loadExisting=false){
  const m=playerMatches().find(x=>x.id===$('tourDeckMatch').value),u=registered(),root=$('tourDeckCards');
  const existing=m&&u?state.decks?.[m.id]?.[u.id]:null;
  const selects=[...root.querySelectorAll('select')];
  if(!selects.length){
    for(let i=0;i<6;i++){const label=node('label','カード'+(i+1)),select=node('select');select.required=true;select.name='card'+i;option(select,'','選択');for(const [id,n] of cards)option(select,id,n);label.append(select);root.append(label);select.addEventListener('change',()=>renderDeckChoices(false));}
  }
  const list=[...root.querySelectorAll('select')];
  list.forEach((s,i)=>{s.disabled=!m;if(loadExisting)s.value=existing?.[i]||'';});
  const values=list.map(s=>s.value);$('tourDeckSave').disabled=!m||values.some(x=>!cardNames.has(x))||new Set(values).size!==6;
}
function renderDeckForm(){
  const matches=playerMatches(),s=$('tourDeckMatch'),prev=s.value;clear(s);option(s,'',matches.length?'対戦を選択':'登録できる対戦はありません');
  const total=rounds(state).length;
  for(const m of matches)option(s,m.id,matchName(m,total));
  if(matches.some(m=>m.id===prev))s.value=prev;else if(matches.length===1)s.value=matches[0].id;
  s.disabled=!matches.length;renderDeckChoices(s.value!==prev||!$('tourDeckCards').children.length);
}
function renderAdmin(){
  const allowed=connected&&$('tourPassword').value.length>0;
  const final=rounds(state).at(-1)?.[0],active=hasCurrent&&connected;
  $('tourCreate').disabled=!allowed||hasCurrent;$('tourOpen').disabled=!allowed||!active||!['preparing','closed'].includes(state.phase);
  $('tourClose').disabled=!allowed||!active||state.phase!=='open';
  $('tourDraw').disabled=!allowed||!active||state.phase!=='closed'||state.players.length<2;
  $('tourFinish').disabled=!allowed||!active||state.phase!=='running'||!final?.approved;
  const meta=$('tourMeta');meta.hidden=!active||state.phase==='running';
  if(metaKey!==state.id+':'+state.rev){metaKey=state.id+':'+state.rev;for(const k of ['title','date','prize','rules'])meta.elements[k].value=state[k]||'';}
  meta.querySelectorAll('input,button').forEach(e=>e.disabled=!allowed);
  const roster=clear($('tourAdminRoster'));
  if(!state.players.length)roster.append(node('p','参加者はまだいません。','small'));
  for(const p of state.players){const row=node('div',undefined,'tour-admin-row'),info=node('div');info.append(node('strong',p.name));row.append(info);
    if(!state.slots.length){const b=btn('登録を取り消す',()=>{if(confirm(p.name+'さんの参加登録を取り消しますか？'))admin('tourAdminRemove',{playerId:p.id});});b.disabled=!allowed;row.append(b);}
    roster.append(row);
  }
  const list=clear($('tourAdminReports')),matches=allMatches(state).filter(m=>m.playable),total=rounds(state).length;
  if(!matches.length)list.append(node('p','対戦結果はまだありません。','small'));
  for(const m of matches){
    const row=node('div',undefined,'tour-admin-row'),info=node('div'),actions=node('div',undefined,'tour-actions');
    info.append(node('strong',matchName(m,total)),node('small',m.reported?'報告された勝者：'+name(m.reported)+'（確認待ち）':m.approved?'確定した勝者：'+name(m.approved):'報告待ち'));
    if(m.reported){actions.append(btn('結果を承認',()=>admin('tourAdminApprove',{match:m.id}),'tour-primary'),btn('差し戻す',()=>admin('tourAdminReject',{match:m.id})));}
    else if(m.approved){actions.append(btn('結果を訂正する',()=>{if(confirm('この結果と影響を受ける後続の対戦結果・デッキ登録を取り消しますか？'))admin('tourAdminCorrect',{match:m.id});}));}
    else{const select=node('select');select.setAttribute('aria-label','勝者');option(select,'','勝者を選択');for(const id of [m.a.id,m.b.id])option(select,id,name(id));
      actions.append(select,btn('代理報告',()=>{if(select.value)admin('tourAdminReport',{match:m.id,winner:select.value});else status('勝者を選択してください。');}));
    }
    actions.querySelectorAll('button,select').forEach(e=>e.disabled=!allowed);row.append(info,actions);list.append(row);
  }
}
function renderPast(){
  const signature=past.map(x=>x.id).join('|');
  $('tourPastStatus').textContent=!connected&&!past.length?'大会情報に接続後、過去大会を表示します。':past.length?'':'まだ過去大会はありません。';
  if(signature===archiveSignature&&$('tourPastList').children.length===past.length)return;archiveSignature=signature;
  const root=clear($('tourPastList'));
  for(const p of past){
    const details=node('details',undefined,'tour-archive'),sum=node('summary',p.title);
    sum.append(node('span',p.date+' ／ '+p.count+'名','tour-archive-meta'));const body=node('div');details.append(sum,body);
    let loaded=false,loading=false;
    details.addEventListener('toggle',async()=>{
      if(!details.open||loaded||loading)return;loading=true;body.replaceChildren(node('p','大会詳細を読み込み中…','small'));
      try{
        const d=await jsonp(p.id),a=d.archive;
        if(!a||a.phase!=='finished')throw Error('大会が見つかりません');
        clear(body);body.append(node('p','開催日時：'+a.date+'　／　参加者：'+a.players.length+'名　／　終了日：'+a.finishedAt,'small'));
        body.append(node('p','対戦形式：トーナメント ／ ゲーム内ランダム編成','small'));if(a.rules)body.append(node('p',a.rules,'small'));
        const scroll=node('div',undefined,'tour-bracket-scroll'),bracket=node('div',undefined,'tour-bracket'),deckList=node('div');scroll.tabIndex=0;scroll.setAttribute('role','region');scroll.setAttribute('aria-label','過去大会のトーナメント表');scroll.append(bracket);body.append(scroll,deckList);
        renderBracket(bracket,a);renderDecks(deckList,a);loaded=true;
      }catch{body.replaceChildren(node('p','大会詳細を取得できませんでした。閉じてもう一度開いてください。','small'));}finally{loading=false;}
    });
    root.append(details);
  }
}
function render(){
  hasRendered=true;
  $('eventTitle').textContent=state.title;$('tourEventStatus').textContent=hasCurrent?phaseLabels[state.phase]||'開催準備中':'次回開催準備中';
  $('tourDate').textContent=state.date;$('tourPrize').textContent=state.prize;$('tourExtraRules').textContent=state.rules;
  $('tourPhase').textContent=phaseLabels[state.phase]||'開催準備中';
  $('tourBracketNote').textContent=state.slots.length?'運営者が対戦結果を確認すると、次のラウンドに反映されます。':'組み合わせを確定すると表示されます。';
  renderEntry();renderBracket($('tourBracket'),state);renderDecks($('tourDeckList'),state);renderReport();renderDeckForm();renderAdmin();
  if(!connected)disableWrites();
}
$('tourEntry').addEventListener('submit',e=>{
  e.preventDefault();const form=e.currentTarget,hideDeck=form.elements.hideDeck.checked,anonymous=form.elements.anonymous.checked,old=identity(),active=registered();
  if(active){try{saveIdentity({...active,hideDeck,anonymous});}catch{};participant('tourPreferences',{hideDeck,anonymous});return;}
  if(state.phase!=='open'||!connected)return;const enteredName=form.elements.name.value.trim();if(!enteredName)return;
  try{const u={id:old?.id||crypto.randomUUID(),token:old?.token||hex(32),hideDeck,anonymous};saveIdentity(u);post({action:'tourEntry',eventId:state.id,playerId:u.id,token:u.token,name:enteredName,hideDeck,anonymous});}catch{status('参加情報を端末に保存できませんでした。ブラウザの保存設定をご確認ください。');}
});
$('tourWithdraw').addEventListener('click',()=>{if(confirm('参加登録を取り消しますか？'))participant('tourWithdraw');});
$('tourRefresh').addEventListener('click',()=>refresh(true));
$('tourMatch').addEventListener('change',()=>{$('tourWinner').value='';renderWinner();});$('tourWinner').addEventListener('change',renderWinner);
$('tourReport').addEventListener('submit',e=>{e.preventDefault();const m=playerMatches().find(x=>x.id===$('tourMatch').value&&!x.approved&&!x.reported);const winner=$('tourWinner').value;if(m&&[m.a.id,m.b.id].includes(winner))participant('tourReport',{match:m.id,winner});});
$('tourDeckMatch').addEventListener('change',()=>renderDeckChoices(true));
$('tourDeckForm').addEventListener('submit',e=>{e.preventDefault();const deck=[...$('tourDeckCards').querySelectorAll('select')].map(s=>s.value);if(deck.length===6&&new Set(deck).size===6&&deck.every(x=>cardNames.has(x)))participant('tourDeck',{match:$('tourDeckMatch').value,cards:deck});});
$('tourPassword').addEventListener('input',renderAdmin);
$('tourMeta').addEventListener('submit',e=>{e.preventDefault();const fd=new FormData(e.currentTarget);admin('tourAdminMeta',Object.fromEntries(fd));});
$('tourCreate').addEventListener('click',()=>admin('tourAdminCreate'));
$('tourOpen').addEventListener('click',()=>admin('tourAdminOpen'));
$('tourClose').addEventListener('click',()=>admin('tourAdminClose'));
$('tourDraw').addEventListener('click',()=>{if(confirm('参加者一覧からランダムに組み合わせを確定しますか？'))admin('tourAdminDraw');});
$('tourFinish').addEventListener('click',()=>{if(confirm('大会を終了し、希望者の名前・デッキの公開設定を反映して過去大会へ移動しますか？ 終了後の結果変更はできません。'))admin('tourAdminFinish');});
window.addEventListener('focus',()=>refresh());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
setInterval(()=>{if(!document.hidden)refresh();},25000);
render();refresh(true);

})();
