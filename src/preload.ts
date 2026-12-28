import { contextBridge, ipcRenderer } from 'electron';

type ApiRequest = {
  url: string;
  method?: string;
  headers?: Record<string, string>;
  body?: string | null;
};

type ApiResponse = {
  status: number;
  statusText: string;
  headers: Record<string, string>;
  body: string;
};

contextBridge.exposeInMainWorld('electronAPI', {
  apiRequest: (request: ApiRequest): Promise<ApiResponse> =>
    ipcRenderer.invoke('api:request', request),
});
