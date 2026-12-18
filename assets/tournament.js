(()=>{
'use strict';
const MAX=32;
const empty=()=>({version:1,phase:'open',players:[],slots:[],results:{},pending:{},demo:false});
const normalize=s=>String(s).trim().toLocaleLowerCase();
const nextPow2=n=>2**Math.ceil(Math.log2(n));
const shuffle=(items,random=Math.random)=>{const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
function draw(players,random=Math.random){
  if(players.length<2||players.length>MAX)throw Error('参加者は2〜'+MAX+'人の範囲で登録してください。');
  const ids=shuffle(players.map(p=>p.id),random),size=nextPow2(ids.length),matches=size/2;
  const byeMatches=new Set(shuffle(Array.from({length:matches},(_,i)=>i),random).slice(0,size-ids.length));
  const slots=[];
  for(let i=0;i<matches;i++){
    if(byeMatches.has(i)){const id=ids.shift();slots.push(...(random()<.5?[id,null]:[null,id]));}
    else slots.push(ids.shift(),ids.shift());
  }
  return slots;
}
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
function invalidate(state,id){
  let [r,n]=id.split('-').map(Number),len=state.slots.length/2;
  while(len>=1&&r<Math.log2(state.slots.length)){
    delete state.results[r+'-'+n];delete state.pending[r+'-'+n];
    r++;n=Math.floor(n/2);len/=2;
  }
}
function sampleState(){
  const state=empty();state.demo=true;
  state.players=Array.from({length:8},(_,i)=>({id:'sample'+i,name:'園長'+String.fromCharCode(65+i),discord:'test-'+String.fromCharCode(97+i)}));
  state.slots=state.players.map(p=>p.id);state.phase='running';return state;
}
function roundName(index,total){if(index===total-1)return '決勝';if(index===total-2)return '準決勝';return (index+1)+'回戦';}

const $=id=>document.getElementById(id);
const key='zoo-wars-tournament-preview-v1';
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const clear=e=>{e.replaceChildren();return e;};
const btn=(text,fn,cls='tour-secondary')=>{const b=node('button',text,'tour-btn '+cls);b.type='button';b.addEventListener('click',fn);return b;};
const status=message=>{$('tourFeedback').textContent=message;};
let state=empty();
try{
  const data=JSON.parse(localStorage.getItem(key)||'null');
  if(data?.version===1&&['open','closed','running'].includes(data.phase)&&Array.isArray(data.players)&&data.players.length<=MAX&&Array.isArray(data.slots)&&data.results&&data.pending&&data.players.every(p=>typeof p.id==='string'&&typeof p.name==='string'&&typeof p.discord==='string')&&(!data.slots.length||[2,4,8,16,32].includes(data.slots.length)))state=data;
}catch{}
function persist(){
  try{localStorage.setItem(key,JSON.stringify(state));return true;}catch{return false;}
}
function changed(message){const saved=persist();render();status(message+(saved?'':'（ブラウザの保存機能が利用できないため、再読み込みすると消えます）'));}
function player(id,source=state){return source.players.find(p=>p.id===id);}
function name(id,source=state){
  const p=player(id,source);if(!p)return '未定';
  const others=source.players.filter(x=>normalize(x.name)===normalize(p.name));
  return others.length>1?p.name+'（'+(others.findIndex(x=>x.id===id)+1)+'）':p.name;
}
function phaseText(){
  if(state.phase==='running')return rounds(state).at(-1)?.[0]?.settled?'テスト大会終了':'テスト対戦中';
  return state.phase==='open'?'テスト受付中':'テスト受付終了';
}
function option(select,value,label){const o=node('option',label);o.value=value;select.append(o);}
function matchName(m,total,source=state){return roundName(m.r,total)+'・第'+(m.n+1)+'試合：'+name(m.a.id,source)+' / '+name(m.b.id,source);}
function slotRow(slot,match,source){
  const row=node('div',undefined,'tour-slot');
  if(!slot.known||!slot.id)row.classList.add('tour-slot-pending');
  if(slot.id&&match.winner===slot.id)row.classList.add('tour-slot-next');
  const label=!slot.known?'結果待ち':slot.id?name(slot.id,source):'不戦枠';
  row.append(node('span',label,'tour-slot-name'));return row;
}
function renderBracket(){
  const root=clear($('tourBracket'));
  const hasBracket=state.slots.length>0,source=hasBracket?state:sampleState(),list=rounds(source);
  $('tourBracketNote').textContent=hasBracket?(state.demo?'サンプル参加者のテスト対戦です。':'この端末のテスト登録・対戦結果を表示しています。'):'表示例（架空の参加者）。組み合わせ生成後にテスト結果が表示されます。';
  root.style.setProperty('--bracket-height',Math.max(216,list[0].length*107+Math.max(0,list[0].length-1)*13)+'px');
  for(const [r,matches] of list.entries()){
    const col=node('div',undefined,'tour-round'),heading=node('div',roundName(r,list.length),'tour-round-title'),body=node('div',undefined,'tour-round-body');
    for(const match of matches){
      const card=node('article',undefined,'tour-match'),label=node('div',undefined,'tour-match-label');label.append(node('span','第'+(match.n+1)+'試合'));
      const stateLabel=match.bye?'不戦通過':match.approved?'確定':match.reported?'確認待ち':match.playable?'対戦可能':'組み合わせ待ち';
      label.append(node('span',stateLabel,'tour-match-wait'));
      card.append(label,slotRow(match.a,match,source),slotRow(match.b,match,source));body.append(card);
    }
    col.append(heading,body);root.append(col);
  }
}
function renderRoster(){
  clear($('tourRoster'));
  for(const p of state.players)$('tourRoster').append(node('li',name(p.id)));
  $('tourRosterEmpty').hidden=state.players.length>0;
  $('tourRosterCount').textContent='（'+state.players.length+'名）';
  $('tourCount').textContent=state.players.length+'名登録';
  const admin=clear($('tourAdminRoster'));
  if(!state.players.length)admin.append(node('p','テスト登録はまだありません。','small'));
  for(const p of state.players){
    const row=node('div',undefined,'tour-admin-row'),info=node('div');info.append(node('strong',name(p.id)),node('small','Discord：'+p.discord));row.append(info);
    if(!state.slots.length)row.append(btn('登録を取り消す',()=>{state.players=state.players.filter(x=>x.id!==p.id);changed('テスト登録を取り消しました。');}));
    admin.append(row);
  }
}
function renderReport(){
  const available=unreported(state),select=$('tourMatch'),previous=select.value;clear(select);
  option(select,'',available.length?'対戦を選択':'報告できる対戦はありません');
  const total=rounds(state).length;
  for(const m of available)option(select,m.id,matchName(m,total));
  if(available.some(m=>m.id===previous))select.value=previous;
  if(!select.value&&available.length===1)select.value=available[0].id;
  select.disabled=!available.length;
  renderWinner();
  $('tourReportHint').textContent=state.slots.length?(available.length?'勝者を選んで報告してください。':'組み合わせ・結果確認の状況に応じて、報告できる対戦が表示されます。'):'組み合わせを生成すると報告できるようになります。';
}
function renderWinner(){
  const select=$('tourWinner'),prior=select.value;clear(select);option(select,'','勝者を選択');
  const m=findMatch(state,$('tourMatch').value);
  if(m&&m.playable&&!m.approved&&!m.reported){for(const id of [m.a.id,m.b.id])option(select,id,name(id));if([m.a.id,m.b.id].includes(prior))select.value=prior;}
  select.disabled=!m||!m.playable||Boolean(m.approved||m.reported);
  $('tourReport').querySelector('button').disabled=select.disabled||!select.value;
}
function renderAdmin(){
  $('tourClose').disabled=state.phase!=='open';$('tourOpen').disabled=state.phase!=='closed';
  $('tourDraw').disabled=state.phase!=='closed'||state.players.length<2;
  const list=clear($('tourAdminReports')),matches=allMatches(state).filter(m=>m.reported||m.approved),total=rounds(state).length;
  if(!matches.length)list.append(node('p','確認する対戦結果はありません。','small'));
  for(const m of matches){
    const row=node('div',undefined,'tour-admin-row'),info=node('div'),actions=node('div',undefined,'tour-actions');info.append(node('strong',matchName(m,total)),node('small',m.reported?'報告された勝者：'+name(m.reported)+'（確認待ち）':'確定した勝者：'+name(m.approved)));
    if(m.reported){
      actions.append(btn('結果を承認',()=>{const current=findMatch(state,m.id);if(!current?.reported)return;state.results[m.id]=current.reported;delete state.pending[m.id];changed('対戦結果を承認しました。トーナメント表を更新しました。');},'tour-primary'),
        btn('差し戻す',()=>{delete state.pending[m.id];changed('結果報告を差し戻しました。');}));
    } else actions.append(btn('結果を訂正する',()=>{if(!confirm('この対戦結果と、影響を受ける後続の対戦結果を取り消し、報告からやり直しますか？'))return;invalidate(state,m.id);changed('結果を取り消しました。再報告できます。');}));
    row.append(info,actions);list.append(row);
  }
}
function render(){
  $('tourPhase').textContent=phaseText();
  const canEnter=state.phase==='open'&&state.players.length<MAX;
  $('tourEntry').querySelectorAll('input,button').forEach(el=>el.disabled=!canEnter);
  $('tourSample').disabled=state.players.length>0||state.slots.length>0;
  renderRoster();renderBracket();renderReport();renderAdmin();
}
$('tourEntry').addEventListener('submit',e=>{
  e.preventDefault();
  if(state.phase!=='open'||state.players.length>=MAX)return;
  const fd=new FormData(e.currentTarget),name=String(fd.get('name')||'').trim(),discord=String(fd.get('discord')||'').trim();
  if(!name||!discord){status('Discord名と園長名を入力してください。');return;}
  if(state.players.some(p=>normalize(p.name)===normalize(name)&&normalize(p.discord)===normalize(discord))){status('同じ名前のテスト登録が見つかりました。');return;}
  const id=typeof crypto.randomUUID==='function'?crypto.randomUUID():Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  state.players.push({id,name,discord});e.currentTarget.reset();changed('テスト登録を受け付けました。この端末のみ保存しています。');
});
$('tourSample').addEventListener('click',()=>{
  if(state.players.length||state.slots.length)return;
  state=sampleState();state.slots=draw(state.players);changed('架空の8名で組み合わせを生成しました。対戦結果の報告をお試しください。');
});
$('tourClose').addEventListener('click',()=>{if(state.phase==='open'){state.phase='closed';changed('テスト受付を終了しました。');}});
$('tourOpen').addEventListener('click',()=>{if(state.phase==='closed'){state.phase='open';changed('テスト受付を再開しました。');}});
$('tourDraw').addEventListener('click',()=>{if(state.phase!=='closed')return;try{state.slots=draw(state.players);state.results={};state.pending={};state.phase='running';changed('トーナメントの組み合わせを生成しました。');}catch(e){status(e.message);}});
$('tourMatch').addEventListener('change',()=>{$('tourWinner').value='';renderWinner();});
$('tourWinner').addEventListener('change',()=>{$('tourReport').querySelector('button').disabled=!$('tourWinner').value;});
$('tourReport').addEventListener('submit',e=>{
  e.preventDefault();const id=$('tourMatch').value,winner=$('tourWinner').value,m=findMatch(state,id);
  if(!m||!m.playable||m.approved||m.reported||![m.a.id,m.b.id].includes(winner)){status('報告できる対戦と勝者を選んでください。');return;}
  state.pending[id]=winner;changed('対戦結果を報告しました。運営用テスト操作から承認できます。');
});
$('tourReset').addEventListener('click',()=>{if(!confirm('この端末のテスト登録と対戦結果をリセットしますか？'))return;state=empty();changed('テストデータをリセットしました。');});
render();
})();
