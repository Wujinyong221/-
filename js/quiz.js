import { setupSearch } from './search.js';

export const typeNames = {
  single: '单选题',
  correction: '改错题',
  multiple: '多选题', judge: '判断题', fill: '填空题'
};

export function display(q, values) {
  return values.map((v,i)=>q.type==='judge'?q.options[v]:
    q.type==='fill' && values.length>1 ? (i+1)+'. '+v : v).join('、');
}
export function validateBank(subject, questions) {
  if (!Array.isArray(questions)) throw new Error('题库应为数组');
  const ids = new Set();
  for (const [index, q] of questions.entries()) {
    const keys=Object.keys(q.options || {});
    const fill=q.type==='fill';
    const valid = q?.id && !ids.has(q.id) && q.subject === subject.name &&
      subject.types.includes(q.type) && ['single', 'multiple','judge','fill'].includes(q.type) &&
      typeof q.question === 'string' && q.question.trim() &&
      (fill ? !keys.length : q.type==='judge' ? keys.join('')==='AB' : /^ABC(D(E)?)?$/.test(keys.join(''))) &&
      keys.every(k => typeof q.options[k] === 'string' && q.options[k].trim()) &&
      Array.isArray(q.answer) && q.answer.length > 0 &&
      (fill ? q.answer.every(v=>typeof v==='string' && v.trim()) && q.answer.length===q.question.match(/_+/g)?.length :
       new Set(q.answer).size === q.answer.length && q.answer.every(k => keys.includes(k)) &&
       (q.type === 'multiple' ? q.answer.length>1 : q.answer.length === 1)) &&
      (q.explanation == null || typeof q.explanation === 'string');
    if (!valid) throw new Error(subject.name + '第 ' + (index + 1) + ' 条题目数据有误，请核对题库。');
    ids.add(q.id);
  }
}

export function matches(selected, answer) {
  if(Array.isArray(selected))return selected.length===answer.length && answer.every((a,i)=>selected[i].trim()===a.trim());
  return selected.size === answer.length && answer.every(letter => selected.has(letter));
}

export function icon(id) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const use = document.createElementNS(ns, 'use');
  svg.classList.add('icon');
  svg.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', '#' + id);
  svg.append(use);
  return svg;
}

function renderStem(area, question) {
  const [title, ...rest] = question.question.split('\n');
  const heading = document.createElement('h2');
  heading.textContent = title;
  area.append(heading);
  if (rest.length) {
    const detail = document.createElement(question.subject === 'C语言' ? 'pre' : 'p');
    detail.textContent = rest.join('\n');
    area.append(detail);
  }
}

function renderResult(panel, question, state, finalQuestion, allDone) {
  const correct = matches(state.selected, question.answer);
  const verdict = panel.querySelector('.verdict');
  panel.hidden = false;
  verdict.classList.add(correct ? 'right' : 'wrong');
  verdict.append(icon(correct ? 'tick' : 'cross'), correct ? '回答正确' : '回答错误');
  panel.querySelector('.key').textContent = display(question,question.answer);
  panel.querySelector('.mine').textContent = display(question,Array.isArray(state.selected)?state.selected:Object.keys(question.options).filter(k=>state.selected.has(k)));
  if (question.explanation?.trim()) {
    panel.querySelector('.explanation p').textContent = question.explanation;
    panel.querySelector('.explanation').hidden = false;
  }
  setupSearch(panel, question);
  if (finalQuestion || allDone) {
    const finish = panel.querySelector('.finish');
    finish.hidden = false;
    finish.textContent = allDone ? '本次练习已完成' : '最后一题已完成';
  }
}

// 每次进入一个题型都会生成独立状态。翻题只改变当前下标。
export function startQuiz(app, questions, tools = {}) {
  let index = tools.index || 0;
  const states = questions.map(q => ({ selected: q.type==='fill' ? (tools.saved?.[q.id]?.selected || q.answer.map(()=>'')) : new Set(tools.saved?.[q.id]?.selected || []), locked: !!tools.saved?.[q.id]?.locked }));

  function draw(afterSubmit = false) {
    const q = questions[index];
    const state = states[index];
    const single = q.type !== 'multiple';
    const keys=Object.keys(q.options);
    const filled=()=>q.type==='fill'?state.selected.every(v=>v.trim()):state.selected.size>0;
    const read = tools.read && !state.locked;
    const last = index === questions.length - 1;
    const sheet = document.querySelector('#quiz').content.firstElementChild.cloneNode(true);
    const get = selector => sheet.querySelector(selector);
    const form = get('form');
    const submit = get('#submit');
    const options = get('.options');
    const position = '第 ' + (index + 1) + ' / ' + questions.length + ' 题';
    get('h1').textContent = q.subject;
    get('.badge').textContent = typeNames[q.type];
    get('.position').textContent = position;
    get('.progress div').style.width = ((index + 1) / questions.length * 100) + '%';
    get('legend').textContent = position + '，' + typeNames[q.type] + '，' + q.question;
    renderStem(get('.stem'), q);

    function paintOption(row, key) {
      const selected = !read && state.selected.has(key);
      const right = (read || state.locked) && q.answer.includes(key);
      const wrong = state.locked && selected && !right;
      row.classList.toggle('chosen', selected && !state.locked);
      row.classList.toggle('right', right);
      row.classList.toggle('wrong', wrong);
      const flag = row.querySelector('.flag');
      flag.replaceChildren();
      if (right) flag.append(icon('tick'), selected ? '选对' : '正确答案');
      else if (wrong) flag.append(icon('cross'), '选错');
      else if (selected) flag.append(icon('tick'), '已选');
    }

    if(q.type==='fill'){
      q.answer.forEach((answer,i)=>{
        const label=document.createElement('label');
        label.className='blank';
        label.append('第 '+(i+1)+' 空');
        const input=document.createElement('input');
        input.type='text';
        input.placeholder='请输入答案';
        input.value=read?answer:state.selected[i];
        input.disabled=read||state.locked;
        input.addEventListener('input',()=>{
          state.selected[i]=input.value;
          submit.disabled=!filled();
          tools.record?.(q,state);
        });
        input.addEventListener('keydown',e=>{
          if(e.key==='Enter'&&!e.isComposing){
            e.preventDefault();
            if(i+1<q.answer.length)options.children[i+1].querySelector('input').focus();
            else if(filled())form.requestSubmit();
          }
        });
        label.append(input);
        options.append(label);
        if(state.locked||read){
          const verdict=document.createElement('p');
          const ok=read||state.selected[i].trim()===answer.trim();
          verdict.className='plain '+(ok?'yes':'no');
          verdict.textContent=read?'正确答案 '+answer:ok?'✓ 正确　'+answer:'× 正确答案 '+answer;
          options.append(verdict);
        }
      });
    }
    for (const key of keys) {
      const row = document.querySelector('#choice').content.firstElementChild.cloneNode(true);
      const input = row.querySelector('input');
      input.type = single ? 'radio' : 'checkbox';
      input.name = 'choice';
      input.value = key;
      input.checked = !read && state.selected.has(key);
      input.disabled = state.locked || read;
      row.querySelector('.letter').textContent = key;
      const text = row.querySelector('.option-text');
      text.textContent = q.options[key];
      if (!/[\u3400-\u9fff]/u.test(text.textContent)) text.classList.add('mono');
      paintOption(row, key);
      options.append(row);
    }

    options.addEventListener('change', () => {
      if (state.locked || q.type==='fill') return;
      state.selected = new Set(new FormData(form).getAll('choice'));
      tools.record?.(q, state);
      for (const row of options.children) paintOption(row, row.querySelector('input').value);
      submit.disabled = !filled();
    });
    submit.disabled = state.locked || !filled();
    if (read) {
      submit.hidden = true;
      sheet.classList.add('locked');
      const tip = document.createElement('p');
      tip.className = 'read-tip';
      tip.textContent = '背题模式 · 正确答案 ' + display(q,q.answer) + ' · 不计成绩';
      options.after(tip);
      if (q.explanation) tip.append(document.createElement('br'), q.explanation);
      if (!last) get('#next').classList.add('primary');
    }
    if (state.locked) {
      sheet.classList.add('locked');
      submit.hidden = true;
      renderResult(get('.feedback'), q, state, last, states.every(s => s.locked));
      if (!last) get('#next').classList.add('primary');
    }
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (read || state.locked || !filled()) return;
      state.locked = true;
      tools.record?.(q, state);
      draw(true);
    });

    get('#prev').disabled = !index;
    get('#next').disabled = last;
    get('#prev').addEventListener('click', () => { if (index > 0) { --index; draw(); } });
    get('#next').addEventListener('click', () => { if (!last) { ++index; draw(); } });
    app.replaceChildren(sheet);
    tools.decorate?.(sheet, q, index, states, i => {
      if (i >= 0 && i < questions.length) { index = i; draw(); }
    });
    if (afterSubmit) {
      get('.answer-line').focus({ preventScroll: true });
      get('.feedback').scrollIntoView({ block: 'nearest' });
    } else {
      get('.stem').focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }
  draw();
}
