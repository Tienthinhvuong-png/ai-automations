'use strict';

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const bad = (msg) => new HttpError(400, msg);
const notFound = (msg = 'Không tìm thấy') => new HttpError(404, msg);
const forbidden = (msg = 'Bạn không có quyền thực hiện thao tác này') => new HttpError(403, msg);

/** Router tối giản: route('GET', '/api/x/:id', handler) */
class Router {
  constructor() { this.routes = []; }
  add(method, pattern, handler) {
    const keys = [];
    const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '/?$');
    this.routes.push({ method, re, keys, handler });
  }
  get(p, h) { this.add('GET', p, h); }
  post(p, h) { this.add('POST', p, h); }
  patch(p, h) { this.add('PATCH', p, h); }
  delete(p, h) { this.add('DELETE', p, h); }
  match(method, pathname) {
    let pathMatched = false;
    for (const r of this.routes) {
      const m = r.re.exec(pathname);
      if (!m) continue;
      pathMatched = true;
      if (r.method !== method) continue;
      const params = {};
      r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
      return { handler: r.handler, params };
    }
    return pathMatched ? { methodNotAllowed: true } : null;
  }
}

// ---- Validation helpers ----
function str(v, name, { min = 1, max = 500, required = true } = {}) {
  if (v === undefined || v === null || v === '') {
    if (required) throw bad(`Thiếu trường "${name}"`);
    return null;
  }
  const s = String(v).trim();
  if (s.length < min) throw bad(`"${name}" phải có ít nhất ${min} ký tự`);
  if (s.length > max) throw bad(`"${name}" tối đa ${max} ký tự`);
  return s;
}

function int(v, name, { min = 0, max = 1e12, required = true } = {}) {
  if (v === undefined || v === null || v === '') {
    if (required) throw bad(`Thiếu trường "${name}"`);
    return null;
  }
  const n = Number(v);
  if (!Number.isInteger(n)) throw bad(`"${name}" phải là số nguyên`);
  if (n < min || n > max) throw bad(`"${name}" phải trong khoảng ${min} – ${max}`);
  return n;
}

function date(v, name, { required = true } = {}) {
  if (!v) {
    if (required) throw bad(`Thiếu ngày "${name}"`);
    return null;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) throw bad(`Ngày "${name}" không hợp lệ (YYYY-MM-DD)`);
  return v;
}

function oneOf(v, name, list) {
  if (!list.includes(v)) throw bad(`"${name}" phải là một trong: ${list.join(', ')}`);
  return v;
}

function genCode(prefix) {
  const t = Date.now().toString(36).toUpperCase().slice(-5);
  const r = Math.random().toString(36).toUpperCase().slice(2, 6);
  return `${prefix}${t}${r}`;
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

module.exports = { HttpError, bad, notFound, forbidden, Router, str, int, date, oneOf, genCode, today };
