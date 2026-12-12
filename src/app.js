import "./style.css";
import "./home.css";
import "./dashboard.css";
import { insights } from "./insights.js";
import { ribbon } from "./ribbon.js";
import {
  createIcons,
  Cpu,
  Plus,
  Table2,
  Sparkles,
  MessagesSquare,
  ArrowUp,
  X,
  CloudUpload,
  ArrowRight,
  Sigma,
  ChartNoAxesColumn,
  TrendingUp,
  TrendingDown,
} from "lucide";
import { readSheet } from "read-excel-file/browser";
import { profile, parse, lookup, missing, fmt } from "./data.js";
import { messages } from "./prompts.js";
import { wave, render } from "./charts.js";
createIcons({
  icons: {
    Cpu,
    Plus,
    Table2,
    Sparkles,
    MessagesSquare,
    ArrowUp,
    X,
    CloudUpload,
    ArrowRight,
    Sigma,
    ChartNoAxesColumn,
    TrendingUp,
    TrendingDown,
  },
});
const $ = (s) => document.querySelector(s),
  text = (s, t) => ($(s).textContent = t);
let d,
  engine,
  cloud = false,
  busy = false;
const ai = () => engine || cloud;
async function ask(task, data) {
  if (engine) {
    let out = await engine.chat.completions.create({
      messages: messages(task, data),
      temperature: 0.1,
      max_tokens: 700,
      response_format: { type: "json_object" },
    });
    return JSON.parse(out.choices[0].message.content);
  }
  const r = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ task, data }),
    signal: AbortSignal.timeout(28000),
  });
  if (!r.ok) {
    const failure = await r.json().catch(() => ({}));
    if ([401, 402, 403, 429].includes(failure.upstream)) {
      cloud = false;
      text("#status", "Локально");
      privacy();
      throw Error(
        "Облачный ИИ недоступен. В настройках можно выбрать локальную модель Qwen.",
      );
    }
    throw Error("Не удалось получить ответ модели.");
  }
  const answer = await r.json();
  text("#status", cloudName);
  return answer;
}
const demo = [["День", "Канал", "Доставки"]];
["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].forEach((day, i) =>
  ["Курьер", "Постамат", "Отделение"].forEach((c, j) =>
    demo.push([
      day,
      c,
      [
        [420, 290, 180],
        [590, 380, 230],
        [480, 300, 220],
        [730, 420, 290],
        [1040, 580, 380],
        [750, 470, 280],
        [560, 340, 210],
      ][i][j],
    ]),
  ),
);
function numbers(s) {
  return (
    s
      .replace(/(\d)[ \u00a0\u202f](?=\d{3}\b)/g, "$1")
      .match(/-?\d+(?:[.,]\d+)?/g) || []
  ).map((n) => Number(n.replace(",", ".")));
}
function display(data, name, isDemo, result) {
  landing(false);
  d = data;
  $("#report").hidden = false;
  text("#title", name);
  $("#demo").hidden = !isDemo;
  text("#size", d.rows.length + " строк · Источник");
  const info = insights(d);
  text(
    "#origin",
    isDemo && !result?.story
      ? "Главный вывод · Демо"
      : result?.story
        ? "AI-инсайт · " + (engine ? "Qwen" : cloudName)
        : "Главный вывод · По расчётам",
  );
  const stats = $("#stats");
  stats.replaceChildren();
  info.cards.forEach(([label, value, detail], i) => {
    const card = document.createElement("div");
    card.className = "stat";
    const icon = [
      "sigma",
      "chart-no-axes-column",
      "trending-up",
      "trending-down",
    ][i];
    card.innerHTML =
      '<div><i data-lucide="' +
      icon +
      '"></i><span></span></div><b></b><p></p>';
    card.querySelector("span").textContent = label;
    card.querySelector("b").textContent = fmt(value);
    card.querySelector("p").textContent = detail;
    card.querySelector("p").title = detail;
    stats.append(card);
  });
  createIcons({
    icons: { Sigma, ChartNoAxesColumn, TrendingUp, TrendingDown },
  });
  text(
    "#headline",
    isDemo && !result?.story
      ? "Пик недели — 2 000 доставок в пятницу"
      : result?.story
        ? result.story.split(/(?<=[.!?])\s+/)[0]
        : info.title,
  );
  text(
    "#story",
    isDemo && !result?.story
      ? "В пятницу доставили вдвое больше отправлений, чем в среду. Курьеры выполнили ровно половину всех доставок за неделю — 4 570 из 9 140."
      : result?.story
        ? result.story
            .split(/(?<=[.!?])\s+/)
            .slice(1)
            .join(" ")
        : info.story,
  );
  $("#question").value = "";
  render(d.charts, result?.types);
  $("#history").replaceChildren();
  $("#chips").replaceChildren();
  for (let q of ["Как рассчитана медиана?", "Какой разброс?", "Где минимум?"]) {
    let b = document.createElement("button");
    b.textContent = q;
    b.onclick = () => {
      $("#question").value = q;
      $("form").requestSubmit();
    };
    $("#chips").append(b);
  }
}
wave();
function privacy() {
  text(
    "#privacy",
    cloud
      ? "Для AI-анализа текст и фрагменты данных передаются " +
          (cloudName.includes("OpenRouter")
            ? "в OpenRouter и выбранному им провайдеру"
            : cloudName.includes("Groq")
              ? "в Groq"
              : "в OpenAI") +
          ". Используйте обезличенные данные."
      : "Данные обрабатываются на этом устройстве",
  );
}
function landing(show) {
  document.body.classList.toggle("home", show);
  $("#upload").hidden = $("#sample").hidden = !show;
  $("#report").hidden = show || !d;
  $("#new").hidden = show;
  $("#back").hidden = !d;
  text("#inputError", "");
  if (show) {
    privacy();
    ribbon();
  } else window.dispatchEvent(new Event("resize"));
  window.scrollTo(0, 0);
}
function tab(files) {
  $("#filePane").hidden = !files;
  $("#textPane").hidden = files;
  $("#files").setAttribute("aria-pressed", String(files));
  $("#words").setAttribute("aria-pressed", String(!files));
  text("#inputError", "");
  if (!files) $("textarea").focus();
}
$("#files").onclick = () => tab(true);
$("#words").onclick = () => tab(false);
$("#drop").onkeydown = (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    $("#drop input").click();
  }
};
$("#sample").onclick = () => {
  if (!busy) load(null, true);
};
$("#back").onclick = () => landing(false);
window.addEventListener("resize", () => {
  if (!$("#upload").hidden) ribbon();
});
landing(true);
let preferenceChosen = false;
let cloudName = "GPT-4.1 mini";
const ready = fetch("/api/analyze", { signal: AbortSignal.timeout(4500) })
  .then((r) => r.json())
  .then((r) => {
    if (r.enabled) {
      $("#online").hidden = false;

      cloudName =
        r.model === "openrouter/free"
          ? "OpenRouter Free"
          : r.model === "openai/gpt-oss-120b"
            ? "Groq · GPT-OSS 120B"
            : r.model
                ?.split("/")
                .pop()
                ?.replace("gpt-4.1-mini", "GPT-4.1 mini") || cloudName;
      if (preferenceChosen) return;
      cloud = true;
      text("#status", "Облачный режим");
      $("#online").hidden = false;
      privacy();
    }
  })
  .catch(() => {});
const dialog = $("dialog");
function open(id, title) {
  if (busy) return;
  for (let s of dialog.querySelectorAll("section")) s.hidden = s.id !== id;
  text("h3", title);
  text("#error", "");
  dialog.showModal();
}
dialog.onclose = privacy;
$("#new").onclick = () => {
  if (!busy) {
    tab(true);
    landing(true);
  }
};
$("#mode").onclick = () => open("settings", "Режим анализа");
$("#close").onclick = () => dialog.close();
$("#online").onclick = () => {
  engine = null;
  cloud = true;
  text("#status", "Облачный режим");
  dialog.close();
};
$("#off").onclick = () => {
  preferenceChosen = true;
  engine = null;
  cloud = false;
  text("#status", "Локально");
  dialog.close();
};
$("#local").onclick = async () => {
  preferenceChosen = true;
  try {
    if (!navigator.gpu || !(await navigator.gpu.requestAdapter()))
      throw Error();
    $("#local").disabled = true;
    const { CreateMLCEngine } = await import("@mlc-ai/web-llm");
    engine = await CreateMLCEngine("Qwen2.5-1.5B-Instruct-q4f32_1-MLC", {
      initProgressCallback: (p) =>
        text("#local", "Загрузка · " + Math.round(p.progress * 100) + "%"),
    });
    cloud = false;
    text("#status", "AI · Qwen");
    dialog.close();
  } catch {
    text(
      "#error",
      "Не удалось загрузить модель. Проверьте WebGPU, доступ к сети и память. Расчёты доступны без модели.",
    );
  } finally {
    $("#local").disabled = false;
    text("#local", "Загрузить Qwen 2.5 · около 1 ГБ");
  }
};
$("#source").onclick = () => {
  open("table", "Источник · первые 100 строк");
  let t = document.createElement("table");
  for (let row of [d.h, ...d.rows.slice(0, 100)]) {
    let tr = t.insertRow();
    for (let x of row) tr.insertCell().textContent = x;
  }
  $("#table").replaceChildren(t);
};
async function load(file, isDemo = false) {
  if (busy) return;
  busy = true;
  dialog.close();
  $("#report").hidden = true;
  $("#upload").hidden = $("#sample").hidden = true;
  $("#loading").hidden = false;
  text("#notice", "");
  try {
    await Promise.all([ready, new Promise((r) => setTimeout(r, 450))]);
    let rows = isDemo ? demo : null,
      raw = $("textarea").value.trim();
    if (file) {
      if (
        file.size > 3000000 ||
        !file.size ||
        !/[.](csv|xlsx)$/i.test(file.name)
      )
        throw Error("Выберите непустой CSV или XLSX до 3 МБ.");
      if (/xlsx$/i.test(file.name)) {
        try {
          rows = await readSheet(file);
        } catch {
          throw Error(
            "Не удалось открыть книгу. Сохраните её повторно в XLSX без пароля.",
          );
        }
      } else {
        let bytes = await file.arrayBuffer();
        raw = new TextDecoder().decode(bytes);
        if (raw.includes("�"))
          raw = new TextDecoder("windows-1251").decode(bytes);
      }
    }
    if (!rows)
      try {
        rows = parse(raw);
      } catch (e) {
        if (!ai() || file || !raw || raw.length > 10000) throw e;
        try {
          rows = (await ask("extract", raw)).rows;
          if (
            !Array.isArray(rows) ||
            rows.length < 3 ||
            rows
              .slice(1)
              .some((r) => !raw.replaceAll(",", ".").includes(String(r[1])))
          )
            throw Error();
          text("#notice", "Проверьте извлечённые значения в источнике.");
        } catch (reason) {
          if (!cloud && !engine) throw reason;
          throw e;
        }
      }
    const data = profile(rows);
    let result;
    if (ai())
      try {
        const res = await ask("story", {
          facts: data.facts.map((x) =>
            x.replace(/(\d)[ \u00a0\u202f](?=\d{3}\b)/g, "$1"),
          ),
          charts: data.charts.map(({ title, types }) => ({ title, types })),
        });
        if (
          typeof res.story !== "string" ||
          res.story.length > 520 ||
          !/[.!?]\s+\S/.test(res.story) ||
          !Array.isArray(res.types) ||
          res.types.length !== 2 ||
          res.types.some((t, i) => !data.charts[i].types.includes(t)) ||
          numbers(res.story).some(
            (n) => !numbers(data.facts.join(" ")).includes(n),
          )
        )
          throw Error();
        result = res;
      } catch {
        text(
          "#notice",
          !ai()
            ? "Облачный ИИ недоступен. Показаны локальные расчёты. В настройках можно загрузить Qwen."
            : "Ответ ИИ не прошёл проверку или модель недоступна. Показаны локальные расчёты.",
        );
      }
    display(
      data,
      isDemo
        ? "Доставки за неделю"
        : file
          ? file.name.replace(/\.[^.]+$/, "")
          : "Анализ отчёта",
      isDemo,
      result,
    );
    $("textarea").value = "";
  } catch (e) {
    busy = false;
    landing(true);
    text(
      "#inputError",
      e.message.length < 160 && !/undefined|is not/.test(e.message)
        ? e.message
        : "Проверьте формат исходных данных.",
    );
  } finally {
    busy = false;
    $("#loading").hidden = true;
  }
}
$("#run").onclick = () => load();
$("#drop input").onchange = (e) => {
  if (e.target.files[0]) load(e.target.files[0]);
  e.target.value = "";
};
$("#drop").ondragover = (e) => {
  e.preventDefault();
  $("#drop").classList.add("over");
};
$("#drop").ondragleave = () => $("#drop").classList.remove("over");
$("#drop").ondrop = (e) => {
  e.preventDefault();
  $("#drop").classList.remove("over");
  load(e.dataTransfer.files[0]);
};
$("form").onsubmit = async (e) => {
  e.preventDefault();
  let q = $("#question").value.trim();
  if (!q || busy) return;
  busy = true;
  $("#question").value = "";
  let chat = $("#history"),
    user = document.createElement("p"),
    answer = document.createElement("p");
  user.textContent = q;
  answer.textContent = "Сверяю с отчётом…";
  chat.append(user, answer);
  let value = lookup(d, q);
  const info = insights(d);
  if (/^как рассчитана медиана[?]?$/i.test(q))
    value =
      "Группировка по полю «" +
      d.dimension +
      "». Сортируем значения групп по возрастанию и берём центральное значение или среднее двух центральных. Медиана — " +
      fmt(info.median) +
      ".";
  if (/^какой разброс[?]?$/i.test(q))
    value =
      "Размах — " +
      fmt(info.gap) +
      ". Из максимума (" +
      fmt(d.max) +
      ") вычитаем минимум (" +
      fmt(d.min) +
      ").";
  if (!value && ai())
    try {
      let lines = d.rows
        .map((r) => r.join("|"))
        .sort((a, b) => score(b) - score(a))
        .slice(0, engine ? 15 : 80);
      function score(s) {
        return q
          .toLowerCase()
          .split(/\s+/)
          .filter((w) => w.length > 2 && s.toLowerCase().includes(w)).length;
      }
      let { quote } = await ask("ask", {
        question: q,
        facts: d.facts,
        columns: d.h,
        lines,
      });
      if (d.facts.includes(quote)) value = quote;
      if (lines.includes(quote)) value = d.h.join(" · ") + " → " + quote;
    } catch {
      value = "Модель недоступна. Попробуйте ещё раз или выберите вопрос ниже.";
    }
  answer.textContent = value || missing;
  busy = false;
  answer.scrollIntoView({ block: "nearest", behavior: "smooth" });
};
