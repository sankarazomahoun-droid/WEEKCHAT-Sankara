// WeekChat - Signaler / Bloquer / Debloquer (exige par Google Play pour les contenus d'utilisateurs).
(function () {
  'use strict';
  window.WCB = window.WCB || {};   // utilisateurs que JE bloque : { uid: 1 }
  function say(t) { if (typeof flash === 'function') flash(t); else alert(t); }
  function el(tag, css, txt) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (txt) e.textContent = txt; return e; }
  function redraw() {
    try { if (typeof drawFeed === 'function') drawFeed(); } catch (e) {}
    try { if (typeof refreshComments === 'function') refreshComments(); } catch (e) {}
    try { if (typeof drawChats === 'function') drawChats(); } catch (e) {}
    try { if (typeof renderMsgs === 'function' && typeof curChat !== 'undefined' && curChat) renderMsgs(); } catch (e) {}
  }
  function sheet(title) {
    var bg = el('div', 'position:fixed;inset:0;z-index:99998;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center');
    var box = el('div', 'width:100%;max-width:520px;max-height:85vh;overflow:auto;background:var(--card,#fff);color:var(--ink,#111);border-radius:16px 16px 0 0;padding:16px 16px calc(16px + env(safe-area-inset-bottom,0px));box-sizing:border-box');
    box.appendChild(el('h3', 'margin:0 0 10px', title)); bg.appendChild(box);
    bg.addEventListener('click', function (e) { if (e.target === bg) bg.remove(); });
    document.body.appendChild(bg);
    return { bg: bg, box: box, close: function () { bg.remove(); } };
  }
  function button(txt, primary, fn) {
    var b = el('button', 'padding:11px 14px;margin:6px 8px 0 0;border-radius:10px;border:1px solid var(--line,#8886);background:' + (primary ? 'var(--acc,#334155)' : 'none') + ';color:' + (primary ? 'var(--accfg,#fff)' : 'inherit') + ';font:inherit', txt);
    b.type = 'button'; b.addEventListener('click', fn); return b;
  }

  // ---- Signaler ----
  var REASONS = [['spam', 'Spam ou publicité / Spam'], ['harass', 'Harcèlement ou menaces / Harassment'], ['hate', 'Haine ou discrimination / Hate'],
                 ['sexual', 'Contenu sexuel ou choquant / Sexual or graphic'], ['illegal', 'Contenu illégal ou dangereux / Illegal or dangerous'], ['other', 'Autre / Other']];
  window.wcReport = function (type, id) {
    var s = sheet('Signaler / Report'), pick = 'other';
    s.box.appendChild(el('div', 'font-size:14px;opacity:.75;margin-bottom:8px', 'Un administrateur examinera ce signalement. / An admin will review this report.'));
    REASONS.forEach(function (r) {
      var l = el('label', 'display:flex;gap:8px;align-items:center;padding:7px 0'), i = document.createElement('input');
      i.type = 'radio'; i.name = 'wcr'; i.style.width = 'auto'; i.checked = r[0] === 'other';
      i.addEventListener('change', function () { pick = r[0]; });
      l.appendChild(i); l.appendChild(document.createTextNode(r[1])); s.box.appendChild(l);
    });
    var ta = document.createElement('textarea'); ta.rows = 2; ta.maxLength = 300; ta.placeholder = 'Détails (facultatif) / Details (optional)';
    ta.style.cssText = 'width:100%;box-sizing:border-box;margin-top:6px'; s.box.appendChild(ta);
    var row = el('div'); s.box.appendChild(row);
    var send = button('Envoyer / Send', true, async function () {
      send.disabled = true;
      try { await WC.report(type, id, pick + (ta.value.trim() ? ': ' + ta.value.trim() : '')); s.close(); say('Signalement envoy\u00e9. Merci. / Report sent. Thank you.'); }
      catch (e) { send.disabled = false; alert('Impossible d\u2019envoyer le signalement. / Could not send the report.'); }
    });
    row.appendChild(send); row.appendChild(button('Annuler / Cancel', false, s.close));
  };

  // ---- Bloquer / Debloquer ----
  window.wcBlock = async function (uid, name) {
    if (!uid) return;
    if (!confirm('Bloquer ' + (name || 'cet utilisateur') + ' ? Vous ne verrez plus ses publications, commentaires et messages priv\u00e9s.\n\nBlock this user? You will no longer see their posts, comments and private messages.')) return;
    try { await WC.block(uid); window.WCB[uid] = 1; say('Utilisateur bloqu\u00e9. / User blocked.'); closeProfile(); redraw(); }
    catch (e) { alert('Impossible de bloquer. / Could not block.'); }
  };
  function closeProfile() { try { var b = document.getElementById('pvb') || document.querySelector('#pv .chip'); if (b) b.click(); } catch (e) {} }
  window.wcUnblock = async function (uid) { await WC.unblock(uid); delete window.WCB[uid]; redraw(); };
  window.wcBlockedList = async function () {
    var s = sheet('Utilisateurs bloqu\u00e9s / Blocked users'), ids = [];
    try { ids = await WC.blockedList(); } catch (e) {}
    if (!ids.length) { s.box.appendChild(el('div', 'opacity:.7', 'Aucun utilisateur bloqu\u00e9. / No blocked users.')); s.box.appendChild(button('Fermer / Close', false, s.close)); return; }
    var names = {};
    try { var ui = await claude.use('user'); (await ui.profiles(ids)).forEach(function (p) { names[p.id] = p.name; }); } catch (e) {}
    ids.forEach(function (u) {
      var r = el('div', 'display:flex;align-items:center;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--line,#8883)');
      r.appendChild(el('span', '', names[u] || 'Membre / Member'));
      r.appendChild(button('D\u00e9bloquer / Unblock', false, async function () { await window.wcUnblock(u); r.remove(); say('D\u00e9bloqu\u00e9. / Unblocked.'); }));
      s.box.appendChild(r);
    });
    s.box.appendChild(button('Fermer / Close', false, s.close));
  };

  // ---- barres de boutons ----
  window.wcSafetyBar = function (parent, type, id, uid, name) {
    var mk = function (t, fn) { var b = typeof btn === 'function' ? btn(t, 'del', fn) : button(t, false, fn); b.setAttribute('aria-label', t); return b; };
    parent.appendChild(mk('\u2691 Signaler', function () { window.wcReport(type, id); }));
    parent.appendChild(mk('\u{1F6AB} Bloquer', function () { window.wcBlock(uid, name); }));
  };
  // bouton "..." dans l'en-tete d'une conversation privee
  window.wcChatSafety = function (c) {
    var old = document.getElementById('cvs'); if (old) old.remove();
    var h = document.querySelector('#cv .cvh'); if (!h || !c || c.kind !== 'dm') return;
    var other = (c.members || []).filter(function (u) { return u !== (window.UID || '') && u; });
    var uid = other.length ? other[0] : null; if (!uid) return;
    var b = el('button', 'margin-left:6px', '\u22EF'); b.id = 'cvs'; b.className = 'chip'; b.setAttribute('aria-label', 'Signaler ou bloquer / Report or block');
    b.addEventListener('click', function () {
      var s = sheet('Cette conversation / This chat');
      s.box.appendChild(button('\u2691 Signaler cet utilisateur / Report this user', false, function () { s.close(); window.wcReport('user', uid); }));
      s.box.appendChild(el('br'));
      s.box.appendChild(button('\u{1F6AB} Bloquer cet utilisateur / Block this user', false, function () { s.close(); window.wcBlock(uid, typeof nameOf === 'function' ? nameOf(uid) : ''); }));
      s.box.appendChild(el('br')); s.box.appendChild(button('Fermer / Close', false, s.close));
    });
    var a = document.getElementById('cva'); if (a && a.parentNode === h) h.insertBefore(b, a); else h.appendChild(b);
  };

  // charge la liste des bloques apres connexion
  document.addEventListener('DOMContentLoaded', function () {
    var t = setInterval(function () { if (window.WC && window.WC.blockedList) { clearInterval(t);
      WC.blockedList().then(function (ids) { ids.forEach(function (u) { window.WCB[u] = 1; }); if (ids.length) redraw(); }).catch(function () {}); } }, 400);
    setTimeout(function () { clearInterval(t); }, 60000);
  });
})();
