// --- Configuración de grupos (según tu lista) ---
const EX_GROUPS = [
  {
    name: 'Azul',
    color: '#3b82f6',
    emoji: '🔵',
    items: [
      'Crunch (Machine)',
      'Deadlift (Smith Machine)',
      'Squat (Smith Machine)',
      'Leg Extension (Machine)',
      'Seated Leg Curl (Machine)',
    ],
  },
  {
    name: 'Rojo',
    color: '#ef4444',
    emoji: '🔴',
    items: [
      'Lat Pulldown (Cable)',
      'Bicep Curl (Dumbbell)',
      'Seated Cable Row - Bar Grip',
    ],
  },
  {
    name: 'Rosa',
    color: '#ec4899',
    emoji: '🌸',
    items: [
      'Chest Press (Machine)',
      'Chest Fly (Machine)',
      'Lateral Raise (Machine)',
      'Triceps Extension (Cable)',
      'Single Arm Triceps Pushdown (Cable)',
    ],
  },
];

function showError(msg) {
  const el = document.getElementById('error');
  el.textContent = msg;
  el.style.display = 'block';
}
function clearError() {
  const el = document.getElementById('error');
  el.textContent = '';
  el.style.display = 'none';
}
function toNumber(value) {
  if (value == null) return null;
  const s = String(value).trim().replace(',', '.');
  if (s === '') return null;
  const n = Number(s);
  return isNaN(n) ? null : n;
}
// Parseo de fecha robusto
function parseDateSmart(v) {
  if (v == null) return null;
  let s = String(v).trim();
  if (!s) return null;
  if (/\\d{4}-\\d{2}-\\d{2}T/.test(s)) {
    const d = new Date(s);
    return isNaN(d) ? null : d;
  }
  if (/^\\d{4}-\\d{2}-\\d{2}$/.test(s)) {
    const [Y, M, D] = s.split('-').map(Number);
    return new Date(Y, M - 1, D);
  }
  if (/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(s)) {
    const [d, m, y] = s.split('/').map(Number);
    const Y = y < 100 ? 2000 + y : y;
    return new Date(Y, m - 1, d);
  }
  if (/^\\d{1,2}-\\d{1,2}-\\d{2,4}$/.test(s)) {
    const [d, m, y] = s.split('-').map(Number);
    const Y = y < 100 ? 2000 + y : y;
    return new Date(Y, m - 1, d);
  }
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(s)) {
    const [m, d, Y] = s.split('/').map(Number);
    return new Date(Y, m - 1, d);
  }
  const d = new Date(s);
  return isNaN(d) ? null : d;
}
function formatDDMMYYYY(dateObj) {
  const d = String(dateObj.getDate()).padStart(2, '0');
  const m = String(dateObj.getMonth() + 1)
    .toString()
    .padStart(2, '0');
  const y = dateObj.getFullYear();
  return d + '/' + m + '/' + y;
}

function detectColumns(headers) {
  const lower = headers.map((h) => String(h || '').toLowerCase());
  const dateC = [
    'start_time',
    'date',
    'fecha',
    'fechas',
    'workout_date',
    'training_date',
    'día',
    'dia',
    'end_time',
  ];
  const weightC = [
    'weight_kg',
    'kg',
    'peso',
    'weight',
    'peso_kg',
    'kilograms',
    'kilos',
  ];
  const repsC = ['reps', 'repeticiones', 'reps_count', 'n_reps', 'repes'];
  const exC = ['exercise_title', 'ejercicio', 'exercise'];
  const rpeC = ['rpe', 'esfuerzo', 'rate_of_perceived_exertion'];
  const notesC = ['exercise_notes'];
  let iDate = -1,
    iWeight = -1,
    iReps = -1,
    iExercise = -1,
    iRPE = -1,
    iNotes = -1;
  for (let i = 0; i < lower.length; i++) {
    if (dateC.includes(lower[i])) {
      iDate = i;
      break;
    }
  }
  for (let i = 0; i < lower.length; i++) {
    if (weightC.includes(lower[i])) {
      iWeight = i;
      break;
    }
  }
  for (let i = 0; i < lower.length; i++) {
    if (repsC.includes(lower[i])) {
      iReps = i;
      break;
    }
  }
  for (let i = 0; i < lower.length; i++) {
    if (exC.includes(lower[i])) {
      iExercise = i;
      break;
    }
  }
  for (let i = 0; i < lower.length; i++) {
    if (rpeC.includes(lower[i])) {
      iRPE = i;
      break;
    }
  }
  for (let i = 0; i < lower.length; i++) {
    if (notesC.includes(lower[i])) {
      iNotes = i;
      break;
    }
  }
  if (iDate === -1) iDate = 0;
  if (iWeight === -1) iWeight = Math.min(1, headers.length - 1);
  return { iDate, iWeight, iReps, iExercise, iRPE, iNotes };
}

let chart;
let cached = { headers: [], rows: [], indices: null };

function buildAltColors(datesISO) {
  const colors = [];
  let lastISO = null;
  let useGrey = true;
  const colorGrey = 'rgba(107,114,128,0.85)';
  const colorBlue = 'rgba(59,130,246,0.85)';
  for (let i = 0; i < datesISO.length; i++) {
    if (datesISO[i] !== lastISO) {
      useGrey = !useGrey;
      lastISO = datesISO[i];
    }
    colors[i] = useGrey ? colorGrey : colorBlue;
  }
  return colors;
}
function buildBlockLabels(datesISO, labels) {
  const out = new Array(datesISO.length).fill('');
  let s = 0;
  while (s < datesISO.length) {
    let e = s;
    while (e + 1 < datesISO.length && datesISO[e + 1] === datesISO[s]) e++;
    const mid = Math.floor((s + e) / 2);
    out[mid] = labels[mid];
    s = e + 1;
  }
  return out;
}

function groupTopByDay(items) {
  const map = new Map();
  items.forEach((x) => {
    const iso = x.date.toISOString().slice(0, 10);
    if (
      !map.has(iso) ||
      (x.weight_kg != null && x.weight_kg > map.get(iso).weight)
    ) {
      map.set(iso, {
        dateISO: iso,
        dateObj: new Date(iso),
        weight: x.weight_kg,
        reps: x.reps,
      });
    }
  });
  const arr = Array.from(map.values());
  arr.sort((a, b) => a.dateISO.localeCompare(b.dateISO));
  return arr;
}
function epley1RM(w, r) {
  if (w == null || r == null) return null;
  return w * (1 + r / 30);
}

function renderChart(items) {
  const ctx = document.getElementById('chart').getContext('2d');
  if (chart) chart.destroy();

  items.sort((a, b) => a.date - b.date);
  let datesISO = items.map((x) => x.date.toISOString().slice(0, 10));
  let labelsFull = items.map((x) => formatDDMMYYYY(x.date));
  let weights = items.map((x) => x.weight_kg ?? null);
  let reps = items.map((x) => x.reps ?? null);
  let rpes = items.map((x) => x.rpe ?? null);
  let notes = items.map((x) => x.notes ?? null);

  const bgColors = buildAltColors(datesISO);
  let labelsDisplay = buildBlockLabels(datesISO, labelsFull);

  const topByDay = groupTopByDay(items);
  const e1RMperDay = topByDay.map((t) => ({
    iso: t.dateISO,
    e1: epley1RM(t.weight, t.reps),
    w: t.weight,
    r: t.reps,
  }));
  const mapE1 = new Map(e1RMperDay.map((x) => [x.iso, x.e1]));
  const mapTop = new Map(e1RMperDay.map((x) => [x.iso, { w: x.w, r: x.r }])); // para tooltip

  // Serie amarilla: 1RM estimado por sesión (para cada barra del día)
  const e1Series = datesISO.map((iso) => mapE1.get(iso) ?? null);

  // Extensión de e1RM a 3 puntos futuros (mantener último valor para que no se “corte”)
  const lastE1 = e1RMperDay.length
    ? e1RMperDay[e1RMperDay.length - 1].e1
    : null;
  labelsDisplay = labelsDisplay.concat(['—', '—', '—']);
  labelsFull = labelsFull.concat(['—', '—', '—']);
  datesISO = datesISO.concat(['f1', 'f2', 'f3']);
  weights = weights.concat([null, null, null]);
  reps = reps.concat([null, null, null]);
  rpes = rpes.concat([null, null, null]);
  notes = notes.concat([null, null, null]);
  bgColors.push(null, null, null);
  const e1Extended = e1Series.slice();
  e1Extended.push(lastE1, lastE1, lastE1);

  // Plugin: reps dentro de la barra
  const pluginLabelsInside = {
    id: 'labelsInside',
    afterDatasetsDraw(chart) {
      const { ctx } = chart;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px system-ui, -apple-system, Segoe UI';
      const meta = chart.getDatasetMeta(0);
      meta.data.forEach((bar, i) => {
        const value = reps[i];
        if (value != null && bar) {
          const { x, y, base } = bar.getProps(['x', 'y', 'base'], true);
          const centerY = y + (base - y) / 2;
          ctx.fillText(String(value), x, centerY);
        }
      });
      ctx.restore();
    },
  };

  chart = new Chart(ctx, {
    data: {
      labels: labelsDisplay,
      datasets: [
        {
          type: 'bar',
          label: 'Peso (kg)',
          data: weights,
          backgroundColor: bgColors,
          borderWidth: 1,
        },
        {
          type: 'line',
          label: '1RM estimado (Epley) por sesión',
          data: e1Extended,
          pointRadius: 0,
          pointHitRadius: 12,
          borderWidth: 2,
          borderColor: 'yellow',
          spanGaps: true,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        tooltip: {
          callbacks: {
            title: (items) => {
              if (!items || !items.length) return '';
              const i = items[0].dataIndex;
              return labelsFull[i] || '';
            },
            label: (ctx) => {
              const ds = ctx.dataset.label || '';
              if (ds.startsWith('1RM estimado')) {
                const idx = ctx.dataIndex;
                const iso = datesISO[idx];
                const e1 = ctx.parsed.y;
                const top = mapTop.get(iso);
                if (top && e1 != null) {
                  return `1RM est.: ${e1.toFixed(1)} kg  •  (top ${top.w} × ${
                    top.r
                  })`;
                }
                return `1RM est.: ${e1 != null ? e1.toFixed(1) : '—'} kg`;
              }
              const i = ctx.dataIndex;
              const r = reps[i];
              const rp = rpes[i];
              const nt = notes[i];
              const parts = [`Peso: ${ctx.parsed.y} kg`, `Reps: ${r ?? '—'}`];
              if (rp != null) parts.push(`RPE: ${rp}`);
              if (nt && String(nt).trim() !== '') parts.push(`Notas: ${nt}`);
              return parts.join('  •  ');
            },
          },
        },
        legend: { display: true },
      },
      scales: {
        x: {
          title: { display: true, text: 'Fecha (dd/mm/aaaa)' },
          ticks: { maxRotation: 0, autoSkip: false },
        },
        y: {
          title: { display: true, text: 'Peso / 1RM (kg)' },
          beginAtZero: true,
        },
      },
      animation: false,
    },
    plugins: [pluginLabelsInside],
  });

  document.getElementById(
    'meta'
  ).textContent = `Filas válidas: ${items.length}. Días: ${topByDay.length}.`;
}

function populateExerciseSelect(rows, headers, iExercise) {
  const sel = document.getElementById('exercise');
  sel.innerHTML = '';

  // Recolectar ejercicios presentes en el CSV
  const present = new Set();
  if (iExercise >= 0) {
    rows.forEach((r) => {
      const v = (r[iExercise] ?? '').toString().trim();
      if (v) present.add(v);
    });
  }

  // Añadir optgroups (Azul, Rojo, Rosa) solo con los presentes en CSV
  EX_GROUPS.forEach((group) => {
    const groupItems = group.items.filter((name) => present.has(name));
    if (groupItems.length) {
      const og = document.createElement('optgroup');
      og.label = `${group.emoji} ${group.name}`;
      groupItems.forEach((name) => {
        const opt = document.createElement('option');
        opt.value = name;
        opt.textContent = name;
        opt.style.color = group.color; // color del texto (depende del navegador)
        og.appendChild(opt);
        present.delete(name);
      });
      sel.appendChild(og);
    }
  });

  // Restantes -> Otros
  if (present.size) {
    const og = document.createElement('optgroup');
    og.label = 'Otros';
    Array.from(present)
      .sort((a, b) => a.localeCompare(b))
      .forEach((name) => {
        const opt = document.createElement('option');
        opt.value = name;
        opt.textContent = name;
        og.appendChild(opt);
      });
    sel.appendChild(og);
  }

  // Habilitar y seleccionar por defecto si existe "Chest Press (Machine)"
  if (sel.children.length) {
    sel.disabled = false;
    const def = Array.from(sel.querySelectorAll('option')).find(
      (o) => o.value.trim().toLowerCase() === 'chest press (machine)'
    );
    if (def) sel.value = def.value;
  } else {
    sel.disabled = true;
    const opt = document.createElement('option');
    opt.textContent = '— Sin columna exercise_title —';
    opt.value = '';
    sel.appendChild(opt);
  }
}

function handleCSVParsed(data, meta) {
  try {
    const headers = meta.fields || Object.keys(data[0] || {});
    if (!headers || !headers.length) {
      showError('No se detectaron cabeceras en el CSV.');
      return;
    }
    const rows = data.map((row) => headers.map((h) => row[h]));
    const indices = detectColumns(headers);
    cached = { headers, rows, indices };
    populateExerciseSelect(rows, headers, indices.iExercise);
    recompute();
  } catch (e) {
    console.error(e);
    showError('Ocurrió un error procesando el CSV. Detalle en consola.');
  }
}

function handleCSVFile(file) {
  clearError();
  Papa.parse(file, {
    header: true,
    dynamicTyping: false,
    skipEmptyLines: 'greedy',
    complete: (res) => handleCSVParsed(res.data, res.meta),
    error: (err) => {
      console.error(err);
      showError('No se pudo leer el CSV.');
    },
  });
}

function processData(rows, headers, indices, startDateStr, exerciseFilter) {
  const { iDate, iWeight, iReps, iExercise, iRPE, iNotes } = indices;
  const minDate = startDateStr
    ? new Date(startDateStr)
    : new Date('2025-08-25');
  const wanted = (exerciseFilter || '').trim().toLowerCase();
  const items = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const d = parseDateSmart(r[iDate]);
    const w = toNumber(r[iWeight]);
    const rep = iReps >= 0 ? toNumber(r[iReps]) : null;
    const rpe = iRPE >= 0 ? toNumber(r[iRPE]) : null;
    const note = iNotes >= 0 ? r[iNotes] : null;
    const ex =
      iExercise >= 0
        ? String(r[iExercise] || '')
            .trim()
            .toLowerCase()
        : '';
    if (
      d &&
      !isNaN(d) &&
      w != null &&
      d >= minDate &&
      (wanted === '' || ex === wanted)
    ) {
      items.push({
        date: d,
        weight_kg: w,
        reps: rep,
        rpe: rpe,
        notes: note,
        exercise: ex,
      });
    }
  }
  return items;
}

function recompute() {
  if (!cached.rows.length) return;
  const startDateStr =
    document.getElementById('startDate').value || '2025-08-25';
  const exerciseFilter =
    document.getElementById('exercise').value || 'Chest Press (Machine)';
  const items = processData(
    cached.rows,
    cached.headers,
    cached.indices,
    startDateStr,
    exerciseFilter
  );
  if (!items.length) {
    showError('No hay filas válidas tras aplicar filtros (fecha/ejercicio).');
  } else {
    clearError();
  }
  renderChart(items);
  document.getElementById(
    'meta'
  ).textContent = `Desde ${startDateStr} — Ejercicio: "${exerciseFilter}"`;
}

document.getElementById('csvFile').addEventListener('change', (e) => {
  const f = e.target.files?.[0];
  if (!f) return;
  handleCSVFile(f);
});
document.getElementById('startDate').addEventListener('change', recompute);
document.getElementById('exercise').addEventListener('change', recompute);
