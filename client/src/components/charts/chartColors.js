// One color per property on the Compare page, in the order of the comparison:
// its dot in the chart and in the table (green, dark gold, sage)
export const CHART_COLORS = ['#244B43', '#C8923C', '#8AA99D']

export function propertyColor(index) {
  return CHART_COLORS[index % CHART_COLORS.length]
}
