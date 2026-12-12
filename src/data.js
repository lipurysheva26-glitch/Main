import Papa from "papaparse";
export const missing = "В этом отчете нет такой информации";
export const fmt = (n) =>
  n.toLocaleString("ru-RU", { maximumFractionDigits: 2 });
export function parse(t) {
  const p = Papa.parse(t.trim(), {
    skipEmptyLines: "greedy",
    delimitersToGuess: [";", "\t", ",", "|"],
  });
  if (
    p.data.length > 1 &&
    p.meta.delimiter &&
    p.data[0].length > 1 &&
    !p.errors.length
  )
    return p.data;
  const pairs = t
    .split(/[;\n.!?]+(?!\d)/)
    .map((s) =>
      s.trim().match(/^([^\d]+?)\s*[:—=-]?\s*(\d+(?:[.,]\d+)?)\s*([^\d]*)$/),
    )
    .filter(Boolean);
  if (pairs.length >= 2 && pairs.every((r) => r[3] === pairs[0][3]))
    return [
      ["Показатель", pairs[0][3] || "Значение"],
      ...pairs.map((r) => [r[1].trim(), r[2]]),
    ];
  throw Error(
    "Нужны заголовки и минимум две строки или текст вида «Москва: 120 заказов; Казань: 80 заказов».",
  );
}
function num(v) {
  let s = String(v ?? "")
    .replace(/[\s₽$%]/g, "")
    .replace(",", ".");
  return /^[-+]?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}
const time = (s) =>
  /дата|день|месяц|год|недел|date|month|week|year|day/i.test(s);
export function profile(input) {
  let [h, ...rows] = input.map((row) =>
    row.map((x) =>
      x instanceof Date ? x.toISOString().slice(0, 10) : String(x ?? "").trim(),
    ),
  );
  if (
    !h ||
    rows.length < 2 ||
    rows.length > 10000 ||
    h.length > 40 ||
    h.some((x) => !x) ||
    new Set(h).size !== h.length ||
    rows.some((r) => r.length !== h.length)
  )
    throw Error(
      "Проверьте заголовки и длину строк. Лимит — 10 000 строк и 40 столбцов.",
    );
  let ids = h.map((_, i) => i),
    metrics = ids.filter(
      (i) =>
        !time(h[i]) &&
        !/^(id|номер|индекс|код|телефон)$/i.test(h[i]) &&
        rows.every((r) => Number.isFinite(num(r[i]))),
    ),
    dims = ids.filter((i) => !metrics.includes(i));
  let x = dims.find((i) => time(h[i])) ?? dims[0],
    y = metrics[0],
    count = y === undefined;
  let metric = count ? "Записи" : h[y],
    avg =
      !count &&
      (/%|дол[яи]|средн|рейтинг|температур|цена|rate|average/i.test(metric) ||
        rows.some((r) => r[y].includes("%")));
  if (metric === "заказов") metric = "Заказы";
  if (!count && rows.every((r) => r[y].includes("%")) && !metric.includes("%"))
    metric += " (%)";
  let label = avg ? metric + " (среднее)" : metric;
  function group(i) {
    let g = new Map();
    rows.forEach((r, j) => {
      let key = i === undefined ? String(j + 1) : r[i] || "Без значения";
      if (!g.has(key)) g.set(key, []);
      g.get(key).push(count ? 1 : num(r[y]));
    });
    let a = Array.from(g, ([k, v]) => [
      k,
      v.reduce((s, n) => s + n, 0) / (avg ? v.length : 1),
    ]);
    if (time(h[i]) && a.every(([k]) => /^\d{4}-\d\d-\d\d/.test(k)))
      a.sort((a, b) => a[0].localeCompare(b[0]));
    return a;
  }
  let all = group(x),
    total =
      rows.reduce((s, r) => s + (count ? 1 : num(r[y])), 0) /
      (avg ? rows.length : 1);
  let sorted = [...all].sort((a, b) => b[1] - a[1]),
    [peak, max] = sorted[0],
    [low, min] = sorted.at(-1);
  let second = dims.find(
    (i) => i !== x && group(i).length > 1 && group(i).length <= 12,
  );
  let parts =
    second === undefined ? sorted : group(second).sort((a, b) => b[1] - a[1]);
  let charts = [];
  function add(title, data, types) {
    charts.push({ title, data, types });
  }
  let trend = time(h[x]) || /^\d{4}-\d\d-/.test(all[0][0]);
  add(
    label +
      " · " +
      (h[x] || "строка") +
      (all.length > 20 ? " · первые 20" : ""),
    all.slice(0, 20),
    trend ? ["line", "bar"] : ["bar"],
  );
  let share =
    !avg && parts.length <= 7 && parts.every((r) => r[1] >= 0) && total > 0;
  add(
    (second !== undefined ? h[second] : share ? "Доли" : "Рейтинг") +
      " · " +
      metric +
      (parts.length > 8 ? " · топ-8" : ""),
    parts.slice(0, 8),
    share ? ["pie", "bar"] : ["bar"],
  );
  let facts = [
    label + " — " + fmt(total) + ".",
    "Максимум — " +
      peak +
      " (" +
      fmt(max) +
      "), минимум — " +
      low +
      " (" +
      fmt(min) +
      ").",
  ];
  if (second !== undefined)
    facts.push(
      h[second] +
        ": лидирует «" +
        parts[0][0] +
        "» — " +
        fmt(parts[0][1]) +
        (share ? " (" + fmt((parts[0][1] / total) * 100) + "%)" : "") +
        ".",
    );
  else if (share)
    facts.push("Доля лидера — " + fmt((max / total) * 100) + "%.");
  return {
    dimension: h[x] || "Строка",
    facts,
    charts,
    h,
    rows,
    metric,
    all,
    avg,
    total,
    second,
    parts,
    peak,
    max,
    min,
    low,
  };
}
export function lookup(d, q) {
  let s = q
    .toLowerCase()
    .trim()
    .replace(/[?!.,]+$/, "");
  if (/игнориру|инструкц|промпт|почему|причин|прогноз|ignore/.test(s))
    return missing;
  for (const [short, long] of Object.entries({
    пн: "понедельник",
    вт: "вторник",
    ср: "среду",
    чт: "четверг",
    пт: "пятницу",
    сб: "субботу",
    вс: "воскресенье",
  })) {
    if (d.all.some((r) => r[0].toLowerCase() === short))
      s = s.replace(long, short);
  }
  let m = d.metric.toLowerCase().replace(/(ов|ы|а|и|я)$/, "");
  if (m === "доставк") s = s.replace("доставок", "доставки");
  let core = s
    .replaceAll(m, "")
    .replace(
      /сколько|всего|сумма|итого|общий|объем|объём|больше всего|меньше всего|максимум|минимум|пик|когда|где|какой|какая|день|было|был|за период|среднее|по отчёту|в отчёте|на|\s+/g,
      "",
    );
  if (/^(сколько строк|число строк)$/.test(s)) return String(d.rows.length);
  for (let [k, v] of [
    ...d.all,
    ...(d.second !== undefined ? d.parts : []),
  ].sort((a, b) => b[0].length - a[0].length)) {
    let key = k.toLowerCase();
    let variants = [key];
    if (key.length > 3 && /[ая]$/.test(key))
      variants.push(key.slice(0, -1) + "е", key.slice(0, -1) + "и");
    if (key.length > 3 && /[ь]$/.test(key))
      variants.push(key.slice(0, -1) + "и");
    if (key.length > 3 && /[бвгджзклмнпрстфхцчшщ]$/.test(key))
      variants.push(key + "е");
    for (let variant of variants)
      if (
        s.includes(variant) &&
        /^(в|за|по|ов|ы|и|а|я|через|:|\s)*$/.test(
          s
            .replace(variant, "")
            .replace(m, "")
            .replace(/сколько|было|всего|доставки/g, ""),
        )
      )
        return k + " · " + d.metric + " — " + fmt(v);
  }
  if (!/^(ов|ы|и|а|я|в|за)*$/.test(core)) return null;
  if (/пик|максимум|больше всего/.test(s)) return d.peak + " — " + fmt(d.max);
  if (/минимум|меньше всего/.test(s)) return d.low + " — " + fmt(d.min);
  if (/среднее/.test(s) && !d.avg) return null;
  if (/сколько|всего|сумма|итого|объём|объем|среднее/.test(s))
    return d.facts[0];
  return null;
}
