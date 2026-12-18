// seu fluxo criativo: login obrigatório + blog "Entre nós" (Supabase)
// Todo mundo precisa entrar. Leitoras leem, curtem e comentam. Admin (a Fabi) escreve no painel.
(() => {
const SB_URL = 'https://htyqdffkmmaywwdjsqsm.supabase.co';
const SB_KEY = 'sb_publishable_dh_Zn_QwP7ztzHDUfaKiAQ_ZICx17nW';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const temas = () => [...new Set(posts.filter(p => p.publicado && p.tema).map(p => p.tema))];
const PAL = ['radial-gradient(circle at 30% 30%,#fbd3e2,#e57fab 70%,#c2287f)', '#efe6f6', '#fde3d6', '#e6f0ea', '#fff3d9', '#f1e8e2'];
const bgOf = t => PAL[[...(t || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % PAL.length];
const BG_OLD = { Burnout: 'radial-gradient(circle at 30% 30%,#fbd3e2,#e57fab 70%,#c2287f)', Ansiedade: '#efe6f6', Endometriose: '#fde3d6', Rotina: '#e6f0ea', Casa: '#fff3d9', Leituras: '#f1e8e2' };
const fmtD = d => d ? new Date(d).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '') : '';
const plain = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const minsAuto = h => Math.max(1, Math.round(plain(h || '').split(' ').length / 200));
const mins = p => p.tempo_leitura || minsAuto(p.corpo);
const cover = (p, cls = '') => p.capa_url ? `background:url('${encodeURI(p.capa_url)}') center/cover` : `background:${bgOf(p.tema)}`;

const lock = on => { document.body.classList.toggle('locked', on); $('#gate').hidden = !on; };
if (!window.supabase) {
  // sem internet: deixa entrar quem já tinha entrado antes neste aparelho
  const had = Object.keys(localStorage).some(k => /^sb-.*-auth-token$/.test(k));
  lock(!had);
  if (!had) { $('#au-msg').textContent = 'Conecte-se à internet para entrar.'; }
  $('#blist') && ($('#blist').innerHTML = '<p class="note">O blog precisa de internet para carregar.</p>');
  return;
}
const sb = window.supabase.createClient(SB_URL, SB_KEY);
let user = null, admin = false, posts = [], likes = {}, mine = new Set(), cat = 'Tudo', openId = null, editing = null, capa = null;

// ---------- texto seguro: só as tags do editor ----------
const OK = new Set(['P', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'H2', 'H3', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'A', 'DIV']);
function clean(html) {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  const walk = n => {
    [...n.childNodes].forEach(c => {
      if (c.nodeType === 3) return;
      if (c.nodeType !== 1 || !OK.has(c.tagName)) { if (c.nodeType === 1 && !['SCRIPT', 'STYLE', 'IFRAME'].includes(c.tagName)) { walk(c); c.replaceWith(...c.childNodes); } else c.remove(); return; }
      const href = c.getAttribute('href');
      [...c.attributes].forEach(a => c.removeAttribute(a.name));
      if (c.tagName === 'DIV') { const p = doc.createElement('p'); p.append(...c.childNodes); c.replaceWith(p); walk(p); return; }
      if (c.tagName === 'A') { if (href && /^https?:\/\//i.test(href)) { c.setAttribute('href', href); c.setAttribute('target', '_blank'); c.setAttribute('rel', 'noopener'); } else { c.replaceWith(...c.childNodes); return; } }
      walk(c);
    });
  };
  walk(doc.body.firstChild);
  return doc.body.firstChild.innerHTML;
}

// ---------- conta ----------
const nome = () => (user?.user_metadata?.nome || user?.email?.split('@')[0] || '').trim();
let gotAuth = false;
async function refreshUser(s) {
  gotAuth = true; const am = $('#au-msg'); if (am && am.dataset.off) { am.textContent = ''; delete am.dataset.off; }
  user = s?.user || null; admin = false;
  lock(!user);
  if (!user) { window.diarioRender && window.diarioRender([]); setMode($('#gate').dataset.m || 'entrar'); return; }
  loadDiario();
  const r = await sb.rpc('is_admin'); admin = r.data === true;
  const hi = $('#hi-n'); if (hi) hi.textContent = nome().split(' ')[0] || 'você';
  const av = $('.top .av');
  if (av) { av.textContent = user ? (nome()[0] || 'F').toUpperCase() : '·'; av.setAttribute('aria-label', user ? 'Minha conta' : 'Entrar'); }
  document.dispatchEvent(new CustomEvent('fluxo:auth'));
  await loadPosts();
  if (openId) openPost(openId, true);
  if (location.hash === '#painel') drawPanel();
}
sb.auth.onAuthStateChange((_e, s) => { setTimeout(() => refreshUser(s), 0); });
// se o servidor não responder, mostra a tela de entrada com aviso em vez de deixar a página em branco
setTimeout(() => {
  if (gotAuth) return;
  lock(true); setMode('entrar');
  const am = $('#au-msg'); if (am) { am.textContent = 'Não conseguimos conectar agora. Tente de novo em alguns minutos.'; am.dataset.off = '1'; }
}, 8000);
window.fluxo = { sb, clean, get user() { return user; }, get admin() { return admin; }, drawPanel: () => drawPanel() };

const av = $('.top .av');
if (av) av.addEventListener('click', e => { e.preventDefault(); if (user) openMenu(); });

function openAuth(mode, msg) { lock(true); setMode(mode); $('#au-msg').textContent = msg || ''; }
function setMode(m) {
  $('#gate').dataset.m = m;
  $('#au-t').innerHTML = m === 'senha' ? 'Vamos criar uma <em>senha nova</em>' : 'Que bom que você chegou, <em>mulher</em>!';
  $('#au-nome').parentElement.hidden = m !== 'criar';
  $('#au-pass').parentElement.hidden = m === 'senha';
  $('#au-go').textContent = m === 'criar' ? 'Criar minha conta' : m === 'senha' ? 'Enviar link' : 'Entrar';
  $('#au-sw').innerHTML = m === 'entrar' ? 'Ainda não tem conta? <button type="button" data-m="criar">Criar agora</button> · <button type="button" data-m="senha">Esqueci a senha</button>' : 'Já tem conta? <button type="button" data-m="entrar">Entrar</button>';
}
document.addEventListener('click', e => { const b = e.target.closest('#au-sw [data-m]'); if (b) { setMode(b.dataset.m); $('#au-msg').textContent = ''; } });
$('#au-form').addEventListener('submit', async e => {
  e.preventDefault();
  const m = $('#gate').dataset.m, email = $('#au-email').value.trim(), pass = $('#au-pass').value, n = $('#au-nome').value.trim();
  const msg = $('#au-msg'), go = $('#au-go');
  if (!/^\S+@\S+\.\S+$/.test(email)) { msg.textContent = 'Falta o seu email (ou ele está incompleto).'; return; }
  if (m !== 'senha' && pass.length < 6) { msg.textContent = 'A senha precisa ter pelo menos 6 caracteres.'; return; }
  go.disabled = true; msg.textContent = 'Um segundinho...';
  let r;
  if (m === 'criar') {
    if (!n) { msg.textContent = 'Conta pra gente como quer ser chamada.'; go.disabled = false; return; }
    r = await sb.auth.signUp({ email, password: pass, options: { data: { nome: n }, emailRedirectTo: location.origin + '/' } });
    if (!r.error) msg.textContent = r.data.session ? 'Conta criada!' : 'Pronto! Mandamos um email pra você confirmar. Abre lá (e dá uma olhada no spam, vai que...).';
  } else if (m === 'senha') {
    r = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/' });
    if (!r.error) msg.textContent = 'Se esse e-mail tiver conta, chega um link para criar uma senha nova.';
  } else {
    r = await sb.auth.signInWithPassword({ email, password: pass });
    if (!r.error) { $('#au-pass').value = ''; msg.textContent = ''; }
  }
  if (r.error) msg.textContent = traduz(r.error.message);
  go.disabled = false;
});
const traduz = t => /Invalid login/i.test(t) ? 'E-mail ou senha não conferem.' : /Email not confirmed/i.test(t) ? 'Falta confirmar o e-mail. Olha sua caixa de entrada (e o spam).' : /at least 6/i.test(t) ? 'A senha precisa ter pelo menos 6 caracteres.' : /already registered/i.test(t) ? 'Esse e-mail já tem conta. Tenta entrar.' : /rate limit/i.test(t) ? 'Muitas tentativas seguidas. Espera alguns minutos e tenta de novo.' : 'Não deu certo: ' + t;

function openMenu() {
  const d = $('#menu');
  $('#mn-n').textContent = nome();
  $('#mn-p').hidden = !admin;
  d.showModal();
}
$('#mn-x').addEventListener('click', () => $('#menu').close());
$('#mn-out').addEventListener('click', async () => { $('#menu').close(); await sb.auth.signOut(); location.hash = 'inicio'; });
$$('#menu a').forEach(a => a.addEventListener('click', () => $('#menu').close()));

// recuperação de senha: o link do e-mail volta para o app
sb.auth.onAuthStateChange(async ev => {
  if (ev === 'PASSWORD_RECOVERY') {
    const p = prompt('Digite a sua nova senha (mínimo 6 caracteres):');
    if (p) { const r = await sb.auth.updateUser({ password: p }); alert(r.error ? traduz(r.error.message) : 'Senha trocada!'); }
  }
});

// ---------- diário privado (cada uma só vê o seu) ----------
async function loadDiario() {
  // páginas antigas salvas só neste aparelho sobem uma vez para a conta
  try {
    const old = JSON.parse(localStorage.getItem('fluxo-diario') || '[]');
    if (old.length) { await sb.from('diario').insert(old.map(x => ({ texto: x.t, antes: x.a || null, depois: x.p || null }))); localStorage.removeItem('fluxo-diario'); }
  } catch (e) {}
  const r = await sb.from('diario').select('id,texto,antes,depois,ciclo,criado_em').order('criado_em', { ascending: false }).limit(200);
  window.diarioRender && window.diarioRender(r.data || []);
}
window.sbDiario = {
  save: async row => { const r = await sb.from('diario').insert(row); if (!r.error) await loadDiario(); return r; },
  del: async id => { const r = await sb.from('diario').delete().eq('id', id); await loadDiario(); return r; }
};

// ---------- posts ----------
async function loadPosts() {
  const r = await sb.from('posts').select('id,titulo,tema,tempo_leitura,capa_url,corpo,publicado,criado_em,publicado_em,atualizado_em').order('publicado_em', { ascending: false, nullsFirst: true });
  posts = r.data || [];
  const c = await sb.from('curtidas').select('post_id,user_id');
  likes = {}; mine = new Set();
  (c.data || []).forEach(x => { likes[x.post_id] = (likes[x.post_id] || 0) + 1; if (user && x.user_id === user.id) mine.add(x.post_id); });
  drawList(); drawHome();
}
const pub = () => posts.filter(p => p.publicado);

function drawList() {
  const ts = temas(); if (!ts.includes(cat)) cat = 'Tudo';
  $('#bcats').innerHTML = ts.length > 1 ? ['Tudo', ...ts].map(c => `<button class="chip${c === cat ? ' on' : ''}">${esc(c)}</button>`).join('') : '';
  const l = pub().filter(p => cat === 'Tudo' || p.tema === cat), f = l[0];
  const fe = $('#bfeat');
  fe.hidden = !f;
  if (f) {
    fe.dataset.id = f.id;
    fe.style.cssText = f.capa_url ? `background:url('${encodeURI(f.capa_url)}') center/cover` : '';
    fe.innerHTML = `<div class="ov"><div class="mono" style="color:#fff">${f.tema ? esc(f.tema) + ' · ' : ''}${mins(f)} min · ${fmtD(f.publicado_em)}</div><h2>${esc(f.titulo)}</h2></div>`;
  }
  $('#blist').innerHTML = l.slice(1).map(p => `<button class="bp" data-id="${p.id}"><span class="im" style="${cover(p)}"></span><span><span class="mono" style="font-size:9.5px">${p.tema ? esc(p.tema) + ' · ' : ''}${mins(p)} min</span><h3>${esc(p.titulo)}</h3><span class="mono" style="font-size:9.5px;display:block;margin-top:4px">♡ ${likes[p.id] || 0}</span></span></button>`).join('')
    || (f ? '' : `<div class="card" style="margin-top:18px;text-align:center"><div class="mono">em breve</div><h3 style="font-size:22px;margin-top:8px">O primeiro texto <em>está chegando</em></h3>${admin ? '<a class="btn m" href="#painel" style="margin-top:14px">Escrever agora</a>' : ''}</div>`);
  const pb = $('#blog-painel'); if (pb) pb.hidden = !admin;
}
$('#bcats').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; cat = b.textContent; closePost(); drawList(); }, true);
$('#blist').addEventListener('click', e => { const b = e.target.closest('.bp'); if (b) openPost(b.dataset.id); }, true);
$('#bfeat').addEventListener('click', e => { e.stopImmediatePropagation(); openPost($('#bfeat').dataset.id); }, true);

function drawHome() {
  const h = $('#homeblog'); if (!h) return;
  const l = pub().slice(0, 2);
  h.innerHTML = l.length ? l.map(p => `<button class="card post" data-id="${p.id}"><span class="im" style="${cover(p)}"></span><span>${p.tema ? `<span class="chip" style="padding:4px 9px">${esc(p.tema)}</span>` : ''}<h3>${esc(p.titulo)}</h3><span class="mono" style="display:block;margin-top:6px;font-size:9.5px">${mins(p)} min de leitura</span></span></button>`).join('')
    : '<div class="card"><p class="note" style="margin:0">O primeiro texto do Entre nós está chegando.</p></div>';
}
$('#homeblog')?.addEventListener('click', e => { const b = e.target.closest('.post'); if (!b) return; e.stopImmediatePropagation(); location.hash = 'blog'; setTimeout(() => openPost(b.dataset.id), 40); }, true);

async function openPost(id, keepScroll) {
  const p = posts.find(x => x.id === id); if (!p) return;
  openId = id;
  $('#blogbody').hidden = true; $('#bcats').hidden = true;
  const a = $('#article'); a.hidden = false;
  a.innerHTML = `${p.capa_url ? `<img class="capa" src="${esc(p.capa_url)}" alt="">` : ''}
  <div class="mono">${p.tema ? esc(p.tema) + ' · ' : ''}${mins(p)} min de leitura · ${fmtD(p.publicado_em)}</div>
  <h2>${esc(p.titulo)}</h2>
  <div class="corpo">${clean(p.corpo)}</div>
  <div class="row" style="justify-content:space-between;margin-top:18px;border-top:1px solid var(--line);padding-top:14px">
    <button class="likeb${mine.has(id) ? ' on' : ''}" id="lk"><span>${mine.has(id) ? '♥' : '♡'}</span> <b>${likes[id] || 0}</b> curtidas</button>
    <span class="row">${admin ? `<a class="mono" href="#painel" id="ed">editar</a>` : ''}<button class="oval" id="aclose">voltar</button></span>
  </div>
  <a class="btn s" href="#comunidade" style="margin-top:16px;width:100%">Conversar sobre esse texto na Comunidade</a>
  <div class="sec" style="margin-top:22px"><h2>Comentários</h2></div>
  <div id="cms"><p class="note">Carregando...</p></div>
  ${user ? `<form id="cmf" class="card" style="margin-top:10px;box-shadow:none;border:1px solid var(--line)"><div class="mono">comentando como ${esc(nome())}</div><textarea id="cmt" maxlength="2000" style="min-height:90px;margin-top:8px" placeholder="Escreve aqui o que esse texto te fez pensar"></textarea><div style="margin-top:10px"><button class="btn m">Comentar</button></div></form>`
      : `<div class="card" style="margin-top:10px;text-align:center;background:var(--blush);box-shadow:none"><p style="margin:0 0 12px">Entre para curtir e comentar.</p><button class="btn" id="cmlog">Entrar ou criar conta</button></div>`}`;
  $('#aclose').onclick = closePost;
  $('#lk').onclick = () => like(id);
  if ($('#ed')) $('#ed').onclick = () => { editing = p; };
  if ($('#cmlog')) $('#cmlog').onclick = () => openAuth('entrar');
  if ($('#cmf')) $('#cmf').onsubmit = e => { e.preventDefault(); comment(id); };
  if (!keepScroll) window.scrollTo(0, 0);
  loadComments(id);
}
function closePost() { openId = null; $('#article').hidden = true; $('#blogbody').hidden = false; $('#bcats').hidden = false; }
addEventListener('hashchange', () => { if (location.hash !== '#blog') closePost(); if (location.hash === '#painel') drawPanel(); });

async function like(id) {
  if (!user) return openAuth('entrar', 'Entre para curtir os textos.');
  const on = mine.has(id);
  if (on) { mine.delete(id); likes[id]--; await sb.from('curtidas').delete().eq('post_id', id).eq('user_id', user.id); }
  else { mine.add(id); likes[id] = (likes[id] || 0) + 1; const r = await sb.from('curtidas').insert({ post_id: id }); if (r.error) { mine.delete(id); likes[id]--; } }
  const b = $('#lk'); if (b) { b.classList.toggle('on', mine.has(id)); b.innerHTML = `<span>${mine.has(id) ? '♥' : '♡'}</span> <b>${likes[id] || 0}</b> curtidas`; }
}
async function loadComments(id) {
  const r = await sb.from('comentarios').select('id,user_id,nome,texto,criado_em').eq('post_id', id).order('criado_em');
  const l = r.data || [];
  const box = $('#cms'); if (!box || openId !== id) return;
  box.innerHTML = l.length ? l.map(c => `<div class="card msg"><div class="h"><span class="av">${esc((c.nome[0] || '?').toUpperCase())}</span><div><b style="font-size:13.5px">${esc(c.nome)}</b><div class="mono" style="font-size:9px">${fmtD(c.criado_em)}</div></div></div><p style="white-space:pre-wrap">${esc(c.texto)}</p>${user && (c.user_id === user.id || admin) ? `<div class="r"><button class="mono" data-del="${c.id}">apagar</button></div>` : ''}</div>`).join('')
    : '<p class="note">Ninguém comentou ainda. Que tal ser a primeira?</p>';
  box.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (!confirm('Apagar esse comentário?')) return; await sb.from('comentarios').delete().eq('id', b.dataset.del); loadComments(id); });
}
async function comment(id) {
  const t = $('#cmt').value.trim(); if (!t) return;
  const btn = $('#cmf button'); btn.disabled = true;
  const r = await sb.from('comentarios').insert({ post_id: id, nome: nome() || 'Leitora', texto: t });
  btn.disabled = false;
  if (r.error) return alert('Não deu para comentar agora. Tenta de novo.');
  $('#cmt').value = ''; loadComments(id);
}

// ---------- painel da Fabi ----------
function drawPanel() {
  const v = $('#v-painel'); if (!v) return;
  const tb = $('#pn-tabs'); if (tb) tb.hidden = !admin;
  if ($('#pn-tabs .on') && $('#pn-tabs .on').dataset.t !== 'blog') return;
  if (!user) { $('#pn-body').innerHTML = `<div class="card" style="text-align:center"><p>Entre com a sua conta para escrever.</p><button class="btn" id="pn-log">Entrar</button></div>`; $('#pn-log').onclick = () => openAuth('entrar'); return; }
  if (!admin) { $('#pn-body').innerHTML = '<div class="card"><p style="margin:0">Essa área é só da Fabi.</p></div>'; return; }
  if (editing) return drawEditor();
  $('#pn-body').innerHTML = `<div class="row" style="justify-content:space-between"><span class="mono">${posts.length} ${posts.length === 1 ? 'texto' : 'textos'}</span><button class="btn m" id="pn-new">+ Novo texto</button></div>
  <div class="card" style="margin-top:14px">${posts.map(p => `<div class="item"><span class="th" style="${cover(p)}"></span><span><b>${esc(p.titulo)}</b><small>${p.publicado ? 'publicado em ' + fmtD(p.publicado_em) : 'rascunho · salvo em ' + fmtD(p.atualizado_em)} · ♡ ${likes[p.id] || 0}</small></span><button class="mono" data-ed="${p.id}">editar</button></div>`).join('') || '<p class="note" style="margin:0">Nenhum texto ainda. Clica em "Novo texto" para começar.</p>'}</div>`;
  $('#pn-new').onclick = () => { editing = { id: null, titulo: '', tema: '', tempo_leitura: null, capa_url: null, corpo: '', publicado: false }; drawEditor(); };
  $$('[data-ed]').forEach(b => b.onclick = () => { editing = posts.find(p => p.id === b.dataset.ed); drawEditor(); });
}
function drawEditor() {
  const p = editing; capa = p.capa_url;
  $('#pn-body').innerHTML = `<div class="card">
  <input id="ed-t" class="ed-title" placeholder="Título do texto" value="${esc(p.titulo)}" maxlength="200">
  <div class="row" style="margin-top:12px"><span class="mono">categoria</span><input id="ed-tema" class="ed-sel" list="ed-temas" maxlength="40" placeholder="escreva ou escolha" value="${esc(p.tema)}"><span class="mono">leitura (min)</span><input id="ed-min" class="ed-sel" type="number" min="1" max="120" style="width:90px" placeholder="auto" value="${p.tempo_leitura || ''}"><datalist id="ed-temas">${[...new Set(posts.map(x => x.tema).filter(Boolean))].map(t => `<option value="${esc(t)}">`).join('')}</datalist></div>
  <div class="ed-capa" id="ed-capa">${capa ? `<img src="${esc(capa)}" alt="">` : '<span>Imagem ou gif do topo<br><small>JPG, PNG, WEBP ou GIF até 8 MB</small></span>'}</div>
  <div class="row" style="margin-top:8px"><label class="btn s" style="cursor:pointer">Escolher imagem<input type="file" id="ed-file" accept="image/png,image/jpeg,image/webp,image/gif" hidden></label>${capa ? '<button class="mono" id="ed-rm">tirar imagem</button>' : ''}<span class="mono" id="ed-up"></span></div>
  <div class="ed-bar" id="ed-bar"><button data-c="bold" title="Negrito"><b>B</b></button><button data-c="italic" title="Itálico"><i>I</i></button><button data-c="h2" title="Subtítulo">T</button><button data-c="insertUnorderedList" title="Lista">• lista</button><button data-c="insertOrderedList" title="Lista numerada">1. lista</button><button data-c="quote" title="Citação">“ ”</button><button data-c="link" title="Link">link</button></div>
  <div id="ed-c" class="corpo ed-c" contenteditable="true" data-ph="Escreve aqui. Começa por uma cena: o que aconteceu, onde você estava...">${clean(p.corpo)}</div>
  <div class="row" style="margin-top:16px"><button class="btn m" id="ed-pub">${p.publicado ? 'Salvar alterações' : 'Publicar'}</button><button class="btn s" id="ed-dr">${p.publicado ? 'Voltar para rascunho' : 'Salvar rascunho'}</button><button class="oval" id="ed-back">voltar</button>${p.id ? '<button class="mono" id="ed-del" style="color:#b3261e;margin-left:auto">excluir</button>' : ''}</div>
  <p class="mono" id="ed-msg" style="margin-top:10px"></p></div>`;
  $('#ed-bar').addEventListener('mousedown', e => e.preventDefault());
  $('#ed-bar').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const c = b.dataset.c; $('#ed-c').focus();
    if (c === 'h2') document.execCommand('formatBlock', false, document.queryCommandValue('formatBlock') === 'h2' ? 'p' : 'h2');
    else if (c === 'quote') document.execCommand('formatBlock', false, document.queryCommandValue('formatBlock') === 'blockquote' ? 'p' : 'blockquote');
    else if (c === 'link') { const u = prompt('Cole o link (começando com https://):'); if (u && /^https?:\/\//.test(u)) document.execCommand('createLink', false, u); }
    else document.execCommand(c);
  });
  $('#ed-file').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    if (f.size > 8 * 1024 * 1024) return $('#ed-up').textContent = 'imagem maior que 8 MB';
    $('#ed-up').textContent = 'enviando...';
    const ext = (f.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
    const path = `capas/${crypto.randomUUID()}.${ext}`;
    const r = await sb.storage.from('blog').upload(path, f, { cacheControl: '31536000', contentType: f.type });
    if (r.error) return $('#ed-up').textContent = 'não deu para enviar: ' + r.error.message;
    editing.titulo = $('#ed-t').value; editing.tema = $('#ed-tema').value.trim(); editing.tempo_leitura = +$('#ed-min').value || null; editing.corpo = $('#ed-c').innerHTML;
    editing.capa_url = sb.storage.from('blog').getPublicUrl(path).data.publicUrl;
    drawEditor();
  };
  if ($('#ed-rm')) $('#ed-rm').onclick = () => { editing.titulo = $('#ed-t').value; editing.tema = $('#ed-tema').value.trim(); editing.tempo_leitura = +$('#ed-min').value || null; editing.corpo = $('#ed-c').innerHTML; editing.capa_url = null; drawEditor(); };
  $('#ed-back').onclick = () => { editing = null; drawPanel(); };
  $('#ed-pub').onclick = () => save(true);
  $('#ed-dr').onclick = () => save(false);
  if ($('#ed-del')) $('#ed-del').onclick = async () => {
    if (!confirm('Excluir esse texto para sempre? As curtidas e os comentários dele também somem.')) return;
    await sb.from('posts').delete().eq('id', editing.id); editing = null; await loadPosts(); drawPanel();
  };
}
async function save(publicar) {
  const t = $('#ed-t').value.trim(), corpo = clean($('#ed-c').innerHTML);
  if (!t) return $('#ed-msg').textContent = 'Falta o título.';
  if (publicar && !plain(corpo)) return $('#ed-msg').textContent = 'Falta o texto.';
  const now = new Date().toISOString(), p = editing;
  const tm = Math.round(+$('#ed-min').value) || null;
  const row = { titulo: t, tema: $('#ed-tema').value.trim(), tempo_leitura: tm && tm >= 1 && tm <= 120 ? tm : null, capa_url: p.capa_url, corpo, publicado: publicar, atualizado_em: now, publicado_em: publicar ? (p.publicado_em || now) : p.publicado_em };
  $('#ed-msg').textContent = 'salvando...';
  const r = p.id ? await sb.from('posts').update(row).eq('id', p.id).select().single() : await sb.from('posts').insert(row).select().single();
  if (r.error) return $('#ed-msg').textContent = 'não salvou: ' + r.error.message;
  editing = r.data;
  await loadPosts();
  drawEditor();
  $('#ed-msg').textContent = publicar ? 'publicado! já está no Entre nós.' : 'rascunho salvo.';
}

})();
