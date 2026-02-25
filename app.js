(() => {
  const displayResult  = document.getElementById('resultado');
  const displayFormula = document.getElementById('formula');
  const html           = document.documentElement;
  const themeBtn       = document.getElementById('theme-toggle');

  // ── Estado ────────────────────────────────────────────────
  let expresion    = '';
  let formula      = '';
  let acabaDeIgual = false;

  // ── Tema claro / oscuro ───────────────────────────────────
  const temaGuardado = localStorage.getItem('calc-tema') || 'dark';
  html.setAttribute('data-theme', temaGuardado);

  themeBtn.addEventListener('click', () => {
    const actual  = html.getAttribute('data-theme');
    const nuevo   = actual === 'dark' ? 'light' : 'dark';
    html.setAttribute('data-theme', nuevo);
    localStorage.setItem('calc-tema', nuevo);
    reproducirSonido('tema');
  });

  // ── Audio (Web Audio API) ─────────────────────────────────
  let audioCtx = null;

  function getCtx() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    return audioCtx;
  }

  /**
   * Genera un sonido sintético corto.
   * @param {string} tipo - 'numero' | 'operador' | 'igual' | 'borrar' | 'limpiar' | 'tema'
   */
  function reproducirSonido(tipo) {
    try {
      const ctx = getCtx();

      const osc  = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      const ahora = ctx.currentTime;

      const config = {
        numero:   { type: 'sine',     freq: 880,  duracion: 0.07, volumen: 0.12 },
        operador: { type: 'triangle', freq: 660,  duracion: 0.09, volumen: 0.14 },
        igual:    { type: 'sine',     freq: 1100, duracion: 0.18, volumen: 0.18 },
        borrar:   { type: 'sawtooth', freq: 330,  duracion: 0.08, volumen: 0.10 },
        limpiar:  { type: 'sawtooth', freq: 220,  duracion: 0.12, volumen: 0.12 },
        tema:     { type: 'sine',     freq: 740,  duracion: 0.14, volumen: 0.10 },
        error:    { type: 'square',   freq: 150,  duracion: 0.20, volumen: 0.14 },
      };

      const c = config[tipo] || config.numero;

      osc.type = c.type;

      // Para "igual" hacemos un pequeño chirp ascendente
      if (tipo === 'igual') {
        osc.frequency.setValueAtTime(c.freq * 0.85, ahora);
        osc.frequency.linearRampToValueAtTime(c.freq, ahora + c.duracion * 0.6);
      } else {
        osc.frequency.setValueAtTime(c.freq, ahora);
      }

      gain.gain.setValueAtTime(c.volumen, ahora);
      gain.gain.exponentialRampToValueAtTime(0.0001, ahora + c.duracion);

      osc.start(ahora);
      osc.stop(ahora + c.duracion);
    } catch (_) {
      // Silencio si el navegador bloquea el audio
    }
  }

  // ── Helpers ───────────────────────────────────────────────
  const operadores   = ['+', '-', '*', '/', '%'];
  const esOperador   = c => operadores.includes(c);
  const ultimoCar    = () => expresion.slice(-1);

  function setDisplay(valor, formText) {
    const len = String(valor).length;
    displayResult.style.fontSize = len > 12 ? '1.4rem' : len > 9 ? '1.8rem' : '2.4rem';
    displayResult.textContent  = valor;
    displayFormula.textContent = formText ?? formula;

    displayResult.classList.remove('animar');
    void displayResult.offsetWidth;
    displayResult.classList.add('animar');
  }

  // ── Acciones ──────────────────────────────────────────────
  function agregarNumero(num) {
    if (acabaDeIgual && !esOperador(num)) {
      expresion = '';
      formula   = '';
    }
    acabaDeIgual = false;

    if (num === '.') {
      const partes = expresion.split(/[\+\-\*\/\%]/);
      if (partes.at(-1).includes('.')) return;
      if (partes.at(-1) === '') expresion += '0';
      formula += '.';
    } else {
      formula += num;
    }

    expresion += num;
    setDisplay(formula);
    reproducirSonido('numero');
  }

  function agregarOperador(op) {
    if (expresion === '' && op !== '-') return;

    if (esOperador(ultimoCar())) {
      expresion = expresion.slice(0, -1);
      formula   = formula.slice(0, -1);
    }

    const simbolos = { '+':'+', '-':'−', '*':'×', '/':'÷', '%':'%' };
    expresion += op;
    formula   += simbolos[op];
    acabaDeIgual = false;
    setDisplay(formula);
    reproducirSonido('operador');
  }

  function calcular() {
    if (!expresion || esOperador(ultimoCar())) return;

    try {
      const resultado  = Function('"use strict"; return (' + expresion + ')')();
      const formateado = Number.isFinite(resultado)
        ? parseFloat(resultado.toFixed(10))
        : resultado;

      setDisplay(formateado, formula + ' =');
      expresion    = String(formateado);
      formula      = String(formateado);
      acabaDeIgual = true;
      reproducirSonido('igual');
    } catch {
      setDisplay('Error', formula);
      expresion = '';
      formula   = '';
      reproducirSonido('error');
    }
  }

  function borrarUltimo() {
    if (acabaDeIgual) { limpiar(); return; }
    expresion = expresion.slice(0, -1);
    formula   = formula.slice(0, -1);
    setDisplay(formula || '0', formula || '');
    reproducirSonido('borrar');
  }

  function limpiar() {
    expresion    = '';
    formula      = '';
    acabaDeIgual = false;
    setDisplay('0', '');
    reproducirSonido('limpiar');
  }

  // ── Eventos — botones ──────────────────────────────────────
  document.querySelectorAll('[data-num]').forEach(btn => {
    btn.addEventListener('click', () => agregarNumero(btn.dataset.num));
  });

  document.querySelectorAll('[data-op]').forEach(btn => {
    btn.addEventListener('click', () => agregarOperador(btn.dataset.op));
  });

  document.getElementById('btn-igual').addEventListener('click', calcular);
  document.getElementById('btn-c').addEventListener('click', limpiar);
  document.getElementById('btn-borrar').addEventListener('click', borrarUltimo);

  // ── Eventos — teclado ──────────────────────────────────────
  const teclaMap = {
    '0':'0','1':'1','2':'2','3':'3','4':'4',
    '5':'5','6':'6','7':'7','8':'8','9':'9',
    '.':'.', ',':'.'
  };
  const opMap = { '+':'+', '-':'-', '*':'*', '/':'/', '%':'%' };

  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;

    if      (teclaMap[k])                     { e.preventDefault(); agregarNumero(teclaMap[k]); }
    else if (opMap[k])                         { e.preventDefault(); agregarOperador(opMap[k]); }
    else if (k === 'Enter' || k === '=')       { e.preventDefault(); calcular(); }
    else if (k === 'Backspace')                { e.preventDefault(); borrarUltimo(); }
    else if (k === 'Escape' || k === 'Delete') { e.preventDefault(); limpiar(); }
  });

})();