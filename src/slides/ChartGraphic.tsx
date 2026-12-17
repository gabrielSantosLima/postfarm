import type { ChartElement, Deck } from "../model/types";
import { THEMES } from "../themes/themes";

export function ChartGraphic({ element, deck }: { element: ChartElement; deck: Deck }) {
  const theme = THEMES[deck.themeId];
  const values = element.values.map(Number).filter((value) => Number.isFinite(value));
  const labels = element.labels;
  const max = Math.max(...values, 1);

  if (element.chart === "stat") {
    return (
      <div className="stage-chart-stat">
        <span>{values[0] ?? 0}%</span>
        <small>{labels[0] ?? ""}</small>
      </div>
    );
  }

  if (element.chart === "line") {
    const min = Math.min(...values, 0);
    const range = max - min || 1;
    const points = values
      .map((value, index) => {
        const x = values.length === 1 ? 50 : (index / (values.length - 1)) * 100;
        const y = 50 - ((value - min) / range) * 40;
        return `${x},${y}`;
      })
      .join(" ");
    return (
      <svg
        className="stage-chart-svg"
        viewBox="0 0 100 60"
        preserveAspectRatio="none"
        role="img"
        aria-label={element.title || "Line chart"}
      >
        <line x1="0" y1="50" x2="100" y2="50" stroke={theme.border} strokeWidth="0.6" />
        <polyline
          points={points}
          fill="none"
          stroke={theme.chart[0]}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {values.map((value, index) => {
          const x = values.length === 1 ? 50 : (index / (values.length - 1)) * 100;
          const y = 50 - ((value - min) / range) * 40;
          return <circle key={index} cx={x} cy={y} r="1.6" fill={theme.chart[1]} />;
        })}
      </svg>
    );
  }

  if (element.chart === "donut") {
    const total = values.reduce((sum, value) => sum + Math.max(0, value), 0) || 1;
    const circumference = 2 * Math.PI * 20;
    const first = Math.max(0, values[0] ?? 0);
    const segments = values.map((value, index) => {
      const fraction = Math.max(0, value) / total;
      return {
        dash: fraction * circumference,
        color: theme.chart[index % theme.chart.length] ?? theme.accent,
      };
    });
    let offset = 0;
    return (
      <svg
        className="stage-chart-svg stage-chart-svg-contained"
        viewBox="0 0 100 60"
        role="img"
        aria-label={element.title || "Donut chart"}
      >
        <circle cx="50" cy="30" r="20" fill="none" stroke={theme.border} strokeWidth="11" />
        {segments.map((segment, index) => {
          const dashArray = `${segment.dash} ${circumference - segment.dash}`;
          const elementNode = (
            <circle
              key={index}
              cx="50"
              cy="30"
              r="20"
              fill="none"
              stroke={segment.color}
              strokeWidth="11"
              strokeDasharray={dashArray}
              strokeDashoffset={-offset}
              transform="rotate(-90 50 30)"
            />
          );
          offset += segment.dash;
          return elementNode;
        })}
        <text x="50" y="34" textAnchor="middle" fontSize="11" fontWeight="800" fill={theme.text}>
          {Math.round((first / total) * 100)}%
        </text>
      </svg>
    );
  }

  const positiveValues = values.map((value) => Math.max(0, value));
  const barsMax = Math.max(...positiveValues, 1);
  const count = positiveValues.length || 1;
  const barWidth = 100 / count;
  return (
    <svg
      className="stage-chart-svg"
      viewBox="0 0 100 60"
      preserveAspectRatio="none"
      role="img"
      aria-label={element.title || "Bar chart"}
    >
      <line x1="0" y1="50" x2="100" y2="50" stroke={theme.border} strokeWidth="0.6" />
      {positiveValues.map((value, index) => {
        const height = (value / barsMax) * 40;
        return (
          <rect
            key={index}
            x={index * barWidth + 2}
            y={50 - height}
            width={Math.max(barWidth - 4, 1)}
            height={height}
            fill={theme.chart[index % theme.chart.length] ?? theme.accent}
          />
        );
      })}
    </svg>
  );
}
