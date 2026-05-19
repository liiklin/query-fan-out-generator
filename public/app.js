const form = document.querySelector('#fanout-form');
const textarea = document.querySelector('#seedQuery');
const charCount = document.querySelector('#charCount');
const statusText = document.querySelector('#statusText');
const submitBtn = document.querySelector('#submitBtn');
const overview = document.querySelector('#overview');
const results = document.querySelector('#results');
const copyAllBtn = document.querySelector('#copyAllBtn');

let latestPayload = null;

function updateCount() {
  charCount.textContent = `${textarea.value.length} / 200`;
}

function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function render(payload) {
  latestPayload = payload;
  overview.hidden = false;
  overview.innerHTML = `<p>${escapeHtml(payload.overview || '')}</p>`;

  results.innerHTML = (payload.groups || [])
    .map((group, index) => `
      <article class="group-card">
        <div class="group-head">
          <div>
            <h3>${escapeHtml(group.title || `分组 ${index + 1}`)}</h3>
            <p class="group-description">${escapeHtml(group.description || '')}</p>
          </div>
          <span class="group-badge">${index + 1}</span>
        </div>
        <ol class="group-list">
          ${(group.queries || [])
            .map((query) => `<li>${escapeHtml(query)}</li>`)
            .join('')}
        </ol>
      </article>
    `)
    .join('');

  copyAllBtn.hidden = !(payload.groups || []).length;
}

function serializePayload(payload) {
  const sections = [payload.overview || ''];
  for (const group of payload.groups || []) {
    sections.push(`\n${group.title}\n${group.description}`);
    for (const query of group.queries || []) {
      sections.push(`- ${query}`);
    }
  }
  return sections.join('\n').trim();
}

async function handleSubmit(event) {
  event.preventDefault();
  const seedQuery = textarea.value.trim();

  if (seedQuery.length < 4) {
    statusText.textContent = '请输入至少 4 个字符。';
    statusText.className = 'status-error';
    return;
  }

  submitBtn.disabled = true;
  statusText.textContent = '正在生成 query fan-out...';
  statusText.className = '';

  try {
    const response = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ seedQuery })
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(payload.error || `Request failed with ${response.status}`);
    }

    render(payload);
    statusText.textContent = payload.fallbackUsed
      ? '已生成结构化 fan-out（当前为 deterministic fallback 模式）。'
      : '已生成结构化 fan-out。';
    statusText.className = 'status-success';
  } catch (error) {
    console.error(error);
    statusText.textContent = error.message || '生成失败，请稍后重试。';
    statusText.className = 'status-error';
  } finally {
    submitBtn.disabled = false;
  }
}

form.addEventListener('submit', handleSubmit);
textarea.addEventListener('input', updateCount);
copyAllBtn.addEventListener('click', async () => {
  if (!latestPayload) return;
  const original = copyAllBtn.textContent;
  await navigator.clipboard.writeText(serializePayload(latestPayload));
  copyAllBtn.textContent = '已复制';
  setTimeout(() => {
    copyAllBtn.textContent = original;
  }, 1200);
});

updateCount();
