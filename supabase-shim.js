// WeekChat -> Supabase. Remplace l'environnement Claude (meme interface que claude-shim.js).
// Necessite : supabase-js (global "supabase") et supabase-config.js (window.WEEKCHAT_CONFIG).
(function () {
  'use strict';
  var CFG = window.WEEKCHAT_CONFIG || {};
  var sb = supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
  });
  var BUCKET = 'media';
  function uuid() { return crypto.randomUUID(); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function ms(t) { return t ? Date.parse(t) : 0; }
  function iso(n) { return new Date(n).toISOString(); }
  function omit(o, keys) { var r = {}; for (var k in o) if (keys.indexOf(k) < 0) r[k] = o[k]; return r; }
  function fail(e) { if (e) throw (e.message ? e : new Error(String(e))); }

  // ================= connexion =================
  var meP = null, ME = null;
  function loginScreen() {
    return new Promise(function (resolve) {
      var o = document.createElement('div');
      o.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#0b0b0b;color:#f2efe6;display:flex;align-items:center;justify-content:center;padding:20px;font:16px system-ui,sans-serif;overflow:auto';
      o.innerHTML = '<div style="width:100%;max-width:360px"><h1 style="color:#d4af37;text-align:center;margin:0 0 4px">WeekChat</h1>' +
        '<p style="text-align:center;color:#a1a1a6;margin:0 0 16px">Connexion / Sign in</p>' +
        '<input id="wc_n" placeholder="Nom (inscription) / Name (sign up)" style="display:none;width:100%;box-sizing:border-box;padding:12px;margin:6px 0;border-radius:10px;border:1px solid #333;background:#1c1c1e;color:#fff">' +
        '<input id="wc_e" type="email" placeholder="Email" autocomplete="email" style="width:100%;box-sizing:border-box;padding:12px;margin:6px 0;border-radius:10px;border:1px solid #333;background:#1c1c1e;color:#fff">' +
        '<input id="wc_p" type="password" placeholder="Mot de passe / Password (8+)" autocomplete="current-password" style="width:100%;box-sizing:border-box;padding:12px;margin:6px 0;border-radius:10px;border:1px solid #333;background:#1c1c1e;color:#fff">' +
        '<button id="wc_go" style="width:100%;padding:12px;margin:8px 0;border:0;border-radius:10px;background:#d4af37;color:#000;font-weight:700">Se connecter / Sign in</button>' +
        '<button id="wc_sw" style="width:100%;padding:10px;border:0;background:none;color:#d4af37">Cr\u00e9er un compte / Create account</button>' +
        '<button id="wc_fp" style="width:100%;padding:8px;border:0;background:none;color:#a1a1a6;font-size:14px">Mot de passe oubli\u00e9 / Forgot password</button>' +
        '<p style="font-size:12px;color:#a1a1a6;text-align:center;margin:6px 0 0">En cr\u00e9ant un compte, vous acceptez de ne publier aucun contenu ill\u00e9gal, haineux, sexuel ou abusif. Les contenus peuvent \u00eatre signal\u00e9s et les comptes bloqu\u00e9s ou supprim\u00e9s. / By creating an account you agree not to post illegal, hateful, sexual or abusive content. Content can be reported and accounts blocked or removed.</p>' +
        '<div id="wc_m" style="min-height:22px;color:#ff8a80;text-align:center;font-size:14px;margin-top:6px"></div>' +
        (CFG.PRIVACY_URL ? '<p style="text-align:center;font-size:13px"><a style="color:#a1a1a6" href="' + CFG.PRIVACY_URL + '" target="_blank" rel="noopener">Confidentialit\u00e9 / Privacy</a></p>' : '') + '</div>';
      document.body.appendChild(o);
      var $ = function (i) { return o.querySelector('#' + i); }, up = false;
      function msg(t, ok) { $('wc_m').style.color = ok ? '#7bd88f' : '#ff8a80'; $('wc_m').textContent = t; }
      $('wc_sw').onclick = function () {
        up = !up; $('wc_n').style.display = up ? 'block' : 'none';
        $('wc_go').textContent = up ? 'Cr\u00e9er le compte / Create account' : 'Se connecter / Sign in';
        $('wc_sw').textContent = up ? 'J\u2019ai d\u00e9j\u00e0 un compte / I have an account' : 'Cr\u00e9er un compte / Create account';
        $('wc_p').autocomplete = up ? 'new-password' : 'current-password'; msg('');
      };
      $('wc_fp').onclick = async function () {
        var e = $('wc_e').value.trim(); if (!e) return msg('Entrez votre email / Enter your email');
        var r = await sb.auth.resetPasswordForEmail(e);
        msg(r.error ? r.error.message : 'Email envoy\u00e9 / Email sent', !r.error);
      };
      $('wc_go').onclick = async function () {
        var e = $('wc_e').value.trim(), p = $('wc_p').value, n = $('wc_n').value.trim(), b = this;
        if (!e || p.length < 8) return msg('Email et mot de passe (8+) requis / Email and password (8+) required');
        if (up && !n) return msg('Entrez votre nom / Enter your name');
        b.disabled = true; msg('...', true);
        try {
          var r = up ? await sb.auth.signUp({ email: e, password: p, options: { data: { name: n } } })
                     : await sb.auth.signInWithPassword({ email: e, password: p });
          if (r.error) { msg(r.error.message); b.disabled = false; return; }
          if (!r.data.session) { msg('V\u00e9rifiez votre email puis connectez-vous / Check your email, then sign in', true); b.disabled = false; return; }
          o.remove(); resolve(r.data.session);
        } catch (x) { msg(String(x.message || x)); b.disabled = false; }
      };
    });
  }
  function ensureUser() {
    if (meP) return meP;
    meP = (async function () {
      var s = (await sb.auth.getSession()).data.session;
      if (!s) s = await loginScreen();
      var uid = s.user.id;
      var pr = (await sb.from('profiles').select('*').eq('id', uid).maybeSingle()).data || {};
      ME = { uid: uid, profile: pr, banned: !!pr.banned, owner: !!pr.is_admin,
             editor: !!(pr.is_admin || pr.role === 'professor' || pr.role === 'authority') };
      startRealtime();
      return ME;
    })();
    return meP;
  }
  function UID() { return ME && ME.uid; }

  // ================= convertisseurs document <-> ligne =================
  var ORD = { ts: 'created_at', created: 'created_at', updated: 'updated_at' };
  function sortFn(st) {
    var o = st.orderBy || [];
    return function (a, b) {
      for (var i = 0; i < o.length; i++) {
        var f = o[i][0], d = o[i][1] === 'desc' ? -1 : 1, x = a[f], y = b[f];
        if (x === y) continue; if (x === undefined) return 1; if (y === undefined) return -1;
        return (x < y ? -1 : 1) * d;
      }
      return 0;
    };
  }
  function passes(doc, w) {
    var v = doc[w[0]], t = w[2];
    switch (w[1]) {
      case '==': return v === t; case '!=': return v !== t;
      case '<': return v < t; case '<=': return v <= t; case '>': return v > t; case '>=': return v >= t;
      case 'array-contains': return Array.isArray(v) && v.indexOf(t) >= 0;
      case 'in': return Array.isArray(t) && t.indexOf(v) >= 0;
    } return true;
  }
  function finish(docs, st) {
    (st.where || []).forEach(function (w) { docs = docs.filter(function (d) { return passes(d, w); }); });
    if ((st.orderBy || []).length) docs.sort(sortFn(st));
    if (st.limit) docs = docs.slice(0, st.limit);
    return docs;
  }

  // fabrique pour les tables "contenu" (une ligne = un document)
  function tableH(o) {
    var H = { tables: [o.t] };
    function ordCol(f) { return (o.ord && o.ord[f]) || ORD[f] || null; }
    H.list = async function (st) {
      var q = sb.from(o.t).select('*'), sorted = true;
      (st.orderBy || []).forEach(function (x) { var c = ordCol(x[0]); if (c) q = q.order(c, { ascending: x[1] !== 'desc' }); else sorted = false; });
      var serverWhere = [];
      (st.where || []).forEach(function (w) { if (o.eq && o.eq[w[0]] && w[1] === '==') { q = q.eq(o.eq[w[0]], w[2]); serverWhere.push(w); } });
      var canLimit = st.limit && sorted && (st.where || []).length === serverWhere.length;
      q = q.limit(canLimit ? st.limit : 1000);
      var r = await q; fail(r.error);
      var docs = r.data.map(function (row) { var d = o.toDoc(row); d.id = row.id; return d; });
      return finish(docs, { where: (st.where || []).filter(function (w) { return serverWhere.indexOf(w) < 0; }), orderBy: sorted ? [] : st.orderBy, limit: canLimit ? 0 : st.limit });
    };
    H.get = async function (id) {
      var r = await sb.from(o.t).select('*').eq('id', id).maybeSingle(); fail(r.error);
      if (!r.data) return null; var d = o.toDoc(r.data); d.id = id; return d;
    };
    H.add = async function (d) {
      var row = o.toRow(d, true); var r = await sb.from(o.t).insert(row).select('id').single(); fail(r.error); return r.data.id;
    };
    H.set = async function (id, d, merge) {
      var cur = await H.get(id);
      if (cur) { var nd = merge ? Object.assign({}, cur, d) : d; var r = await sb.from(o.t).update(o.toRow(nd, false)).eq('id', id); fail(r.error); }
      else { var row = o.toRow(d, true); row.id = id; var r2 = await sb.from(o.t).insert(row); fail(r2.error); }
    };
    H.update = async function (id, p) {
      var cur = await H.get(id); if (!cur) throw new Error('not found');
      var r = await sb.from(o.t).update(o.toRow(Object.assign({}, cur, p), false)).eq('id', id); fail(r.error);
    };
    H.del = async function (id) { var r = await sb.from(o.t).delete().eq('id', id); fail(r.error); };
    return H;
  }
  function content(t) {
    var own = ['title', 'body', 'authorId', 'classId', 'ts', 'updated', 'id'];
    return tableH({ t: t,
      toDoc: function (r) { return Object.assign({}, r.extra, { title: r.title, body: r.body, authorId: r.author_id, classId: r.class_id, ts: ms(r.created_at), updated: ms(r.updated_at || r.created_at) }); },
      toRow: function (d, isNew) {
        var row = { title: d.title || '', body: d.body || '', class_id: d.classId || null, extra: omit(d, own) };
        if (isNew) { row.author_id = d.authorId || UID(); if (d.ts) row.created_at = iso(d.ts); }
        return row;
      } });
  }
  var POSTOWN = ['authorId', 'caption', 'mediaId', 'mediaType', 'ts', 'id'];
  var HP = {
    posts: tableH({ t: 'posts', eq: { mediaId: 'media_path' },
      toDoc: function (r) { var e = r.extra || {}; return Object.assign(omit(e, ['_cap']), { authorId: r.author_id, caption: e._cap || r.caption, mediaId: r.media_path, mediaType: r.media_type, ts: ms(r.created_at) }); },
      toRow: function (d, isNew) {
        var cap = d.caption || '', ex = omit(d, POSTOWN);
        if (cap.length > 2000) ex._cap = cap; // la base limite a 2000 : le texte complet va dans extra
        var row = { caption: cap.slice(0, 2000), media_path: d.mediaId || '', media_type: d.mediaType || '', extra: ex };
        if (isNew) { row.author_id = d.authorId || UID(); if (d.ts) row.created_at = iso(d.ts); }
        return row;
      } }),
    comments: tableH({ t: 'comments',
      toDoc: function (r) { return Object.assign({}, r.extra, { postId: r.post_id, by: r.author_id, text: r.body, ts: ms(r.created_at) }); },
      toRow: function (d, isNew) {
        var row = { body: (d.text || ' ').slice(0, 1000), extra: omit(d, ['postId', 'by', 'text', 'ts', 'id']) };
        if (isNew) { row.post_id = d.postId; row.author_id = d.by || UID(); if (d.ts) row.created_at = iso(d.ts); }
        return row;
      } }),
    lessons: content('lessons'), exercises: content('exercises'), readings: content('readings'),
    classes: tableH({ t: 'classes',
      toDoc: function (r) { return Object.assign({}, r.extra, { name: r.name, createdBy: r.created_by, ts: ms(r.created_at) }); },
      toRow: function (d, isNew) {
        var row = { name: d.name || '', extra: omit(d, ['name', 'createdBy', 'ts', 'id']) };
        if (isNew) { row.created_by = d.createdBy || UID(); if (d.ts) row.created_at = iso(d.ts); } return row;
      } }),
    likes: tableH({ t: 'likes',
      toDoc: function (r) { return { postId: r.post_id, userId: r.user_id }; },
      toRow: function (d) { return { post_id: d.postId, user_id: UID() }; } })
  };

  // profils (id = uid)
  var HProfiles = { tables: ['profiles'] };
  function profDoc(r) { return Object.assign({}, r.extra, { name: r.name, uni: r.uni, field: r.field, year: r.year, desc: r.descr, avatarId: r.avatar_path }); }
  HProfiles.list = async function (st) {
    var r = await sb.from('profiles').select('*').limit(st.limit || 1000); fail(r.error);
    return finish(r.data.map(function (x) { var d = profDoc(x); d.id = x.id; return d; }), omit(st, ['limit']));
  };
  HProfiles.get = async function (id) { var r = await sb.from('profiles').select('*').eq('id', id).maybeSingle(); fail(r.error); if (!r.data) return null; var d = profDoc(r.data); d.id = id; return d; };
  HProfiles.set = async function (id, d, merge) {
    var cur = (merge && await HProfiles.get(id)) || {}, n = Object.assign({}, cur, d);
    var row = { name: n.name || '', uni: n.uni || '', field: n.field || '', year: n.year || '', descr: n.desc || '', avatar_path: n.avatarId || '',
                extra: omit(n, ['name', 'uni', 'field', 'year', 'desc', 'avatarId', 'id']) };
    var r = await sb.from('profiles').update(row).eq('id', id); fail(r.error);
  };
  HProfiles.update = function (id, p) { return HProfiles.set(id, p, true); };
  HProfiles.add = HProfiles.del = async function () { throw new Error('not supported'); };

  // "banned" et "certified" = colonnes de profiles
  function flagH(col) {
    var H = { tables: ['profiles'] };
    H.list = async function () { var r = await sb.from('profiles').select('id').eq(col, true).limit(1000); fail(r.error); return r.data.map(function (x) { return { id: x.id, t: 1 }; }); };
    H.get = async function (id) { var r = await sb.from('profiles').select(col).eq('id', id).maybeSingle(); fail(r.error); return r.data && r.data[col] ? { id: id, t: 1 } : null; };
    H.set = async function (id) { var p = {}; p[col] = true; var r = await sb.from('profiles').update(p).eq('id', id); fail(r.error); };
    H.update = H.set; H.add = async function () { throw new Error('not supported'); };
    H.del = async function (id) { var p = {}; p[col] = false; var r = await sb.from('profiles').update(p).eq('id', id); fail(r.error); };
    return H;
  }

  // conversations
  function chatDoc(r) {
    var m = (r.conversation_members || []).map(function (x) { return x.user_id; }).sort();
    return Object.assign({}, r.extra, { id: r.id, members: m, ts: (r.extra && r.extra.ts) || ms(r.created_at) });
  }
  var HChats = { tables: ['conversations', 'conversation_members'] };
  HChats.list = async function (st) {
    var r = await sb.from('conversations').select('id,created_at,extra,conversation_members(user_id)').limit(300); fail(r.error);
    return finish(r.data.map(chatDoc), st);
  };
  HChats.get = async function (id) { var r = await sb.from('conversations').select('id,created_at,extra,conversation_members(user_id)').eq('id', id).maybeSingle(); fail(r.error); return r.data ? chatDoc(r.data) : null; };
  HChats.add = async function (d) {
    var r = await sb.rpc('create_chat', { p_members: d.members || [], p_extra: omit(d, ['members', 'id']) }); fail(r.error); return r.data;
  };
  HChats.update = async function (id, p) {
    var r = await sb.rpc('update_chat', { cid: id, p_extra: omit(p, ['members', 'id']), p_members: p.members || null }); fail(r.error);
  };
  HChats.set = function (id, d) { return HChats.update(id, d); };
  HChats.del = async function () { throw new Error('not supported'); };

  // messages d'une conversation
  function msgsH(cid) {
    var H = { tables: ['messages'] };
    function mdoc(r) { var b = {}; try { b = JSON.parse(r.ciphertext); } catch (e) {} return { id: r.id, by: r.sender_id, ts: (r.extra && r.extra.ts) || ms(r.created_at), body: b }; }
    H.list = async function (st) {
      var r = await sb.from('messages').select('*').eq('conversation_id', cid).order('created_at', { ascending: true }).limit(st.limit || 500); fail(r.error);
      return finish(r.data.map(mdoc), { where: st.where, orderBy: st.orderBy, limit: 0 });
    };
    H.get = async function (id) { var r = await sb.from('messages').select('*').eq('id', id).maybeSingle(); fail(r.error); return r.data ? mdoc(r.data) : null; };
    H.add = async function (d) {
      var r = await sb.from('messages').insert({ conversation_id: cid, sender_id: UID(), ciphertext: JSON.stringify(d.body), extra: { ts: d.ts || Date.now() } }).select('id').single();
      fail(r.error); return r.data.id;
    };
    H.set = H.update = async function () { throw new Error('not supported'); };
    H.del = async function () { throw new Error('not supported'); };
    return H;
  }

  // petites collections (cles, presence, accuses, actualites, corbeille...) = table kv
  function kvH(coll) {
    var H = { tables: ['kv'] };
    function kdoc(r) { return Object.assign({}, r.data, { id: r.id }); }
    H.list = async function (st) {
      var r = await sb.from('kv').select('id,data').eq('coll', coll).limit(1000); fail(r.error);
      return finish(r.data.map(kdoc), st);
    };
    H.get = async function (id) { var r = await sb.from('kv').select('id,data').eq('coll', coll).eq('id', id).maybeSingle(); fail(r.error); return r.data ? kdoc(r.data) : null; };
    H.set = async function (id, d, merge) {
      var cur = merge ? await H.get(id) : null, data = omit(merge && cur ? Object.assign({}, cur, d) : d, ['id']);
      var r = await sb.from('kv').upsert({ coll: coll, id: id, data: data, updated_at: new Date().toISOString() }); fail(r.error);
    };
    H.add = async function (d) { var id = uuid(); var r = await sb.from('kv').insert({ coll: coll, id: id, data: omit(d, ['id']) }); fail(r.error); return id; };
    H.update = function (id, p) { return H.set(id, p, true); };
    H.del = async function (id) { var r = await sb.from('kv').delete().eq('coll', coll).eq('id', id); fail(r.error); };
    return H;
  }

  function route(path) {
    var s = path.split('/').filter(Boolean);
    if (s[0] === 'chats' && s[2] === 'msgs') return msgsH(s[1]);
    if (s.length === 1 && HP[s[0]]) return HP[s[0]];
    if (path === 'profiles') return HProfiles;
    if (path === 'chats') return HChats;
    if (path === 'banned') return flagH('banned');
    if (path === 'certified') return flagH('certified');
    return kvH(path);
  }

  // ================= API type Firestore =================
  function docRef(p) {
    var parts = p.split('/').filter(Boolean), id = parts[parts.length - 1], coll = parts.slice(0, -1).join('/');
    return {
      id: id, path: p,
      get: async function () { await ensureUser(); var d = await route(coll).get(id); return mkDoc(id, p, d, !!d); },
      set: async function (data, opts) { await ensureUser(); await route(coll).set(id, data, !!(opts && opts.merge)); touch(coll); },
      update: async function (data) { await ensureUser(); await route(coll).update(id, data); touch(coll); },
      delete: async function () { await ensureUser(); await route(coll).del(id); touch(coll); },
      collection: function (sub) { return new Query(p + '/' + sub); },
      onSnapshot: function (ok, bad) {
        var H = route(coll);
        return watch({ tables: H.tables, run: function () { return H.get(id); }, build: function (d) { return mkDoc(id, p, d, !!d); } }, ok, bad);
      }
    };
  }
  function mkDoc(id, p, data, exists) {
    var body = data ? omit(data, ['id']) : undefined;
    return { id: id, exists: exists !== false, ref: docRef(p), data: function () { return body ? clone(body) : undefined; } };
  }
  function mkSnap(docs) { return { docs: docs, empty: !docs.length, size: docs.length, forEach: function (f) { docs.forEach(f); } }; }
  function Query(path, st) { this.path = path; this.st = st || { where: [], orderBy: [], limit: 0 }; }
  Query.prototype.where = function (f, op, v) { var s = clone(this.st); s.where.push([f, op, v]); return new Query(this.path, s); };
  Query.prototype.orderBy = function (f, d) { var s = clone(this.st); s.orderBy.push([f, d || 'asc']); return new Query(this.path, s); };
  Query.prototype.limit = function (n) { var s = clone(this.st); s.limit = n; return new Query(this.path, s); };
  Query.prototype.doc = function (id) { return docRef(this.path + '/' + (id || uuid())); };
  Query.prototype._docs = async function () {
    await ensureUser(); var self = this, rows = await route(this.path).list(this.st);
    return rows.map(function (d) { return mkDoc(d.id, self.path + '/' + d.id, d, true); });
  };
  Query.prototype.get = async function () { return mkSnap(await this._docs()); };
  Query.prototype.add = async function (data) { await ensureUser(); var id = await route(this.path).add(data); touch(this.path); return docRef(this.path + '/' + id); };
  Query.prototype.onSnapshot = function (ok, bad) {
    var q = this, H = route(this.path);
    return watch({ tables: H.tables, path: this.path, run: function () { return q._docs(); }, build: mkSnap }, ok, bad);
  };

  // ---- ecouteurs + temps reel ----
  var watchers = [], timer = null;
  function watch(spec, ok, bad) {
    var w = { spec: spec, ok: ok, bad: bad, last: null, dead: false };
    watchers.push(w); runW(w);
    return function () { w.dead = true; watchers = watchers.filter(function (x) { return x !== w; }); };
  }
  async function runW(w) {
    if (w.dead) return;
    try {
      var r = await w.spec.run(), sig = JSON.stringify(r && r.map ? r.map(function (d) { return d.exists === undefined ? d : d.data(); }) : r);
      if (sig !== w.last && !w.dead) { w.last = sig; w.ok(w.spec.build(r)); }
    } catch (e) { if (w.bad && !w.dead) w.bad(e); }
  }
  function bump(table) {
    clearTimeout(timer[table]);
    timer[table] = setTimeout(function () { watchers.slice().forEach(function (w) { if (w.spec.tables.indexOf(table) >= 0) runW(w); }); }, 150);
  }
  timer = {};
  function touch(path) { var H = route(path); (H.tables || []).forEach(bump); }
  var rt = false;
  function startRealtime() {
    if (rt) return; rt = true;
    var ch = sb.channel('wc-live');
    ['posts', 'comments', 'likes', 'lessons', 'exercises', 'readings', 'classes', 'profiles', 'messages', 'conversations', 'conversation_members', 'kv'].forEach(function (t) {
      ch.on('postgres_changes', { event: '*', schema: 'public', table: t }, function () { bump(t); });
    });
    ch.subscribe();
    setInterval(function () { if (!document.hidden) watchers.slice().forEach(runW); }, 15000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) watchers.slice().forEach(runW); });
  }
  var DB = { collection: function (p) { return new Query(p); }, doc: function (p) { return docRef(p); } };

  // ================= fichiers (Supabase Storage, bucket prive "media") =================
  var AS = {
    upload: async function (file) {
      await ensureUser(); var path = UID() + '/' + uuid();
      var r = await sb.storage.from(BUCKET).upload(path, file, { contentType: file.type || 'application/octet-stream', upsert: false }); fail(r.error);
      return { id: path };
    },
    delete: async function (id) { await sb.storage.from(BUCKET).remove([id]); }
  };
  var urlCache = {};
  function pathOf(u) { return decodeURIComponent(u.slice(7)); }
  async function signed(u) {
    var p = pathOf(u), c = urlCache[p];
    if (c && c.exp > Date.now()) return c.url;
    await ensureUser(); var r = await sb.storage.from(BUCKET).createSignedUrl(p, 3600); fail(r.error);
    urlCache[p] = { url: r.data.signedUrl, exp: Date.now() + 3000 * 1000 }; return r.data.signedUrl;
  }
  var nativeFetch = window.fetch.bind(window);
  window.fetch = async function (input, init) {
    var u = typeof input === 'string' ? input : (input && input.url) || '';
    if (u.indexOf('/_blob/') === 0) {
      await ensureUser(); var r = await sb.storage.from(BUCKET).download(pathOf(u)); fail(r.error);
      return new Response(r.data, { status: 200, headers: { 'Content-Type': r.data.type || 'application/octet-stream' } });
    }
    return nativeFetch(input, init);
  };
  ['HTMLImageElement', 'HTMLVideoElement', 'HTMLAudioElement', 'HTMLSourceElement'].forEach(function (n) {
    var P = window[n] && window[n].prototype; if (!P) return;
    var d = Object.getOwnPropertyDescriptor(P, 'src'); if (!d) return;
    Object.defineProperty(P, 'src', { configurable: true, get: function () { return d.get.call(this); },
      set: function (v) { var el = this; if (typeof v === 'string' && v.indexOf('/_blob/') === 0) signed(v).then(function (x) { d.set.call(el, x); }).catch(function () {}); else d.set.call(el, v); } });
    var sa = P.setAttribute;
    P.setAttribute = function (k, v) { if (k === 'src' && typeof v === 'string' && v.indexOf('/_blob/') === 0) { var el = this; signed(v).then(function (x) { sa.call(el, 'src', x); }).catch(function () {}); } else sa.call(this, k, v); };
  });

  // ================= utilisateur =================
  var UI = {
    id: async function () { return (await ensureUser()).uid; },
    canEdit: async function () { return (await ensureUser()).editor; },
    isOwner: async function () { return (await ensureUser()).owner; },
    can: async function () { return !(await ensureUser()).banned; },
    profiles: async function (ids) { var r = await sb.from('profiles').select('id,name').in('id', ids || []); return r.data || []; }
  };

  // ================= compte / signalement / blocage (exiges par Google Play) =================
  var WC = {
    signOut: async function () { await sb.auth.signOut(); location.reload(); },
    deleteAccount: async function () {
      if (!confirm('Supprimer d\u00e9finitivement votre compte et vos donn\u00e9es ? / Permanently delete your account and data?')) return;
      var r = await sb.rpc('delete_my_account'); if (r.error) { alert(r.error.message); return; }
      await sb.auth.signOut(); location.reload();
    },
    report: async function (type, targetId, reason) {
      await ensureUser(); var r = await sb.from('reports').insert({ reporter_id: UID(), target_type: type, target_id: targetId, reason: String(reason || '').slice(0, 500) });
      if (r.error) throw r.error; return true;
    },
    block: async function (uid) { await ensureUser(); var r = await sb.from('blocks').upsert({ blocker_id: UID(), blocked_id: uid }); if (r.error) throw r.error; return true; },
    unblock: async function (uid) { await ensureUser(); var r = await sb.from('blocks').delete().eq('blocker_id', UID()).eq('blocked_id', uid); if (r.error) throw r.error; return true; },
    blockedList: async function () { await ensureUser(); var r = await sb.from('blocks').select('blocked_id').eq('blocker_id', UID()); return (r.data || []).map(function (x) { return x.blocked_id; }); }
  };
  window.WC = WC;
  function accountPanel() {
    var host = document.getElementById('pn'); host = host && (host.closest('.card') || host.parentElement && host.parentElement.parentElement);
    var box = document.createElement('div');
    box.style.cssText = 'margin:14px 0;padding:12px;border:1px solid #8884;border-radius:12px';
    box.innerHTML = '<div style="font-weight:700;margin-bottom:8px">Compte / Account</div>' +
      '<button id="wc_out" style="padding:10px 14px;margin:4px 6px 4px 0;border-radius:10px;border:1px solid #8886;background:none;color:inherit">Se d\u00e9connecter / Sign out</button>' +
      '<button id="wc_bl" style="padding:10px 14px;margin:4px 6px 4px 0;border-radius:10px;border:1px solid #8886;background:none;color:inherit">Utilisateurs bloqu\u00e9s / Blocked users</button>' +
      '<button id="wc_del" style="padding:10px 14px;margin:4px 0;border-radius:10px;border:1px solid #c33;background:none;color:#c33">Supprimer mon compte / Delete my account</button>' +
      (CFG.PRIVACY_URL ? '<div style="margin-top:8px;font-size:13px"><a href="' + CFG.PRIVACY_URL + '" target="_blank" rel="noopener">Confidentialit\u00e9 / Privacy policy</a></div>' : '');
    if (host) host.appendChild(box); else { box.style.cssText += ';position:fixed;bottom:8px;right:8px;z-index:9999;background:#fff;color:#000'; document.body.appendChild(box); }
    box.querySelector('#wc_bl').onclick = function () { if (window.wcBlockedList) window.wcBlockedList(); }; box.querySelector('#wc_out').onclick = WC.signOut; box.querySelector('#wc_del').onclick = WC.deleteAccount;
  }

  // ================= IA (a activer plus tard via une Edge Function) =================
  async function sample() { throw { code: 'none', message: 'AI not available yet' }; }

  var downloads = { save: async function (o) {
    var url = URL.createObjectURL(o.data instanceof Blob ? o.data : new Blob([o.data]));
    var a = document.createElement('a'); a.href = url; a.download = o.filename; document.body.appendChild(a); a.click();
    setTimeout(function () { a.remove(); URL.revokeObjectURL(url); }, 2000);
  } };
  var permissions = { manage: async function () { alert('G\u00e9rez le micro, la cam\u00e9ra et les notifications dans les r\u00e9glages Android de WeekChat.'); } };

  window.claude = { use: async function (name) {
    switch (name) {
      case 'db': await ensureUser(); return DB;
      case 'assets': await ensureUser(); return AS;
      case 'user': return UI;
      case 'sample': return sample;
      case 'downloads': return downloads;
      case 'permissions': return permissions;
      default: return null;
    }
  } };

  document.addEventListener('DOMContentLoaded', function () {
    var t = document.getElementById('lkt'); if (t) t.value = CFG.SHARE_URL || location.href;
    ensureUser().then(accountPanel).catch(function () {});
  });
  if ('serviceWorker' in navigator && !window.Capacitor) navigator.serviceWorker.register('sw.js').catch(function () {});
})();
