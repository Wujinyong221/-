import {startQuiz, display, matches, typeNames} from './quiz.js';
const $ = (tag,cls='',text='') => {
  const el=document.createElement(tag);
  el.className=cls;
  el.textContent=text;
  return el;
};
function btn(label, action, cls='', disabled=false) {
  const b=$('button',cls,label);
  b.type='button';
  b.onclick=action;
  b.disabled=disabled;
  return b;
}
function same(a,b,q){return matches(q?.type==='fill'?a:new Set(a),b)}
function shuffle(items){
  const a=items.slice();
  for(let i=a.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [a[i],a[j]]=[a[j],a[i]];
  }
  return a;
}
const cache=new Map();
export function openStudy(app, bank, base, view='home'){
  const key='study.v2.'+base;
  function warn(){
    const box=document.querySelector('#warning');
    box.hidden=false;
    box.textContent='本机存储不可用，当前记录可能在关闭页面后丢失。';
  }
  if(!cache.has(key)){
    let data;
    try{ data=JSON.parse(localStorage.getItem(key)); }catch{warn()}
    cache.set(key,data || {items:{}});
  }
  const db=cache.get(key);
  const save=()=>{try{localStorage.setItem(key,JSON.stringify(db))}catch{warn()}};
  const byId=new Map(bank.map(q=>[q.id,q]));
  const no=q=>bank.indexOf(q)+1;
  const rec=q=>db.items[q.id] ||= {};
  const wrong=q=>rec(q).wrong;
  const original=q=>q.original && !same(q.original,q.answer,q);
  const old=bank.filter(original);
  const history=bank.some(q=>q.original);
  const missed=bank.filter(wrong);
  const stars=bank.filter(q=>rec(q).fav);
  const home=()=>{location.hash=base};
  const go=v=>{location.hash=base+'/'+v};
  const session=()=>db.run?.ids.map(id=>byId.get(id)).filter(Boolean) || [];
  const valid=session().length && session().length===db.run.ids.length;
  function begin(list,mode){
    if(!list.length)return;
    db.run={ids:list.map(q=>q.id),mode,index:0,saved:{}};
    save();
    if(view==='play') play(); else go('play');
  }
  const normal=()=>begin(bank,'顺序刷题');
  const reset=()=>{
    if(!confirm('清空本题型的练习进度、作答记录及当前错题？原卷、收藏和笔记将保留。'))return;
    for(const q of bank){
      const {fav,note}=rec(q);
      db.items[q.id]={fav,note};
    }
    delete db.run;
    save();routeReset();
  };
  function routeReset(){ document.querySelector('.dock').remove();openStudy(app,bank,base) }
  function star(q,update=()=>{}){
    const r=rec(q);
    const b=btn('',()=>{r.fav=!r.fav;save();paint();update()},'star');
    function paint(){
      b.textContent=r.fav?'★':'☆';
      b.setAttribute('aria-pressed',!!r.fav);
      b.setAttribute('aria-label',(r.fav?'取消收藏':'收藏')+'第 '+no(q)+' 题');
    }
    paint();return b;
  }
  function note(q){
    const wrap=$('div','notes'),input=$('textarea'),r=rec(q);
    input.value=r.note||'';
    input.rows=2;
    input.placeholder='记下这道题的易错点…';
    input.setAttribute('aria-label','我的笔记');
    const saveNote=btn('保存笔记',()=>{
      r.note=input.value;save();saveNote.disabled=true;saveNote.textContent='已保存';
    },'small primary',true);
    input.oninput=()=>{saveNote.disabled=input.value===(r.note||'');saveNote.textContent='保存笔记'};
    wrap.append($('strong','','我的笔记'),input,saveNote);
    return wrap;
  }
  function master(q,update){
    return btn('标记已掌握',()=>{rec(q).wrong=false;save();update()},'small');
  }
  function reading(update){
    const b=btn(db.read?'背题模式开':'背题模式',()=>{db.read=!db.read;save();update()},'small reading');
    b.setAttribute('aria-pressed',!!db.read);return b;
  }
  function dashboard(){
    const done=bank.filter(q=>rec(q).tries).length;
    const sum=k=>bank.reduce((n,q)=>n+(rec(q)[k]||0),0);
    const attempts=sum('tries'),hits=sum('hits');
    const pct=Math.round(done*100/bank.length);
    const head=$('section','panel summary'),row=$('div','line');
    row.append($('h1','',bank[0].subject+' · '+typeNames[bank[0].type]),$('span','muted','已做 '+done+' / '+bank.length+' 题'));
    const bar=$('div','progress'),fill=$('div');
    fill.style.width=pct+'%';bar.append(fill);
    const stats=$('div','stats');
    for(const [value,label] of [[done,'已做题数'],[attempts?Math.round(hits*100/attempts)+'%':'—','正确率'],[missed.length,'当前错题'],history?[old.length,'原卷错题']:[stars.length,'收藏题目']]){
      const cell=$('div');cell.append($('b','',value),$('span','',label));stats.append(cell);
    }
    const origTotal=bank.filter(q=>q.original).length;
    head.append(row,bar,$('p','muted','学习进度 '+pct+'%'),stats,$('p','muted','共作答 '+attempts+' 次，答对 '+hits+' 次 · 收藏 '+stars.length+' 题'+(origTotal?' · 原卷答对 '+(origTotal-old.length)+' 题，答错 '+old.length+' 题':'')));
    const run=db.run;
    head.append(btn(valid?'继续上次 · '+run.mode+' · 第 '+no(session()[run.index])+' 题（'+(run.index+1)+'/'+run.ids.length+'）':'开始顺序刷题  →',valid?()=>go('play'):normal,'primary wide'));
    const grid=$('div','modes');
    for(const [title,desc,action,sign] of [
      ['顺序刷题','从第 1 题开始',normal,'01'],
      ['随机刷题','打乱顺序，不重复抽题',()=>begin(shuffle(bank),'随机刷题'),'⤨'],
      ['错题重练',missed.length?'集中练习 '+missed.length+' 道错题':'答错后自动收录',()=>missed.length?begin(missed,'错题重练'):go('wrong'),'↻'],
      ['原卷错题','原卷答错的 '+old.length+' 道题',()=>old.length?begin(old,'原卷错题'):go('original'),'▤'],
      ['错题本','搜索、排序与复制清单',()=>go('wrong'),'≡'],
      ['全部题目','按关键词或状态筛选',()=>go('all'),'⌕']
    ]){
      if(title==='原卷错题'&&!history){
        const favCard=btn('',()=>go('fav'),'mode');
        favCard.append($('span','mode-icon','☆'),$('strong','','收藏练习'),$('small','','已收藏 '+stars.length+' 题'));
        grid.append(favCard);continue;
      }
      const b=btn('',action,'mode');
      b.append($('span','mode-icon',sign),$('strong','',title),$('small','',desc));grid.append(b);
    }
    const footer=$('div','panel local');
    footer.append($('p','muted','答题记录、收藏和笔记保存在当前浏览器。'),btn('重置刷题记录',reset,'small danger'));
    app.replaceChildren(head,grid,footer);
  }
  function play(){
    if(!db.run || session().length!==db.run.ids.length)return normal();
    const run=db.run,list=session();
    startQuiz(app,list,{index:run.index,saved:run.saved,read:db.read,
      record(q,state){
        const selected=[...state.selected];
        run.saved[q.id]={locked:state.locked,selected};
        if(state.locked){
          const r=rec(q),ok=same(selected,q.answer,q);
          r.tries=(r.tries||0)+1;r.last=selected;r.wrong=!ok;
          if(ok)r.hits=(r.hits||0)+1;
          else{r.errors=(r.errors||0)+1;r.time=Date.now()}
        }
        save();
      },
      decorate(sheet,q,index,states,move){
        run.index=index;save();
        const find=s=>sheet.querySelector(s);
        const row=find('.question-head');
        find('h1').textContent=run.mode;
        find('.badge').remove();
        find('.position').append(' · 题号 '+no(q));
        row.append(reading(play));
        const board=$('div','panel board');
        board.hidden=true;
        const toggle=btn('答题卡',()=>{
          board.hidden=!board.hidden;
          toggle.setAttribute('aria-expanded',!board.hidden);
          if(board.hidden)return;
          board.replaceChildren($('p','muted','✓ 答对　× 答错　空白为未做　描边为当前题'));
          const cells=$('div','cells');
          list.forEach((item,i)=>{
            const state=states[i],ok=matches(state.selected,item.answer);
            const c=btn((state.locked?(ok?'✓ ':'× '):'')+no(item),()=>move(i),state.locked?(ok?'yes':'no'):'');
            if(i===index)c.setAttribute('aria-current','true');
            cells.append(c);
          });
          board.append(cells);
          cells.querySelector('[aria-current]').scrollIntoView({block:'nearest'});
        },'small');
        row.append(toggle);
        row.after(find('.progress'));
        find('form').before(board);
        find('.stem').prepend(star(q));
        const nav=find('.actions');
        nav.before(note(q));
        if(wrong(q))find('.feedback').append(master(q,play));
        const jump=$('div','jump'),input=$('input');
        input.type='text';input.inputMode='numeric';input.placeholder='题号';input.setAttribute('aria-label','跳到原题号');
        input.oninput=()=>input.setCustomValidity('');
        const jumpTo=()=>{
          const i=list.findIndex(item=>no(item)===Number(input.value));
          if(i<0){input.setCustomValidity('本轮没有该题号');input.reportValidity();return}
          move(i);
        };
        input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();jumpTo()}};
        jump.append(input,btn('跳转',jumpTo,'small'));
        nav.after(jump);
        jump.append($('small','muted',q.type==='fill'?'按顺序填空，回车确认':Object.keys(q.options).join(' / ')+' 选答案　← → 翻题'));
        document.onkeydown=e=>{
          if(e.altKey||e.metaKey||e.ctrlKey||e.repeat||e.target.closest('textarea,input:not([type=radio]):not([type=checkbox]),[contenteditable]'))return;
          if(Object.hasOwn(q.options,e.key.toUpperCase())){
            e.preventDefault();find('input[value="'+e.key.toUpperCase()+'"]').click();
          }else if(['ArrowLeft','ArrowRight'].includes(e.key)){
            e.preventDefault();move(index+(e.key==='ArrowLeft'?-1:1));
          }
        };
      }
    });
  }
  function library(){
    const errors=['wrong','original'].includes(view),fav=view==='fav',orig=view==='original';
    const head=$('section','panel filters'),line=$('div','line'),rows=$('div','results');
    line.append($('h1','',errors?'错题本':fav?'收藏题目':'全部题目'),reading(render));
    head.append(line);
    const chips=$('div','chips');
    let filter='全部';
    if(errors){
      for(const [v,title,count] of [['wrong','当前错题',missed.length],['original','原卷错题',old.length]]){
        if(v==='original'&&!history)continue;
        chips.append(btn(title+'（'+count+'）',()=>go(v),'small '+(v===view?'primary':'')));
      }
      head.append(chips);
      if(orig)head.append($('p','muted','原卷记录保留供回看，重练不会修改原卷。'));
    }
    const search=$('input'),sort=$('select'),tools=$('div','line controls');
    search.type='search';search.placeholder='搜索题号、题干或选项';search.setAttribute('aria-label',search.placeholder);
    search.oninput=render;tools.append(search);
    if(errors){
      sort.setAttribute('aria-label','错题排序');
      for(const t of ['最近答错','错次最多','题号顺序'])sort.add(new Option(t,t));
      sort.onchange=render;tools.append(sort);
    }
    head.append(tools);
    if(!errors&&!fav){
      for(const label of ['全部','未做','答对','答错','收藏']){
        const b=btn(label,()=>{filter=label;render()},'small');
        chips.append(b);
      }
      head.append(chips);
    }
    const actions=$('div','line bulk'),status=$('p','muted'),manual=$('textarea');
    manual.readOnly=true;manual.setAttribute('aria-label','可手动复制的错题清单');manual.hidden=true;
    status.setAttribute('role','status');
    head.append(actions,status,manual);
    app.replaceChildren(head,rows);
    function render(){
      status.textContent='';manual.hidden=true;
      if(!errors)for(const b of chips.children)b.classList.toggle('primary',filter===b.textContent);
      const keyword=search.value.trim().toLowerCase();
      const list=bank.filter(q=>{
        const r=rec(q);
        if(errors && !(orig?original(q):r.wrong))return false;
        if((fav||filter==='收藏')&&!r.fav)return false;
        if(filter==='未做'&&r.tries || filter==='答对'&&(!r.last||!same(r.last,q.answer,q)) || filter==='答错'&&(!r.last||same(r.last,q.answer,q)))return false;
        return /^\d+$/.test(keyword)?no(q)===Number(keyword):[q.question,...Object.values(q.options)].join(' ').toLowerCase().includes(keyword);
      });
      if(errors && sort.selectedIndex!==2){
        const field=sort.selectedIndex?'errors':'time';
        list.sort((a,b)=>(rec(b)[field]||0)-(rec(a)[field]||0));
      }
      const mode=orig?'原卷错题':errors?'错题重练':fav?'收藏练习':'筛选练习';
      actions.replaceChildren(btn((errors?mode:'刷这')+' '+list.length+' 题',()=>begin(list,mode),'primary',!list.length));
      if(errors)actions.append(btn('复制错题清单',async()=>{
        const text=list.map(q=>no(q)+'. '+q.question+'\n'+Object.entries(q.options).map(([k,v])=>k+'. '+v).join('\n')+'\n'+(orig?'原卷选择 '+q.original.join('、'):'我的选择 '+display(q,rec(q).last))+'　正确答案 '+display(q,q.answer)).join('\n\n');
        try{await navigator.clipboard.writeText(text);status.textContent='已复制 '+list.length+' 道错题';manual.hidden=true}
        catch{manual.value=text;manual.hidden=false;status.textContent='无法自动复制，请手动选择下方文本。'}
      },'',!list.length));
      rows.replaceChildren();
      if(!list.length){
        const empty=$('div','panel empty');
        empty.append($('p','',keyword||filter!=='全部'?'没有匹配的题目':fav?'还没有收藏，点题干旁的 ☆ 即可收藏。':orig?'没有原卷错题':'当前错题本是空的。'));
        if(!keyword)empty.append(errors&&!orig&&old.length?btn('重练原卷错题',()=>begin(old,'原卷错题')):btn('开始顺序刷题',normal));
        rows.append(empty);
      }
      for(const q of list){
        const r=rec(q),card=$('article','panel result'),top=$('div','entry'),detail=$('div','detail');
        detail.hidden=true;
        const expand=btn('',()=>{
          detail.hidden=!detail.hidden;
          expand.setAttribute('aria-expanded',!detail.hidden);
        },'expand');
        expand.setAttribute('aria-expanded','false');
        expand.append($('span','snippet',q.question));
        const answer=orig?q.original:r.last;
        const info=[orig?'原卷答 '+display(q,answer):answer?(same(answer,q.answer,q)?'✓ 答对':'× 答错')+' · 选了 '+display(q,answer):'未做'];
        if(r.errors)info.push('错过 '+r.errors+' 次');
        if(answer||db.read)info.push('正确答案 '+display(q,q.answer));
        if(r.note)info.push('有笔记');
        expand.append($('small','muted',info.join('　')));
        if(db.read)expand.append($('small','solution',q.type==='fill'?display(q,q.answer):q.answer.map(k=>k+'. '+q.options[k]).join('　')));
        top.append($('span','num',no(q)),expand,star(q,()=>{if(fav||filter==='收藏')render()}));
        detail.append($('p','plain',q.question));
        if(q.type==='fill')detail.append($('p','plain yes','正确答案 '+display(q,q.answer)));
        for(const [k,value] of Object.entries(q.options)){
          const correct=q.answer.includes(k),chosen=answer?.includes(k);
          detail.append($('p','plain '+(correct?'yes':chosen?'no':''),k+'. '+value+(correct?'  ✓ 正确答案':'')+(chosen?(orig?'  原卷答':'  我的选择'):'')));
        }
        if(q.explanation)detail.append($('p','plain',q.explanation));
        detail.append(btn('重练这题',()=>begin([q],'单题重练'),'small primary'));
        if(r.wrong)detail.append(master(q,render));
        detail.append(note(q));card.append(top,detail);rows.append(card);
      }
    }
    render();
  }
  const dock=$('nav','dock'),inner=$('div','dock-inner');
  dock.setAttribute('aria-label','主导航');
  for(const [v,label] of [['home','首页'],['play','刷题'],['wrong','错题'],['all','全部'],['fav','收藏']]){
    const b=btn(label,v==='home'?home:()=>go(v));
    if(view===v||view==='original'&&v==='wrong')b.setAttribute('aria-current','page');
    inner.append(b);
  }
  dock.append(inner);document.body.append(dock);
  if(view==='play')play();
  else if(['wrong','original','all','fav'].includes(view))library();
  else dashboard();
}
