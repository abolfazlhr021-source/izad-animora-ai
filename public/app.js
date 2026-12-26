const $ = (id) => document.getElementById(id);
const state = { mode: 'login', user: null, items: [], polling: new Set() };
const api = async (path, options = {}) => {
  const response = await fetch(path, { credentials: 'same-origin', ...options, headers: { ...(options.body ? { 'content-type': 'application/json' } : {}), ...(options.headers || {}) } });
  const data = response.status === 204 ? {} : await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'درخواست انجام نشد.');
  return data;
};
function message(id, text, error = false) {
  const node = $(id); node.textContent = text; node.classList.toggle('error', error);
}
function setMode(mode) {
  state.mode = mode;
  $('login-tab').classList.toggle('active', mode === 'login');
  $('register-tab').classList.toggle('active', mode === 'register');
  $('auth-submit').textContent = mode === 'login' ? 'ورود به حساب' : 'ساخت حساب';
  $('password').autocomplete = mode === 'login' ? 'current-password' : 'new-password';
  message('auth-message', '');
}
async function checkHealth() {
  try {
    await api('/api/health');
    $('health').innerHTML = '<i></i> سرویس آماده پاسخ‌گویی';
  } catch {
    $('health').textContent = 'وضعیت سرویس نامشخص';
  }
}
function showStudio(user) {
  state.user = user;
  $('auth-panel').classList.add('hidden');
  $('studio').classList.remove('hidden');
  $('logout').classList.remove('hidden');
  $('welcome').textContent = user?.email ? 'خوش آمدی، ' + user.email : 'خوش آمدی';
  loadHistory();
  resumeJobs();
}
function showAuth() {
  state.user = null;
  $('studio').classList.add('hidden');
  $('auth-panel').classList.remove('hidden');
  $('logout').classList.add('hidden');
}
async function loadHistory() {
  try {
    const data = await api('/api/history');
    state.items = data.items || [];
    renderGallery();
  } catch (error) {
    $('gallery').textContent = error.message;
  }
}

async function pollJob(jobId) {
  if (state.polling.has(jobId)) return;
  state.polling.add(jobId);
  try {
    for (let attempt = 0; attempt < 180; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 5000));
      const result = await api('/api/generate/status/' + encodeURIComponent(jobId));
      if (result.status === 'complete') {
        message('generate-message', 'تصویر با موفقیت از سرویس جایگزین دریافت و ذخیره شد.');
        await loadHistory();
        return;
      }
      if (result.status === 'failed') throw new Error(result.error || 'تولید تصویر ناموفق بود.');
      message('generate-message', 'در صف سرویس جایگزین هستی؛ موقعیت صف: ' + Number(result.queuePosition || 0).toLocaleString('fa-IR'));
    }
    throw new Error('زمان انتظار طولانی شد. می‌توانی بعداً صفحه را باز کنی؛ درخواست در حساب ذخیره شده است.');
  } catch (error) {
    message('generate-message', error.message, true);
  } finally {
    state.polling.delete(jobId);
  }
}
async function resumeJobs() {
  try {
    const data = await api('/api/jobs');
    for (const job of (data.items || [])) pollJob(job.id);
  } catch { /* No pending jobs or session expired. */ }
}

function renderGallery() {
  const gallery = $('gallery');
  gallery.replaceChildren();
  if (!state.items.length) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = 'هنوز تصویری نساخته‌ای. اولین ایده‌ات را امتحان کن.';
    gallery.append(empty); return;
  }
  for (const item of state.items) {
    const card = document.createElement('article'); card.className = 'image-card';
    const img = document.createElement('img'); img.src = item.url; img.alt = item.prompt || 'تصویر تولیدشده'; img.loading = 'lazy';
    const info = document.createElement('div'); info.className = 'image-info';
    const prompt = document.createElement('p'); prompt.textContent = item.prompt;
    const meta = document.createElement('div'); meta.className = 'image-meta';
    const date = document.createElement('span'); date.textContent = new Date(item.created_at).toLocaleDateString('fa-IR');
    const remove = document.createElement('button'); remove.className = 'delete-image'; remove.type = 'button'; remove.textContent = 'حذف تصویر';
    remove.addEventListener('click', async () => {
      remove.disabled = true;
      try { await api('/api/delete/' + encodeURIComponent(item.id), { method: 'DELETE' }); state.items = state.items.filter(x => x.id !== item.id); renderGallery(); }
      catch (error) { remove.disabled = false; message('generate-message', error.message, true); }
    });
    meta.append(date, remove); info.append(prompt, meta); card.append(img, info); gallery.append(card);
  }
}
$('login-tab').addEventListener('click', () => setMode('login'));
$('register-tab').addEventListener('click', () => setMode('register'));
$('auth-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = $('auth-submit'); button.disabled = true; message('auth-message', 'در حال بررسی اطلاعات…');
  try {
    const data = await api('/api/' + state.mode, { method: 'POST', body: JSON.stringify({ email: $('email').value, password: $('password').value }) });
    $('auth-form').reset(); showStudio({ email: data.email });
  } catch (error) { message('auth-message', error.message, true); }
  finally { button.disabled = false; }
});
$('logout').addEventListener('click', async () => {
  try { await api('/api/logout', { method: 'POST' }); showAuth(); }
  catch (error) { message('generate-message', error.message, true); }
});
$('prompt').addEventListener('input', () => { $('prompt-count').textContent = $('prompt').value.length.toLocaleString('fa-IR') + ' / ۱۸۰۰'; });
$('generate-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = $('generate'); button.disabled = true; message('generate-message', 'در حال ساخت تصویر؛ ممکن است کمی زمان ببرد…');
  try {
    const result = await api('/api/generate', { method: 'POST', body: JSON.stringify({ prompt: $('prompt').value }) });
    $('prompt').value = ''; $('prompt-count').textContent = '۰ / ۱۸۰۰';
    if (result.queued && result.jobId) {
      message('generate-message', 'سرویس اصلی در دسترس نبود؛ درخواست به صف سرویس جایگزین منتقل شد.');
      pollJob(result.jobId);
    } else {
      message('generate-message', 'تصویر با موفقیت ساخته شد.');
      await loadHistory();
    }
  } catch (error) { message('generate-message', error.message, true); }
  finally { button.disabled = false; }
});
$('refresh').addEventListener('click', loadHistory);
(async () => {
  await checkHealth();
  try { const data = await api('/api/me'); if (data.user) showStudio(data.user); else showAuth(); }
  catch { showAuth(); }
})();
