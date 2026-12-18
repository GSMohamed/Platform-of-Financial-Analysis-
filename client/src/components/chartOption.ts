import * as echarts from 'echarts'
import type { ChartConfig, ChartData } from '../api/types'

export const DEFAULT_PALETTE = ['#22d3a5', '#5b8cff', '#f5c469', '#ff6b7a', '#a78bfa', '#38bdf8']

/** Build a complete ECharts option from an in-app chart config + aggregated data. */
export function buildEChartsOption(chart: ChartConfig, data: ChartData): echarts.EChartsOption {
  const opts = (chart.options || {}) as Record<string, unknown>
  const showLegend = Boolean(opts.legend) && chart.type !== 'pie'
  const smooth = Boolean(opts.smooth)
  const stacking = Boolean(opts.stacking)
  const palette = chart.colors?.length ? chart.colors : DEFAULT_PALETTE

  const base: echarts.EChartsOption = {
    backgroundColor: 'transparent',
    textStyle: { color: '#9fb0d0', fontFamily: 'Segoe UI, Tahoma, Arial' },
    grid: { left: 50, right: 24, top: 42, bottom: 46 },
    tooltip: { trigger: chart.type === 'pie' ? 'item' : 'axis', backgroundColor: '#14203a', borderColor: '#23355a', textStyle: { color: '#e8eefc' } },
  }

  if (chart.type === 'pie') {
    return {
      ...base,
      tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
      legend: { bottom: 0, textStyle: { color: '#9fb0d0' }, type: 'scroll' },
      series: [
        {
          name: chart.title,
          type: 'pie',
          radius: ['42%', '68%'],
          center: ['50%', '44%'],
          avoidLabelOverlap: true,
          itemStyle: { borderRadius: 6, borderColor: '#101a2e', borderWidth: 2 },
          label: { show: true, color: '#e8eefc' },
          data: data.pie,
        },
      ],
    }
  }

  const series = data.series.map((s) => ({
    name: s.name,
    type: chart.type === 'scatter' ? 'scatter' : (chart.type === 'area' ? 'line' : chart.type),
    smooth,
    symbolSize: chart.type === 'scatter' ? 9 : 5,
    areaStyle: chart.type === 'area' ? { opacity: 0.25 } : undefined,
    stack: stacking && chart.type !== 'scatter' ? 'total' : undefined,
    emphasis: { focus: 'series' },
    data: s.data,
  })) as unknown as echarts.SeriesOption[]

  const xLabels = data.x.map((v) => (v === null || v === undefined ? '—' : String(v)))

  return {
    ...base,
    color: palette,
    legend: showLegend ? { top: 4, textStyle: { color: '#9fb0d0' } } : undefined,
    xAxis: {
      type: 'category',
      data: xLabels,
      axisLine: { lineStyle: { color: '#23355a' } },
      axisLabel: { color: '#9fb0d0', rotate: xLabels.length > 8 ? 35 : 0 },
    },
    yAxis: {
      type: 'value',
      axisLine: { show: false },
      splitLine: { lineStyle: { color: 'rgba(35,53,90,0.5)' } },
      axisLabel: { color: '#9fb0d0', formatter: (v: number) => compact(v) },
    },
    series,
  }
}

export function compact(v: number): string {
  const abs = Math.abs(v)
  if (abs >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`
  if (abs >= 1_000) return `${(v / 1_000).toFixed(1)}K`
  return String(v)
}

export function money(v: number | null | undefined): string {
  if (v === null || v === undefined) return '—'
  return v.toLocaleString(undefined, { maximumFractionDigits: 2 })
}

export function pct(v: number | null | undefined): string {
  if (v === null || v === undefined) return '—'
  return `${v.toLocaleString(undefined, { maximumFractionDigits: 2 })}%`
}
