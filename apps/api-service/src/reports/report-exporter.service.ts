import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import ExcelJS from 'exceljs';
import nodemailer from 'nodemailer';
import PDFDocument from 'pdfkit';
import type { DailyReportDto } from './report.types';

/**
 * Operational Daily Report Exporter (API-013 / FR-07 / TC-F07).
 * Generates structured executive PDF (pdfkit) and multi-sheet Excel (.xlsx via exceljs)
 * artifacts containing SLA %, error rate, service health, and Top 10 error codes,
 * with optional SMTP email notification when configured.
 */
@Injectable()
export class ReportExporterService {
  private readonly logger = new Logger(ReportExporterService.name);
  private readonly outputDir: string;

  constructor(private readonly configService: ConfigService) {
    const configuredDir = this.configService.get<string>('REPORT_OUTPUT_DIR');
    // Default to repo-level `reports-output` (already listed in .gitignore)
    this.outputDir = configuredDir
      ? path.resolve(configuredDir)
      : path.resolve(process.cwd(), 'reports-output');
  }

  /**
   * Renders a clean, self-contained A4 PDF binary buffer using PDFKit.
   */
  async generatePdfBuffer(report: DailyReportDto): Promise<Buffer> {
    return new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 44,
        info: {
          Title: `CSLA Daily Operational Report - ${report.reportDate}`,
          Author: 'CSLA Automated Batch Reporter',
          Subject: 'SLA Compliance & Top 10 Server Log Errors',
        },
      });

      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', (err) => reject(err));

      const summary = report.summary;
      const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;

      // Top Brand Header Banner
      doc.rect(44, 36, pageWidth, 64).fill('#1E293B');
      doc
        .fillColor('#FFFFFF')
        .font('Helvetica-Bold')
        .fontSize(16)
        .text('CSLA - DAILY OPERATIONAL SLA & LOG ANALYTICS REPORT', 58, 50, {
          width: pageWidth - 28,
        });
      doc
        .fillColor('#CBD5E1')
        .font('Helvetica')
        .fontSize(9.5)
        .text(
          `Report Date: ${report.reportDate} (UTC)  |  Generated: ${summary.generatedAt}  |  Source: Elasticsearch 8.x (0% Operational DB)`,
          58,
          74,
          { width: pageWidth - 28 },
        );

      doc.y = 116;

      // Executive KPI Grid (4 boxes)
      const kpis = [
        {
          label: 'TOTAL LOGS INDEXED',
          value: report.totalLogs.toLocaleString('en-US'),
          accent: '#2563EB',
        },
        {
          label: 'ERROR / CRITICAL / FATAL',
          value: summary.errorCount.toLocaleString('en-US'),
          accent: '#DC2626',
        },
        {
          label: 'ERROR RATE',
          value: `${report.errorRate.toFixed(2)}%`,
          accent: '#D97706',
        },
        {
          label: 'SLA COMPLIANCE',
          value: `${report.slaPercentage.toFixed(2)}%`,
          accent: report.slaPercentage >= 99 ? '#16A34A' : '#EA580C',
        },
      ];

      const boxGap = 10;
      const boxWidth = (pageWidth - boxGap * 3) / 4;
      const boxTop = doc.y;

      kpis.forEach((kpi, idx) => {
        const x = 44 + idx * (boxWidth + boxGap);
        doc
          .roundedRect(x, boxTop, boxWidth, 58, 6)
          .fillAndStroke('#F8FAFC', '#CBD5E1');
        doc
          .fillColor('#475569')
          .font('Helvetica-Bold')
          .fontSize(7.5)
          .text(kpi.label, x + 8, boxTop + 10, { width: boxWidth - 16 });
        doc
          .fillColor(kpi.accent)
          .font('Helvetica-Bold')
          .fontSize(15)
          .text(kpi.value, x + 8, boxTop + 28, { width: boxWidth - 16 });
      });

      doc.y = boxTop + 74;

      // Section 1: Severity Breakdown
      this.drawPdfSectionTitle(doc, '1. Severity Distribution', pageWidth);
      const sevOrder: Array<keyof typeof summary.severityBreakdown> = [
        'INFO',
        'WARN',
        'ERROR',
        'CRITICAL',
        'FATAL',
      ];
      const sevCols = [140, 140, 140, pageWidth - 420];
      this.drawPdfTableHeader(
        doc,
        ['Severity Level', 'Document Count', 'Share (%)', 'Classification'],
        sevCols,
      );
      sevOrder.forEach((sev, idx) => {
        const count = summary.severityBreakdown[sev] ?? 0;
        const pct =
          report.totalLogs > 0 ? ((count / report.totalLogs) * 100).toFixed(2) : '0.00';
        const cls =
          sev === 'INFO' || sev === 'WARN' ? 'Healthy / Informational' : 'SLA-Impacting Error';
        this.drawPdfTableRow(
          doc,
          [sev, count.toLocaleString('en-US'), `${pct}%`, cls],
          sevCols,
          idx % 2 === 1,
        );
      });

      doc.moveDown(0.9);

      // Section 2: Top 10 Error Codes
      this.drawPdfSectionTitle(doc, '2. Top 10 Error Codes', pageWidth);
      const errCols = [42, 188, 90, 75, pageWidth - 395];
      this.drawPdfTableHeader(
        doc,
        ['#', 'Error Code', 'Count', 'Share', 'Primary Service'],
        errCols,
      );
      if (summary.topErrorCodes.length === 0) {
        this.drawPdfTableRow(
          doc,
          ['-', 'No error codes recorded in this period', '0', '0.00%', '-'],
          errCols,
          false,
        );
      } else {
        summary.topErrorCodes.slice(0, 10).forEach((item, idx) => {
          this.drawPdfTableRow(
            doc,
            [
              String(idx + 1),
              item.errorCode,
              item.count.toLocaleString('en-US'),
              `${item.percentage.toFixed(2)}%`,
              item.primaryService,
            ],
            errCols,
            idx % 2 === 1,
          );
        });
      }

      doc.moveDown(0.9);

      // Section 3: Per-Service SLA & Health Breakdown
      if (doc.y > 650) {
        doc.addPage();
      }
      this.drawPdfSectionTitle(doc, '3. Service Health & SLA Breakdown', pageWidth);
      const svcCols = [165, 95, 90, 80, pageWidth - 430];
      this.drawPdfTableHeader(
        doc,
        ['Service Name', 'Total Logs', 'Error Logs', 'Error Rate', 'SLA (%)'],
        svcCols,
      );
      if (summary.serviceBreakdown.length === 0) {
        this.drawPdfTableRow(doc, ['No service logs recorded', '0', '0', '0.00%', '100.00%'], svcCols, false);
      } else {
        summary.serviceBreakdown.slice(0, 12).forEach((svc, idx) => {
          if (doc.y > 750) {
            doc.addPage();
          }
          this.drawPdfTableRow(
            doc,
            [
              svc.serviceName,
              svc.totalLogs.toLocaleString('en-US'),
              svc.errorCount.toLocaleString('en-US'),
              `${svc.errorRate.toFixed(2)}%`,
              `${svc.slaPercentage.toFixed(2)}%`,
            ],
            svcCols,
            idx % 2 === 1,
          );
        });
      }

      // Footer attestation
      doc.moveDown(1.2);
      doc
        .fillColor('#64748B')
        .font('Helvetica')
        .fontSize(8)
        .text(
          `CSLA Automated Batch Report (Cold Path Aggregation in ${summary.durationMs}ms) | Index Pattern: ${summary.targetIndexPattern} | Operational DB Queries: 0 (BR-01 Compliant)`,
          44,
          Math.min(doc.y + 8, doc.page.height - 46),
          { width: pageWidth, align: 'center' },
        );

      doc.end();
    });
  }

  /**
   * Renders a styled multi-sheet Excel (.xlsx) workbook buffer using ExcelJS.
   */
  async generateExcelBuffer(report: DailyReportDto): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'CSLA Automated Batch Reporter';
    workbook.created = new Date();
    const summary = report.summary;

    // Sheet 1: Overview & Service SLA
    const overview = workbook.addWorksheet('Overview & SLA');
    overview.columns = [
      { key: 'c1', width: 28 },
      { key: 'c2', width: 22 },
      { key: 'c3', width: 18 },
      { key: 'c4', width: 18 },
      { key: 'c5', width: 18 },
    ];

    const titleRow = overview.addRow([
      'CSLA - DAILY OPERATIONAL SLA & LOG ANALYTICS REPORT',
    ]);
    overview.mergeCells('A1:E1');
    titleRow.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
    titleRow.alignment = { vertical: 'middle', horizontal: 'left' };
    titleRow.height = 28;
    for (let col = 1; col <= 5; col += 1) {
      titleRow.getCell(col).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF1E293B' },
      };
    }

    overview.addRow(['Report Date (UTC)', report.reportDate, 'Data Source', 'Elasticsearch 8.x', '0% Operational DB']);
    overview.addRow(['Generated At', summary.generatedAt, 'Aggregation Time', `${summary.durationMs} ms`, 'BR-01 Compliant']);
    overview.addRow([]);

    // KPI Summary Table
    const kpiHeader = overview.addRow(['KPI Metric', 'Value', 'Unit / Target', 'Notes', '']);
    this.styleExcelHeaderRow(kpiHeader, 4);
    overview.addRow(['Total Logs Indexed', report.totalLogs, 'documents', summary.targetIndexPattern]);
    overview.addRow(['Total Error Logs (ERROR/CRITICAL/FATAL)', summary.errorCount, 'documents', 'SLA-impacting events']);
    overview.addRow(['Error Rate', Number(report.errorRate.toFixed(2)), '%', 'errorCount / totalLogs']);
    overview.addRow(['SLA Compliance', Number(report.slaPercentage.toFixed(2)), '%', 'Target >= 99.00%']);
    overview.addRow([]);

    // Severity Distribution
    const sevHeader = overview.addRow(['Severity Level', 'Document Count', 'Share (%)', 'Classification', '']);
    this.styleExcelHeaderRow(sevHeader, 4);
    (['INFO', 'WARN', 'ERROR', 'CRITICAL', 'FATAL'] as const).forEach((sev) => {
      const count = summary.severityBreakdown[sev] ?? 0;
      const pct = report.totalLogs > 0 ? Number(((count / report.totalLogs) * 100).toFixed(2)) : 0;
      overview.addRow([
        sev,
        count,
        pct,
        sev === 'INFO' || sev === 'WARN' ? 'Healthy' : 'Error',
      ]);
    });
    overview.addRow([]);

    // Service Breakdown
    const svcHeader = overview.addRow([
      'Service Name',
      'Total Logs',
      'Error Logs',
      'Error Rate (%)',
      'SLA Compliance (%)',
    ]);
    this.styleExcelHeaderRow(svcHeader, 5);
    summary.serviceBreakdown.forEach((svc) => {
      overview.addRow([
        svc.serviceName,
        svc.totalLogs,
        svc.errorCount,
        Number(svc.errorRate.toFixed(2)),
        Number(svc.slaPercentage.toFixed(2)),
      ]);
    });

    // Sheet 2: Top 10 Errors
    const topErrorsSheet = workbook.addWorksheet('Top 10 Errors');
    topErrorsSheet.columns = [
      { header: 'Rank', key: 'rank', width: 10 },
      { header: 'Error Code', key: 'errorCode', width: 32 },
      { header: 'Occurrences', key: 'count', width: 16 },
      { header: 'Share (%)', key: 'percentage', width: 14 },
      { header: 'Primary Affected Service', key: 'primaryService', width: 28 },
    ];
    this.styleExcelHeaderRow(topErrorsSheet.getRow(1), 5);
    summary.topErrorCodes.slice(0, 10).forEach((item, idx) => {
      topErrorsSheet.addRow({
        rank: idx + 1,
        errorCode: item.errorCode,
        count: item.count,
        percentage: Number(item.percentage.toFixed(2)),
        primaryService: item.primaryService,
      });
    });

    // Sheet 3: Hourly Trend
    const hourlySheet = workbook.addWorksheet('Hourly Trend');
    hourlySheet.columns = [
      { header: 'Hour (UTC)', key: 'timestamp', width: 26 },
      { header: 'Total Logs', key: 'totalLogs', width: 16 },
      { header: 'Error Logs', key: 'errorCount', width: 16 },
      { header: 'Error Rate (%)', key: 'errorRate', width: 16 },
    ];
    this.styleExcelHeaderRow(hourlySheet.getRow(1), 4);
    summary.hourlyTrend.forEach((bucket) => {
      hourlySheet.addRow({
        timestamp: bucket.timestamp,
        totalLogs: bucket.totalLogs,
        errorCount: bucket.errorCount,
        errorRate: Number(bucket.errorRate.toFixed(2)),
      });
    });

    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
  }

  /**
   * Persists both PDF and Excel artifacts to disk under `reports-output/` (gitignored).
   */
  async persistReportFiles(
    report: DailyReportDto,
  ): Promise<{ pdfPath: string; xlsxPath: string; pdfBytes: number; xlsxBytes: number }> {
    await fs.mkdir(this.outputDir, { recursive: true });
    const safeDate = report.reportDate.replace(/[^0-9-]/g, '');
    const pdfPath = path.join(this.outputDir, `csla-daily-report-${safeDate}.pdf`);
    const xlsxPath = path.join(this.outputDir, `csla-daily-report-${safeDate}.xlsx`);

    const [pdfBuf, xlsxBuf] = await Promise.all([
      this.generatePdfBuffer(report),
      this.generateExcelBuffer(report),
    ]);

    await Promise.all([
      fs.writeFile(pdfPath, pdfBuf),
      fs.writeFile(xlsxPath, xlsxBuf),
    ]);

    this.logger.log(
      `Generated daily report files for ${safeDate}: PDF (${pdfBuf.length} bytes), XLSX (${xlsxBuf.length} bytes)`,
    );

    return {
      pdfPath,
      xlsxPath,
      pdfBytes: pdfBuf.length,
      xlsxBytes: xlsxBuf.length,
    };
  }

  /**
   * Optional SMTP email notification carrying daily SLA metrics + attachments.
   * Skips gracefully without failing batch jobs if SMTP credentials are not configured.
   */
  async sendReportEmailIfConfigured(
    report: DailyReportDto,
    pdfPath: string,
    xlsxPath: string,
  ): Promise<boolean> {
    const host = this.configService.get<string>('SMTP_HOST')?.trim();
    const user = this.configService.get<string>('SMTP_USER')?.trim();
    const pass = this.configService.get<string>('SMTP_PASS')?.trim();
    const to =
      this.configService.get<string>('REPORT_NOTIFY_EMAIL')?.trim() ||
      this.configService.get<string>('ALERT_EMAIL_TO')?.trim();

    if (!host || !user || !pass || !to) {
      this.logger.log(
        `SMTP email notification skipped for ${report.reportDate} (SMTP_HOST/USER/PASS/REPORT_NOTIFY_EMAIL not configured)`,
      );
      return false;
    }

    try {
      const port = Number(this.configService.get<string>('SMTP_PORT') || 587);
      const transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
      });

      const topErrorsText =
        report.summary.topErrorCodes
          .slice(0, 5)
          .map((e, i) => `  ${i + 1}. ${e.errorCode}: ${e.count} (${e.percentage.toFixed(2)}%)`)
          .join('\n') || '  None';

      await transporter.sendMail({
        from: this.configService.get<string>('SMTP_FROM') || user,
        to,
        subject: `[CSLA] Daily SLA Report ${report.reportDate} — SLA ${report.slaPercentage.toFixed(2)}%`,
        text: [
          `CSLA Daily Operational Report (${report.reportDate})`,
          `Total Logs: ${report.totalLogs.toLocaleString('en-US')}`,
          `Error Count: ${report.summary.errorCount.toLocaleString('en-US')} (${report.errorRate.toFixed(2)}%)`,
          `SLA Compliance: ${report.slaPercentage.toFixed(2)}%`,
          '',
          'Top Error Codes:',
          topErrorsText,
        ].join('\n'),
        attachments: [
          { filename: path.basename(pdfPath), path: pdfPath },
          { filename: path.basename(xlsxPath), path: xlsxPath },
        ],
      });

      this.logger.log(`Sent daily report email for ${report.reportDate} to ${to}`);
      return true;
    } catch (error) {
      this.logger.warn(
        `Failed sending daily report email for ${report.reportDate}: ${(error as Error).message}`,
      );
      return false;
    }
  }

  private drawPdfSectionTitle(doc: PDFKit.PDFDocument, title: string, width: number): void {
    doc
      .fillColor('#0F172A')
      .font('Helvetica-Bold')
      .fontSize(11)
      .text(title, 44, doc.y, { width });
    doc
      .moveTo(44, doc.y + 2)
      .lineTo(44 + width, doc.y + 2)
      .strokeColor('#CBD5E1')
      .lineWidth(0.8)
      .stroke();
    doc.y += 8;
  }

  private drawPdfTableHeader(
    doc: PDFKit.PDFDocument,
    headers: string[],
    colWidths: number[],
  ): void {
    const startY = doc.y;
    const totalWidth = colWidths.reduce((a, b) => a + b, 0);
    doc.rect(44, startY, totalWidth, 20).fill('#E2E8F0');
    let x = 44;
    headers.forEach((header, i) => {
      doc
        .fillColor('#1E293B')
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .text(header, x + 6, startY + 6, { width: colWidths[i] - 12, ellipsis: true });
      x += colWidths[i];
    });
    doc.y = startY + 20;
  }

  private drawPdfTableRow(
    doc: PDFKit.PDFDocument,
    cells: string[],
    colWidths: number[],
    shaded: boolean,
  ): void {
    const startY = doc.y;
    const totalWidth = colWidths.reduce((a, b) => a + b, 0);
    if (shaded) {
      doc.rect(44, startY, totalWidth, 18).fill('#F8FAFC');
    }
    let x = 44;
    cells.forEach((value, i) => {
      doc
        .fillColor('#334155')
        .font('Helvetica')
        .fontSize(8.5)
        .text(value, x + 6, startY + 5, { width: colWidths[i] - 12, ellipsis: true });
      x += colWidths[i];
    });
    doc
      .moveTo(44, startY + 18)
      .lineTo(44 + totalWidth, startY + 18)
      .strokeColor('#E2E8F0')
      .lineWidth(0.5)
      .stroke();
    doc.y = startY + 18;
  }

  private styleExcelHeaderRow(row: ExcelJS.Row, colCount: number): void {
    row.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    row.alignment = { vertical: 'middle', horizontal: 'left' };
    row.height = 22;
    for (let c = 1; c <= colCount; c += 1) {
      row.getCell(c).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF2563EB' },
      };
    }
  }
}
