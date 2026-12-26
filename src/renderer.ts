import './index.css';
import { apiRequest, LOGIN_PATH, API_BASE_URL } from './lib/api';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('ریشه برنامه پیدا نشد.');

const API_ORIGIN = new URL(API_BASE_URL).origin;
const CUSTOMER_INFO_PATH = '/connectedcounterparties/api/customer/GetNaturalCustomerInfo';
const CUSTOMER_LOANS_PATH = '/connectedcounterparties/api/customer/GetLoans';

function obj(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
function field(value: unknown, names: string[]): unknown {
  const data = obj(value);
  if (!data) return undefined;
  for (const name of names) {
    const key = Object.keys(data).find((item) => item.toLowerCase() === name.toLowerCase());
    if (key && data[key] !== null && data[key] !== undefined) return data[key];
  }
  return undefined;
}
function nested(value: unknown, names: string[], depth = 0): unknown {
  if (depth > 6 || value == null) return undefined;
  const direct = field(value, names);
  if (direct !== undefined) return direct;
  const values = Array.isArray(value) ? value : Object.values(obj(value) ?? {});
  for (const item of values) {
    const found = nested(item, names, depth + 1);
    if (found !== undefined) return found;
  }
  return undefined;
}
function rows(value: unknown, depth = 0): Record<string, unknown>[] {
  if (depth > 6 || value == null) return [];
  if (Array.isArray(value)) {
    const direct = value.map(obj).filter((item): item is Record<string, unknown> => !!item);
    return direct.length ? direct : value.flatMap((item) => rows(item, depth + 1));
  }
  const data = obj(value);
  if (!data) return [];
  for (const [key, item] of Object.entries(data)) {
    if (['items', 'data', 'result', 'loans', 'loanlist'].includes(key.toLowerCase())) {
      const found = rows(item, depth + 1);
      if (found.length) return found;
    }
  }
  return [];
}
function esc(value: unknown): string {
  return String(value ?? '—').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c] ?? c));
}
function amount(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  const n = Number(value);
  return Number.isFinite(n) ? new Intl.NumberFormat('fa-IR').format(n) : esc(value);
}
function date(value: unknown): string {
  if (!value) return '—';
  const d = new Date(String(value));
  return Number.isNaN(d.getTime()) ? esc(value) : new Intl.DateTimeFormat('fa-IR').format(d);
}
function statusName(value: unknown): string {
  return typeof value === 'object' && value !== null
    ? String(field(value, ['description', 'title', 'name', 'id']) ?? '—')
    : String(value ?? '—');
}
function renderLogin(): void {
  app!.innerHTML = '<main class="login-shell" dir="rtl" lang="fa"><section class="login-card"><div class="brand-mark" aria-hidden="true">ذ</div><p class="eyebrow">سامانه ذینفع واحد</p><h1>ورود به سامانه</h1><p class="subtitle">برای ادامه، نام کاربری و رمز عبور خود را وارد کنید.</p><form id="login-form" class="login-form"><label for="username">نام کاربری</label><input id="username" name="username" type="text" autocomplete="username" placeholder="نام کاربری خود را وارد کنید" required /><label for="password">رمز عبور</label><input id="password" name="password" type="password" autocomplete="current-password" placeholder="رمز عبور خود را وارد کنید" required /><button id="login-button" type="submit">ورود</button><p id="form-status" class="form-status" role="status" aria-live="polite"></p></form></section><p class="footer-note">دسترسی امن · سامانه ذینفع واحد</p></main>';
  const form = document.querySelector<HTMLFormElement>('#login-form')!;
  const button = document.querySelector<HTMLButtonElement>('#login-button')!;
  const status = document.querySelector<HTMLParagraphElement>('#form-status')!;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    button.disabled = true;
    button.textContent = 'در حال ورود…';
    status.textContent = 'در حال برقراری ارتباط امن…';
    status.className = 'form-status';
    try {
      const response = await apiRequest(LOGIN_PATH, { method: 'POST', body: JSON.stringify({
        username: String(data.get('username') ?? ''), password: String(data.get('password') ?? ''),
      }) });
      const responseText = await response.text();
      if (!response.ok) throw new Error(responseText || 'ورود ناموفق بود (کد ' + response.status + ').');
      renderLookup();
    } catch (error) {
      status.textContent = error instanceof Error ? error.message : 'ارتباط با سرور برقرار نشد.';
      status.className = 'form-status error';
      button.disabled = false;
      button.textContent = 'ورود';
    }
  });
}
function renderLookup(): void {
  app!.innerHTML = '<main class="workspace" dir="rtl" lang="fa"><header class="app-header"><div class="header-brand"><span class="brand-mark small">ذ</span><div><strong>سامانه ذینفع واحد</strong><small>استعلام اطلاعات مشتری و تسهیلات</small></div></div><button id="logout-button" class="button button-light" type="button">خروج</button></header><section class="lookup-panel"><div class="section-heading"><p class="eyebrow">استعلام مشتری</p><h1>جستجوی اطلاعات مشتری</h1><p class="subtitle">شماره مشتری را وارد کنید تا اطلاعات و تسهیلات مرتبط نمایش داده شود.</p></div><form id="customer-form" class="lookup-form"><div class="field-grow"><label for="customer-number">شماره مشتری</label><input id="customer-number" name="customerNumber" inputmode="numeric" placeholder="شماره مشتری را وارد کنید" required /></div><button id="search-button" type="submit">جستجو</button></form><p id="lookup-status" class="form-status" role="status" aria-live="polite"></p></section><section id="customer-result" class="results-section" hidden></section></main>';
  document.querySelector<HTMLButtonElement>('#logout-button')!.addEventListener('click', renderLogin);
  const form = document.querySelector<HTMLFormElement>('#customer-form')!;
  const button = document.querySelector<HTMLButtonElement>('#search-button')!;
  const status = document.querySelector<HTMLParagraphElement>('#lookup-status')!;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const customerNumber = String(new FormData(form).get('customerNumber') ?? '').trim();
    if (!customerNumber) return;
    button.disabled = true;
    button.textContent = 'در حال دریافت…';
    status.className = 'form-status';
    status.textContent = 'در حال دریافت اطلاعات مشتری…';
    const result = document.querySelector<HTMLElement>('#customer-result')!;
    result.hidden = true;
    try {
      const infoResponse = await apiRequest(API_ORIGIN + CUSTOMER_INFO_PATH + '?customerNumber=' + encodeURIComponent(customerNumber));
      const infoText = await infoResponse.text();
      if (!infoResponse.ok) throw new Error(infoText || 'دریافت اطلاعات مشتری ناموفق بود.');
      const info: unknown = infoText ? JSON.parse(infoText) : null;
      const groupId = nested(info, ['groupId', 'groupID']);
      if (groupId === undefined || groupId === null || groupId === '') throw new Error('شناسه گروه (groupId) در پاسخ اطلاعات مشتری پیدا نشد.');
      status.textContent = 'در حال دریافت فهرست تسهیلات…';
      const loansUrl = API_ORIGIN + CUSTOMER_LOANS_PATH + '?customerNumber=' + encodeURIComponent(customerNumber) + '&groupId=' + encodeURIComponent(String(groupId));
      const loansResponse = await apiRequest(loansUrl);
      const loansText = await loansResponse.text();
      if (!loansResponse.ok) throw new Error(loansText || 'دریافت فهرست تسهیلات ناموفق بود.');
      const loans = rows(loansText ? JSON.parse(loansText) : []);
      const name = nested(info, ['fullName', 'customerName', 'name', 'naturalCustomerName']);
      const national = nested(info, ['nationalCode', 'nationalId']);
      const mobile = nested(info, ['mobile', 'mobileNumber', 'phoneNumber']);
      const details = [['شماره مشتری', customerNumber], ['نام مشتری', name], ['کد ملی', national], ['شماره همراه', mobile], ['شناسه گروه', groupId]]
        .filter((item) => item[1] !== undefined && item[1] !== null && item[1] !== '')
        .map((item) => '<div class="customer-detail"><span>' + esc(item[0]) + '</span><strong>' + esc(item[1]) + '</strong></div>').join('');
      const body = loans.length ? loans.map((loan, index) => {
        const dimLoan = field(loan, ['dimLoan', 'loan', 'loanInfo']);
        const loanType = field(dimLoan, ['loanTypeDescription', 'description']) ?? field(loan, ['loanTypeDescription']);
        return '<tr><td>' + amount(index + 1) + '</td><td>' + esc(loanType) + '</td><td>' + esc(field(loan, ['loanSerial', 'serial'])) + '</td><td>' + date(field(dimLoan, ['contractBeginDate', 'beginDate']) ?? field(loan, ['contractBeginDate'])) + '</td><td>' + date(field(dimLoan, ['contractEndDate', 'endDate']) ?? field(loan, ['contractEndDate'])) + '</td><td>' + amount(field(loan, ['acceptedAmount'])) + '</td><td>' + amount(field(loan, ['paidAmount'])) + '</td><td>' + amount(field(loan, ['remainingDebtAmount'])) + '</td><td><span class="status-pill">' + esc(statusName(field(loan, ['loanStatus', 'status']))) + '</span></td></tr>';
      }).join('') : '<tr><td class="empty-cell" colspan="9">برای این شماره مشتری تسهیلاتی یافت نشد.</td></tr>';
      result.innerHTML = '<div class="customer-summary"><div class="summary-title"><h2>اطلاعات مشتری</h2><span class="result-count">' + amount(loans.length) + ' تسهیلات</span></div><div class="customer-details">' + details + '</div></div><div class="table-card"><div class="table-heading"><div><h2>فهرست تسهیلات مشتری</h2><p>اطلاعات دریافتی از سامانه</p></div></div><div class="table-scroll"><table><thead><tr><th>ردیف</th><th>نوع تسهیلات</th><th>شماره سریال</th><th>تاریخ شروع قرارداد</th><th>تاریخ پایان قرارداد</th><th>مبلغ مصوب (ریال)</th><th>مبلغ پرداخت‌شده (ریال)</th><th>مانده بدهی (ریال)</th><th>وضعیت</th></tr></thead><tbody>' + body + '</tbody></table></div></div>';
      result.hidden = false;
      status.textContent = 'استعلام با موفقیت انجام شد.';
      status.className = 'form-status success';
    } catch (error) {
      status.textContent = error instanceof Error ? error.message : 'خطا در دریافت اطلاعات از سرور.';
      status.className = 'form-status error';
    } finally {
      button.disabled = false;
      button.textContent = 'جستجو';
    }
  });
}
renderLogin();
