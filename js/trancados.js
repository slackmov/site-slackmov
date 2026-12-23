/* Simulador de trançados: cada corda é uma linha com altura (z), para passar por cima ou por baixo,
   e um momento (t), para a trama se montar na ordem em que seria tecida. */
{
  const CORES = [['Laranja', '#f58a2c', 1], ['Turquesa', '#22cfc9', 1], ['Amarelo', '#ffd63c', 1], ['Rosa', '#ff5f9e', 1], ['Verde-limão', '#a6e32a', 1], ['Azul', '#2577e6', 0],
    ['Vermelho', '#e4402f', 0], ['Lilás', '#a98cff', 0], ['Verde', '#1f9e60', 0], ['Branco', '#f5f2ea', 1], ['Cinza', '#a4acb4', 0], ['Preto', '#2b2f33', 0]];
  const TIPOS = {
    torcida: { nome: 'Torcida', cor: [1, 0, 2], txt: 'Cordas vizinhas se enrolam, separam e buscam a próxima. O desenho ondulado aparece bem nas redes grandes e coloridas.', uso: 'Chão de treenet, áreas amplas e desenhos em faixas.', abre: 'Média' },
    no: { nome: 'Colmeia com nó', cor: [10, 4, 1], txt: 'Cordas correm em pares e são amarradas em cada encontro. Forma hexágonos regulares, com um nó firme em cada canto.', uso: 'Chão de descanso, varandas e estruturas metálicas.', abre: 'Média' },
    fechada: { nome: 'Fechada', cor: [1, 0, 7], txt: 'Pontos bem juntos, presos a cordas de apoio que cruzam a rede. Dá para pintar com blocos de cor, como um mosaico.', uso: 'Pula-pula, áreas de criança e lugares de deitar.', abre: 'Pequena' },
    teia: { nome: 'Teia orgânica', cor: [8, 4, 1], txt: 'Células de tamanhos diferentes, como teia ou casca de fruta. A trama se adapta a galhos, curvas e desenhos livres.', uso: 'Entre árvores, formas irregulares e figuras.', abre: 'Variada' },
    mandala: { nome: 'Mandala', cor: [1, 0, 3], txt: 'Parte do centro e cresce em espiral, com a corda abraçando cada raio. As faixas de cor giram como pétalas.', uso: 'Balanços, bancos e o centro de uma rede.', abre: 'Fechada no meio' },
    parede: { nome: 'Aberta de parede', cor: [11, 1, 0], txt: 'Cordas em pé, cruzadas por linhas em zigue-zague. É vazada, para proteger a borda sem esconder a vista.', uso: 'Guarda-corpos, laterais e túneis.', abre: 'Grande' }
  };
  const TAU = Math.PI * 2, rnd = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + 7.3) * 43758.5453; return s - Math.floor(s); };
  const suave = t => t * t * (3 - 2 * t);

  /* ---- geometria ---- */
  function monta(tipo, W, H, g, m) {
    const L = [], x0 = m, y0 = m, w = W - 2 * m, h = H - 2 * m, r = Math.max(2.6, g * .105);
    const add = (p, larg, cor, o) => L.push(Object.assign({ p, w: larg, cor }, o));
    const presilha = (x, y, vert, cor, t) => { for (let k = -1; k <= 1; k++) { const s = r * 1.75, d = m * .36; add(vert ? [[x - d, y + k * s, 3, t], [x + d, y + k * s + 1, 3, t]] : [[x + k * s, y - d, 3, t], [x + k * s + 1, y + d, 3, t]], r * 1.7, cor, { curto: 1 }); } };
    if (tipo === 'torcida' || tipo === 'no' || tipo === 'fechada') {
      const F = tipo === 'fechada', N = tipo === 'no', gx = F ? g * .5 : g, n = Math.max(4, Math.round(w / gx)), dx = w / n, R = F ? r * .72 : r;
      const nl = Math.max(4, Math.round(h / (gx * (F ? 2.3 : 1.55)))), dz = h / nl, P = F ? .5 : .36, cada = 3;
      const cor = (i, l) => N ? (i % 7 === 3 ? 1 : i % 7 === 4 ? 2 : 0) : F ? (() => { const s = Math.floor(l / cada), v = Math.sin(i * dx / w * 5 + s * 1.3) + Math.sin(i * dx / w * 9 - s * 2.1) * .5; return v > .35 ? 0 : v < -.35 ? 2 : 1; })() : [0, 0, 0, 1, 1, 0, 0, 0, 2, 0][i % 10];
      for (let i = 0; i < n; i++) {
        const bx = x0 + dx * (i + .5); let pts = [], ult = null;
        const S = nl * (F ? 9 : 16);
        for (let k = 0; k <= S; k++) {
          const f = k / S * nl, l = Math.min(nl - 1, Math.floor(f)), u = f - l, lado = (i + l) % 2 ? -1 : 1, par = i + lado >= 0 && i + lado < n, a = dx / 2;
          let ox, z = 0; const e = R * (N ? .98 : .62);
          if (u < P) { const th = N || !par ? 0 : u / P * TAU; ox = lado * (a - Math.cos(th) * e); z = par && !N ? -lado * Math.sin(th) : 0; }
          else ox = lado * (a - e) * (1 - 2 * suave((u - P) / (1 - P)));
          const y = y0 + f * dz, t = .06 + .82 * f / nl + .05 * rnd(i, 3) + .03 * Math.sin(i * .5);
          const c = cor(i, l); if (F && ult !== null && c !== ult) { add(pts, R * 1.9, ult); pts = [pts[pts.length - 1]]; }
          ult = c; pts.push([bx + ox, y, z, t]);
          if (N && u === 0 && par && lado > 0) for (let q = 0; q < 3; q++) { const yy = y + dz * P * .5 + (q - 1) * R * 1.35; add([[bx + a - R * 2.3, yy + 1, 2, t + .05], [bx + a + R * 2.3, yy - 1, 2, t + .05]], R * 1.45, cor(i, l), { curto: 1 }); }
        }
        add(pts, R * 1.9, ult, { dupla: N });
        if (!F || i % 2) { presilha(bx + (i % 2 ? -1 : 1) * dx * .42, y0, 0, cor(i, 0), .05 + .05 * rnd(i, 3)); presilha(bx + ((i + nl) % 2 ? -1 : 1) * dx * .42, y0 + h, 0, cor(i, nl - 1), .9 + .05 * rnd(i, 3)); }
      }
      if (F) for (let l = cada; l < nl; l += cada) { const y = y0 + (l - .28) * dz; add([[x0, y, 1.5, 0], [x0 + w / 2, y + 2, 1.5, .02], [x0 + w, y, 1.5, .04]], r * 2.6, -1); for (let i = 0; i < n; i += 2) add([[x0 + dx * (i + 1), y - r * 1.7, 2, .1 + .82 * l / nl], [x0 + dx * (i + 1) + 1, y + r * 1.7, 2, .1 + .82 * l / nl]], R * 2.1, cor(i, l), { curto: 1 }); }
    }
    if (tipo === 'teia') {
      const s = g * .74, V = new Map(), cx = W / 2, cy = H / 2;
      const v = (i, j) => { const k = i + ',' + j; if (!V.has(k)) { const bx = i * s * .866, by = j * s * .5; const am = s * .42; V.set(k, [bx + (rnd(i, j) - .5) * 2 * am, by + (rnd(j, i + 50) - .5) * 2 * am]); } return V.get(k); };
      const cor = (x, y) => { const d = Math.hypot((x - cx) / 1.25, y - cy) / Math.min(w, h); const a = Math.atan2(y - cy, x - cx); return d < .13 + .1 * Math.abs(Math.sin(a * 2.5)) ? 2 : d < .3 + .1 * Math.sin(a * 5) ? 1 : 0; };
      const E = (a, b, id) => { const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; if (Math.max(a[0], b[0]) < x0 || Math.min(a[0], b[0]) > x0 + w || Math.max(a[1], b[1]) < y0 || Math.min(a[1], b[1]) > y0 + h) return; const t = .05 + .85 * Math.min(1, Math.max(0, (my - y0) / h)) + .06 * rnd(id, 9), c = cor(mx, my), p = []; for (let k = 0; k <= 6; k++) { const u = k / 6; p.push([a[0] + (b[0] - a[0]) * u + Math.sin(u * Math.PI) * (rnd(id, 2) - .5) * s * .12, a[1] + (b[1] - a[1]) * u, 0, t + u * .03]); } add(p, r * 1.9, c); return c; };
      const I = Math.ceil(W / (s * .866)) + 2, J = Math.ceil(H / (s * 1.5)) + 2;
      for (let j = -1; j < J; j++) for (let i = -1; i < I; i++) {
        if ((i + j) & 1) continue; const c = 3 * j;                       // favo de mel, depois deformado
        const topo = v(i, c), le = v(i - 1, c + 1), ld = v(i + 1, c + 1), be = v(i - 1, c + 3), id = i * 31 + j * 57;
        E(topo, le, id); E(topo, ld, id + 1); E(le, be, id + 2);
      }
      V.forEach((a, k) => { if (a[0] < x0 || a[0] > x0 + w || a[1] < y0 || a[1] > y0 + h) return; const c = cor(a[0], a[1]), t = .09 + .85 * (a[1] - y0) / h, an = rnd(a[0], a[1]) * 3; for (let q = -1; q < 1; q++) { const ox = Math.cos(an + 1.57) * q * r * 1.3, oy = Math.sin(an + 1.57) * q * r * 1.3; add([[a[0] - Math.cos(an) * r * 1.6 + ox, a[1] - Math.sin(an) * r * 1.6 + oy, 2, t], [a[0] + Math.cos(an) * r * 1.6 + ox, a[1] + Math.sin(an) * r * 1.6 + oy, 2, t]], r * 1.5, c, { curto: 1 }); } });
      for (let i = 0; i < w / (g * .8); i++) { const x = x0 + g * .4 + i * g * .8; if (x < x0 + w) { presilha(x, y0, 0, 0, .06); presilha(x, y0 + h, 0, 0, .94); } }
    }
    if (tipo === 'mandala') {
      const cx = W / 2, cy = H / 2, A = 14, Rm = Math.min(w, h) * .4, ri = Rm * .1, esp = Math.max(5, g * .165), giro = 1.15;
      const ang = (a, R) => a / A * TAU + giro * (R / Rm);
      for (let a = 0; a < A; a++) {                                       // raios em curva e ligações até a borda
        const p = []; for (let k = 0; k <= 22; k++) { const R = ri + (Rm - ri) * k / 22, t = ang(a, R); p.push([cx + Math.cos(t) * R, cy + Math.sin(t) * R, 0, .05 + k / 22 * .08]); } add(p, r * 1.9, 0);
        const t = ang(a, Rm), t2 = ang(a + .5, Rm); const borda = q => { const c = Math.cos(q), s = Math.sin(q), k = Math.min(w / 2 / Math.abs(c || 1e-6), h / 2 / Math.abs(s || 1e-6)); return [cx + c * k, cy + s * k]; };
        const b = borda(t), meio = [(b[0] + cx + Math.cos(t) * Rm) / 2, (b[1] + cy + Math.sin(t) * Rm) / 2], b2 = borda(ang(a + 1, Rm)), m2 = [(b2[0] + cx + Math.cos(ang(a + 1, Rm)) * Rm) / 2, (b2[1] + cy + Math.sin(ang(a + 1, Rm)) * Rm) / 2];
        add([[cx + Math.cos(t) * Rm, cy + Math.sin(t) * Rm, 0, .02], [b[0], b[1], 0, .05]], r * 1.9, 1);
        const q = borda(t2), pm = [(meio[0] + m2[0]) / 2 + (q[0] - cx) * .06, (meio[1] + m2[1]) / 2 + (q[1] - cy) * .06];
        add([[meio[0], meio[1], 1, .86], [pm[0], pm[1], 1, .9], [m2[0], m2[1], 1, .94]], r * 1.8, 0); add([[pm[0], pm[1], 0, .92], [q[0], q[1], 0, .96]], r * 1.8, 0);
        presilha(b[0], b[1], Math.abs(b[0] - cx) > w / 2 - 2, 1, .05); presilha(q[0], q[1], Math.abs(q[0] - cx) > w / 2 - 2, 0, .96);
      }
      const voltas = (Rm - ri) / esp, tot = Math.floor(voltas * A);
      for (let k = 0; k < tot; k++) {                                     // espiral que abraça cada raio
        const R1 = ri + esp * k / A, R2 = ri + esp * (k + 1) / A, a1 = ang(k % A, R1), a2 = ang(k % A + 1, R2), f = R1 / Rm, t = .1 + .76 * Math.pow(k / tot, .8), p = [];
        const c = f < .3 ? 2 : ((k % A) + (f > .68 ? 1 : 0)) % 2;
        for (let q = 0; q <= 4; q++) { const u = q / 4, a = a1 + (a2 - a1) * u, R = (R1 + (R2 - R1) * u) * (1 - .035 * Math.sin(u * Math.PI)); p.push([cx + Math.cos(a) * R, cy + Math.sin(a) * R, 1, t]); }
        add(p, esp * .86, c); const s = esp * .55; add([[cx + Math.cos(a1) * (R1 - s * .3) - Math.sin(a1) * -s, cy + Math.sin(a1) * (R1 - s * .3) + Math.cos(a1) * -s, 2, t], [cx + Math.cos(a1) * (R1 + s * .3) - Math.sin(a1) * s, cy + Math.sin(a1) * (R1 + s * .3) + Math.cos(a1) * s, 2, t]], esp * 1.02, c, { curto: 1 });
      }
      const p = []; for (let k = 0; k <= 60; k++) { const a = k / 60 * TAU; p.push([cx + Math.cos(a) * (Rm + r), cy + Math.sin(a) * (Rm + r), 2, .87]); } add(p, r * 3, 1);
    }
    if (tipo === 'parede') {
      const n = Math.max(4, Math.round(w / (g * 1.12))), dx = w / n, nl = Math.max(3, Math.round(h / (g * 1.55))), dy = h / nl, k = r * 1.25;
      for (let i = 0; i < n; i++) { const x = x0 + dx * (i + .5), p = []; for (let q = 0; q <= 30; q++) p.push([x + Math.sin(q / 30 * nl * Math.PI + i * Math.PI) * dx * .05, y0 + h * q / 30, 0, .03 + .2 * q / 30 + i * .008]); add(p, r * 2, 0); presilha(x, y0, 0, 0, .04); presilha(x, y0 + h, 0, 0, .3); }
      for (let l = 0; l < nl; l++) {
        const yb = y0 + dy * (l + .5), p = [], t0 = .3 + .62 * l / nl, c = l % 3 === 1 ? 2 : 1; p.push([x0, yb, 0, t0]);
        for (let i = 0; i < n; i++) { const x = x0 + dx * (i + .5), y = yb + (i % 2 ? 1 : -1) * dy * .2, t = t0 + .1 * (i + .5) / n, sob = i % 2 ? 1 : -1; for (let q = 0; q <= 14; q++) { const f = q / 14 * 3 * Math.PI; p.push([x - Math.cos(f) * k, y + sob * (q / 14 - .5) * -k * 3.4, Math.sin(f) >= 0 ? 1 : -1, t + q * .0005]); } }
        p.push([x0 + w, yb, 0, t0 + .1]); add(p, r * 1.9, c); presilha(x0, yb, 1, c, t0); presilha(x0 + w, yb, 1, c, t0 + .1);
      }
    }
    return { L, x0, y0, w, h, r };
  }

  /* ---- desenho ---- */
  function fundo(c, W, H, noite) {
    const g = c.createLinearGradient(0, 0, W * .4, H); g.addColorStop(0, noite ? '#0d1238' : '#7f9a62'); g.addColorStop(1, noite ? '#05081c' : '#4a6440'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 26; i++) { const x = rnd(i, 1) * W, y = rnd(i, 2) * H, R = 20 + rnd(i, 4) * 70, q = c.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, noite ? 'rgba(40,46,150,.22)' : i % 2 ? 'rgba(190,215,130,.30)' : 'rgba(36,60,38,.34)'); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; c.fillRect(x - R, y - R, 2 * R, 2 * R); }
  }
  function pinta(c, W, H, G, cores, prog, noite, bg) {
    if (bg) c.drawImage(bg, 0, 0, W, H); else fundo(c, W, H, noite);
    const hex = i => i < 0 ? '#23282c' : CORES[cores[i]][1], neon = i => i >= 0 && CORES[cores[i]][2];
    const cam = [[], [], [], [], []], nivel = z => z < -.01 ? 0 : z < .5 ? 1 : z < 1.4 ? 2 : z < 2.5 ? 3 : 4, CAUDA = .07;
    c.save(); c.beginPath(); c.rect(G.x0, G.y0, G.w, G.h); c.clip();
    for (const o of G.L) {
      if (o.p[0][3] > prog + (o.curto ? 0 : CAUDA)) continue; let run = [], nv = null;
      for (let i = 0; i < o.p.length; i++) {
        const q = o.p[i], u = (q[3] - prog) / CAUDA; if (o.curto ? q[3] > prog : u > 1) break;
        const v = u > 0 && !o.curto ? [q[0] + Math.sin(q[1] * .045 + o.p[0][0]) * 34 * u * u, q[1] - u * u * 26] : q, n = nivel(q[2]);
        if (nv !== null && n !== nv) { run.push(v); cam[nv].push([o, run]); run = [run[run.length - 2] || v]; }
        nv = n; run.push(v);
      }
      if (run.length > 1) cam[nv].push([o, run]);
    }
    const linha = p => { c.beginPath(); c.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) c.lineTo(p[i][0], p[i][1]); };
    c.lineJoin = 'round';
    if (!noite) { c.save(); c.translate(13, 20); c.strokeStyle = 'rgba(14,26,14,.26)'; for (const k of cam) for (const [o, p] of k) { if (o.curto) continue; c.lineWidth = o.w; linha(p); c.stroke(); } c.restore(); }
    if (noite) { c.globalCompositeOperation = 'lighter'; for (const k of cam) for (const [o, p] of k) if (neon(o.cor)) { c.strokeStyle = hex(o.cor); c.lineCap = 'round'; linha(p); c.globalAlpha = .07; c.lineWidth = o.w * 5; c.stroke(); c.globalAlpha = .12; c.lineWidth = o.w * 2.6; c.stroke(); } c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    for (const k of cam) for (const [o, p] of k) {
      const apaga = noite && !neon(o.cor); c.lineCap = o.curto ? 'round' : 'butt'; linha(p);
      c.strokeStyle = noite ? 'rgba(4,6,24,.85)' : 'rgba(16,22,18,.72)'; c.lineWidth = o.w + 2; c.stroke();
      c.strokeStyle = apaga ? '#1b1f4e' : hex(o.cor); c.lineWidth = o.w; c.stroke(); if (apaga) continue; c.lineCap = 'butt';
      if (o.w > 3.4) { c.setLineDash([o.w * .32, o.w * .42]); c.strokeStyle = 'rgba(0,0,0,.17)'; c.lineWidth = o.w * .92; c.stroke(); c.setLineDash([]); }
      if (o.dupla) { c.strokeStyle = 'rgba(0,0,0,.42)'; c.lineWidth = Math.max(1, o.w * .15); c.stroke(); }
      c.save(); c.translate(-o.w * .18, -o.w * .2); c.strokeStyle = noite ? 'rgba(255,255,255,.5)' : 'rgba(255,255,255,.4)'; c.lineWidth = o.w * .2; linha(p); c.stroke(); c.restore();
    }
    c.restore();
    /* corda de perímetro: por baixo das presilhas */
    const bor = Math.max(7, G.r * 3.4), quadro = () => { c.beginPath(); c.rect(G.x0, G.y0, G.w, G.h); };
    c.lineJoin = 'round'; quadro(); c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = bor + 3; c.stroke(); c.strokeStyle = noite ? '#141838' : '#262b2f'; c.lineWidth = bor; c.stroke();
    c.setLineDash([bor * .3, bor * .3]); c.strokeStyle = 'rgba(255,255,255,.13)'; c.stroke(); c.setLineDash([]);
    c.lineCap = 'round'; for (const [o, p] of cam[4]) { linha(p); c.strokeStyle = 'rgba(10,16,14,.7)'; c.lineWidth = o.w + 2; c.stroke(); c.strokeStyle = noite && !neon(o.cor) ? '#1b1f4e' : hex(o.cor); c.lineWidth = o.w; c.stroke(); }
  }

  const tela = document.getElementById('trama');
  if (tela) {
    const $ = i => document.getElementById(i), calmo = matchMedia('(prefers-reduced-motion:reduce)').matches, KEY = 'slackmov-rede';
    const E = { tipo: 'torcida', cores: [...TIPOS.torcida.cor], g: 46, noite: false }; let G, W, H, bg, prog = 1.2, raf = 0, ant = 0;
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && TIPOS[s.tipo] && s.cores.length === 3 && s.cores.every(i => CORES[i])) { E.tipo = s.tipo; E.cores = s.cores; E.g = +s.g || 46; } } catch (e) {}
    const px = Math.min(2, devicePixelRatio || 1), c = tela.getContext('2d');
    const mostra = () => { if (!G) return; c.setTransform(px, 0, 0, px, 0, 0); pinta(c, W, H, G, E.cores, prog, E.noite, bg); };
    const refaz = () => { W = tela.clientWidth; H = tela.clientHeight; if (!W || !H) return; tela.width = W * px; tela.height = H * px; bg = document.createElement('canvas'); bg.width = W; bg.height = H; fundo(bg.getContext('2d'), W, H, E.noite); G = monta(E.tipo, W, H, E.g * (W < 520 ? .8 : 1), W < 520 ? 22 : 30); mostra(); };
    const passo = n => { raf = 0; const dt = Math.min(.05, (n - ant) / 1000); ant = n; prog += dt / 4.2; mostra(); if (prog < 1.1) raf = requestAnimationFrame(passo); };
    const tece = () => { if (calmo) { prog = 1.2; mostra(); return; } prog = 0; ant = performance.now(); if (!raf) raf = requestAnimationFrame(passo); };
    const conta = () => {
      const t = TIPOS[E.tipo]; $('t-nome').textContent = t.nome; $('t-txt').textContent = t.txt; $('t-uso').textContent = t.uso; $('t-abre').textContent = t.abre;
      document.querySelectorAll('[data-tipo]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tipo === E.tipo));
      document.querySelectorAll('[data-cor]').forEach(b => { const [n, i] = b.dataset.cor.split('-').map(Number); b.setAttribute('aria-pressed', E.cores[n] === i); });
      [0, 1, 2].forEach(n => $('n-cor' + n).textContent = CORES[E.cores[n]][0]);
      const d = { tipo: E.tipo, cores: E.cores, g: E.g, nome: t.nome, nomes: [...new Set(E.cores.map(i => CORES[i][0]))].join(', ') };
      try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} window.slackmovRede = d; dispatchEvent(new Event('slackmov:rede'));
      $('t-zap').href = 'https://wa.me/5549988740707?text=' + encodeURIComponent('Olá! Montei uma rede no simulador do site.\nTrançado: ' + d.nome + '\nCores: ' + d.nomes + '\nQuero um orçamento.');
    };
    $('tipos-trama').innerHTML = Object.entries(TIPOS).map(([k, t]) => `<button type="button" data-tipo="${k}" id="tipo-${k}"><canvas width="264" height="176" aria-hidden="true"></canvas><span>${t.nome}</span></button>`).join('');
    document.querySelectorAll('[data-tipo]').forEach(b => { const k = b.querySelector('canvas').getContext('2d'); k.scale(.88, .88); pinta(k, 300, 200, monta(b.dataset.tipo, 300, 200, 40, 14), TIPOS[b.dataset.tipo].cor, 1.2, false); b.addEventListener('click', () => { E.tipo = b.dataset.tipo; E.cores = [...TIPOS[E.tipo].cor]; conta(); refaz(); tece(); }); });
    [0, 1, 2].forEach(n => { $('cor' + n).innerHTML = CORES.map((k, i) => `<button type="button" data-cor="${n}-${i}" id="cor${n}-${i}" style="background:${k[1]}" aria-label="${k[0]}" title="${k[0]}"></button>`).join(''); $('cor' + n).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; E.cores[n] = +b.dataset.cor.split('-')[1]; conta(); mostra(); }); });
    $('malha').value = E.g; $('malha').addEventListener('input', e => { E.g = +e.target.value; prog = 1.2; conta(); refaz(); });
    $('t-luz').addEventListener('click', e => { E.noite = !E.noite; e.currentTarget.setAttribute('aria-pressed', E.noite); $('t-dica').hidden = !E.noite; refaz(); });
    $('t-tecer').addEventListener('click', tece); if (calmo) $('t-tecer').hidden = true;
    const ro = new ResizeObserver(refaz); ro.observe(tela); conta();
    let ja = false; const io = new IntersectionObserver(e => { if (e[0].isIntersecting && !ja) { ja = true; refaz(); tece(); } }, { threshold: .35 }); io.observe(tela);
  }
}
