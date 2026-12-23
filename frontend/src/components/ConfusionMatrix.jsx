function shortLabel(label) {
  if (label === 'Needs Improvement') return 'Needs Impr.';
  return label;
}

export default function ConfusionMatrix({ confusionMatrix, modelName }) {
  if (!confusionMatrix || !Array.isArray(confusionMatrix.matrix)) {
    return null;
  }

  const { labels, matrix } = confusionMatrix;
  const maxVal = Math.max(1, ...matrix.flat());

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-ink-secondary">
          Rows: Actual · Columns: Predicted ({modelName})
        </p>
        <div className="flex items-center gap-1.5 text-[11px] text-ink-secondary">
          <span>Low</span>
          <span className="h-2 w-16 rounded-full bg-gradient-to-r from-primary-soft via-blue-400 to-royal-blue" />
          <span>High</span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[440px] border-separate border-spacing-1.5 text-center">
          <thead>
            <tr>
              <th className="w-28 px-2 py-1 text-left text-xs font-medium text-ink-secondary">
                Actual \ Pred
              </th>
              {labels.map((label) => (
                <th
                  key={label}
                  className="px-2 py-1.5 text-xs font-medium text-ink-primary"
                  title={label}
                >
                  {shortLabel(label)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.map((row, rowIdx) => {
              const rowTotal = row.reduce((acc, v) => acc + v, 0);
              return (
                <tr key={labels[rowIdx]}>
                  <th
                    scope="row"
                    className="px-2 py-2 text-left text-xs font-medium text-ink-primary"
                    title={labels[rowIdx]}
                  >
                    {shortLabel(labels[rowIdx])}
                  </th>
                  {row.map((val, colIdx) => {
                    const intensity = val / maxVal;
                    const isDiagonal = rowIdx === colIdx;
                    const pct = rowTotal > 0 ? Math.round((val / rowTotal) * 100) : 0;

                    const bgStyle = isDiagonal
                      ? `rgba(37, 99, 235, ${Math.max(0.14, 0.14 + intensity * 0.82)})`
                      : val > 0
                      ? `rgba(185, 26, 36, ${Math.max(0.1, 0.1 + intensity * 0.55)})`
                      : '#f8fafc';

                    const textColor =
                      (isDiagonal && intensity > 0.42) || (!isDiagonal && intensity > 0.5)
                        ? 'text-white'
                        : 'text-ink-primary';

                    return (
                      <td
                        key={`${rowIdx}-${colIdx}`}
                        className={`rounded border border-border-subtle px-3 py-3 transition-colors duration-150 ${textColor}`}
                        style={{ backgroundColor: bgStyle }}
                        title={`Actual: ${labels[rowIdx]} | Predicted: ${labels[colIdx]} | Count: ${val} (${pct}%)`}
                      >
                        <div className="font-mono text-sm font-medium tabular-nums">{val}</div>
                        <div className="font-mono text-[10px] opacity-80 tabular-nums">{pct}%</div>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
