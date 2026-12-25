/**
 * This file will automatically be loaded by vite and run in the "renderer" context.
 * To learn more about the differences between the "main" and the "renderer" context in
 * Electron, visit:
 *
 * https://electronjs.org/docs/tutorial/process-model
 *
 * By default, Node.js integration in this file is disabled. When enabling Node.js integration
 * in a renderer process, please be aware of potential security implications. You can read
 * more about security risks here:
 *
 * https://electronjs.org/docs/tutorial/security
 */

import './index.css';
import { LOGIN_REQUEST_URL } from './request-config';

const app = document.querySelector<HTMLDivElement>('#app');

if (!app) {
  throw new Error('Unable to find the application root.');
}

app.innerHTML = `
  <main class="login-card">
    <div class="login-heading">
      <span class="login-badge">MY POST APP</span>
      <h1>Welcome back</h1>
      <p>Sign in to continue to your account.</p>
    </div>

    <form id="login-form" class="login-form">
      <label for="email">Email</label>
      <input
        id="email"
        name="email"
        type="email"
        autocomplete="email"
        placeholder="you@example.com"
        required
      />

      <label for="password">Password</label>
      <input
        id="password"
        name="password"
        type="password"
        autocomplete="current-password"
        placeholder="Enter your password"
        required
      />

      <button id="submit-button" type="submit">Sign in</button>
      <p id="form-status" class="form-status" role="status" aria-live="polite"></p>
    </form>
  </main>
`;

const form = document.querySelector<HTMLFormElement>('#login-form');
const submitButton =
  document.querySelector<HTMLButtonElement>('#submit-button');
const statusMessage =
  document.querySelector<HTMLParagraphElement>('#form-status');

if (!form || !submitButton || !statusMessage) {
  throw new Error('Unable to initialize the login form.');
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();

  const formData = new FormData(form);
  const email = formData.get('email');
  const password = formData.get('password');

  submitButton.disabled = true;
  submitButton.textContent = 'Signing in...';
  statusMessage.textContent = '';
  statusMessage.className = 'form-status';

  try {
    const response = await fetch(LOGIN_REQUEST_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, password }),
    });

    const responseBody = await response.text();
    let message = responseBody;

    if (responseBody) {
      try {
        const parsedBody: unknown = JSON.parse(responseBody);
        if (
          typeof parsedBody === 'object' &&
          parsedBody !== null &&
          'message' in parsedBody &&
          typeof parsedBody.message === 'string'
        ) {
          message = parsedBody.message;
        }
      } catch {
        // Keep the plain-text response when it is not JSON.
      }
    }

    if (!response.ok) {
      throw new Error(message || `Login failed (${response.status})`);
    }

    statusMessage.textContent = message || 'Login successful.';
    statusMessage.classList.add('success');
  } catch (error) {
    statusMessage.textContent =
      error instanceof Error
        ? error.message
        : 'Unable to connect to the server.';
    statusMessage.classList.add('error');
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = 'Sign in';
  }
});
