'use client';

import ReactECharts from 'echarts-for-react';

type Point = { date: string; value: number };

export function RevenueChart({
  revenue,
  offline,
  online,
}: {
  revenue: Point[];
  offline: Point[];
  online: Point[];
}) {
  const dates = revenue.map((p) => p.date);
  const option = {
    backgroundColor: 'transparent',
    textStyle: { color: '#c9d5ce', fontFamily: 'Figtree, sans-serif' },
    tooltip: { trigger: 'axis' },
    legend: {
      data: ['Total', 'Offline', 'Online'],
      textStyle: { color: '#c9d5ce' },
      top: 0,
    },
    grid: { left: 48, right: 16, top: 40, bottom: 28 },
    xAxis: {
      type: 'category',
      data: dates,
      axisLine: { lineStyle: { color: 'rgba(255,255,255,0.15)' } },
    },
    yAxis: {
      type: 'value',
      axisLabel: {
        formatter: (v: number) => `₹${(v / 100 / 100000).toFixed(1)}L`,
      },
      splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } },
    },
    series: [
      {
        name: 'Total',
        type: 'line',
        smooth: true,
        data: revenue.map((p) => p.value),
        lineStyle: { color: '#c4a04a', width: 2.5 },
        itemStyle: { color: '#c4a04a' },
        areaStyle: { color: 'rgba(196,160,74,0.12)' },
      },
      {
        name: 'Offline',
        type: 'line',
        smooth: true,
        data: offline.map((p) => p.value),
        lineStyle: { color: '#7d9b8d' },
        itemStyle: { color: '#7d9b8d' },
      },
      {
        name: 'Online',
        type: 'line',
        smooth: true,
        data: online.map((p) => p.value),
        lineStyle: { color: '#8fb8ff' },
        itemStyle: { color: '#8fb8ff' },
      },
    ],
  };

  return <ReactECharts option={option} style={{ height: 320, width: '100%' }} />;
}

export function RankingBarChart({
  title,
  items,
}: {
  title: string;
  items: Array<{ name: string; revenue: number }>;
}) {
  const option = {
    backgroundColor: 'transparent',
    textStyle: { color: '#c9d5ce', fontFamily: 'Figtree, sans-serif' },
    title: {
      text: title,
      left: 0,
      textStyle: { color: '#d4b56a', fontSize: 14, fontWeight: 600 },
    },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      valueFormatter: (v: number) =>
        `₹${(Number(v) / 100).toLocaleString('en-IN')}`,
    },
    grid: { left: 100, right: 24, top: 40, bottom: 24 },
    xAxis: {
      type: 'value',
      axisLabel: {
        formatter: (v: number) => `₹${(v / 100 / 100000).toFixed(0)}L`,
      },
      splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } },
    },
    yAxis: {
      type: 'category',
      data: items.map((i) => i.name).reverse(),
      axisLine: { lineStyle: { color: 'rgba(255,255,255,0.15)' } },
    },
    series: [
      {
        type: 'bar',
        data: items.map((i) => i.revenue).reverse(),
        itemStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 1,
            y2: 0,
            colorStops: [
              { offset: 0, color: '#a8842f' },
              { offset: 1, color: '#d4b56a' },
            ],
          },
          borderRadius: [0, 6, 6, 0],
        },
        barWidth: 16,
      },
    ],
  };

  return <ReactECharts option={option} style={{ height: 260, width: '100%' }} />;
}
