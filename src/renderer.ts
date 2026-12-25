import './index.css';
import { apiRequest, LOGIN_PATH } from './lib/api';

const app = document.querySelector<HTMLDivElement>('#app');

if (!app) {
  throw new Error('ریشه برنامه پیدا نشد.');
}

app.innerHTML = `
  <main class="login-shell" dir="rtl" lang="fa">
    <section class="login-card" aria-labelledby="login-title">
      <div class="brand-mark" aria-hidden="true">ذ</div>
      <p class="eyebrow">سامانه ذینفع واحد</p>
      <h1 id="login-title">ورود به سامانه</h1>
      <p class="subtitle">برای ادامه، نام کاربری و رمز عبور خود را وارد کنید.</p>

      <form id="login-form" class="login-form">
        <label for="username">نام کاربری</label>
        <input id="username" name="username" type="text" autocomplete="username" placeholder="نام کاربری خود را وارد کنید" required />

        <label for="password">رمز عبور</label>
        <input id="password" name="password" type="password" autocomplete="current-password" placeholder="رمز عبور خود را وارد کنید" required />

        <button id="login-button" type="submit">ورود</button>
        <p id="form-status" class="form-status" role="status" aria-live="polite"></p>
      </form>
    </section>
    <p class="footer-note">دسترسی امن · سامانه ذینفع واحد</p>
  </main>
`;

const form = document.querySelector<HTMLFormElement>('#login-form')!;
const button = document.querySelector<HTMLButtonElement>('#login-button')!;
const status = document.querySelector<HTMLParagraphElement>('#form-status')!;

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const username = String(data.get('username') ?? '');
  const password = String(data.get('password') ?? '');

  button.disabled = true;
  button.textContent = 'در حال ورود…';
  status.textContent = 'در حال برقراری ارتباط امن…';
  status.className = 'form-status';

  try {
    const response = await apiRequest(LOGIN_PATH, {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });

    const responseText = await response.text();
    let message = responseText;

    if (responseText) {
      try {
        const result: unknown = JSON.parse(responseText);
        if (result && typeof result === 'object' && 'message' in result && typeof result.message === 'string') {
          message = result.message;
        }
      } catch {
        // پاسخ متنی ساده سرور بدون تغییر نمایش داده می‌شود.
      }
    }

    if (!response.ok) {
      throw new Error(message || `ورود ناموفق بود (کد ${response.status}).`);
    }

    status.textContent = message || 'ورود با موفقیت انجام شد.';
    status.classList.add('success');
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : 'ارتباط با سرور برقرار نشد.';
    status.classList.add('error');
  } finally {
    button.disabled = false;
    button.textContent = 'ورود';
  }
});
