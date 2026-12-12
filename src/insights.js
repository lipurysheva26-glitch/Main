import { fmt } from "./data.js";
export function insights(d) {
  const ordered = d.all.map((r) => r[1]).sort((a, b) => a - b);
  const n = ordered.length,
    mid = Math.floor(n / 2);
  const median = n % 2 ? ordered[mid] : (ordered[mid - 1] + ordered[mid]) / 2;
  const gap = d.max - d.min;
  const tie = d.max === d.min;
  const leaders = d.all.filter((r) => r[1] === d.max);
  const joinNames = (groups) =>
    groups
      .slice(0, 2)
      .map((r) => r[0])
      .join(", ") + (groups.length > 2 ? " и ещё " + (groups.length - 2) : "");
  const names = joinNames(leaders);
  const lows = joinNames(d.all.filter((r) => r[1] === d.min));
  const title =
    n === 1
      ? d.peak + " · " + fmt(d.max)
      : tie
        ? "Все группы равны — по " + fmt(d.max)
        : names + " — " + fmt(d.max);
  const share =
    !d.avg && d.total > 0 && ordered[0] >= 0 && leaders.length === 1;
  const first =
    n === 1
      ? "В отчёте только одна группа."
      : tie
        ? "Разницы между группами нет."
        : share
          ? "Доля лидера — " +
            fmt((d.max / d.total) * 100) +
            "% от общего объёма."
          : "Разница между максимумом и минимумом — " + fmt(gap) + ".";
  const second =
    n === 1
      ? "Для сравнения добавьте ещё одну."
      : tie
        ? "Число групп — " + n + "."
        : d.second !== undefined
          ? d.facts[2]
          : "Минимум — " + lows + " (" + fmt(d.min) + ").";
  return {
    median,
    gap,
    title,
    story: first + " " + second,
    cards: [
      [d.avg ? "Среднее" : "Всего", d.total, d.metric],
      [
        "Медиана",
        median,
        d.dimension +
          " · " +
          n +
          " " +
          (n % 10 === 1 && n % 100 !== 11
            ? "группа"
            : n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14)
              ? "группы"
              : "групп"),
      ],
      ["Максимум", d.max, tie && n > 1 ? "Все группы" : names],
      ["Минимум", d.min, tie && n > 1 ? "Все группы" : lows],
    ],
  };
}
