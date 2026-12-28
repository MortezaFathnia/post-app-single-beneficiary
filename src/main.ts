import { app, BrowserWindow, ipcMain, net, session } from 'electron';
import path from 'node:path';
import started from 'electron-squirrel-startup';
import { API_BASE_URL } from './shared/api-config';

type ApiRequest = {
  url: string;
  method?: string;
  headers?: Record<string, string>;
  body?: string | null;
};

const API_ORIGIN = new URL(API_BASE_URL).origin;
const ALLOWED_METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);
const ALLOWED_HEADERS = new Set([
  'accept',
  'content-type',
  'requestverificationtoken',
]);

// Handle creating/removing shortcuts on Windows when installing/uninstalling.
if (started) {
  app.quit();
}

ipcMain.handle('api:request', async (_event, request: ApiRequest) => {
  if (!request || typeof request.url !== 'string') {
    throw new Error('Invalid API request.');
  }

  const target = new URL(request.url);
  if (target.origin !== API_ORIGIN) {
    throw new Error('Requests to this API origin are not allowed.');
  }

  const method = String(request.method ?? 'GET').toUpperCase();
  if (!ALLOWED_METHODS.has(method)) {
    throw new Error('This API request method is not allowed.');
  }

  const headers = new Headers();
  for (const [name, value] of Object.entries(request.headers ?? {})) {
    if (!ALLOWED_HEADERS.has(name.toLowerCase())) {
      throw new Error(`The API request header "${name}" is not allowed.`);
    }
    headers.set(name, String(value));
  }

  if (request.body !== undefined && request.body !== null && typeof request.body !== 'string') {
    throw new Error('The API request body must be text.');
  }

  const response = await net.fetch(target.toString(), {
    method,
    headers,
    body: method === 'GET' || method === 'HEAD' ? undefined : request.body ?? undefined,
    credentials: 'include',
    redirect: 'follow',
  });

  return {
    status: response.status,
    statusText: response.statusText,
    headers: Object.fromEntries(response.headers.entries()),
    body: await response.text(),
  };
});

const createWindow = () => {
  // Create the browser window.
  const mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
    },
  });

  // and load the index.html of the app.
  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(
      path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`),
    );
  }

  // Open the DevTools.
  mainWindow.webContents.openDevTools();
};

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(() => {
  // Electron's security warning checks the document response policy.
  // Set CSP on the main-frame response so it applies in development and packaged builds.
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    if (details.resourceType !== 'mainFrame') {
      callback({ responseHeaders: details.responseHeaders });
      return;
    }

    const responseHeaders = { ...details.responseHeaders };
    for (const headerName of Object.keys(responseHeaders)) {
      if (headerName.toLowerCase() === 'content-security-policy') {
        delete responseHeaders[headerName];
      }
    }

    responseHeaders['Content-Security-Policy'] = [
      "default-src 'self'; script-src 'self' http://localhost:* http://127.0.0.1:*; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self' http://localhost:* https://localhost:* ws://localhost:* ws://127.0.0.1:*; object-src 'none'; base-uri 'self'; frame-ancestors 'none';",
    ];

    callback({ responseHeaders });
  });

  createWindow();

  // On OS X it's common to re-create a window in the app when the
  // dock icon is clicked and there are no other windows open.
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and import them here.
