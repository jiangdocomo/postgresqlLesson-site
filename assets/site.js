document.querySelectorAll('pre').forEach((pre) => {
  const wrapper = document.createElement('div');
  wrapper.className = 'code-wrap';
  pre.parentNode.insertBefore(wrapper, pre);
  wrapper.appendChild(pre);

  const button = document.createElement('button');
  button.className = 'copy';
  button.type = 'button';
  button.textContent = '复制';
  button.addEventListener('click', async () => {
    let succeeded = false;
    try {
      await navigator.clipboard.writeText(pre.innerText);
      succeeded = true;
      button.textContent = '已复制';
      setTimeout(() => { button.textContent = '复制'; }, 1200);
    } catch {
      button.textContent = '请选择文本';
    }
    document.dispatchEvent(new CustomEvent('course:code-copy', {
      detail: { block: pre, succeeded }
    }));
  });
  wrapper.appendChild(button);
});

document.querySelectorAll('[data-year]').forEach((node) => {
  node.textContent = new Date().getFullYear();
});

