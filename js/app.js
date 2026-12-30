import { openStudy } from "./study.js";
import { icon, typeNames, validateBank } from './quiz.js';

const app = document.getElementById('app');
const back = document.getElementById('back');

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function page(title, backLabel, href) {
  document.title = title + ' · 刷题小站';
  back.hidden = !backLabel;
  if (backLabel) {
    back.href = href;
    back.querySelector('span').textContent = backLabel;
  }
  window.scrollTo(0, 0);
}

function catalogue(title) {
  const heading = element('h1', 'title', title);
  const list = element('div', 'catalogue');
  heading.tabIndex = -1;
  app.replaceChildren(heading, list);
  heading.focus({ preventScroll: true });
  return list;
}

function home(subjects) {
  page('选择科目');
  const list = catalogue('选择科目');
  for (const subject of subjects) {
    const card = element('a', 'panel subject-card');
    card.href = '#' + subject.id;
    const body = element('div', 'subject-info');
    body.append(element('h2', '', subject.name));
    if (subject.showTotal !== false) body.append(element('p', 'count', subject.items.length + ' 题'));
    const cta = element('span', 'enter primary', '进入科目');
    cta.append(icon('arrow'));
    body.append(cta);
    card.append(body);
    if (['c','theory'].includes(subject.id)) {
      const picture = element('img', 'cover');
      picture.alt = '';
      picture.src = './assets/'+subject.id+'.svg';
      card.classList.add(subject.id);
      card.append(picture);
    }
    list.append(card);
  }
}

function chooseType(subject) {
  page(subject.name, '返回科目', '#');
  const list = catalogue(subject.name);
  list.before(element('p', 'type-caption', '选择题型'));
  for (const type of subject.types) {
    const count = subject.items.filter(q => q.type === type).length;
    if (!count) continue;
    const card = element('a', 'panel type-card');
    card.href = '#' + subject.id + '/' + type;
    const symbol = element('span', 'type-icon');
    symbol.append(icon(type));
    const enter = element('span', 'start', '进入练习');
    enter.append(icon('arrow'));
    card.append(symbol, element('h2', '', typeNames[type]), element('span', 'count', count + ' 题'), enter);
    list.append(card);
  }
}

function route(subjects) {
  document.onkeydown = null;
  document.querySelector('.dock')?.remove();
  const [id, type, view] = location.hash.slice(1).split('/');
  const subject = subjects.find(s => s.id === id);
  if (!subject) return home(subjects);
  const questions = subject.items.filter(q => q.type === type);
  if (!questions.length) return chooseType(subject);
  page(subject.name + ' · ' + typeNames[type], '返回题型', '#' + id);
  openStudy(app, questions, '#' + id + '/' + type, view);
}

async function read(file) {
  const response = await fetch('./data/' + file, { cache: 'no-store' });
  if (!response.ok) throw new Error('无法读取 ' + file);
  return response.json();
}

async function init() {
  const subjects = await read('subjects.json');
  await Promise.all(subjects.map(async subject => {
    subject.items = await read(subject.bank);
    validateBank(subject, subject.items);
  }));
  window.addEventListener('hashchange', () => route(subjects));
  route(subjects);
}

init().catch(error => {
  app.replaceChildren(element('p', 'panel warning', '题库加载失败。请检查 data 文件夹并重新启动网站。' + error.message));
});
