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
const MOMENTOS_LIV = ['me cobrando demais', 'não consigo desligar', 'quero voltar a criar', 'algo leve pra dormir'];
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
const FB = 'display:block;flex:none;background:linear-gradient(160deg,#a8c3b5,#5f8673);';
const capa = (b, cls = 'bk', st = '') => b.capa_url ? `<img class="${cls}" style="display:block;flex:none;object-fit:cover;${st}" src="${esc(b.capa_url)}" alt="Capa de ${esc(b.titulo)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.outerHTML='<span class=&quot;${cls}&quot; style=&quot;${FB}${st}&quot;></span>'">` : `<span class="${cls}" style="${FB}${st}"></span>`;
const doMes = () => pubs('livros').find(b => b.livro_do_mes) || null;
const ideias = b => Array.isArray(b.ideias) ? b.ideias.filter(i => i && (i.titulo || i.resumo)) : [];
const minRes = b => Math.max(1, Math.round(ideias(b).map(i => `${i.titulo} ${i.resumo} ${i.guardar}`).join(' ').split(/\s+/).length / 200));
const APL = {}; // livro_id -> Set(idx)
const LEIT = {}; // livro_id -> total
const aplicadas = id => APL[id] || (APL[id] = new Set());
async function loadLeitura() {
  const f = F(); if (!f || !f.user) return;
  const [a, c] = await Promise.all([f.sb.from('livro_aplicadas').select('livro_id,idx'), f.sb.rpc('leitoras_por_livro')]);
  Object.keys(APL).forEach(k => delete APL[k]);
  (a.data || []).forEach(r => aplicadas(r.livro_id).add(r.idx));
  (c.data || []).forEach(r => { LEIT[r.livro_id] = +r.total; });
  renderLivros();
}
document.addEventListener('fluxo:auth', loadLeitura);
const marcarLeitora = id => { const f = F(); if (f && f.user) f.sb.from('livro_leitoras').insert({ livro_id: id }).then(() => {}); };
const segs = (b, on = '#7fbf97', off = '#4a3940') => { const n = ideias(b).length, s = aplicadas(b.id); return `<div class="row" style="gap:5px;margin-top:9px">${Array.from({ length: n }, (_, i) => `<i style="flex:1;height:6px;border-radius:6px;background:${s.has(i) ? on : off}"></i>`).join('')}</div>`; };
const lendo = b => (LEIT[b.id] || 0) >= 3 ? `<div style="font-size:12px;margin-top:8px;opacity:.85">${LEIT[b.id]} lendo junto</div>` : '';

let lvMom = null, lvFicha = null;
function renderLivros() {
  const all = pubs('livros'), m = doMes();
  // início do app
  const hb = $('#hb-livro'), hl = m || all[0];
  if (hb) hb.innerHTML = hl ? `${capa(hl, 'bk', 'width:58px;height:84px')}<span style="flex:1"><span class="mono" style="font-size:9.5px">${m ? 'livro do mês' : 'na biblioteca'}</span><b style="display:block;font-weight:600;margin-top:4px">${esc(hl.titulo)}</b><small style="display:block;font-size:12.5px;color:var(--mut)">${esc(hl.autor || '')}</small>${ideias(hl).length ? `<span class="mono" style="display:block;margin-top:6px;font-size:9.5px">resumo em ${minRes(hl)} min</span>` : ''}</span>`
    : `<span class="bk" style="width:58px;height:84px"></span><span style="flex:1"><span class="mono" style="font-size:9.5px">livro do mês</span><b style="display:block;font-weight:600;margin-top:4px">Está chegando</b></span>`;
  const v = $('#v-ler'); if (!v) return;
  if (lvFicha) return fichaView(lvFicha);
  const moms = [...new Set(all.flatMap(b => b.momentos || []))];
  const chips = moms.length ? `<div style="font-weight:600;font-size:14px;margin-top:18px">Como você está hoje?</div><div class="row" style="gap:6px;flex-wrap:wrap;margin-top:9px">${moms.map(x => `<button class="chip${x === lvMom ? ' on' : ''}" data-mom="${esc(x)}">${esc(x)}</button>`).join('')}</div>` : '';
  if (lvMom) {
    const l = all.filter(b => (b.momentos || []).includes(lvMom));
    v.innerHTML = `<div class="row" style="gap:10px"><button class="oval" data-mom="">voltar</button><span class="mono">nossa biblioteca</span></div>
    <h1 class="h1" style="margin-top:12px;font-size:34px">Pra quando você está <em>${esc(lvMom)}</em></h1>${chips}
    <div class="dk2" style="margin-top:6px">${l.map(b => `<div>${fichaCard(b)}</div>`).join('')}</div>`;
    return;
  }
  const est = all.filter(b => b !== m);
  v.innerHTML = `<div class="mono">nossa biblioteca</div><h1 class="h1">Livros</h1>${chips}
  ${m ? `<div class="card" style="margin-top:18px;background:var(--ink);color:#fff;padding:18px;max-width:560px">
    <div class="row" style="gap:14px;align-items:flex-start">${capa(m)}<div style="flex:1;min-width:0"><div class="mono" style="color:#f2a3c6">livro do mês</div><div style="font:400 26px/1.05 Fraunces;margin-top:5px">${esc(m.titulo)}</div><div style="font-size:12.5px;color:#cbbcc1;margin-top:3px">${esc(m.autor || '')}</div>${lendo(m)}</div></div>
    ${m.pra_quem ? `<p style="font-size:14px;line-height:1.45;color:#e7dce0;margin:14px 0 0">${esc(m.pra_quem)}</p>` : ''}
    ${ideias(m).length ? `<div style="background:#3a2a30;border-radius:18px;padding:12px 14px;margin-top:14px"><div class="row sp"><span class="mono" style="color:#f2a3c6">seu resumo</span><span class="mono" style="color:#cbbcc1">${aplicadas(m.id).size} de ${ideias(m).length} aplicadas</span></div>${segs(m)}</div>` : ''}
    ${botoesLeitura(m, true)}
  </div>` : ''}
  ${est.length || !m ? `<div class="sec"><h2>Na <em>estante</em></h2></div>` : ''}
  ${est.length ? `<div class="row" style="gap:14px;overflow-x:auto;padding-bottom:6px;align-items:flex-start">${est.map(b => `<button data-ficha="${b.id}" style="text-align:left;flex:none;width:92px">${capa(b, 'bk', 'width:92px;height:134px')}<div style="font-size:12px;font-weight:600;margin-top:7px;line-height:1.25">${esc(b.titulo)}</div><div style="font-size:11px;color:${b.link_leitura ? 'var(--sage)' : 'var(--mut)'};margin-top:2px">${b.link_leitura ? 'ler inteiro' : ideias(b).length ? ideias(b).length + ' cartões' : esc(b.autor || '')}</div></button>`).join('')}</div>`
    : !m ? '<div class="card"><p class="note" style="margin:0">Os primeiros livros estão chegando.</p></div>' : ''}`;
}
function botoesLeitura(b, escuro) {
  const n = ideias(b).length;
  const bs = [n ? `<button class="btn m" data-cartoes="${b.id}" style="flex:1;font-size:13px">Resumo em cartões</button>` : '',
    b.amostra && (b.isbn || b.google_id) ? `<button class="btn ${escuro ? '' : 's'}" data-amostra="${b.id}" style="flex:1;font-size:13px;${escuro ? 'background:#fff;color:var(--ink)' : ''}">Primeiras páginas</button>` : '',
    b.link_leitura ? `<a class="btn ${escuro ? '' : 's'}" href="${esc(b.link_leitura)}" target="_blank" rel="noopener" style="flex:1;font-size:13px;${escuro ? 'background:#fff;color:var(--ink)' : ''}">Ler o livro inteiro</a>` : ''].filter(Boolean);
  if (!bs.length) return '';
  return `<div class="row" style="gap:8px;margin-top:14px">${bs.join('')}</div>${escuro ? '<div style="text-align:center;font-size:11px;color:#cbbcc1;margin-top:8px">sem precisar comprar o livro</div>' : ''}`;
}
function fichaCard(b) {
  return `<div class="card" style="margin-top:14px">
  <div class="row" style="gap:14px;align-items:flex-start">${capa(b)}<div style="flex:1;min-width:0">${b.livro_do_mes ? '<div class="mono" style="color:var(--mag)">livro do mês</div>' : ''}<div style="font:400 22px/1.1 Fraunces;margin-top:4px">${esc(b.titulo)}</div><div style="font-size:12.5px;color:var(--mut);margin-top:3px">${esc(b.autor || '')}</div>
  ${ideias(b).length ? `<span style="display:inline-block;font-size:11.5px;background:var(--sand);border-radius:99px;padding:4px 10px;margin-top:8px">resumo em ${minRes(b)} min</span>` : ''}${lendo(b)}</div></div>
  ${b.pra_quem ? `<div style="background:#e6f0ea;border-radius:16px;padding:10px 13px;margin-top:12px"><div class="mono" style="color:var(--sage)">pra quem é</div><p style="font-size:13.5px;line-height:1.45;margin:3px 0 0">${esc(b.pra_quem)}</p></div>` : ''}
  ${b.nao_agora ? `<div style="background:#fdf0e3;border-radius:16px;padding:10px 13px;margin-top:8px"><div class="mono" style="color:#a8603a">pra quem não é agora</div><p style="font-size:13.5px;line-height:1.45;margin:3px 0 0">${esc(b.nao_agora)}</p></div>` : ''}
  ${b.livro_do_mes || !ideias(b).length ? '' : `<div style="margin-top:10px">${segs(b, 'var(--sage)', '#efe6ea')}</div>`}
  ${botoesLeitura(b)}
  ${b.link_kindle && httpsOk(b.link_kindle) ? `<a href="${esc(b.link_kindle)}" target="_blank" rel="noopener sponsored" style="display:flex;align-items:center;gap:10px;background:#eef3fb;border-radius:14px;padding:10px 12px;margin-top:12px"><span style="font-weight:700;font-size:11px;background:#232f3e;color:#fff;border-radius:6px;padding:4px 6px">kindle</span><span style="flex:1;font-size:13px"><b style="font-weight:700">Está no Kindle Unlimited</b><small style="display:block;color:var(--mut);font-size:11.5px">ler sem custo extra se você assina</small></span><span style="color:#2a5bb0">↗</span></a>` : ''}
  ${b.link_compra && httpsOk(b.link_compra) ? `<div class="row sp" style="margin-top:12px"><span style="font-size:12.5px;color:var(--mut)">Caso queira comprar</span><a href="${esc(b.link_compra)}" target="_blank" rel="noopener sponsored" style="font-size:12.5px;color:var(--mag);font-weight:700;text-decoration:underline">ver na loja ↗</a></div><div style="font-size:10.5px;color:var(--mut);margin-top:4px">link de afiliada: posso ganhar uma comissão, sem custo pra você</div>` : ''}
  </div>`;
}
function fichaView(id) {
  const b = D.livros.find(x => x.id === id); if (!b) { lvFicha = null; return renderLivros(); }
  $('#v-ler').innerHTML = `<div class="row" style="gap:10px"><button class="oval" id="lv-back">voltar</button><span class="mono">nossa biblioteca</span></div><div style="max-width:560px">${fichaCard(b)}</div>`;
  $('#lv-back').onclick = () => { lvFicha = null; renderLivros(); scrollTo(0, 0); };
}

// cartões (tela cheia)
let cv = null;
function abrirCartoes(id, i = 0) {
  const b = D.livros.find(x => x.id === id); if (!b || !ideias(b).length) return;
  marcarLeitora(id);
  cv = { b, i };
  let o = $('#lv-ov');
  if (!o) { o = document.createElement('div'); o.id = 'lv-ov'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.style.cssText = 'position:fixed;inset:0;z-index:80;background:#f6dbe6;overflow:auto;padding:max(14px,env(safe-area-inset-top)) 18px 24px'; document.body.appendChild(o); }
  o.hidden = false; document.body.style.overflow = 'hidden';
  drawCartao();
}
function fecharOv() { const o = $('#lv-ov'); if (o) { o.hidden = true; o.innerHTML = ''; } document.body.style.overflow = ''; try { speechSynthesis.cancel(); } catch (e) {} cv = null; renderLivros(); }
function drawCartao() {
  const { b, i } = cv, l = ideias(b), it = l[i], s = aplicadas(b.id), ok = s.has(i);
  $('#lv-ov').innerHTML = `<div style="max-width:520px;margin:0 auto">
  <div class="row" style="gap:4px">${l.map((_, k) => `<i style="flex:1;height:3px;border-radius:3px;background:${k <= i ? 'var(--wine)' : 'rgba(125,31,82,.2)'}"></i>`).join('')}</div>
  <div class="row sp" style="margin-top:12px"><span class="mono" style="color:var(--wine)">${esc(b.titulo)} · ideia ${i + 1} de ${l.length}</span><span class="row" style="gap:16px;color:var(--wine)"><button id="cv-ouvir" aria-label="Ouvir este cartão" style="color:inherit"><svg width="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6"/></svg></button><button id="cv-x" aria-label="Fechar" style="font-size:24px;color:inherit;line-height:1">×</button></span></div>
  <div class="card" style="margin-top:16px;padding:24px 22px;border-radius:28px">
    <h2 style="font:400 30px/1.1 Fraunces;letter-spacing:-.6px">${esc(it.titulo || '')}</h2>
    ${it.resumo ? `<div class="mono" style="margin-top:18px">resumo</div>${String(it.resumo).split(/\n\s*\n/).map(p => `<p style="font-size:15.5px;line-height:1.6;margin:8px 0 0">${esc(p).replace(/\n/g, '<br>')}</p>`).join('')}` : ''}
    ${it.guardar ? `<div style="background:var(--blush);border-radius:18px;padding:14px 15px;margin-top:18px"><div class="mono" style="color:var(--wine)">pra guardar</div><p style="font:400 18px/1.3 Fraunces;margin:5px 0 0">${esc(it.guardar)}</p></div>` : ''}
  </div>
  <button id="cv-ok" class="card row" style="width:100%;gap:12px;margin-top:14px;padding:14px 16px;border-radius:20px;text-align:left;box-shadow:none;background:${ok ? '#e6f0ea' : '#fff'}">
    <span style="width:30px;height:30px;border-radius:50%;flex:none;display:grid;place-items:center;font-size:15px;${ok ? 'background:var(--sage);color:#fff' : 'border:2px solid var(--line);color:transparent'}">✓</span>
    <span style="flex:1"><b style="font-weight:700;font-size:14px;color:${ok ? 'var(--sage)' : 'var(--ink)'}">${ok ? 'Já apliquei' : 'Marcar como aplicada'}</b><small style="display:block;font-size:12px;color:var(--mut)">${s.size} de ${l.length} ideias aplicadas</small></span></button>
  <div class="row sp" style="margin-top:16px;padding:0 6px"><button class="mono" id="cv-prev" style="color:var(--wine);${i ? '' : 'opacity:.3'}">‹ anterior</button><button class="mono" id="cv-next" style="color:var(--wine)">${i < l.length - 1 ? 'próxima ›' : 'terminar ✓'}</button></div>
  </div>`;
  $('#cv-x').onclick = fecharOv;
  $('#cv-prev').onclick = () => { if (cv.i > 0) { cv.i--; drawCartao(); } };
  $('#cv-next').onclick = () => { if (cv.i < l.length - 1) { cv.i++; drawCartao(); $('#lv-ov').scrollTop = 0; } else fecharOv(); };
  $('#cv-ok').onclick = async () => {
    const f = F(), was = s.has(i);
    was ? s.delete(i) : s.add(i); drawCartao();
    const r = was ? await f.sb.from('livro_aplicadas').delete().eq('livro_id', b.id).eq('idx', i).eq('user_id', f.user.id) : await f.sb.from('livro_aplicadas').insert({ livro_id: b.id, idx: i });
    if (r.error) { was ? s.add(i) : s.delete(i); if (cv) drawCartao(); }
  };
  $('#cv-ouvir').onclick = () => {
    try {
      if (speechSynthesis.speaking) return speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance([it.titulo, it.resumo, it.guardar ? 'Pra guardar: ' + it.guardar : ''].filter(Boolean).join('. '));
      u.lang = 'pt-BR'; const vz = speechSynthesis.getVoices().find(x => /^pt[-_]BR/i.test(x.lang)); if (vz) u.voice = vz; u.rate = 1;
      speechSynthesis.speak(u);
    } catch (e) {}
  };
  let x0 = null; const ov = $('#lv-ov');
  ov.ontouchstart = e => { x0 = e.touches[0].clientX; };
  ov.ontouchend = e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 60) (dx < 0 ? $('#cv-next') : $('#cv-prev')).click(); };
}
addEventListener('keydown', e => { if (!cv) return; if (e.key === 'Escape') fecharOv(); if (e.key === 'ArrowRight') $('#cv-next')?.click(); if (e.key === 'ArrowLeft') $('#cv-prev')?.click(); });

// amostra oficial do Google Livros
let gbLoad = null;
const gbApi = () => gbLoad || (gbLoad = new Promise((ok, no) => {
  const s = document.createElement('script'); s.src = 'https://www.google.com/books/jsapi.js';
  s.onload = () => { try { google.books.load({ language: 'pt-BR' }); } catch (e) { return no(e); } let n = 0; const t = setInterval(() => { if (window.google?.books?.DefaultViewer) { clearInterval(t); ok(); } else if (++n > 60) { clearInterval(t); gbLoad = null; no(new Error('timeout')); } }, 200); };
  s.onerror = () => { gbLoad = null; no(new Error('load')); }; document.head.appendChild(s);
}));
async function abrirAmostra(id) {
  const b = D.livros.find(x => x.id === id); if (!b) return;
  marcarLeitora(id);
  let o = $('#lv-ov');
  if (!o) { o = document.createElement('div'); o.id = 'lv-ov'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); document.body.appendChild(o); }
  o.style.cssText = 'position:fixed;inset:0;z-index:80;background:#f3ede6;overflow:auto;padding:max(14px,env(safe-area-inset-top)) 14px 20px';
  o.hidden = false; document.body.style.overflow = 'hidden'; cv = null;
  o.innerHTML = `<div style="max-width:720px;margin:0 auto"><div class="row sp"><button class="oval" id="am-x">fechar</button><span class="mono">${esc(b.titulo)} · amostra grátis</span></div>
  <div id="am-v" style="height:calc(100vh - 210px);min-height:380px;margin-top:12px;background:#fff;border-radius:10px;overflow:hidden;display:grid;place-items:center"><p class="note">Abrindo as primeiras páginas...</p></div>
  <div style="font-size:11px;color:var(--mut);margin-top:6px">amostra oficial · Google Livros</div>
  ${ideias(b).length ? `<div class="card row" style="gap:12px;margin-top:12px;padding:14px 16px"><span style="flex:1"><b style="font-weight:600;font-size:14px">Gostou do começo?</b><small style="display:block;font-size:12px;color:var(--mut)">O resumo tem as ${ideias(b).length} ideias principais</small></span><button class="btn m" id="am-res" style="height:38px;font-size:12.5px">Ver resumo</button></div>` : ''}</div>`;
  $('#am-x').onclick = fecharOv;
  if ($('#am-res')) $('#am-res').onclick = () => { o.style.cssText = 'position:fixed;inset:0;z-index:80;background:#f6dbe6;overflow:auto;padding:max(14px,env(safe-area-inset-top)) 18px 24px'; abrirCartoes(b.id); };
  const falhou = () => { const v = $('#am-v'); if (v) { v.style.display = 'grid'; } if (v) v.innerHTML = `<p class="note" style="padding:20px;text-align:center">A editora não liberou a amostra deste livro agora.${ideias(b).length ? ' O resumo em cartões continua aqui pra você.' : ''}</p>`; };
  try {
    await gbApi();
    const box = $('#am-v'); if (!box) return;
    box.innerHTML = ''; box.style.display = 'block';
    let fim = false; const ok = () => { fim = true; }, nao = () => { fim = true; falhou(); };
    const v = new google.books.DefaultViewer(box);
    const ids = [b.google_id || null, b.isbn ? 'ISBN:' + b.isbn : null].filter(Boolean);
    v.load(ids.length === 1 ? ids[0] : ids, nao, ok);
    setTimeout(() => { if (!fim && $('#am-v') === box) nao(); }, 15000);
  } catch (e) { falhou(); }
}

document.addEventListener('click', e => {
  const t = e.target;
  const mo = t.closest('[data-mom]'); if (mo && mo.closest('#v-ler')) { lvMom = mo.dataset.mom && mo.dataset.mom !== lvMom ? mo.dataset.mom : null; lvFicha = null; renderLivros(); scrollTo(0, 0); return; }
  const fi = t.closest('#v-ler [data-ficha]'); if (fi) { lvFicha = fi.dataset.ficha; renderLivros(); scrollTo(0, 0); return; }
  const ca = t.closest('[data-cartoes]'); if (ca) { abrirCartoes(ca.dataset.cartoes); return; }
  const am = t.closest('[data-amostra]'); if (am) { abrirAmostra(am.dataset.amostra); return; }
});
addEventListener('hashchange', () => { if ($('#lv-ov') && !$('#lv-ov').hidden) fecharOv(); if (location.hash !== '#ler') { lvMom = null; lvFicha = null; } });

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
  X().innerHTML = topo(`${D.livros.length} livros`, '+ Novo livro') + lista(D.livros, b => b.titulo, b => `${esc(b.autor || '')}${ideias(b).length ? ' · ' + ideias(b).length + ' cartões' : ''}${b.livro_do_mes ? ' · <b style="color:var(--mag);display:inline">livro do mês</b>' : ''}${b.publicado === false ? ' · escondido' : ''}`, b => capa(b, 'th', 'height:64px;width:46px;border-radius:4px 8px 8px 4px'));
  ligarLista('livros', 'esse livro', formLivro);
}
function formLivro() {
  const b = form;
  if (!Array.isArray(b.ideias)) b.ideias = [];
  if (!b.ideias.length) b.ideias = [{ titulo: '', resumo: '', guardar: '' }];
  const sugest = [...new Set([...MOMENTOS_LIV, ...D.livros.flatMap(x => x.momentos || [])])];
  X().innerHTML = `<div class="card">
  <div class="mono">buscar no google books</div>
  <div class="row" style="margin-top:8px;gap:8px"><input class="inp" id="gb-q" placeholder="Título, autora ou ISBN" style="flex:1"><button class="btn s" id="gb-go">Buscar</button></div>
  <div id="gb-res"></div>
  <div style="display:flex;gap:16px;margin-top:16px;align-items:flex-start"><div id="pf-capa-v">${capa(b)}</div><div style="flex:1;min-width:0">
  <label class="fld"><span>Título</span><input class="inp" id="pf-titulo" maxlength="300" value="${esc(b.titulo)}"></label>
  <label class="fld"><span>Autora ou autor</span><input class="inp" id="pf-autor" maxlength="300" value="${esc(b.autor)}"></label></div></div>
  <div class="g2"><label class="fld"><span>Número de páginas</span><input class="inp" id="pf-pag" type="number" min="1" value="${b.paginas || ''}"></label>
  <label class="fld"><span>Link da capa</span><input class="inp" id="pf-capa" value="${esc(b.capa_url)}" placeholder="preenche na busca"></label></div>
  <label class="chk"><input type="checkbox" id="pf-mes" ${b.livro_do_mes ? 'checked' : ''}> Livro do mês (aparece em destaque e no início)</label>
  <label class="chk"><input type="checkbox" id="pf-amo" ${b.amostra ? 'checked' : ''}> Tem amostra grátis no Google Livros <small style="font-weight:400;color:var(--mut)">(marca sozinho na busca)</small></label>
  </div>

  <div class="card" style="margin-top:14px">
  <div class="mono">ficha honesta</div>
  <label class="fld"><span>Pra quem é</span><textarea class="inp" id="pf-pq" maxlength="300" style="min-height:64px" placeholder="Ex.: Pra quem vive se cobrando e acha que ser dura consigo mesma é o que faz dar conta.">${esc(b.pra_quem)}</textarea></label>
  <label class="fld"><span>Pra quem não é agora</span><textarea class="inp" id="pf-na" maxlength="300" style="min-height:64px" placeholder="Ex.: Se você quer algo leve pra desligar. Ele mexe bastante.">${esc(b.nao_agora)}</textarea></label>
  <div class="fld"><span>Momentos (toque para marcar)</span><div class="row" id="pf-moms" style="gap:6px;flex-wrap:wrap">${sugest.map(m => `<button class="chip${(b.momentos || []).includes(m) ? ' on' : ''}" data-m="${esc(m)}">${esc(m)}</button>`).join('')}</div>
  <div class="row" style="gap:8px;margin-top:8px"><input class="inp" id="pf-mnew" maxlength="40" placeholder="criar outro momento" style="flex:1"><button class="btn s" id="pf-madd">Criar</button></div></div>
  </div>

  <div class="card" style="margin-top:14px">
  <div class="row sp"><span class="mono">resumo em cartões · uma ideia por cartão</span><span class="mono" id="pf-icount"></span></div>
  <div id="pf-ideias"></div>
  <button class="btn s" id="pf-iadd" style="margin-top:12px;width:100%">+ Adicionar ideia</button>
  </div>

  <div class="card" style="margin-top:14px">
  <div class="mono">links</div>
  <label class="fld"><span>Kindle Unlimited (só se o livro estiver lá)</span><input class="inp" id="pf-kin" value="${esc(b.link_kindle)}" placeholder="https://..."></label>
  <label class="fld"><span>Link de afiliada para comprar</span><input class="inp" id="pf-buy" value="${esc(b.link_compra)}" placeholder="https://..."></label>
  <label class="fld"><span>Ler inteiro (só domínio público)</span><input class="inp" id="pf-lei" value="${esc(b.link_leitura)}" placeholder="https://www.dominiopublico.gov.br/..."></label>
  ${rodape(b.publicado)}</div>`;
  voltar();
  const syncIdeias = () => { form.ideias = $$('#pf-ideias [data-i]').map(el => ({ titulo: el.querySelector('.it-t').value.trim(), resumo: el.querySelector('.it-r').value.trim(), guardar: el.querySelector('.it-g').value.trim() })); };
  const drawIdeias = () => {
    $('#pf-ideias').innerHTML = form.ideias.map((it, i) => `<div data-i="${i}" style="border-top:1px solid var(--line);margin-top:14px;padding-top:12px">
      <div class="row sp"><span class="mono" style="color:var(--mag)">ideia ${i + 1}</span><span class="row" style="gap:12px"><button class="mono" data-up="${i}" ${i ? '' : 'disabled style="opacity:.3"'}>↑</button><button class="mono" data-dn="${i}" ${i < form.ideias.length - 1 ? '' : 'disabled style="opacity:.3"'}>↓</button><button class="mono" data-rm="${i}" style="color:#b3261e">tirar</button></span></div>
      <label class="fld"><span>Título da ideia</span><input class="inp it-t" maxlength="120" value="${esc(it.titulo)}" placeholder="Ex.: Fale com você como falaria com uma amiga"></label>
      <label class="fld"><span>Resumo (deixe uma linha em branco para separar parágrafos)</span><textarea class="inp it-r" maxlength="1200" style="min-height:120px">${esc(it.resumo)}</textarea></label>
      <label class="fld"><span>Pra guardar (uma frase)</span><input class="inp it-g" maxlength="200" value="${esc(it.guardar)}"></label></div>`).join('');
    $('#pf-icount').textContent = form.ideias.length + (form.ideias.length === 1 ? ' ideia' : ' ideias');
  };
  drawIdeias();
  $('#pf-ideias').onclick = e => {
    const t = e.target.closest('button'); if (!t) return; syncIdeias();
    const a = form.ideias;
    if (t.dataset.rm !== undefined) a.splice(+t.dataset.rm, 1);
    if (t.dataset.up !== undefined) { const i = +t.dataset.up; [a[i - 1], a[i]] = [a[i], a[i - 1]]; }
    if (t.dataset.dn !== undefined) { const i = +t.dataset.dn; [a[i + 1], a[i]] = [a[i], a[i + 1]]; }
    if (!a.length) a.push({ titulo: '', resumo: '', guardar: '' });
    drawIdeias();
  };
  $('#pf-iadd').onclick = () => { syncIdeias(); if (form.ideias.length >= 20) return msg('Até 20 ideias por livro.'); form.ideias.push({ titulo: '', resumo: '', guardar: '' }); drawIdeias(); $$('#pf-ideias .it-t').pop().focus(); };
  $('#pf-moms').onclick = e => { const t = e.target.closest('[data-m]'); if (t) t.classList.toggle('on'); };
  $('#pf-madd').onclick = () => { const v = $('#pf-mnew').value.trim().toLowerCase(); if (!v) return; if (![...$$('#pf-moms [data-m]')].some(x => x.dataset.m === v)) $('#pf-moms').insertAdjacentHTML('beforeend', `<button class="chip on" data-m="${esc(v)}">${esc(v)}</button>`); $('#pf-mnew').value = ''; };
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
      if (r.ok) items = (j.items || []).map(it => { const v = it.volumeInfo || {}, ac = it.accessInfo || {}; const th = (v.imageLinks?.thumbnail || v.imageLinks?.smallThumbnail || '').replace(/^http:/, 'https:'); const id = (v.industryIdentifiers || []).find(x => x.type === 'ISBN_13') || (v.industryIdentifiers || [])[0];
        return { titulo: v.title + (v.subtitle ? ': ' + v.subtitle : ''), autor: (v.authors || []).join(', '), ano: (v.publishedDate || '').slice(0, 4), paginas: v.pageCount || null, thumb: th, capa: th ? th.replace(/&edge=curl/g, '') + '&fife=w600-h900' : '', isbn: id ? id.identifier : null, gid: it.id, amostra: !!ac.embeddable && ac.viewability && ac.viewability !== 'NO_PAGES' }; });
    } catch (e) {}
    if (!items.length) {
      try {
        const r = await fetch(`https://openlibrary.org/search.json?${isI ? 'isbn=' + isbn : 'q=' + encodeURIComponent(q)}&limit=12&fields=key,title,subtitle,author_name,cover_i,number_of_pages_median,isbn,first_publish_year`);
        const j = await r.json();
        items = (j.docs || []).map(d => ({ titulo: d.title + (d.subtitle ? ': ' + d.subtitle : ''), autor: (d.author_name || []).join(', '), ano: d.first_publish_year ? String(d.first_publish_year) : '', paginas: d.number_of_pages_median || null, thumb: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : '', capa: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg` : '', isbn: (d.isbn || []).find(x => x.length === 13) || (d.isbn || [])[0] || null, gid: null, amostra: false }));
      } catch (e) {}
    }
    window._gb = items;
    $('#gb-res').innerHTML = items.length ? `<div style="max-height:360px;overflow:auto;margin-top:8px">${items.map((v, i) => `<button class="gb" data-gb="${i}">${v.thumb ? `<img src="${esc(v.thumb)}" alt="" referrerpolicy="no-referrer">` : '<i></i>'}<span><b style="font-weight:600">${esc(v.titulo)}</b><small style="display:block;color:var(--mut)">${esc(v.autor)}${v.ano ? ' · ' + esc(v.ano) : ''}${v.paginas ? ' · ' + v.paginas + ' pág.' : ''}${v.amostra ? ' · <b style="color:var(--sage);display:inline">tem amostra</b>' : ''}</small></span></button>`).join('')}</div>`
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
    $('#pf-amo').checked = v.amostra;
    form.isbn = v.isbn; form.google_id = v.gid;
    $('#gb-res').innerHTML = `<p class="note">Preenchido!${v.amostra ? ' Esse livro tem amostra grátis liberada pela editora.' : ' Esse livro não tem amostra liberada no Google.'}</p>`;
  };
  $('#pf-save').onclick = async () => {
    const v = id => $(id).value.trim();
    syncIdeias();
    if (!v('#pf-titulo')) return msg('Falta o título.');
    for (const [id, n] of [['#pf-capa', 'da capa'], ['#pf-buy', 'de compra'], ['#pf-kin', 'do Kindle'], ['#pf-lei', 'de leitura']]) if (v(id) && !httpsOk(v(id))) return msg(`O link ${n} precisa começar com https://`);
    const ids = form.ideias.filter(i => i.titulo || i.resumo || i.guardar);
    if (ids.some(i => !i.titulo)) return msg('Toda ideia precisa de um título.');
    const mes = $('#pf-mes').checked;
    msg('salvando...');
    if (mes) await F().sb.from('livros').update({ livro_do_mes: false }).eq('livro_do_mes', true).neq('id', form.id || '00000000-0000-0000-0000-000000000000');
    salvar('livros', { titulo: v('#pf-titulo'), autor: v('#pf-autor') || null, paginas: +v('#pf-pag') || null, capa_url: v('#pf-capa') || null, livro_do_mes: mes, amostra: $('#pf-amo').checked, pra_quem: v('#pf-pq') || null, nao_agora: v('#pf-na') || null, momentos: $$('#pf-moms .chip.on').map(x => x.dataset.m).slice(0, 8), ideias: ids, link_kindle: v('#pf-kin') || null, link_compra: v('#pf-buy') || null, link_leitura: v('#pf-lei') || null, isbn: form.isbn || null, google_id: form.google_id || null, publicado: $('#pf-pub').checked }, form.id);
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
