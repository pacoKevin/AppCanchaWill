export const SERIES_COLORS = [
  '#dcebe1',
  '#e8e1f3',
  '#f4e4d2',
  '#dce8f1',
  '#f3dfe3',
  '#eee9d6',
  '#d8eceb',
  '#e9e0d5',
  '#e1e7d7',
  '#f1e1d5',
] as const

export function getSeriesColor(
  colorIndex: number | null,
  seriesId: number,
): string {
  if (colorIndex !== null && Number.isInteger(colorIndex)) {
    const normalized =
      ((colorIndex % SERIES_COLORS.length) + SERIES_COLORS.length) %
      SERIES_COLORS.length
    return SERIES_COLORS[normalized]
  }
  return SERIES_COLORS[Math.abs(seriesId) % SERIES_COLORS.length]
}
