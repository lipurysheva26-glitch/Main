import * as E from "echarts/core";
import { LineChart, BarChart, PieChart } from "echarts/charts";
import {
  TooltipComponent,
  GridComponent,
  LegendComponent,
} from "echarts/components";
import { SVGRenderer } from "echarts/renderers";
import { fmt } from "./data.js";
E.use([
  LineChart,
  BarChart,
  PieChart,
  TooltipComponent,
  GridComponent,
  LegendComponent,
  SVGRenderer,
]);
let instances = [];
export function render(charts, types = []) {
  instances.forEach((c) => c.dispose());
  const holder = document.querySelector("#charts");
  holder.replaceChildren();
  instances = charts.map(({ title, data, types: valid }, i) => {
    let fig = document.createElement("figure");
    fig.innerHTML =
      '<div class="row"><figcaption></figcaption><button title="Сменить вид графика"></button></div><div class="plot"></div>';
    fig.querySelector("figcaption").textContent = title;
    holder.append(fig);
    let c = E.init(fig.lastChild, null, { renderer: "svg" }),
      button = fig.querySelector("button");
    let type = valid.includes(types[i]) ? types[i] : valid[0];
    function draw() {
      const pie = type === "pie",
        line = type === "line",
        color = [
          "#4656fa",
          "#35bfac",
          "#ffb254",
          "#a18af7",
          "#ec708e",
          "#73bcff",
          "#929db5",
        ];
      button.hidden = valid.length === 1;
      button.textContent =
        { pie: "Кольцо", line: "Линия", bar: "Столбцы" }[type] + " ⇄";
      let narrow = c.getWidth() < 400;
      const total = data.reduce((sum, r) => sum + r[1], 0);
      const leading = Math.max(...data.map((r) => r[1]));
      c.setOption(
        {
          color,
          textStyle: { fontFamily: "Manrope", color: "#737c94" },
          tooltip: {
            trigger: pie ? "item" : "axis",
            renderMode: "richText",
            confine: true,
            valueFormatter: fmt,
          },
          legend: pie
            ? {
                selectedMode: false,
                orient: "vertical",
                right: narrow ? 0 : "6%",
                top: "middle",
                icon: "circle",
                itemGap: data.length > 5 ? 9 : 16,
                itemWidth: 10,
                textStyle: { width: narrow ? 100 : 165, overflow: "truncate" },
                formatter: (k) =>
                  k + "   " + fmt(data.find((r) => r[0] === k)[1]),
              }
            : undefined,
          grid: { left: 8, right: 15, top: 15, bottom: 8, containLabel: true },
          xAxis: pie
            ? undefined
            : {
                type: "category",
                data: data.map((r) => r[0]),
                axisLine: { show: false },
                axisTick: { show: false },
                axisLabel: { width: 70, overflow: "truncate", margin: 14 },
              },
          yAxis: pie
            ? undefined
            : {
                type: "value",
                splitLine: { lineStyle: { type: "dashed", color: "#e4e8f2" } },
              },
          series: [
            pie
              ? {
                  type,
                  radius: ["54%", "78%"],
                  center: ["26%", "50%"],
                  avoidLabelOverlap: false,
                  itemStyle: {
                    borderRadius: 6,
                    borderColor: "#fff",
                    borderWidth: 3,
                  },
                  label: {
                    show: true,
                    position: "center",
                    formatter: (p) =>
                      p.dataIndex === 0
                        ? "{big|" +
                          fmt((leading / total) * 100) +
                          "%}\nмакс. доля"
                        : "",
                    rich: {
                      big: { fontSize: 18, fontWeight: 800, lineHeight: 23 },
                    },
                    fontSize: 11,
                    lineHeight: 18,
                    fontWeight: 800,
                    color: "#26315c",
                  },
                  emphasis: { scale: false },
                  data: data.map(([name, value]) => ({ name, value })),
                }
              : {
                  type,
                  data: data.map((r) => r[1]),
                  barMaxWidth: 45,
                  smooth: 0.22,
                  symbolSize: 9,
                  lineStyle: { width: 3 },
                  itemStyle: { borderRadius: [7, 7, 0, 0] },
                  areaStyle: line
                    ? {
                        color: new E.graphic.LinearGradient(0, 0, 0, 1, [
                          { offset: 0, color: "#6575ff66" },
                          { offset: 1, color: "#6575ff00" },
                        ]),
                      }
                    : undefined,
                },
          ],
        },
        true,
      );
    }
    button.onclick = () => {
      type = valid.find((t) => t !== type);
      draw();
    };
    draw();
    return c;
  });
}
window.onresize = () => instances.forEach((c) => c.resize());
export function wave() {
  let el = document.querySelector("article canvas"),
    ctx = el.getContext("2d");
  el.width = 2240;
  el.height = 440;
  ctx.scale(2, 2);
  for (let j = 0; j < 68; j++)
    for (let x = 510; x < 1120; x += 3) {
      let t = j / 68,
        y =
          108 +
          68 * Math.sin(x / 69 + t * 3) +
          46 * Math.cos(x / 73 - t * 2) +
          130 * (t - 0.5);
      ctx.fillStyle =
        "rgba(255,255,255," +
        Math.max(0, ((x - 560) / 610) * (0.4 + 0.55 * t)) +
        ")";
      ctx.beginPath();
      ctx.arc(x, y, 0.55 + t * 0.65, 0, 7);
      ctx.fill();
    }
}
