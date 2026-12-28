'use strict';
// Every request to the backend goes through here.
var API = {
  session: null,
  init: function () { try { this.session = sessionStorage.getItem('urborr_session'); } catch (e) { this.session = null; } },
  keep: function (s) {
    this.session = s;
    try { if (s) sessionStorage.setItem('urborr_session', s); else sessionStorage.removeItem('urborr_session'); } catch (e) { /* private mode: stays signed in until the page closes */ }
  },
  configured: function () { var c = window.URBORR_CONFIG; return c.API_URL.indexOf('PASTE_') < 0 && c.GOOGLE_CLIENT_ID.indexOf('PASTE_') < 0; },
  call: async function (action, data) {
    var stop = new AbortController(), timer = setTimeout(function () { stop.abort(); }, 60000), body;
    try {
      // text/plain avoids a browser pre-check that Apps Script cannot answer.
      var res = await fetch(window.URBORR_CONFIG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: action, session: this.session, data: data || {} }), signal: stop.signal, redirect: 'follow' });
      body = await res.text();
    } catch (e) {
      throw apiError('NETWORK', 'We could not reach the database. Check your internet, then reload the page to see whether your change was saved.');
    } finally { clearTimeout(timer); }
    var out;
    try { out = JSON.parse(body); } catch (e) { throw apiError('SERVER', 'The database did not answer properly. Reload the page and check before you try again.'); }
    if (!out.ok) throw apiError(out.error.code, out.error.message);
    return out.data;
  }
};
function apiError(code, message) { var e = new Error(message); e.code = code; return e; }
