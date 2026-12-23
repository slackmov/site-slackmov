/* Simulador de preço. Para mudar os valores, altere só esta linha: */
const PRECO = { chao: 850, parede: 400 };
{
  const f = document.getElementById('calc');
  if (f) {
    const $ = i => document.getElementById(i), KEY = 'slackmov-preco', NS = 'http://www.w3.org/2000/svg';
    const br = (n, d = 0) => n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }), rs = n => 'R$ ' + br(Math.round(n)), m2 = n => br(n, Number.isInteger(+n.toFixed(2)) ? 0 : 1);
    const LADOS = { ret: ['Frente', 'Direita', 'Fundo', 'Esquerda'], tri: ['Frente', 'Direita', 'Esquerda'], cir: ['Frente', 'Direita', 'Fundo', 'Esquerda'] };
    const E = { forma: 'ret', a: 5, b: 4, area: 20, metros: 9, alt: 1.1, andares: 1, lados: [0, 1, 1, 1] };
    try { Object.assign(E, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
    const lim = (v, a, b, p) => { v = parseFloat(String(v).replace(',', '.')); return isFinite(v) ? Math.min(b, Math.max(a, v)) : p; };

    function geo() {                                    // vértices em metros e lados com seu comprimento
      const { a, b } = E;
      if (E.forma === 'tri') { const V = [[0, b], [a, b], [a / 2, 0]], l = Math.hypot(a / 2, b); return { V, L: [[0, 1], [1, 2], [2, 0]], m: [a, l, l], area: a * b / 2 }; }
      if (E.forma === 'cir') { const V = [], n = 32, r = a / 2; for (let i = 0; i < n; i++) { const t = Math.PI * .75 - i / n * Math.PI * 2; V.push([r + Math.cos(t) * r, r + Math.sin(t) * r]); } const q = Math.PI * a / 4; return { V, L: [0, 1, 2, 3].map(k => Array.from({ length: 9 }, (_, i) => (k * 8 + i) % 32)), m: [q, q, q, q], area: Math.PI * r * r }; }
      return { V: [[0, b], [a, b], [a, 0], [0, 0]], L: [[0, 1], [1, 2], [2, 3], [3, 0]], m: [a, b, a, b], area: a * b };
    }
    function valores() {
      if (E.forma === 'area') return { chao: E.area, met: E.metros };
      const g = geo(); return { chao: g.area, met: g.m.reduce((s, m, i) => s + (E.lados[i] ? m : 0), 0), g };
    }

    function desenha(v) {
      const s = $('planta'), W = 640, H = 430; let g = v.g, lad = E.lados;
      if (!g) { const l = Math.sqrt(E.area); g = { V: [[0, l], [l, l], [l, 0], [0, 0]], L: [[0, 1], [1, 2], [2, 3], [3, 0]], m: [l, l, l, l] }; lad = [0, 0, 0, 0]; let r = E.metros; [3, 2, 1, 0].forEach(i => { if (r >= l * .5) { lad[i] = 1; r -= l; } }); if (E.alt === 0) lad = [0, 0, 0, 0]; }
      const vao = 2.4, C = .866, P = (x, y, z) => [(x - y) * C, (x + y) * .5 - z], alturas = [...Array(E.andares).keys()].map(i => 1.6 + i * vao);
      const pts = []; for (const [x, y] of g.V) for (const z of [0, alturas[alturas.length - 1] + Math.max(E.alt, .2)]) pts.push(P(x, y, z));
      const ax = Math.min(...pts.map(p => p[0])), bx = Math.max(...pts.map(p => p[0])), ay = Math.min(...pts.map(p => p[1])), by = Math.max(...pts.map(p => p[1]));
      const k = Math.min((W - 90) / (bx - ax), (H - 60) / (by - ay), 70), ox = W / 2 - (ax + bx) / 2 * k, oy = H / 2 - (ay + by) / 2 * k;
      const Q = (x, y, z) => { const p = P(x, y, z); return [ox + p[0] * k, oy + p[1] * k]; }, d = l => l.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
      const cel = Math.max(.24, 9 / k), hx = (id, m, cor, esp, e) => `<pattern id="${id}" width="${cel * e}" height="${cel * 1.732 * e}" patternUnits="userSpaceOnUse" patternTransform="matrix(${m.join(' ')})"><path d="M0 0L${cel * e / 2} ${cel * e * .289}L${cel * e} 0M${cel * e / 2} ${cel * e * .289}V${cel * e * .866}M${cel * e / 2} ${cel * e * .866}L0 ${cel * e * 1.155}V${cel * e * 1.732}M${cel * e / 2} ${cel * e * .866}L${cel * e} ${cel * e * 1.155}V${cel * e * 1.732}" fill="none" stroke="${cor}" stroke-width="${esp / k}"/></pattern>`;
      let defs = '', tras = '', chao = '', frente = '', n = 0; const cx = g.V.reduce((q, p) => q + p[0], 0) / g.V.length, cy = g.V.reduce((q, p) => q + p[1], 0) / g.V.length;
      const O = Q(0, 0, 0), sombra = `<polygon points="${d(g.V.map(p => Q(p[0], p[1], 0)))}" fill="#0b2427" opacity=".16"/>`;
      const cantos = E.forma === 'cir' ? [0, 8, 16, 24].map(i => g.V[i]) : g.V, topo = alturas[alturas.length - 1] + Math.max(E.alt, .25);
      const poste = p => { const a = Q(p[0], p[1], 0), b = Q(p[0], p[1], topo); return `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#7a5236" stroke-width="${Math.max(5, k * .13)}" stroke-linecap="round"/>`; };
      const deFrente = p => p[0] + p[1] > cx + cy + .01; let pt = '', pf = ''; cantos.forEach(p => deFrente(p) ? pf += poste(p) : pt += poste(p));
      alturas.forEach((z, an) => {
        const o = Q(0, 0, z), id = 'pc' + an; defs += hx(id, [C * k, .5 * k, -C * k, .5 * k, o[0], o[1]], ['#f4a45e', '#27cfd0', '#ff7aa8'][an], 2, 1);
        const F = `<polygon points="${d(g.V.map(p => Q(p[0], p[1], z)))}" fill="${['#c4551f', '#0f6f6a', '#a8325f'][an]}" fill-opacity=".34"/><polygon points="${d(g.V.map(p => Q(p[0], p[1], z)))}" fill="url(#${id})" stroke="#1d2a2c" stroke-width="5" stroke-linejoin="round"/>`;
        let t = '', fr = '';
        g.L.forEach((L, i) => {
          const lig = lad[i] && E.alt > 0, A = L.map(j => g.V[j]), h = lig ? E.alt : Math.max(.5, E.alt * .6);
          for (let j = 0; j + 1 < A.length; j++) {
            const p = A[j], q = A[j + 1], pol = d([Q(p[0], p[1], z), Q(q[0], q[1], z), Q(q[0], q[1], z + h), Q(p[0], p[1], z + h)]), l = Math.hypot(q[0] - p[0], q[1] - p[1]), u = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], o2 = Q(p[0], p[1], z), wid = 'pw' + n++;
            let x = '';
            if (lig) { defs += hx(wid, [(u[0] - u[1]) * C * k, (u[0] + u[1]) * .5 * k, 0, -k, o2[0], o2[1]], '#1f8f87', 1.7, 1.5); const T = [Q(p[0], p[1], z + h), Q(q[0], q[1], z + h)]; x = `<polygon points="${pol}" fill="#22cfc9" fill-opacity=".10"/><polygon points="${pol}" fill="url(#${wid})"/><line x1="${T[0][0]}" y1="${T[0][1]}" x2="${T[1][0]}" y2="${T[1][1]}" stroke="#1d2a2c" stroke-width="4" stroke-linecap="round"/>`; }
            if (v.g) x += `<polygon points="${pol}" fill="#fff" fill-opacity="0" data-lado="${i}" style="cursor:pointer"><title>${LADOS[E.forma][i]}</title></polygon>`;
            (p[0] + q[0]) / 2 + (p[1] + q[1]) / 2 > cx + cy + .001 ? fr += x : t += x;
          }
        });
        chao += t + F + fr;
      });
      const pe = Q(cx, cy, alturas[0]), hp = 1.7 * k, pess = `<g fill="#123134" transform="translate(${pe[0]} ${pe[1]}) scale(${hp / 100})"><circle cx="0" cy="-91" r="9"/><path d="M-12-76Q0-83 12-76L15-42H9L8-2H1.500L0-36L-1.500-2H-8L-9-42H-15Z"/></g>`;
      const med = (i, tx) => { const L = g.L[i], A = g.V[L[0]], B = g.V[L[L.length - 1]], a = Q(A[0], A[1], 0), b = Q(B[0], B[1], 0), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; return `<text x="${Math.min(W - 40, Math.max(40, mx + (mx > ox + P(cx, cy, 0)[0] * k ? 26 : -26)))}" y="${Math.min(H - 8, my + 26)}" text-anchor="middle" font-size="17" font-weight="650" fill="#123134">${tx}</text>`; };
      const T = !v.g ? '' : E.forma === 'cir' ? `<text x="${W / 2}" y="${H - 8}" text-anchor="middle" font-size="17" font-weight="650" fill="#123134">${br(E.a, 1)} m de diâmetro</text>` : med(0, br(E.a, 1) + ' m') + med(1, E.forma === 'ret' ? br(E.b, 1) + ' m' : br(g.m[1], 1) + ' m');
      s.innerHTML = `<defs>${defs}</defs>${sombra}${pt}${chao}${E.andares === 1 ? pess : ''}${pf}${T}`;
    }

    function tudo() {
      const v = valores(), par = Math.round(v.met * E.alt * E.andares * 10) / 10, ch = Math.round(v.chao * E.andares * 10) / 10, vc = ch * PRECO.chao, vp = par * PRECO.parede, tot = vc + vp;
      document.querySelectorAll('[data-forma]').forEach(b => b.setAttribute('aria-pressed', b.dataset.forma === E.forma));
      const ar = E.forma === 'area'; $('g-medidas').hidden = ar; $('g-area').hidden = !ar; $('g-lados').hidden = ar; $('g-b').hidden = E.forma === 'cir';
      $('l-a').textContent = { ret: 'Comprimento (m)', tri: 'Base (m)', cir: 'Diâmetro (m)' }[E.forma] || ''; $('l-b').textContent = E.forma === 'tri' ? 'Altura do triângulo (m)' : 'Largura (m)';
      if (!ar) $('lados').innerHTML = LADOS[E.forma].map((n, i) => `<button type="button" class="chip" id="lado-${i}" data-l="${i}" aria-pressed="${!!E.lados[i]}">${n}</button>`).join('');
      $('v-alt').textContent = E.alt ? br(E.alt, 1) + ' m' : 'sem guarda-corpo'; $('v-and').textContent = E.andares;
      $('r-total').textContent = rs(tot); $('r-chao').textContent = `${m2(ch)} m² × R$ ${PRECO.chao}`; $('r-vchao').textContent = rs(vc);
      $('r-par').textContent = par ? `${m2(par)} m² × R$ ${PRECO.parede}` : 'nenhum lado escolhido'; $('r-vpar').textContent = rs(vp);
      const p = tot ? vc / tot * 100 : 100; $('b-chao').style.width = p + '%'; $('b-par').style.width = 100 - p + '%';
      const R = window.slackmovRede || (() => { try { return JSON.parse(localStorage.getItem('slackmov-rede')); } catch (e) { return null; } })();
      $('r-rede').textContent = R ? `Trançado: ${R.nome}. Cores: ${R.nomes.toLowerCase()}.` : ''; $('r-rede').hidden = !R;
      const med = ar ? 'área já medida' : E.forma === 'cir' ? `círculo de ${br(E.a, 1)} m de diâmetro` : `${E.forma === 'tri' ? 'triângulo' : 'retângulo'} de ${br(E.a, 1)} x ${br(E.b, 1)} m`;
      $('r-zap').href = 'https://wa.me/5549988740707?text=' + encodeURIComponent(['Olá! Fiz uma simulação no site.', `Chão: ${m2(ch)} m² (${med}${E.andares > 1 ? `, ${E.andares} andares` : ''})`, `Guarda-corpo: ${par ? `${m2(par)} m² (${br(E.alt, 1)} m de altura)` : 'não'}`, R ? `Trançado: ${R.nome}. Cores: ${R.nomes}` : '', `Estimativa do site: ${rs(tot)}`, 'Vou mandar fotos do espaço e a cidade.'].filter(Boolean).join('\n'));
      desenha(v); try { localStorage.setItem(KEY, JSON.stringify(E)); } catch (e) {}
    }
    const campos = { a: [1, 40], b: [1, 40], area: [1, 2000], metros: [0, 400], alt: [0, 3] };
    for (const [k, [a, b]] of Object.entries(campos)) { const c = $('c-' + k); c.value = String(E[k]).replace('.', c.type === 'range' ? '.' : ','); c.addEventListener('input', () => { E[k] = lim(c.value, a, b, E[k]); tudo(); }); c.addEventListener('change', () => { if (c.type !== 'range') c.value = String(E[k]).replace('.', ','); }); }
    f.addEventListener('submit', e => e.preventDefault());
    f.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.forma) { E.forma = b.dataset.forma; tudo(); }
      if (b.dataset.l) { const i = +b.dataset.l; E.lados[i] = E.lados[i] ? 0 : 1; tudo(); $('lado-' + i).focus(); }
      if (b.dataset.and) { E.andares = Math.min(3, Math.max(1, E.andares + +b.dataset.and)); tudo(); }
    });
    $('planta').addEventListener('click', e => { const l = e.target.dataset.lado; if (l === undefined) return; E.lados[l] = E.lados[l] ? 0 : 1; if (E.alt === 0) { E.alt = 1.1; $('c-alt').value = 1.1; } tudo(); });
    addEventListener('slackmov:rede', tudo); tudo();
  }
}
