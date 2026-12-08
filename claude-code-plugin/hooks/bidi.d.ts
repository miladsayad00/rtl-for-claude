// GENERATED from core/bidi.ts by scripts/build.mjs - do not edit.
export type Dir = 'rtl' | 'ltr' | 'neutral';

export interface DetectOptions {
  /** Minimum share of RTL words for a paragraph to be RTL. Default 0.3. */
  threshold?: number;
}

export interface Analysis {
  dir: Dir;
  rtlWords: number;
  ltrWords: number;
  /** rtlWords / (rtlWords + ltrWords), 0 when there are no words. */
  ratio: number;
}
export declare function stripNoise(text: string): string;
export declare function hasRtl(text: string): boolean;
export declare function analyze(text: string, opts?: DetectOptions): Analysis;
export declare function detect(text: string, opts?: DetectOptions): Dir;
export declare function dominant(parts: Iterable<string>, opts?: DetectOptions): Dir;
export declare function markMarkdown(md: string, opts?: DetectOptions): string;
export declare const RLM: string;
export declare const LRM: string;
