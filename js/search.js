// 复制和搜索从同一份文本生成，不包含判分信息。
export function questionText(question) {
  return [question.question, ...Object.entries(question.options)
    .map(([key, value]) => key + '. ' + value)].join('\n');
}

export function setupSearch(container, question) {
  const link = container.querySelector('.lookup');
  const status = container.querySelector('.copy-status');
  const fallback = container.querySelector('textarea');
  const text = questionText(question);
  link.href = 'https://www.baidu.com/s?wd=' + encodeURIComponent(text);
  let attempt = 0;

  // 不阻止链接的默认行为，也不等剪贴板完成才开新页。
  link.addEventListener('click', () => {
    const current = ++attempt;
    status.textContent = '正在复制题目…';
    fallback.hidden = true;

    function manualCopy() {
      if (current !== attempt) return;
      status.textContent = '浏览器未允许自动复制或不支持剪贴板。请手动选中并复制下方题目文本。';
      fallback.value = text;
      fallback.hidden = false;
      fallback.scrollIntoView({ block: 'nearest' });
    }

    try {
      if (!navigator.clipboard?.writeText) return manualCopy();
      navigator.clipboard.writeText(text).then(() => {
        if (current === attempt) status.textContent = '题目已复制，并已打开百度搜索';
      }, manualCopy);
    } catch {
      manualCopy();
    }
  });
}
