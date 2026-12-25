export const VERSION: '1.0.0';
export const LEGACY_VERSION: '0.1.0-draft.1';
export interface ReadOptions { onUpgrade?: (from: typeof LEGACY_VERSION) => void }
export function parseCompatiblePODS(raw: string, options?: ReadOptions): PODSDocument;
export const PERIOD_STARTS: 'org.alphahealth.pods.period-starts.v1';
export function confirmedPeriodStartDates(doc: PODSDocument): string[];
export const MAX_BYTES: number;
export type Json = null | boolean | number | string | Json[] | {[key: string]: Json};
export interface PODSDay {
 date: string;
 flow?: 'none' | 'spotting' | 'light' | 'medium' | 'heavy';
 moods?: string[];
 symptoms?: string[];
 energyLevel?: 'exhausted' | 'tired' | 'ok' | 'energized';
 pms?: boolean;
 notes?: string;
}
export interface PODSDocument {
 format: 'p3'; version: typeof VERSION; exportedAt: string;
 days: PODSDay[]; extensions?: Record<string, {[key: string]: Json}>;
}
export function isCalendarDate(value: unknown): value is string;
export function validatePODS(value: unknown): PODSDocument;
export function parsePODS(raw: string): PODSDocument;

/** @deprecated Use PODSDocument. */
export type P3Document = PODSDocument;
/** @deprecated Use PODSDay. */
export type P3Day = PODSDay;
/** @deprecated Use validatePODS. */
export const validateP3: typeof validatePODS;
/** @deprecated Use parsePODS. */
export const parseP3: typeof parsePODS;
