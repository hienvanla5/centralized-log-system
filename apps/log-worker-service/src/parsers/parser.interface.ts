import { NormalizedLogDocument, RawLogSourceFormat } from '@csla/shared';

export class LogParseError extends Error {
  public readonly reason: string;

  constructor(reason: string) {
    super(reason);
    this.name = 'LogParseError';
    this.reason = reason;
  }
}

/**
 * GoF Strategy Interface for multi-format log normalization (Table 3.14 / STR-015).
 */
export interface ILogParser {
  readonly formatName: RawLogSourceFormat;
  canParse(rawLine: string): boolean;
  parse(rawLine: string, fallbackTimestamp?: string): NormalizedLogDocument;
}
