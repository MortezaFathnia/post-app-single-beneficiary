import './index.css';

const app = document.querySelector<HTMLDivElement>('#app');

if (!app) {
  throw new Error('Unable to find the application root.');
}

app.innerHTML = '<main class="hello-world"><h1>Hello world</h1></main>';
