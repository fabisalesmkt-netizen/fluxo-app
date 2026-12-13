// seu fluxo criativo: conteúdo cadastrado pela Fabi no painel
// Livros (Google Books), práticas (YouTube), playlists (Spotify), desenhos (SVG) e recados do dia.
(() => {
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const F = () => window.fluxo;
const fmt = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
const httpsOk = u => /^https:\/\/[^\s"'<>]+$/i.test(u || '');

// Chave grátis do Google Books (opcional). Sem ela, a busca usa a cota pública e cai para a Open Library quando lotar.
const GB_KEY = 'AIzaSyDkM9BDlILfZUAkIgv7Lsp7p3q5guI7VUg';
const D = { livros: [], praticas: [], playlists: [], desenhos: [], recados: [] };
const TIPOS = ['Alongamento', 'Mobilidade', 'Caminhada guiada', 'Respiração'];
const CATS_DES = ['Botânica', 'Mandalas', 'Paisagens minimalistas', 'Cerâmicas e objetos'];
const CATS_LIV = ['Autocompaixão', 'Criatividade', 'Rotina e limites', 'Ficção leve'];
const MOMENTOS = ['Para desacelerar', 'Para ler ou colorir', 'Para concentrar sem pressão'];

// ---------- links ----------
const ytId = u => { u = (u || '').trim(); if (/^[A-Za-z0-9_-]{11}$/.test(u)) return u; const m = u.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([A-Za-z0-9_-]{11})/); return m ? m[1] : null; };
const spId = u => { u = (u || '').trim(); let m = u.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:embed\/)?(playlist|album|track|episode|show)\/([A-Za-z0-9]{10,40})/); if (!m) m = u.match(/^spotify:(playlist|album|track|episode|show):([A-Za-z0-9]{10,40})$/); return m ? { tipo: m[1], id: m[2] } : null; };
const ytEmbed = (id, auto) => `<div class="emb"><iframe src="https://www.youtube-nocookie.com/embed/${id}?rel=0&playsinline=1${auto ? '&autoplay=1' : ''}" title="Vídeo da prática" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`;
const spEmbed = (t, id) => `<iframe class="spf" src="https://open.spotify.com/embed/${t}/${id}?utm_source=generator" title="Player do Spotify" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>`;

// ---------- SVG limpo: só formas, sem script, sem links ----------
const SVG_OK = new Set(['svg', 'g', 'path', 'circle', 'ellipse', 'rect', 'polygon', 'polyline', 'line', 'defs', 'clippath']);
const ATTR_OK = new Set(['d', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'width', 'height', 'points', 'x1', 'y1', 'x2', 'y2', 'transform', 'viewbox', 'fill', 'stroke', 'stroke-width', 'stroke-linejoin', 'stroke-linecap', 'fill-rule', 'clip-rule', 'id', 'clip-path', 'data-f', 'opacity']);
const FILLABLE = new Set(['path', 'circle', 'ellipse', 'rect', 'polygon']);
function cleanSvg(txt, mark) {
  const doc = new DOMParser().parseFromString(txt, 'image/svg+xml');
  const root = doc.documentElement;
  if (!root || root.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) return null;
  let n = 0;
  const walk = el => {
    [...el.children].forEach(c => {
      const tag = c.nodeName.toLowerCase().replace(/^svg:/, '');
      if (!SVG_OK.has(tag)) { c.remove(); return; }
      [...c.attributes].forEach(a => {
        const k = a.name.toLowerCase(), v = a.value;
        if (!ATTR_OK.has(k) || /url\s*\(\s*(?!#)/i.test(v) || /javascript:|expression/i.test(v)) c.removeAttribute(a.name);
      });
      if (c.hasAttribute('style')) c.removeAttribute('style');
      walk(c);
    });
  };
  [...root.attributes].forEach(a => { if (!['viewbox', 'width', 'height'].includes(a.name.toLowerCase())) root.removeAttribute(a.name); });
  walk(root);
  if (!root.getAttribute('viewBox')) { const w = parseFloat(root.getAttribute('width')) || 200, h = parseFloat(root.getAttribute('height')) || 200; root.setAttribute('viewBox', `0 0 ${w} ${h}`); }
  root.removeAttribute('width'); root.removeAttribute('height');
  root.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  root.setAttribute('fill', '#fff'); root.setAttribute('stroke', '#2b1d22'); root.setAttribute('stroke-linejoin', 'round');
  if (!root.getAttribute('stroke-width')) root.setAttribute('stroke-width', '1.2');
  root.setAttribute('aria-label', 'Desenho para colorir');
  root.querySelectorAll('*').forEach(el => {
    const tag = el.nodeName.toLowerCase();
    if (el.closest('defs,clipPath,clippath')) return;
    if (mark && FILLABLE.has(tag)) {
      const f = (el.getAttribute('fill') || '').toLowerCase();
      if (f === 'none' || f === 'transparent') return;
      el.setAttribute('data-f', ''); el.setAttribute('fill', '#fff');
      if (!el.getAttribute('stroke') || el.getAttribute('stroke') === 'none') el.setAttribute('stroke', '#2b1d22');
    }
    if (el.hasAttribute('data-f')) n++;
  });
  return { svg: new XMLSerializer().serializeToString(root), areas: n };
}

// ---------- carregar ----------
async function loadAll() {
  const f = F(); if (!f || !f.user) return;
  const q = (t, cols, ord = 'criado_em', asc = false) => f.sb.from(t).select(cols).order(ord, { ascending: asc });
  const [l, p, pl, d, r] = await Promise.all([
    q('livros', '*'), q('praticas', '*'), q('playlists', '*'), q('desenhos', '*'), q('recados', '*', 'criado_em', true)
  ]);
  D.livros = l.data || []; D.praticas = p.data || []; D.playlists = pl.data || []; D.desenhos = d.data || []; D.recados = r.data || [];
  renderAll();
  if (location.hash === '#painel') drawTab();
}
document.addEventListener('fluxo:auth', loadAll);
const pubs = k => D[k].filter(x => x.publicado !== false);
function renderAll() { renderRecado(); renderLivros(); renderPraticas(); renderPlaylists(); renderDesenhos(); }

// ---------- recado do dia ----------
function renderRecado() { const l = D.recados.filter(x => x.ativo).map(x => x.texto); if (l.length && window.fluxoRecado) window.fluxoRecado(l); }

// ---------- livros ----------
let lvCat = 'Tudo', lvTimer = null, lvLeft = 600;
const FB = 'display:block;flex:none;background:linear-gradient(160deg,#a8c3b5,#5f8673);';
const capa = (b, cls = 'bk', st = '') => b.capa_url ? `<img class="${cls}" style="display:block;flex:none;object-fit:cover;${st}" src="${esc(b.capa_url)}" alt="Capa de ${esc(b.titulo)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.outerHTML='<span class=&quot;${cls}&quot; style=&quot;${FB}${st}&quot;></span>'">` : `<span class="${cls}" style="${FB}${st}"></span>`;
const doMes = () => pubs('livros').find(b => b.livro_do_mes) || null;
function botoesLivro(b) {
  return `<div class="row" style="margin-top:14px;flex-wrap:wrap;gap:8px">
    ${b.link_compra && httpsOk(b.link_compra) ? `<a class="btn" href="${esc(b.link_compra)}" target="_blank" rel="noopener sponsored">Comprar livro</a>` : ''}
    ${b.pergunta_diario ? `<button class="btn s" data-diario="${b.id}">Escrever no diário</button>` : ''}
    ${b.link_comunidade ? `<a class="oval" href="${esc(b.link_comunidade)}" ${/^https/.test(b.link_comunidade) ? 'target="_blank" rel="noopener"' : ''}>conversar na comunidade</a>` : ''}
  </div>`;
}
function renderLivros() {
  const m = doMes(), all = pubs('livros');
  // home
  const hb = $('#hb-livro'), hl = m || all[0];
  if (hb) hb.innerHTML = hl ? `${capa(hl, 'bk', 'width:58px;height:84px')}<span style="flex:1"><span class="mono" style="font-size:9.5px">${m ? 'livro do mês' : 'na biblioteca'}</span><b style="display:block;font-weight:600;margin-top:4px">${esc(hl.titulo)}</b><small style="display:block;font-size:12.5px;color:var(--mut)">${esc(hl.autor || '')}</small>${hl.resumo ? '<span class="mono" style="display:block;margin-top:6px;font-size:9.5px">tem resumo da fabi</span>' : ''}</span>`
    : `<span class="bk" style="width:58px;height:84px"></span><span style="flex:1"><span class="mono" style="font-size:9.5px">livro do mês</span><b style="display:block;font-weight:600;margin-top:4px">Está chegando</b></span>`;
  // destaque
  $('#lv-mes').innerHTML = m ? `<div class="card" style="display:flex;gap:18px;align-items:flex-start">${capa(m)}
    <div style="flex:1;min-width:0"><div class="mono" style="color:var(--mag)">livro do mês</div><h3 style="font-size:24px;margin-top:4px">${esc(m.titulo)}</h3><small style="color:var(--mut)">${esc(m.autor || '')}${m.paginas ? ' · ' + m.paginas + ' páginas' : ''}</small>
    ${m.sinopse ? `<p class="clamp3" style="margin:10px 0 0;font-size:14px">${esc(m.sinopse)}</p>` : ''}
    <div class="row" style="margin-top:12px;gap:8px;flex-wrap:wrap"><button class="btn s" id="lv-go">Ler por 10 min</button><span class="mono" id="lv-tm"></span>${m.resumo ? `<button class="oval" data-ver="${m.id}">ver meu resumo</button>` : ''}</div>
    ${botoesLivro(m)}</div></div>` : '';
  if ($('#lv-go')) $('#lv-go').onclick = lerTimer;
  // lista
  const cats = [...new Set(all.map(b => b.categoria).filter(Boolean))];
  if (!cats.includes(lvCat)) lvCat = 'Tudo';
  $('#lv-cats').innerHTML = cats.length > 1 ? ['Tudo', ...cats].map(c => `<button class="chip${c === lvCat ? ' on' : ''}">${esc(c)}</button>`).join('') : '';
  const l = all.filter(b => lvCat === 'Tudo' || b.categoria === lvCat);
  $('#lv-list').innerHTML = l.length ? l.map(b => `<button class="item" data-ver="${b.id}">${capa(b, 'th', 'height:70px;width:50px;border-radius:5px 10px 10px 5px')}<span><b>${esc(b.titulo)}</b><small>${esc(b.autor || '')}${b.categoria ? ' · ' + esc(b.categoria) : ''}</small></span><span class="mono">${b.resumo ? 'resumo' : 'ver'}</span></button>`).join('')
    : '<p class="note" style="margin:0">Os primeiros livros estão chegando.</p>';
}
function lerTimer() {
  const b = $('#lv-go'); if (!b) return;
  if (lvTimer) { clearInterval(lvTimer); lvTimer = null; b.textContent = 'Continuar'; return; }
  b.textContent = 'Pausar';
  lvTimer = setInterval(() => { lvLeft--; const t = $('#lv-tm'); if (t) t.textContent = fmt(lvLeft); if (lvLeft <= 0) { clearInterval(lvTimer); lvTimer = null; lvLeft = 600; if (t) t.textContent = 'boa leitura!'; const g = $('#lv-go'); if (g) g.textContent = 'Ler por 10 min'; } }, 1000);
}
function verLivro(id) {
  const b = D.livros.find(x => x.id === id); if (!b) return;
  const d = $('#lv-det'); d.hidden = false;
  d.innerHTML = `<div style="display:flex;gap:18px;align-items:flex-start">${capa(b)}<div style="flex:1;min-width:0">${b.categoria ? `<div class="mono">${esc(b.categoria)}</div>` : ''}<h3 style="font-size:24px;margin-top:4px">${esc(b.titulo)}</h3><small style="color:var(--mut)">${esc(b.autor || '')}${b.paginas ? ' · ' + b.paginas + ' páginas' : ''}</small>${b.sinopse ? `<p style="margin:10px 0 0;font-size:14px">${esc(b.sinopse)}</p>` : ''}</div></div>
  ${b.resumo ? `<div class="sec" style="margin-top:18px"><h2>Meu resumo <em>prático</em></h2></div><div class="res corpo">${F().clean(b.resumo)}</div>` : ''}
  ${b.pergunta_diario ? `<div style="background:var(--blush);border-radius:16px;padding:12px 14px;margin-top:16px"><div class="mono" style="color:var(--wine)">pergunta para o diário</div><p style="margin:6px 0 0;font:400 18px/1.3 Fraunces,serif">${esc(b.pergunta_diario)}</p></div>` : ''}
  ${botoesLivro(b)}
  <div style="text-align:right;margin-top:10px"><button class="oval" id="lv-x">fechar</button></div>`;
  $('#lv-x').onclick = () => { d.hidden = true; };
  d.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
document.addEventListener('click', e => {
  const v = e.target.closest('#v-ler [data-ver]'); if (v) { verLivro(v.dataset.ver); return; }
  const c = e.target.closest('#lv-cats button'); if (c) { lvCat = c.textContent; renderLivros(); return; }
  const di = e.target.closest('[data-diario]');
  if (di) { const b = D.livros.find(x => x.id === di.dataset.diario); if (!b) return; sessionStorage.setItem('fluxo-pergunta', JSON.stringify({ livro: b.titulo, q: b.pergunta_diario })); location.hash = 'diario'; setTimeout(perguntaDiario, 30); }
});
function perguntaDiario() {
  let p = null; try { p = JSON.parse(sessionStorage.getItem('fluxo-pergunta') || 'null'); } catch (e) {}
  const box = $('#dprompt'); if (!box || !p) return;
  sessionStorage.removeItem('fluxo-pergunta');
  box.hidden = false; $('#dprompt-k').textContent = 'sobre ' + p.livro; $('#dprompt-q').textContent = p.q;
  box.dataset.q = `Sobre o livro ${p.livro}: ${p.q}`;
  $('#dtx').focus();
}
$('#dprompt-x') && ($('#dprompt-x').onclick = () => { $('#dprompt').hidden = true; });
addEventListener('hashchange', () => { if (location.hash === '#diario') perguntaDiario(); if (location.hash === '#painel') drawTab(); });

// ---------- exercícios ----------
let pxTipo = 'Todos', pxOpen = null;
const pxMin = () => +($('#mtime .on')?.dataset.m || 5);
function renderPraticas() {
  const all = pubs('praticas'), min = pxMin();
  const tipos = TIPOS.filter(t => all.some(p => p.tipo === t));
  if (!tipos.includes(pxTipo)) pxTipo = 'Todos';
  $('#px-tipos').innerHTML = tipos.length > 1 ? ['Todos', ...tipos].map(t => `<button class="chip${t === pxTipo ? ' on' : ''}">${t}</button>`).join('') : '';
  const l = all.filter(p => p.duracao === min && (pxTipo === 'Todos' || p.tipo === pxTipo));
  $('#px-n').textContent = all.length ? min + ' min' : '';
  $('#px-list').innerHTML = !all.length ? '<p class="note" style="margin:0">As práticas em vídeo estão chegando.</p>'
    : l.length ? l.map(p => `<button class="item" data-px="${p.id}"><span class="th" style="background:url('https://i.ytimg.com/vi/${p.youtube_id}/mqdefault.jpg') center/cover;display:grid;place-items:center"><svg width="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#fff"/><path d="M10 8l6 4-6 4z" fill="#3f7d5c"/></svg></span><span><b>${esc(p.titulo)}</b><small>${esc(p.tipo)} · ${p.duracao} min</small></span><span>${pxOpen === p.id ? '●' : '›'}</span></button>`).join('')
    : `<p class="note" style="margin:0">Ainda não tem prática de ${min} min${pxTipo !== 'Todos' ? ' de ' + pxTipo.toLowerCase() : ''}. Experimente outro tempo.</p>`;
}
function abrirPratica(id) {
  const p = D.praticas.find(x => x.id === id); if (!p) return;
  pxOpen = id;
  $('#px-player').innerHTML = `<div class="card" style="padding:12px">${ytEmbed(p.youtube_id, true)}<div style="padding:12px 6px 4px"><div class="mono" style="color:var(--sage)">${esc(p.tipo)} · ${p.duracao} min</div><h3 style="font-size:22px;margin-top:4px">${esc(p.titulo)}</h3>${p.porque ? `<p style="margin:8px 0 0;font-size:14px;color:#5d4a51"><b style="font-weight:600">Por que escolhi:</b> ${esc(p.porque)}</p>` : ''}<div style="text-align:right;margin-top:8px"><button class="oval" id="px-x">fechar vídeo</button></div></div></div>`;
  $('#px-x').onclick = () => { pxOpen = null; $('#px-player').innerHTML = ''; renderPraticas(); };
  renderPraticas();
  $('#px-player').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-px]'); if (b) { abrirPratica(b.dataset.px); return; }
  const t = e.target.closest('#px-tipos button'); if (t) { pxTipo = t.textContent; renderPraticas(); return; }
  if (e.target.closest('#mtime button')) setTimeout(renderPraticas, 0);
});

// ---------- ouvir ----------
let plMom = 'Tudo', plSel = null;
function renderPlaylists() {
  const all = pubs('playlists');
  const moms = [...new Set(all.map(p => p.momento).filter(Boolean))];
  if (!moms.includes(plMom)) plMom = 'Tudo';
  $('#pl-cats').innerHTML = moms.length > 1 ? ['Tudo', ...moms].map(m => `<button class="chip${m === plMom ? ' on' : ''}">${esc(m)}</button>`).join('') : '';
  const l = all.filter(p => plMom === 'Tudo' || p.momento === plMom);
  if (!l.find(p => p.id === plSel)) plSel = l[0]?.id || null;
  const s = l.find(p => p.id === plSel);
  $('#pl-player').innerHTML = s ? `<div class="mono">${esc(s.momento || 'playlist')}</div><h2 style="font-size:26px;margin:4px 0 12px">${esc(s.nome)}</h2>${spEmbed(s.spotify_tipo, s.spotify_id)}<a class="btn" href="https://open.spotify.com/${s.spotify_tipo}/${s.spotify_id}" target="_blank" rel="noopener" style="margin-top:12px;width:100%">Abrir no Spotify</a>`
    : '<p class="note" style="margin:0">As playlists estão chegando.</p>';
  $('#plist').innerHTML = l.length ? l.map(p => `<button class="item" data-pl="${p.id}" style="opacity:${p.id === plSel ? 1 : .8}"><span class="th" style="background:linear-gradient(140deg,#f2bcd2,#c2287f);display:grid;place-items:center"><svg width="22" viewBox="0 0 24 24" fill="#fff"><path d="M8 5l11 7-11 7z"/></svg></span><span><b>${esc(p.nome)}</b><small>${esc(p.momento || 'Spotify')}</small></span><span class="mono">${p.id === plSel ? 'tocando' : 'ouvir'}</span></button>`).join('')
    : '<p class="note" style="margin:0">Nada por aqui ainda.</p>';
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-pl]'); if (b) { plSel = b.dataset.pl; renderPlaylists(); $('#pl-player').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  const c = e.target.closest('#pl-cats button'); if (c) { plMom = c.textContent; plSel = null; renderPlaylists(); }
});

// ---------- desenhos ----------
function renderDesenhos() {
  if (!window.fluxoArte) return;
  window.fluxoArte.set(pubs('desenhos').map(d => { const c = cleanSvg(d.svg, false); return c ? { t: d.titulo, c: d.categoria, svg: c.svg } : null; }).filter(Boolean));
}

// ================= PAINEL =================
let tab = 'blog', form = null;
$('#pn-tabs')?.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; tab = b.dataset.t; form = null; $$('#pn-tabs button').forEach(x => x.classList.toggle('on', x === b)); drawTab(); });
function drawTab() {
  const f = F(); if (!f || !f.admin) return;
  $('#pn-tabs').hidden = false;
  const blog = tab === 'blog';
  $('#pn-body').hidden = !blog; $('#pn-x').hidden = blog;
  if (blog) return f.drawPanel();
  ({ livros: pnLivros, praticas: pnPraticas, playlists: pnPlaylists, desenhos: pnDesenhos, recados: pnRecados })[tab]();
}
const X = () => $('#pn-x');
const msg = t => { const m = $('#pf-msg'); if (m) m.textContent = t; };
async function salvar(tabela, row, id) {
  const sb = F().sb;
  const r = id ? await sb.from(tabela).update(row).eq('id', id) : await sb.from(tabela).insert(row);
  if (r.error) { msg('não salvou: ' + r.error.message); return false; }
  form = null; await loadAll(); return true;
}
async function apagar(tabela, id, nome) {
  if (!confirm(`Apagar ${nome}? Não dá para desfazer.`)) return;
  const r = await F().sb.from(tabela).delete().eq('id', id);
  if (r.error) return alert('Não deu para apagar: ' + r.error.message);
  form = null; await loadAll();
}
const lista = (items, label, sub, thumb) => `<div class="card" style="margin-top:14px">${items.map(x => `<div class="item">${thumb(x)}<span><b>${esc(label(x))}</b><small>${sub(x)}</small></span><span class="row" style="gap:10px"><button class="mono" data-pe="${x.id}">editar</button><button class="mono" data-pd="${x.id}" style="color:#b3261e">apagar</button></span></div>`).join('') || '<p class="note" style="margin:0">Nada cadastrado ainda.</p>'}</div>`;
const topo = (n, novo) => `<div class="row" style="justify-content:space-between"><span class="mono">${n}</span><button class="btn m" id="pf-new">${novo}</button></div>`;
function ligarLista(tabela, nome, abrir) {
  $('#pf-new').onclick = () => { form = {}; abrir(); };
  $$('#pn-x [data-pe]').forEach(b => b.onclick = () => { form = { ...D[tabela].find(x => x.id === b.dataset.pe) }; abrir(); });
  $$('#pn-x [data-pd]').forEach(b => b.onclick = () => apagar(tabela, b.dataset.pd, nome));
}
const rodape = (pub) => `<label class="chk"><input type="checkbox" id="pf-pub" ${pub !== false ? 'checked' : ''}> Mostrar no app</label>
  <div class="row" style="margin-top:16px"><button class="btn m" id="pf-save">Salvar</button><button class="oval" id="pf-back">voltar</button></div><p class="mono" id="pf-msg" style="margin-top:10px"></p>`;
const voltar = () => { $('#pf-back').onclick = () => { form = null; drawTab(); }; };

// ----- livros -----
function pnLivros() {
  if (form) return formLivro();
  X().innerHTML = topo(`${D.livros.length} livros`, '+ Novo livro') + lista(D.livros, b => b.titulo, b => `${esc(b.autor || '')}${b.livro_do_mes ? ' · <b style="color:var(--mag);display:inline">livro do mês</b>' : ''}${b.publicado === false ? ' · escondido' : ''}`, b => capa(b, 'th', 'height:64px;width:46px;border-radius:4px 8px 8px 4px'));
  ligarLista('livros', 'esse livro', formLivro);
}
function formLivro() {
  const b = form;
  const cats = [...new Set([...CATS_LIV, ...D.livros.map(x => x.categoria).filter(Boolean)])];
  X().innerHTML = `<div class="card">
  <div class="mono">buscar no google books</div>
  <div class="row" style="margin-top:8px;gap:8px"><input class="inp" id="gb-q" placeholder="Título, autora ou ISBN" style="flex:1"><button class="btn s" id="gb-go">Buscar</button></div>
  <div id="gb-res"></div>
  <div style="display:flex;gap:16px;margin-top:16px;align-items:flex-start"><div id="pf-capa-v">${capa(b)}</div><div style="flex:1;min-width:0">
  <label class="fld"><span>Título</span><input class="inp" id="pf-titulo" maxlength="300" value="${esc(b.titulo)}"></label>
  <label class="fld"><span>Autora ou autor</span><input class="inp" id="pf-autor" maxlength="300" value="${esc(b.autor)}"></label></div></div>
  <div class="g2"><label class="fld"><span>Número de páginas</span><input class="inp" id="pf-pag" type="number" min="1" value="${b.paginas || ''}"></label>
  <label class="fld"><span>Categoria</span><input class="inp" id="pf-cat" list="pf-cats" maxlength="60" value="${esc(b.categoria)}" placeholder="escreva ou escolha"><datalist id="pf-cats">${cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist></label></div>
  <label class="fld"><span>Link da capa (preenche sozinho na busca)</span><input class="inp" id="pf-capa" value="${esc(b.capa_url)}" placeholder="https://..."></label>
  <label class="chk"><input type="checkbox" id="pf-mes" ${b.livro_do_mes ? 'checked' : ''}> Livro do mês (aparece no topo e no início)</label>
  <label class="fld"><span>Sinopse curta (até 3 linhas)</span><textarea class="inp" id="pf-sin" maxlength="300" style="min-height:70px">${esc(b.sinopse)}</textarea></label>
  <div class="fld"><span style="display:block;font:500 10px 'DM Mono',monospace;letter-spacing:.13em;text-transform:uppercase;color:var(--mut)">Meu resumo prático</span>
  <div class="ed-bar" id="pf-bar" style="margin-top:4px"><button data-c="bold"><b>B</b></button><button data-c="italic"><i>I</i></button><button data-c="h3">T</button><button data-c="insertUnorderedList">• tópicos</button><button data-c="insertOrderedList">1. lista</button></div>
  <div id="pf-res" class="corpo ed-c" contenteditable="true" style="min-height:180px" data-ph="Os aprendizados principais, em tópicos...">${b.resumo ? F().clean(b.resumo) : ''}</div></div>
  <label class="fld"><span>Pergunta para o diário</span><input class="inp" id="pf-perg" maxlength="300" value="${esc(b.pergunta_diario)}" placeholder="Ex.: Em que momento da semana você foi dura demais com você?"></label>
  <label class="fld"><span>Link de compra ou afiliado</span><input class="inp" id="pf-buy" value="${esc(b.link_compra)}" placeholder="https://..."></label>
  <label class="fld"><span>Link da conversa na comunidade</span><input class="inp" id="pf-com" value="${esc(b.link_comunidade || '#comunidade')}" placeholder="#comunidade ou https://..."></label>
  ${rodape(b.publicado)}</div>`;
  voltar();
  $('#pf-bar').addEventListener('mousedown', e => e.preventDefault());
  $('#pf-bar').addEventListener('click', e => { const t = e.target.closest('button'); if (!t) return; $('#pf-res').focus(); const c = t.dataset.c; if (c === 'h3') document.execCommand('formatBlock', false, document.queryCommandValue('formatBlock') === 'h3' ? 'p' : 'h3'); else document.execCommand(c); });
  $('#pf-capa').oninput = () => { const u = $('#pf-capa').value.trim(); $('#pf-capa-v').innerHTML = capa({ capa_url: httpsOk(u) ? u : null, titulo: '' }); };
  const buscar = async () => {
    const q = $('#gb-q').value.trim(); if (!q) return;
    const isbn = q.replace(/[-\s]/g, '');
    $('#gb-res').innerHTML = '<p class="note">Buscando...</p>';
    const isI = /^(\d{9}[\dXx]|\d{13})$/.test(isbn);
    let items = [];
    try {
      const u = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(isI ? 'isbn:' + isbn : q)}&maxResults=12&printType=books&country=BR${GB_KEY ? '&key=' + GB_KEY : ''}`;
      const r = await fetch(u); const j = await r.json();
      if (r.ok) items = (j.items || []).map(it => { const v = it.volumeInfo || {}; const th = (v.imageLinks?.thumbnail || v.imageLinks?.smallThumbnail || '').replace(/^http:/, 'https:'); const id = (v.industryIdentifiers || []).find(x => x.type === 'ISBN_13') || (v.industryIdentifiers || [])[0];
        return { titulo: v.title + (v.subtitle ? ': ' + v.subtitle : ''), autor: (v.authors || []).join(', '), ano: (v.publishedDate || '').slice(0, 4), paginas: v.pageCount || null, thumb: th, capa: th ? th.replace(/&edge=curl/g, '') + '&fife=w600-h900' : '', sinopse: (v.description || '').replace(/<[^>]+>/g, ''), isbn: id ? id.identifier : null, gid: it.id }; });
    } catch (e) {}
    if (!items.length) {
      try {
        const r = await fetch(`https://openlibrary.org/search.json?${isI ? 'isbn=' + isbn : 'q=' + encodeURIComponent(q)}&limit=12&fields=key,title,subtitle,author_name,cover_i,number_of_pages_median,isbn,first_publish_year`);
        const j = await r.json();
        items = (j.docs || []).map(d => ({ titulo: d.title + (d.subtitle ? ': ' + d.subtitle : ''), autor: (d.author_name || []).join(', '), ano: d.first_publish_year ? String(d.first_publish_year) : '', paginas: d.number_of_pages_median || null, thumb: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : '', capa: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg` : '', sinopse: '', isbn: (d.isbn || []).find(x => x.length === 13) || (d.isbn || [])[0] || null, gid: null }));
      } catch (e) {}
    }
    window._gb = items;
    $('#gb-res').innerHTML = items.length ? `<div style="max-height:360px;overflow:auto;margin-top:8px">${items.map((v, i) => `<button class="gb" data-gb="${i}">${v.thumb ? `<img src="${esc(v.thumb)}" alt="" referrerpolicy="no-referrer">` : '<i></i>'}<span><b style="font-weight:600">${esc(v.titulo)}</b><small style="display:block;color:var(--mut)">${esc(v.autor)}${v.ano ? ' · ' + esc(v.ano) : ''}${v.paginas ? ' · ' + v.paginas + ' pág.' : ''}</small></span></button>`).join('')}</div>`
      : '<p class="note">Não achei nada. Tenta pelo ISBN (fica na contracapa ou na página do livro na loja) ou preenche à mão.</p>';
  };
  $('#gb-go').onclick = buscar;
  $('#gb-q').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); buscar(); } };
  $('#gb-res').onclick = e => {
    const t = e.target.closest('[data-gb]'); if (!t) return;
    const v = window._gb[+t.dataset.gb];
    $('#pf-titulo').value = v.titulo; $('#pf-autor').value = v.autor;
    if (v.paginas) $('#pf-pag').value = v.paginas;
    if (v.capa) { $('#pf-capa').value = v.capa; $('#pf-capa').oninput(); }
    if (!$('#pf-sin').value && v.sinopse) $('#pf-sin').value = v.sinopse.slice(0, 280).replace(/\s+\S*$/, '') + '...';
    form.isbn = v.isbn; form.google_id = v.gid;
    $('#gb-res').innerHTML = '<p class="note">Preenchido! Confere a sinopse: ela vem da editora, então vale reescrever do seu jeito.</p>';
  };
  $('#pf-save').onclick = async () => {
    const v = id => $(id).value.trim();
    if (!v('#pf-titulo')) return msg('Falta o título.');
    for (const [id, n] of [['#pf-capa', 'da capa'], ['#pf-buy', 'de compra']]) if (v(id) && !httpsOk(v(id))) return msg(`O link ${n} precisa começar com https://`);
    if (v('#pf-com') && !/^(https:\/\/|#)/.test(v('#pf-com'))) return msg('O link da comunidade precisa começar com https:// ou #');
    const mes = $('#pf-mes').checked;
    msg('salvando...');
    if (mes) await F().sb.from('livros').update({ livro_do_mes: false }).eq('livro_do_mes', true).neq('id', form.id || '00000000-0000-0000-0000-000000000000');
    salvar('livros', { titulo: v('#pf-titulo'), autor: v('#pf-autor') || null, paginas: +v('#pf-pag') || null, categoria: v('#pf-cat') || null, capa_url: v('#pf-capa') || null, livro_do_mes: mes, sinopse: v('#pf-sin') || null, resumo: F().clean($('#pf-res').innerHTML).trim() || null, pergunta_diario: v('#pf-perg') || null, link_compra: v('#pf-buy') || null, link_comunidade: v('#pf-com') || null, isbn: form.isbn || null, google_id: form.google_id || null, publicado: $('#pf-pub').checked }, form.id);
  };
}

// ----- práticas -----
function pnPraticas() {
  if (form) return formPratica();
  X().innerHTML = topo(`${D.praticas.length} práticas`, '+ Nova prática') + lista(D.praticas, p => p.titulo, p => `${esc(p.tipo)} · ${p.duracao} min${p.publicado === false ? ' · escondida' : ''}`, p => `<span class="th" style="background:url('https://i.ytimg.com/vi/${p.youtube_id}/mqdefault.jpg') center/cover"></span>`);
  ligarLista('praticas', 'essa prática', formPratica);
}
function formPratica() {
  const p = form;
  X().innerHTML = `<div class="card">
  <label class="fld"><span>Link do YouTube</span><input class="inp" id="pf-yt" value="${p.youtube_id ? 'https://youtu.be/' + p.youtube_id : ''}" placeholder="Cole aqui o link do vídeo"></label>
  <div id="pf-ytv" style="margin-top:12px">${p.youtube_id ? ytEmbed(p.youtube_id) : ''}</div>
  <label class="fld"><span>Título</span><input class="inp" id="pf-titulo" maxlength="200" value="${esc(p.titulo)}"></label>
  <div class="g2"><label class="fld"><span>Duração</span><select class="inp" id="pf-dur">${[5, 10, 15].map(m => `<option value="${m}" ${p.duracao === m ? 'selected' : ''}>${m} min</option>`).join('')}</select></label>
  <label class="fld"><span>Tipo</span><select class="inp" id="pf-tipo">${TIPOS.map(t => `<option ${p.tipo === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
  <label class="fld"><span>Por que escolhi essa prática (2 linhas)</span><textarea class="inp" id="pf-pq" maxlength="200" style="min-height:64px">${esc(p.porque)}</textarea></label>
  ${rodape(p.publicado)}</div>`;
  voltar();
  $('#pf-yt').oninput = async () => {
    const id = ytId($('#pf-yt').value);
    $('#pf-ytv').innerHTML = id ? ytEmbed(id) : ($('#pf-yt').value ? '<p class="note">Esse link não parece ser de um vídeo do YouTube.</p>' : '');
    if (id && !$('#pf-titulo').value) { try { const r = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent('https://www.youtube.com/watch?v=' + id)}&format=json`); if (r.ok) { const j = await r.json(); if (!$('#pf-titulo').value) $('#pf-titulo').value = j.title || ''; } } catch (e) {} }
  };
  $('#pf-save').onclick = () => {
    const id = ytId($('#pf-yt').value); if (!id) return msg('Cole um link de vídeo do YouTube.');
    const t = $('#pf-titulo').value.trim(); if (!t) return msg('Falta o título.');
    salvar('praticas', { titulo: t, youtube_id: id, duracao: +$('#pf-dur').value, tipo: $('#pf-tipo').value, porque: $('#pf-pq').value.trim() || null, publicado: $('#pf-pub').checked }, form.id);
  };
}

// ----- playlists -----
function pnPlaylists() {
  if (form) return formPlaylist();
  X().innerHTML = topo(`${D.playlists.length} playlists`, '+ Nova playlist') + lista(D.playlists, p => p.nome, p => `${esc(p.momento || 'sem momento')}${p.publicado === false ? ' · escondida' : ''}`, () => `<span class="th" style="background:linear-gradient(140deg,#f2bcd2,#c2287f)"></span>`);
  ligarLista('playlists', 'essa playlist', formPlaylist);
}
function formPlaylist() {
  const p = form;
  const moms = [...new Set([...MOMENTOS, ...D.playlists.map(x => x.momento).filter(Boolean)])];
  X().innerHTML = `<div class="card">
  <label class="fld"><span>Link do Spotify</span><input class="inp" id="pf-sp" value="${p.spotify_id ? `https://open.spotify.com/${p.spotify_tipo}/${p.spotify_id}` : ''}" placeholder="No Spotify: Compartilhar > Copiar link"></label>
  <div id="pf-spv" style="margin-top:12px">${p.spotify_id ? spEmbed(p.spotify_tipo, p.spotify_id) : ''}</div>
  <label class="fld"><span>Nome da playlist</span><input class="inp" id="pf-nome" maxlength="120" value="${esc(p.nome)}"></label>
  <label class="fld"><span>Momento</span><input class="inp" id="pf-mom" list="pf-moms" maxlength="60" value="${esc(p.momento)}" placeholder="escreva ou escolha"><datalist id="pf-moms">${moms.map(m => `<option value="${esc(m)}">`).join('')}</datalist></label>
  ${rodape(p.publicado)}</div>`;
  voltar();
  $('#pf-sp').oninput = async () => {
    const s = spId($('#pf-sp').value);
    $('#pf-spv').innerHTML = s ? spEmbed(s.tipo, s.id) : ($('#pf-sp').value ? '<p class="note">Esse link não parece ser do Spotify.</p>' : '');
    if (s && !$('#pf-nome').value) { try { const r = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(`https://open.spotify.com/${s.tipo}/${s.id}`)}`); if (r.ok) { const j = await r.json(); if (!$('#pf-nome').value) $('#pf-nome').value = j.title || ''; } } catch (e) {} }
  };
  $('#pf-save').onclick = () => {
    const s = spId($('#pf-sp').value); if (!s) return msg('Cole um link do Spotify.');
    const n = $('#pf-nome').value.trim(); if (!n) return msg('Falta o nome.');
    salvar('playlists', { nome: n, momento: $('#pf-mom').value.trim() || null, spotify_tipo: s.tipo, spotify_id: s.id, publicado: $('#pf-pub').checked }, form.id);
  };
}

// ----- desenhos -----
function pnDesenhos() {
  if (form) return formDesenho();
  X().innerHTML = topo(`${D.desenhos.length} desenhos enviados`, '+ Novo desenho') + lista(D.desenhos, d => d.titulo, d => `${esc(d.categoria)}${d.publicado === false ? ' · escondido' : ''}`, d => { const c = cleanSvg(d.svg, false); return `<span class="th" style="background:#fff;padding:4px;border:1px solid var(--line)">${c ? c.svg : ''}</span>`; })
    + '<p class="note">Os 5 desenhos que já vêm no app continuam lá. Os que você subir aparecem primeiro na categoria escolhida.</p>';
  ligarLista('desenhos', 'esse desenho', formDesenho);
}
function formDesenho() {
  const d = form;
  X().innerHTML = `<div class="card">
  <label class="fld"><span>Nome do desenho</span><input class="inp" id="pf-titulo" maxlength="80" value="${esc(d.titulo)}"></label>
  <label class="fld"><span>Categoria</span><select class="inp" id="pf-cat">${CATS_DES.map(c => `<option ${d.categoria === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
  <div class="row" style="margin-top:14px"><label class="btn s" style="cursor:pointer">Escolher arquivo SVG<input type="file" id="pf-file" accept=".svg,image/svg+xml" hidden></label><span class="mono" id="pf-areas"></span></div>
  <p class="note">Use SVG com contornos fechados (cada área que vai ser pintada precisa ser uma forma fechada). Toque nas áreas abaixo para testar antes de salvar.</p>
  <div class="svgp" id="pf-prev">${d.svg ? (cleanSvg(d.svg, false)?.svg || '') : ''}</div>
  ${rodape(d.publicado)}</div>`;
  voltar();
  $('#pf-prev').onclick = e => { const t = e.target.closest('[data-f]'); if (t) t.setAttribute('fill', t.getAttribute('fill') === '#f2bcd2' ? '#fff' : '#f2bcd2'); };
  $('#pf-file').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    if (f.size > 400 * 1024) return $('#pf-areas').textContent = 'arquivo maior que 400 KB';
    const c = cleanSvg(await f.text(), true);
    if (!c) return $('#pf-areas').textContent = 'não consegui ler esse SVG';
    form.svg = c.svg; $('#pf-prev').innerHTML = c.svg;
    $('#pf-areas').textContent = c.areas ? `${c.areas} áreas para pintar` : 'nenhuma área fechada encontrada';
    if (!$('#pf-titulo').value) $('#pf-titulo').value = f.name.replace(/\.svg$/i, '').replace(/[-_]+/g, ' ');
  };
  $('#pf-save').onclick = () => {
    const t = $('#pf-titulo').value.trim(); if (!t) return msg('Falta o nome.');
    if (!form.svg) return msg('Falta escolher o arquivo SVG.');
    const svg = form.svg.replace(/ fill="#f2bcd2"/g, ' fill="#fff"');
    salvar('desenhos', { titulo: t, categoria: $('#pf-cat').value, svg, publicado: $('#pf-pub').checked }, form.id);
  };
}

// ----- recados -----
function pnRecados() {
  const ativos = D.recados.filter(x => x.ativo);
  const dia = Math.floor((new Date() - new Date(new Date().getFullYear(), 0, 0)) / 864e5);
  const hoje = ativos.length ? ativos[dia % ativos.length].id : null;
  X().innerHTML = `<div class="card">
  <label class="fld" style="margin-top:0"><span>Novos recados (um por linha)</span><textarea class="inp" id="pf-rec" style="min-height:130px" placeholder="Cada linha vira um recado. Pode colar vários de uma vez."></textarea></label>
  <div class="row" style="margin-top:12px"><button class="btn m" id="pf-add">Adicionar</button><span class="mono" id="pf-msg"></span></div></div>
  <div class="card" style="margin-top:14px"><div class="mono" style="margin-bottom:6px">${ativos.length} ativos · aparece um por dia, em ordem</div>
  ${D.recados.map(r => `<div class="item" style="grid-template-columns:minmax(0,1fr) auto"><span><b style="font-weight:400;${r.ativo ? '' : 'opacity:.5'}">${esc(r.texto)}</b><small>${r.id === hoje ? '<b style="color:var(--mag);display:inline">hoje no app</b>' : r.ativo ? '' : 'pausado'}</small></span><span class="row" style="gap:10px"><button class="mono" data-rt="${r.id}">${r.ativo ? 'pausar' : 'ativar'}</button><button class="mono" data-rd="${r.id}" style="color:#b3261e">apagar</button></span></div>`).join('') || '<p class="note" style="margin:0">Nenhum recado ainda.</p>'}</div>`;
  $('#pf-add').onclick = async () => {
    const l = $('#pf-rec').value.split('\n').map(x => x.trim()).filter(Boolean);
    if (!l.length) return msg('Escreve pelo menos um recado.');
    if (l.some(x => x.length > 300)) return msg('Cada recado pode ter até 300 caracteres.');
    msg('salvando...');
    const base = Date.now();
    const r = await F().sb.from('recados').insert(l.map((t, i) => ({ texto: t, criado_em: new Date(base + i * 1000).toISOString() })));
    if (r.error) return msg('não salvou: ' + r.error.message);
    await loadAll();
  };
  $$('#pn-x [data-rt]').forEach(b => b.onclick = async () => { const r = D.recados.find(x => x.id === b.dataset.rt); await F().sb.from('recados').update({ ativo: !r.ativo }).eq('id', r.id); loadAll(); });
  $$('#pn-x [data-rd]').forEach(b => b.onclick = () => apagar('recados', b.dataset.rd, 'esse recado'));
}

if (F() && F().user) loadAll();
})();
