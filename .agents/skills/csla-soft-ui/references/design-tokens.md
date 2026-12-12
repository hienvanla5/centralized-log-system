# CSLA Hybrid Neumorphism Soft UI — Design Tokens & Cấu hình Tham chiếu

Tài liệu này cung cấp sẵn bộ mã nguồn chuẩn để copy trực tiếp vào `apps/web-dashboard` khi triển khai `WEB-002` → `WEB-009`.

---

## 1. Khai báo Google Fonts (`apps/web-dashboard/index.html`)

Hỗ trợ trọn vẹn tiếng Việt có dấu (`Be Vietnam Pro`) và dữ liệu bảng log/Stack Trace thẳng cột (`JetBrains Mono`):

```html
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link
  href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap"
  rel="stylesheet"
/>
```

---

## 2. Cấu hình TailwindCSS (`apps/web-dashboard/tailwind.config.ts`)

```ts
import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Be Vietnam Pro"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        neu: {
          bg: '#EBF0F6',          // Nền canvas thống nhất
          surface: '#EFF4FA',     // Bề mặt thẻ nổi mềm
          inset: '#E4EBF3',       // Bề mặt lõm (input, code well, active tab)
          shadowDark: '#C5D1E0',  // Bóng đổ lạnh dưới-phải
          shadowLight: '#FFFFFF', // Bóng sáng trên-trái
          border: '#D6E0EC',      // Viền định vị mỏng chống nhòa
        },
        brand: {
          navy: '#1F4E78',        // Màu chủ đạo hệ thống CSLA (khớp Báo cáo)
          navyHover: '#163A5B',
          teal: '#0F766E',        // Nhấn phụ Observability / Healthy
          sky: '#2563EB',         // Biểu đồ & liên kết tương tác
        },
        ink: {
          primary: '#0F172A',     // Tương phản ~15:1 trên #EBF0F6
          secondary: '#334155',   // Tương phản ~9.5:1
          muted: '#52627A',       // Tương phản ~5.3:1 (đạt WCAG AA)
        },
        sev: {
          fatalBg: '#FEE2E2',
          fatalText: '#991B1B',
          fatalBorder: '#DC2626',
          criticalBg: '#FFEDD5',
          criticalText: '#9A3412',
          criticalBorder: '#EA580C',
          errorBg: '#FCE7F3',
          errorText: '#9D174D',
          errorBorder: '#DB2777',
          warnBg: '#FEF3C7',
          warnText: '#92400E',
          warnBorder: '#D97706',
          infoBg: '#DBEAFE',
          infoText: '#1E40AF',
          infoBorder: '#2563EB',
        },
      },
      borderRadius: {
        neu: '16px',
        'neu-lg': '22px',
      },
      boxShadow: {
        'neu-sm': '4px 4px 8px #C5D1E0, -4px -4px 8px #FFFFFF',
        'neu-md': '8px 8px 16px #C5D1E0, -8px -8px 16px #FFFFFF',
        'neu-lg': '12px 12px 24px #BFCBD9, -12px -12px 24px #FFFFFF',
        'neu-inset': 'inset 4px 4px 8px #C5D1E0, inset -4px -4px 8px #FFFFFF',
        'neu-pressed': 'inset 2px 2px 5px #C5D1E0, inset -2px -2px 5px #FFFFFF',
      },
    },
  },
  plugins: [],
} satisfies Config;
```

---

## 3. Biến CSS & Lớp Tiện ích Dùng chung (`apps/web-dashboard/src/index.css`)

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  --csla-bg: #EBF0F6;
  --csla-surface: #EFF4FA;
  --csla-inset: #E4EBF3;
  --csla-shadow-dark: #C5D1E0;
  --csla-shadow-light: #FFFFFF;
  --csla-primary: #1F4E78;
}

@layer base {
  body {
    @apply bg-neu-bg text-ink-primary font-sans antialiased;
  }
}

@layer components {
  /* Thẻ nổi mềm có viền sáng mảnh tránh mờ cạnh */
  .neu-card {
    @apply bg-neu-surface rounded-neu shadow-neu-md border border-white/80;
  }

  /* Khung lõm cho thanh tìm kiếm, input, bộ lọc và vùng hiển thị Stack Trace */
  .neu-inset {
    @apply bg-neu-inset rounded-xl shadow-neu-inset border border-neu-border/70;
  }

  /* Nút bấm Soft UI có phản hồi nhấn 150ms và vòng focus chuẩn WCAG */
  .neu-btn {
    @apply inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold
           bg-neu-surface text-ink-primary shadow-neu-sm border border-white/80
           transition-all duration-150 ease-out
           hover:text-brand-navy active:shadow-neu-pressed active:scale-[0.98]
           focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy focus-visible:ring-offset-2 focus-visible:ring-offset-neu-bg;
  }

  /* Nút hành động chính (Đăng nhập, Tìm kiếm, Lưu quy tắc, Xuất báo cáo) */
  .neu-btn-primary {
    @apply inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold
           bg-brand-navy text-white shadow-neu-sm
           transition-all duration-150 ease-out
           hover:bg-brand-navyHover active:scale-[0.98]
           focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy focus-visible:ring-offset-2 focus-visible:ring-offset-neu-bg;
  }

  /* Ô nhập liệu Soft UI */
  .neu-input {
    @apply w-full bg-neu-inset rounded-xl px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-muted
           shadow-neu-inset border border-neu-border/80
           focus:outline-none focus:ring-2 focus:ring-brand-navy/60;
  }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
```

---

## 4. Bảng màu & Cấu hình Biểu đồ Recharts (`apps/web-dashboard/src/theme/charts.ts`)

Đảm bảo thống nhất toàn bộ biểu đồ ở **Hình 5.1 (Pipeline Observability)**, **Hình 5.2 (Timeline Histogram)** và **Hình 5.4 (SLA & Top lỗi)**:

```ts
export const CSLA_CHART_COLORS = {
  ingestionRate: '#1F4E78',   // Tốc độ log vào (events/min) — Navy chủ đạo
  queueBacklog: '#EA580C',    // Kafka Consumer Lag — Cam đậm dễ nhận diện nghẽn
  dlqErrorRate: '#DC2626',    // Tỷ lệ lỗi parse / DLQ — Đỏ cảnh báo
  healthySla: '#0F766E',      // SLA & Lưu trữ ổn định — Xanh ngọc đậm
  histogramInfo: '#2563EB',   // Cột log thường
  histogramError: '#DC2626',  // Cột log lỗi nghiêm trọng
  gridStroke: '#CBD5E1',      // Lưới ngang mảnh (strokeDasharray="3 3")
  axisTick: '#475569',        // Nhãn trục X/Y rõ nét
} as const;

export const SOFT_UI_TOOLTIP_STYLE = {
  backgroundColor: '#EFF4FA',
  border: '1px solid rgba(255, 255, 255, 0.9)',
  borderRadius: '12px',
  boxShadow: '6px 6px 14px #C5D1E0, -6px -6px 14px #FFFFFF',
  color: '#0F172A',
  fontSize: '12px',
};
```

## 5. Bảng Ánh xạ Huy hiệu Mức độ Lỗi (`SeverityBadge`)

| Cấp độ (`severity`) | Lớp nền & chữ Tailwind | Ký hiệu đi kèm (Chống phụ thuộc mỗi màu) |
| :--- | :--- | :--- |
| `FATAL` | `bg-sev-fatalBg text-sev-fatalText border border-sev-fatalBorder/60` | Chấm tròn đỏ nhịp (`animate-pulse`) + `FATAL` |
| `CRITICAL` | `bg-sev-criticalBg text-sev-criticalText border border-sev-criticalBorder/60` | Tam giác cảnh báo + `CRITICAL` |
| `ERROR` | `bg-sev-errorBg text-sev-errorText border border-sev-errorBorder/50` | Dấu `×` tròn + `ERROR` |
| `WARN` | `bg-sev-warnBg text-sev-warnText border border-sev-warnBorder/50` | Dấu `!` + `WARN` |
| `INFO` | `bg-sev-infoBg text-sev-infoText border border-sev-infoBorder/40` | Chữ `i` + `INFO` |
