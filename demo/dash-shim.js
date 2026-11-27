/* Minimal stand-in for the Claude "Data" artifact runtime, so the tracker page runs as a plain HTML file.
   Implements only what the page uses: dash.calc, dash.draw, dash.data, dash.params, dash.setParams.
   Datasets come from window.DASH_DATASETS = { submittals: [...] } (see data/submittals.js). */
(function () {
  const calcs = {}, draws = {}, cache = {};
  let params = {};
  try { params = JSON.parse(decodeURIComponent(location.hash.slice(1)) || '{}'); } catch (e) { params = {}; }

  function resolve(name) {
    if (cache[name]) return cache[name];
    const ds = (window.DASH_DATASETS || {})[name];
    if (ds) return (cache[name] = { status: 'ok', data: ds });
    const c = calcs[name];
    if (!c) return { status: 'error', data: [], error: 'unknown source ' + name };
    try {
      const ins = (c.inputs || []).map(i => { const r = resolve(i); if (r.status !== 'ok') throw new Error(r.error); return r.data; });
      return (cache[name] = { status: 'ok', data: c.fn.apply(null, ins) });
    } catch (e) { console.error('calc', name, e); return (cache[name] = { status: 'error', data: [], error: String(e) }); }
  }

  function render() {
    for (const k in cache) delete cache[k];
    Object.keys(draws).forEach(name => {
      document.querySelectorAll('[data-draw="' + name + '"]').forEach(el => {
        try { draws[name](el); } catch (e) { console.error('draw', name, e); }
      });
    });
  }

  let pending = false;
  function schedule() { if (pending) return; pending = true; requestAnimationFrame(() => { pending = false; render(); }); }

  window.dash = {
    calc(name, spec) { calcs[name] = spec; schedule(); },
    draw(name, fn) { draws[name] = fn; schedule(); },
    data(name) { return resolve(name); },
    params() { return Object.assign({}, params); },
    setParams(o) {
      Object.keys(o).forEach(k => { if (o[k] == null || o[k] === '') delete params[k]; else params[k] = String(o[k]); });
      try { history.replaceState(null, '', '#' + encodeURIComponent(JSON.stringify(params))); } catch (e) {}
      schedule();
    }
  };
})();
