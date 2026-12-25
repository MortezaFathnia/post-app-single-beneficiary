import './index.css';
import { apiRequest, LOGIN_PATH } from './lib/api';

const app = document.querySelector<HTMLDivElement>('#app');

if (!app) {
  throw new Error('Unable to find the application root.');
}

app.innerHTML = `
  <main class="login-shell">
    <section class="login-card">
      <div class="brand-mark">D</div>
      <p class="eyebrow">DORNA</p>
      <h1>Welcome back</h1>
      <p class="subtitle">Sign in to continue to your workspace.</p>

      <form id="login-form" class="login-form">
        <label for="username">Username</label>
        <input id="username" name="username" type="text" autocomplete="username" placeholder="Enter your username" required />

        <label for="password">Password</label>
        <input id="password" name="password" type="password" autocomplete="current-password" placeholder="Enter your password" required />

        <button id="login-button" type="submit">Sign in</button>
        <p id="form-status" class="form-status" role="status" aria-live="polite"></p>
      </form>
    </section>
    <p class="footer-note">Secure access · Dorna</p>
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
  button.textContent = 'Signing in…';
  status.textContent = 'Connecting securely…';
  status.className = 'form-status';

  try {
    const response = await apiRequest(LOGIN_PATH, {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });

    const responseText = await response.text();
    let message = responseText;
    let result: unknown = null;

    if (responseText) {
      try {
        result = JSON.parse(responseText);
        if (result && typeof result === 'object' && 'message' in result && typeof result.message === 'string') {
          message = result.message;
        }
      } catch {
        // Keep a plain-text server response.
      }
    }

    if (!response.ok) {
      throw new Error(message || `Sign in failed (HTTP ${response.status}).`);
    }

    status.textContent = message || 'Signed in successfully.';
    status.classList.add('success');
    // The API response can be used to route to the authenticated home screen
    // once the server's successful-login response contract is confirmed.
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : 'Unable to connect to the server.';
    status.classList.add('error');
  } finally {
    button.disabled = false;
    button.textContent = 'Sign in';
  }
});
