/**
 * Shared Recharts palette and Soft UI Tooltip styles for CSLA Figures 5.1, 5.2, and 5.4.
 */

export const CSLA_CHART_COLORS = {
  ingestionRate: '#1F4E78', // Tốc độ log vào (events/min) — Navy chủ đạo
  queueBacklog: '#EA580C', // Kafka Consumer Lag — Cam đậm dễ nhận diện nghẽn
  dlqErrorRate: '#DC2626', // Tỷ lệ lỗi parse / DLQ — Đỏ cảnh báo
  healthySla: '#0F766E', // SLA & Lưu trữ ổn định — Xanh ngọc đậm
  histogramInfo: '#2563EB', // Cột log thường
  histogramError: '#DC2626', // Cột log lỗi nghiêm trọng
  gridStroke: '#CBD5E1', // Lưới ngang mảnh (strokeDasharray="3 3")
  axisTick: '#475569', // Nhãn trục X/Y rõ nét
} as const;

export const SOFT_UI_TOOLTIP_STYLE = {
  backgroundColor: '#EFF4FA',
  border: '1px solid rgba(255, 255, 255, 0.9)',
  borderRadius: '12px',
  boxShadow: '6px 6px 14px #C5D1E0, -6px -6px 14px #FFFFFF',
  color: '#0F172A',
  fontSize: '12px',
} as const;
