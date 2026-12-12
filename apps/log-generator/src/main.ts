import {
  GeneratedLogRecord,
  buildHostPool,
  generateMalformedLog,
  generateMixedFormatLog,
} from './templates';
import { FileLogSink, KafkaBatchSink, LogSink, SinkStats } from './producer';
import {
  buildFatalBurstRecords,
  buildHttp5xxBurstRecords,
  buildPiiSampleRecords,
  buildUniqueFatalRecords,
} from './scenarios';

interface CliOptions {
  rate: number;
  duration: number;
  count?: number;
  hosts: number;
  mode: 'kafka' | 'file';
  filePath?: string;
  batchSize: number;
  fatalBurst: boolean;
  duplicates: number;
  uniqueFatal: number;
  piiSample: boolean;
  http5xxBurst: boolean;
  malformedRate: number;
  errorCode?: string;
  traceId?: string;
  quiet: boolean;
}

function parseCliArgs(argv: string[]): CliOptions {
  const opts: CliOptions = {
    rate: 6000,
    duration: 10,
    hosts: 200,
    mode: 'kafka',
    batchSize: 300,
    fatalBurst: false,
    duplicates: 100,
    uniqueFatal: 0,
    piiSample: false,
    http5xxBurst: false,
    malformedRate: 0,
    quiet: false,
  };

  let rateSpecified = false;
  let durationSpecified = false;

  for (const rawArg of argv) {
    if (!rawArg.startsWith('--')) continue;
    const eqIdx = rawArg.indexOf('=');
    const key = (eqIdx === -1 ? rawArg.slice(2) : rawArg.slice(2, eqIdx)).toLowerCase();
    const val = eqIdx === -1 ? 'true' : rawArg.slice(eqIdx + 1);

    switch (key) {
      case 'rate':
        opts.rate = Math.max(1, Number(val) || 6000);
        rateSpecified = true;
        break;
      case 'duration':
        opts.duration = Math.max(1, Number(val) || 10);
        durationSpecified = true;
        break;
      case 'count':
        opts.count = Math.max(1, Number(val) || 1);
        break;
      case 'hosts':
        opts.hosts = Math.max(100, Math.min(500, Number(val) || 200));
        break;
      case 'mode':
        opts.mode = val === 'file' ? 'file' : 'kafka';
        break;
      case 'file':
        opts.filePath = val;
        break;
      case 'batch-size':
      case 'batchsize':
        opts.batchSize = Math.max(1, Math.min(2000, Number(val) || 300));
        break;
      case 'fatal-burst':
      case 'fatalburst':
        opts.fatalBurst = val !== 'false' && val !== '0';
        break;
      case 'duplicates':
        opts.duplicates = Math.max(1, Number(val) || 100);
        break;
      case 'unique-fatal':
      case 'uniquefatal':
        opts.uniqueFatal = Math.max(0, Number(val) || 0);
        break;
      case 'pii-sample':
      case 'piisample':
        opts.piiSample = val !== 'false' && val !== '0';
        break;
      case 'http5xx-burst':
        opts.http5xxBurst = val !== 'false' && val !== '0';
        break;
      case 'malformed-rate':
      case 'malformedrate':
        opts.malformedRate = Math.max(0, Math.min(1, Number(val) || 0));
        break;
      case 'error-code':
        opts.errorCode = val;
        break;
      case 'trace-id':
        opts.traceId = val;
        break;
      case 'quiet':
        opts.quiet = val !== 'false' && val !== '0';
        break;
      case 'help':
        printHelp();
        process.exit(0);
    }
  }

  // If user only asked for one-shot scenario flags (without --rate/--duration/--count),
  // skip background traffic so the command completes immediately after the scenario.
  const hasOneShotScenario =
    opts.fatalBurst || opts.piiSample || opts.uniqueFatal > 0 || opts.http5xxBurst;
  if (hasOneShotScenario && !rateSpecified && !durationSpecified && opts.count === undefined) {
    opts.duration = 0;
  }

  return opts;
}

function printHelp(): void {
  console.log(`
CSLA Log Generator CLI (apps/log-generator)
===========================================
Usage:
  npm run log-generator -- [options]

Options:
  --rate=<events_per_min>     Target throughput (default: 6000; stress peak: 100000)
  --duration=<seconds>        Run duration in seconds (default: 10)
  --count=<total_events>      Exact event count mode (overrides --duration for deterministic verification)
  --hosts=<100..500>          Number of simulated server hosts (default: 200)
  --mode=kafka|file           Sink target: Kafka raw-logs (default) or infra/sample-logs/server.log
  --file=<path>               Custom file output path when --mode=file
  --batch-size=<n>            Micro-batch size per Kafka send (default: 300)
  --fatal-burst=true          Emit duplicate FATAL logs for payment-service (TC-F03, TC-F04)
  --duplicates=<n>            Number of duplicate FATAL events in burst (default: 100)
  --unique-fatal=<n>          Emit N distinct FATAL events with unique error_code (TC-NFR01)
  --pii-sample=true           Emit JSON/Nginx/Syslog/Multiline samples containing PII (TC-F02)
  --http5xx-burst=true        Emit 6 HTTP 503 ERROR events to trigger HTTP 5xx threshold rule
  --malformed-rate=<0..1>     Exact ratio of malformed logs routed to DLQ (e.g. 0.10 for TC-NFR05)
  --quiet                     Suppress per-second ticker output (prints final JSON summary only)
`);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function trackRecord(stats: SinkStats, rec: GeneratedLogRecord): void {
  stats.totalSent += 1;
  if (rec.malformed) {
    stats.malformedSent += 1;
  } else {
    stats.validSent += 1;
  }
  if (rec.isFatal) {
    stats.fatalSent += 1;
  }
  stats.byFormat[rec.format] = (stats.byFormat[rec.format] || 0) + 1;
}

async function run(): Promise<void> {
  const opts = parseCliArgs(process.argv.slice(2));
  const pool = buildHostPool(opts.hosts);

  const sink: LogSink =
    opts.mode === 'file' ? new FileLogSink(opts.filePath) : new KafkaBatchSink();

  const stats: SinkStats = {
    totalSent: 0,
    validSent: 0,
    malformedSent: 0,
    fatalSent: 0,
    byFormat: {},
    startedAtIso: new Date().toISOString(),
    finishedAtIso: '',
    elapsedMs: 0,
    avgRatePerMin: 0,
  };

  if (!opts.quiet) {
    const targetDesc =
      sink instanceof KafkaBatchSink
        ? `Kafka [${sink.brokers.join(', ')}] -> topic raw-logs`
        : `File [${(sink as FileLogSink).filePath}]`;
    console.log(
      `[CSLA LogGen] Mode=${opts.mode} | Target=${targetDesc} | Hosts=${pool.length} | TargetRate=${opts.rate.toLocaleString()} events/min`,
    );
  }

  await sink.connect();
  const startMs = Date.now();
  stats.startedAtIso = new Date(startMs).toISOString();

  try {
    // 1. One-shot special scenario injections
    if (opts.piiSample) {
      const piiRecords = buildPiiSampleRecords();
      await sink.sendBatch(piiRecords);
      piiRecords.forEach((r) => trackRecord(stats, r));
      if (!opts.quiet) {
        console.log(
          `[CSLA LogGen] Injected ${piiRecords.length} PII sample logs (JSON, Nginx, Syslog, Multiline).`,
        );
      }
    }

    if (opts.http5xxBurst) {
      const http5xx = buildHttp5xxBurstRecords(6);
      await sink.sendBatch(http5xx);
      http5xx.forEach((r) => trackRecord(stats, r));
      if (!opts.quiet) {
        console.log(`[CSLA LogGen] Injected ${http5xx.length} HTTP 503 ERROR burst events.`);
      }
    }

    if (opts.uniqueFatal > 0) {
      const uniqueFatals = buildUniqueFatalRecords(opts.uniqueFatal);
      await sink.sendBatch(uniqueFatals);
      uniqueFatals.forEach((r) => trackRecord(stats, r));
      if (!opts.quiet) {
        console.log(`[CSLA LogGen] Injected ${uniqueFatals.length} unique FATAL latency probes.`);
      }
    }

    if (opts.fatalBurst) {
      const burstRecords = buildFatalBurstRecords(opts.duplicates, {
        errorCode: opts.errorCode,
        traceId: opts.traceId,
      });
      await sink.sendBatch(burstRecords);
      burstRecords.forEach((r) => trackRecord(stats, r));
      if (!opts.quiet) {
        console.log(
          `[CSLA LogGen] Injected FATAL burst: ${burstRecords.length} duplicate events (payment-service / srv-payment-01 / ${opts.errorCode || 'ERR_PAYMENT_GATEWAY_TIMEOUT'}).`,
        );
      }
    }

    // 2. Continuous / Fixed-Count High-Throughput Stream
    const shouldStream = opts.count !== undefined || opts.duration > 0;
    if (shouldStream) {
      const targetPerSecond = opts.rate / 60;
      const tickMs = 100; // 10 micro-batches per second for smooth pacing at 100k/min (~167/tick)
      const streamStartMs = Date.now();
      const targetEndMs = streamStartMs + opts.duration * 1000;

      let seq = 0;
      let streamedCount = 0;
      let malformedDebt = 0;
      let lastReportMs = streamStartMs;
      let lastReportCount = 0;

      // Exact deterministic malformed target when --count is provided (e.g., 10,000 * 0.10 = 1,000 exact)
      const exactMalformedTarget =
        opts.count !== undefined ? Math.round(opts.count * opts.malformedRate) : null;
      let streamedMalformed = 0;

      while (true) {
        const nowMs = Date.now();
        if (opts.count !== undefined && streamedCount >= opts.count) {
          break;
        }
        if (opts.count === undefined && nowMs >= targetEndMs) {
          break;
        }

        const elapsedSec = Math.max(0.05, (nowMs - streamStartMs) / 1000);
        const expectedByNow =
          opts.count !== undefined
            ? Math.min(opts.count, Math.ceil(targetPerSecond * (elapsedSec + tickMs / 1000)))
            : Math.ceil(targetPerSecond * (elapsedSec + tickMs / 1000));

        let toEmit = expectedByNow - streamedCount;
        if (opts.count !== undefined) {
          toEmit = Math.min(toEmit, opts.count - streamedCount);
        }

        if (toEmit <= 0) {
          await sleep(15);
          continue;
        }

        const nowDate = new Date();
        while (toEmit > 0) {
          const chunkSize = Math.min(toEmit, opts.batchSize);
          const batch: GeneratedLogRecord[] = new Array(chunkSize);

          for (let i = 0; i < chunkSize; i += 1) {
            seq += 1;
            streamedCount += 1;

            let emitMalformed = false;
            if (exactMalformedTarget !== null && opts.count !== undefined) {
              const remainingTotal = opts.count - streamedCount + 1;
              const remainingMalformed = exactMalformedTarget - streamedMalformed;
              if (remainingMalformed > 0) {
                malformedDebt += opts.malformedRate;
                if (malformedDebt >= 1 - 1e-9 || remainingMalformed >= remainingTotal) {
                  malformedDebt -= 1;
                  emitMalformed = true;
                  streamedMalformed += 1;
                }
              }
            } else if (opts.malformedRate > 0) {
              malformedDebt += opts.malformedRate;
              if (malformedDebt >= 1 - 1e-9) {
                malformedDebt -= 1;
                emitMalformed = true;
              }
            }

            const rec = emitMalformed
              ? generateMalformedLog(pool, seq)
              : generateMixedFormatLog(pool, seq, nowDate);
            batch[i] = rec;
            trackRecord(stats, rec);
          }

          await sink.sendBatch(batch);
          toEmit -= chunkSize;
        }

        const afterMs = Date.now();
        if (!opts.quiet && afterMs - lastReportMs >= 1000) {
          const delta = stats.totalSent - lastReportCount;
          const instantRatePerMin = Math.round((delta / ((afterMs - lastReportMs) / 1000)) * 60);
          console.log(
            `[CSLA LogGen] t+${((afterMs - startMs) / 1000).toFixed(1)}s | Sent=${stats.totalSent.toLocaleString()} (Valid=${stats.validSent.toLocaleString()}, Malformed=${stats.malformedSent.toLocaleString()}, FATAL=${stats.fatalSent}) | Rate=${instantRatePerMin.toLocaleString()} events/min`,
          );
          lastReportMs = afterMs;
          lastReportCount = stats.totalSent;
        }
      }
    }
  } finally {
    await sink.close();
  }

  const endMs = Date.now();
  stats.finishedAtIso = new Date(endMs).toISOString();
  stats.elapsedMs = Math.max(1, endMs - startMs);
  stats.avgRatePerMin = Math.round((stats.totalSent / (stats.elapsedMs / 1000)) * 60);

  console.log('\n=== CSLA LOG GENERATOR SUMMARY ===');
  console.log(JSON.stringify(stats, null, 2));
}

run().catch((err) => {
  console.error('[CSLA LogGen] Fatal error:', err);
  process.exit(1);
});
