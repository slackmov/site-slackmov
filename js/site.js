/* Menu do celular e pedido de orçamento que vira mensagem de WhatsApp */
{
  const FONE = '5549988740707';
  const abre = document.querySelector('.abre'), menu = document.querySelector('.menu');
  if (abre) {
    const muda = v => { menu.classList.toggle('on', v); abre.setAttribute('aria-expanded', v); };
    abre.addEventListener('click', () => muda(!menu.classList.contains('on')));
    menu.addEventListener('click', e => e.target.closest('a') && muda(false));
    addEventListener('keydown', e => e.key === 'Escape' && muda(false));
  }
  const sub = document.querySelector('.sub'), bt = document.getElementById('abre-tipos');
  if (sub) {
    const poe = v => { sub.classList.toggle('on', v); bt.setAttribute('aria-expanded', v); };
    bt.addEventListener('click', () => poe(!sub.classList.contains('on')));
    document.addEventListener('click', e => { if (!sub.contains(e.target) || e.target.closest('.sub a')) poe(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && sub.classList.contains('on')) { poe(false); bt.focus(); } });
  }
  const f = document.getElementById('pedido');
  if (f) {
    const envia = document.getElementById('enviar'), KEY = 'slackmov-pedido';
    try { // guarda o rascunho só neste navegador
      const d = JSON.parse(localStorage.getItem(KEY) || '{}');
      for (const [k, v] of Object.entries(d)) {
        const c = f.elements[k]; if (c) c.value = v;
      }
    } catch (e) {}
    const monta = () => {
      const d = Object.fromEntries(new FormData(f)), t = [];
      t.push('Olá! ' + (d.nome ? 'Sou ' + d.nome.trim() + '. ' : '') + 'Quero um orçamento de rede suspensa.');
      if (d.lugar) t.push('Para: ' + d.lugar);
      if (d.cidade) t.push('Cidade: ' + d.cidade.trim());
      if (d.fixa) t.push('Onde prender: ' + d.fixa);
      if (d.area) t.push('Tamanho aproximado: ' + d.area.trim());
      t.push('Vou mandar fotos do espaço.');
      envia.href = 'https://wa.me/' + FONE + '?text=' + encodeURIComponent(t.join('\n'));
      try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {}
    };
    f.addEventListener('input', monta); f.addEventListener('submit', e => { e.preventDefault(); envia.click(); }); monta();
  }
}
