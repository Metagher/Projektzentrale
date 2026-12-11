import { CHANNELS, TASK_KATEGORIEN, TASK_PRIO } from './constants';
import type { Kanal, TaskKategorie, TaskPrio, TaskStatus } from '../types/entities';

export type InboxTyp = 'aufgabe' | 'kommunikation' | 'notiz' | 'kontakt' | 'abrechnung' | 'wissenseintrag' | 'aenderung';
export type AenderungZiel = 'aufgabe' | 'kommunikation' | 'kontakt' | 'abrechnung' | 'wissenseintrag';

export interface InboxAufgabePayload {
  typ: 'aufgabe';
  titel: string;
  projekt: string;
  status?: string;
  faelligAm?: string;
  kategorie?: string;
  farbe?: string;
  wartetAuf?: string;
  afns?: string[];
  kontaktNamen?: string[];
  beschreibung?: string;
  doku?: boolean;
  teilprojekt?: string;
  /** Bestehende Kommunikationseinträge, mit denen die neue Aufgabe sofort verknüpft wird — App-ID
   * oder Kurzreferenz wie "K150". Nicht auflösbare Werte lösen eine Warnung aus, legen die Aufgabe
   * aber trotzdem an (siehe resolveRefs). */
  kommunikation?: string[];
}

export interface InboxKommunikationPayload {
  typ: 'kommunikation';
  projekt: string;
  kanal: string;
  inhalt: string;
  datum?: string;
  /** @deprecated Einzelner Name — weiter unterstützt, aber kontaktNamen (Array) ist der aktuelle Weg. */
  kontaktName?: string;
  kontaktNamen?: string[];
  aufgaben?: string[];
  /** Bestehende Aufgaben, mit denen der neue Eintrag sofort verknüpft wird — App-ID oder
   * Kurzreferenz wie "A204". Bewusst ein eigener Name statt in "aufgaben" integriert: "aufgaben"
   * legt neue Aufgaben per Titel an, "verknuepfteAufgaben" verknüpft bestehende — beides kann im
   * selben Aufruf kombiniert werden. Nicht auflösbare Werte lösen eine Warnung aus, legen den
   * Eintrag aber trotzdem an (siehe resolveRefs). */
  verknuepfteAufgaben?: string[];
  betreff?: string;
  teilprojekt?: string;
}

export interface InboxNotizPayload {
  typ: 'notiz';
  inhalt: string;
  projekt?: string;
  titel?: string;
}

export interface InboxKontaktPayload {
  typ: 'kontakt';
  projekt: string;
  name: string;
  rolle?: string;
  telefon?: string;
  email?: string;
}

export interface InboxAbrechnungPayload {
  typ: 'abrechnung';
  projekt: string;
  /** Abgerechnete Zeit in Stunden (Dezimal, z.B. 1.5). Pflicht. */
  stunden: number;
  /** Abrechnungsart aus der projektweit konfigurierten Liste. Fehlt sie, wird die konfigurierte
   * Standard-Art verwendet. */
  art?: string;
  /** YYYY-MM-DD, Standard: heute. */
  datum?: string;
  /** Standard: Kunde des Projekts. */
  kunde?: string;
  /** Rechnungswert in Euro. Fehlt er, wird er aus stundensatz * stunden berechnet. */
  wert?: number;
  /** Stundensatz in Euro/Stunde — nur zur Berechnung von wert, wenn wert fehlt. */
  stundensatz?: number;
  /** Provision in Euro. Fehlt sie, wird sie aus dem für die Art konfigurierten Prozentsatz von wert berechnet. */
  provision?: number;
  freigegeben?: boolean;
  rechnungsdatum?: string;
  /** YYYY-MM. */
  gehaltsMonat?: string;
  belegNr?: string;
  bemerkung?: string;
  teilprojekt?: string;
  /** App-ID einer bestehenden Aufgabe im selben Projekt, mit der die Abrechnung verknüpft wird. */
  taskId?: string;
  /** App-ID eines bestehenden Kommunikationseintrags im selben Projekt, mit dem die Abrechnung verknüpft wird. */
  kommunikationId?: string;
  /** Nur bei art=VO. */
  tageVorOrt?: number;
  /** Nur bei art=VO, in Euro. */
  reisekosten?: number;
  /** Nur bei art=VO, in Stunden. */
  fahrzeit?: number;
  /** Nur bei art=MODUL. */
  modul?: string;
}

/** Projektübergreifender Eintrag in der Wissensdatenbank ("eigener Eintrag", siehe KnowledgeView) —
 * bewusst ohne Projektbezug, anders als alle anderen Typen hier. */
export interface InboxWissenPayload {
  typ: 'wissenseintrag';
  titel: string;
  kategorie?: string;
  inhalt: string;
  afns?: string[];
}

export interface InboxAenderungPayload {
  typ: 'aenderung';
  ziel: string;
  /** Bei ziel "wissenseintrag" nicht nötig (projektübergreifend), sonst Pflicht. */
  projekt?: string;
  id: string;
  aenderungen?: Record<string, unknown>;
}

export type InboxPayload =
  | InboxAufgabePayload
  | InboxKommunikationPayload
  | InboxNotizPayload
  | InboxKontaktPayload
  | InboxAbrechnungPayload
  | InboxWissenPayload
  | InboxAenderungPayload;

const TASK_STATUS_VALUES: TaskStatus[] = ['offen', 'in Arbeit', 'wartet', 'erledigt'];
const AENDERUNG_ZIELE: AenderungZiel[] = ['aufgabe', 'kommunikation', 'kontakt', 'abrechnung', 'wissenseintrag'];

/**
 * Liest den rohen content-Text einer Posteingang-Zeile als strukturiertes JSON mit erkanntem
 * "typ". Kein gültiges JSON oder kein/unbekanntes "typ"-Feld → null, die Zeile wird dann wie eine
 * reine Textnotiz behandelt (siehe Aufrufer) statt als Fehler markiert — nichts geht verloren.
 */
export function parseInboxPayload(content: string): InboxPayload | null {
  let json: unknown;
  try {
    json = JSON.parse(content);
  } catch {
    return null;
  }
  if (!json || typeof json !== 'object' || Array.isArray(json)) return null;
  const typ = (json as Record<string, unknown>).typ;
  if (typ !== 'aufgabe' && typ !== 'kommunikation' && typ !== 'notiz' && typ !== 'kontakt' && typ !== 'abrechnung' && typ !== 'wissenseintrag' && typ !== 'aenderung') return null;
  return json as InboxPayload;
}

/** Liefert nur für die Badge-Anzeige einen Typ-Namen, auch wenn die Zeile letztlich als Fehler
 * markiert wurde — best effort, da zu dem Zeitpunkt evtl. nur ein Teil gültig war. */
export function peekInboxTyp(content: string): string {
  try {
    const json = JSON.parse(content) as Record<string, unknown>;
    if (json && typeof json.typ === 'string') return json.typ;
  } catch { /* keine JSON-Struktur erkennbar */ }
  return 'Text';
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

/** Prüft Format (YYYY-MM-DD) UND Kalendergültigkeit — z.B. "2026-02-30" ist formal passend, aber
 * kein echtes Datum; new Date() rundet das sonst stillschweigend auf den 2. März. */
function isValidCalendarDateString(value: string): boolean {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const [, y, m, d] = match;
  const year = Number(y);
  const month = Number(m);
  const day = Number(d);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; error: string };

function validateEnum<T extends string>(value: unknown, allowed: readonly T[], field: string): ValidationResult<T | undefined> {
  if (value === undefined) return { ok: true, value: undefined };
  if (typeof value === 'string' && (allowed as readonly string[]).includes(value)) return { ok: true, value: value as T };
  return { ok: false, error: `Ungültiger Wert für "${field}": "${String(value)}" (erlaubt: ${allowed.join(', ')}).` };
}

export interface ValidatedAufgabe {
  titel: string;
  projekt: string;
  status: TaskStatus;
  faelligAm: string;
  kategorie?: TaskKategorie;
  /** Roher Text — Farbname (z.B. "orange") oder konfigurierter Begriff (z.B. "Wichtig!").
   * Wird erst in processAufgabe anhand der Live-Farbbegriffe aufgelöst (siehe resolveTaskColor),
   * da die Zuordnung Farbe↔Begriff pro Nutzer konfigurierbar ist. */
  farbe: string;
  wartetAuf: string;
  afns: string[];
  kontaktNamen: string[];
  beschreibung: string;
  doku: boolean;
  teilprojekt: string;
  kommunikation: string[];
}

export function validateAufgabe(payload: InboxAufgabePayload): ValidationResult<ValidatedAufgabe> {
  if (!isNonEmptyString(payload.titel)) return { ok: false, error: 'Pflichtfeld "titel" fehlt.' };
  if (!isNonEmptyString(payload.projekt)) return { ok: false, error: 'Pflichtfeld "projekt" fehlt.' };
  const status = validateEnum(payload.status, TASK_STATUS_VALUES, 'status');
  if (!status.ok) return status;
  if (payload.farbe !== undefined && typeof payload.farbe !== 'string') return { ok: false, error: '"farbe" muss ein Text sein (Farbname oder konfigurierter Begriff).' };
  const kategorie = validateEnum(payload.kategorie, TASK_KATEGORIEN, 'kategorie');
  if (!kategorie.ok) return kategorie;
  if (payload.afns !== undefined && !isStringArray(payload.afns)) return { ok: false, error: '"afns" muss eine Liste von Texten sein.' };
  if (payload.kontaktNamen !== undefined && !isStringArray(payload.kontaktNamen)) return { ok: false, error: '"kontaktNamen" muss eine Liste von Texten sein.' };
  if (payload.teilprojekt !== undefined && typeof payload.teilprojekt !== 'string') return { ok: false, error: '"teilprojekt" muss ein Text sein.' };
  if (payload.kommunikation !== undefined && !isStringArray(payload.kommunikation)) return { ok: false, error: '"kommunikation" muss eine Liste von Texten sein.' };
  return {
    ok: true,
    value: {
      titel: payload.titel.trim(),
      projekt: payload.projekt.trim(),
      status: status.value || 'offen',
      faelligAm: payload.faelligAm || '',
      kategorie: kategorie.value,
      farbe: payload.farbe || '',
      wartetAuf: payload.wartetAuf || '',
      afns: payload.afns || [],
      kontaktNamen: payload.kontaktNamen || [],
      beschreibung: payload.beschreibung || '',
      doku: !!payload.doku,
      teilprojekt: payload.teilprojekt?.trim() || '',
      kommunikation: (payload.kommunikation || []).filter(isNonEmptyString),
    },
  };
}

export interface ValidatedKommunikation {
  projekt: string;
  kanal: Kanal;
  inhalt: string;
  datum: string;
  kontaktNamen: string[];
  aufgaben: string[];
  verknuepfteAufgaben: string[];
  betreff: string;
  teilprojekt: string;
}

export function validateKommunikation(payload: InboxKommunikationPayload): ValidationResult<ValidatedKommunikation> {
  if (!isNonEmptyString(payload.projekt)) return { ok: false, error: 'Pflichtfeld "projekt" fehlt.' };
  if (!isNonEmptyString(payload.kanal)) return { ok: false, error: 'Pflichtfeld "kanal" fehlt.' };
  if (!isNonEmptyString(payload.inhalt)) return { ok: false, error: 'Pflichtfeld "inhalt" fehlt.' };
  const kanal = validateEnum(payload.kanal, CHANNELS, 'kanal');
  if (!kanal.ok) return kanal;
  if (payload.aufgaben !== undefined && !isStringArray(payload.aufgaben)) return { ok: false, error: '"aufgaben" muss eine Liste von Texten sein.' };
  if (payload.verknuepfteAufgaben !== undefined && !isStringArray(payload.verknuepfteAufgaben)) return { ok: false, error: '"verknuepfteAufgaben" muss eine Liste von Texten sein.' };
  if (payload.kontaktNamen !== undefined && !isStringArray(payload.kontaktNamen)) return { ok: false, error: '"kontaktNamen" muss eine Liste von Texten sein.' };
  // kontaktName (Einzelwert, Altformat) + kontaktNamen (Array) zusammenführen, Reihenfolge bleibt erhalten.
  const kontaktNamen = [...(payload.kontaktName ? [payload.kontaktName] : []), ...(payload.kontaktNamen || [])];
  return {
    ok: true,
    value: {
      projekt: payload.projekt.trim(),
      kanal: kanal.value as Kanal,
      inhalt: payload.inhalt,
      datum: payload.datum || '',
      kontaktNamen,
      aufgaben: (payload.aufgaben || []).filter(isNonEmptyString),
      verknuepfteAufgaben: (payload.verknuepfteAufgaben || []).filter(isNonEmptyString),
      betreff: payload.betreff?.trim() || '',
      teilprojekt: payload.teilprojekt?.trim() || '',
    },
  };
}

export interface ValidatedNotiz {
  inhalt: string;
  projekt: string;
  titel: string;
}

export function validateNotiz(payload: InboxNotizPayload): ValidationResult<ValidatedNotiz> {
  if (!isNonEmptyString(payload.inhalt)) return { ok: false, error: 'Pflichtfeld "inhalt" fehlt.' };
  return {
    ok: true,
    value: {
      inhalt: payload.inhalt,
      projekt: payload.projekt?.trim() || '',
      titel: payload.titel?.trim() || '',
    },
  };
}

export interface ValidatedKontakt {
  projekt: string;
  name: string;
  rolle: string;
  telefon: string;
  email: string;
}

export function validateKontakt(payload: InboxKontaktPayload): ValidationResult<ValidatedKontakt> {
  if (!isNonEmptyString(payload.projekt)) return { ok: false, error: 'Pflichtfeld "projekt" fehlt.' };
  if (!isNonEmptyString(payload.name)) return { ok: false, error: 'Pflichtfeld "name" fehlt.' };
  return {
    ok: true,
    value: {
      projekt: payload.projekt.trim(),
      name: payload.name.trim(),
      rolle: payload.rolle || '',
      telefon: payload.telefon || '',
      email: payload.email || '',
    },
  };
}

export interface ValidatedAbrechnung {
  projekt: string;
  stunden: number;
  art: string;
  datum: string;
  kunde: string;
  wert?: number;
  stundensatz?: number;
  provision?: number;
  freigegeben: boolean;
  rechnungsdatum: string;
  gehaltsMonat: string;
  belegNr: string;
  bemerkung: string;
  teilprojekt: string;
  taskId: string;
  kommunikationId: string;
  tageVorOrt?: number;
  reisekosten?: number;
  fahrzeit?: number;
  modul: string;
}

/** Nur die Form wird hier geprüft (Zahlen, Pflichtfelder) — ob "art" zu den projektweit
 * konfigurierten Abrechnungsarten gehört und ob taskId/kommunikationId im Projekt existieren,
 * prüft processAbrechnung anhand der Live-Daten (dieselbe Aufteilung wie bei Projekt-/
 * Kontaktauflösung). */
export function validateAbrechnung(payload: InboxAbrechnungPayload): ValidationResult<ValidatedAbrechnung> {
  if (!isNonEmptyString(payload.projekt)) return { ok: false, error: 'Pflichtfeld "projekt" fehlt.' };
  if (typeof payload.stunden !== 'number' || !Number.isFinite(payload.stunden) || payload.stunden <= 0) {
    return { ok: false, error: 'Pflichtfeld "stunden" muss eine Zahl größer 0 sein.' };
  }
  if (payload.wert !== undefined && (typeof payload.wert !== 'number' || !Number.isFinite(payload.wert) || payload.wert < 0)) {
    return { ok: false, error: '"wert" muss eine Zahl (Euro) sein.' };
  }
  if (payload.stundensatz !== undefined && (typeof payload.stundensatz !== 'number' || !Number.isFinite(payload.stundensatz) || payload.stundensatz <= 0)) {
    return { ok: false, error: '"stundensatz" muss eine Zahl (Euro/Stunde) größer 0 sein.' };
  }
  if (payload.wert === undefined && payload.stundensatz === undefined) {
    return { ok: false, error: 'Entweder "wert" (Euro) oder "stundensatz" (Euro/Stunde) ist erforderlich, um den Rechnungswert zu berechnen.' };
  }
  if (payload.provision !== undefined && (typeof payload.provision !== 'number' || !Number.isFinite(payload.provision) || payload.provision < 0)) {
    return { ok: false, error: '"provision" muss eine Zahl (Euro) sein.' };
  }
  if (payload.art !== undefined && !isNonEmptyString(payload.art)) return { ok: false, error: '"art" darf nicht leer sein.' };
  if (payload.freigegeben !== undefined && typeof payload.freigegeben !== 'boolean') return { ok: false, error: '"freigegeben" muss true oder false sein.' };
  if (payload.tageVorOrt !== undefined && (typeof payload.tageVorOrt !== 'number' || payload.tageVorOrt < 0)) return { ok: false, error: '"tageVorOrt" muss eine Zahl sein.' };
  if (payload.reisekosten !== undefined && (typeof payload.reisekosten !== 'number' || payload.reisekosten < 0)) return { ok: false, error: '"reisekosten" muss eine Zahl (Euro) sein.' };
  if (payload.fahrzeit !== undefined && (typeof payload.fahrzeit !== 'number' || payload.fahrzeit < 0)) return { ok: false, error: '"fahrzeit" muss eine Zahl (Stunden) sein.' };
  return {
    ok: true,
    value: {
      projekt: payload.projekt.trim(),
      stunden: payload.stunden,
      art: payload.art?.trim() || '',
      datum: payload.datum || '',
      kunde: payload.kunde?.trim() || '',
      wert: payload.wert,
      stundensatz: payload.stundensatz,
      provision: payload.provision,
      freigegeben: !!payload.freigegeben,
      rechnungsdatum: payload.rechnungsdatum || '',
      gehaltsMonat: payload.gehaltsMonat || '',
      belegNr: payload.belegNr?.trim() || '',
      bemerkung: payload.bemerkung?.trim() || '',
      teilprojekt: payload.teilprojekt?.trim() || '',
      taskId: payload.taskId?.trim() || '',
      kommunikationId: payload.kommunikationId?.trim() || '',
      tageVorOrt: payload.tageVorOrt,
      reisekosten: payload.reisekosten,
      fahrzeit: payload.fahrzeit,
      modul: payload.modul?.trim() || '',
    },
  };
}

export interface ValidatedWissenseintrag {
  titel: string;
  kategorie: string;
  inhalt: string;
  afns: string[];
}

export function validateWissenseintrag(payload: InboxWissenPayload): ValidationResult<ValidatedWissenseintrag> {
  if (!isNonEmptyString(payload.titel)) return { ok: false, error: 'Pflichtfeld "titel" fehlt.' };
  if (!isNonEmptyString(payload.inhalt)) return { ok: false, error: 'Pflichtfeld "inhalt" fehlt.' };
  if (payload.afns !== undefined && !isStringArray(payload.afns)) return { ok: false, error: '"afns" muss eine Liste von Texten sein.' };
  return {
    ok: true,
    value: {
      titel: payload.titel.trim(),
      kategorie: payload.kategorie?.trim() || 'Allgemein',
      inhalt: payload.inhalt,
      afns: payload.afns || [],
    },
  };
}

export interface ValidatedAenderungBase {
  ziel: AenderungZiel;
  /** Leer bei ziel "wissenseintrag" (projektübergreifend), sonst immer gesetzt. */
  projekt: string;
  id: string;
}

export function validateAenderungBase(payload: InboxAenderungPayload): ValidationResult<ValidatedAenderungBase> {
  const ziel = validateEnum(payload.ziel, AENDERUNG_ZIELE, 'ziel');
  if (!ziel.ok) return ziel;
  if (!ziel.value) return { ok: false, error: 'Pflichtfeld "ziel" fehlt.' };
  if (ziel.value !== 'wissenseintrag' && !isNonEmptyString(payload.projekt)) return { ok: false, error: 'Pflichtfeld "projekt" fehlt.' };
  if (!isNonEmptyString(payload.id)) return { ok: false, error: 'Pflichtfeld "id" fehlt.' };
  if (!payload.aenderungen || typeof payload.aenderungen !== 'object' || Array.isArray(payload.aenderungen)) {
    return { ok: false, error: 'Pflichtfeld "aenderungen" fehlt oder ist kein Objekt.' };
  }
  return { ok: true, value: { ziel: ziel.value, projekt: payload.projekt?.trim() || '', id: payload.id.trim() } };
}

/** Nur die im Objekt tatsächlich vorhandenen Felder werden validiert und übernommen — alles
 * andere bleibt beim Ziel-Eintrag unverändert (Patch-Semantik, keine Defaults). */
export interface AenderungAufgabeFields {
  titel?: string;
  status?: TaskStatus;
  prioritaet?: TaskPrio;
  faelligAm?: string;
  kategorie?: TaskKategorie;
  /** Roher Text — Farbname oder konfigurierter Begriff, wird erst in applyAenderungAufgabe
   * anhand der Live-Farbbegriffe aufgelöst (siehe resolveTaskColor). */
  farbe?: string;
  wartetAuf?: string;
  afns?: string[];
  kontaktNamen?: string[];
  kontaktNamenHinzufuegen?: string[];
  kommunikationIdsHinzufuegen?: string[];
  kommunikationIdsEntfernen?: string[];
  beschreibung?: string;
  doku?: boolean;
  teilprojekt?: string;
  /** App-ID oder Kurzreferenz ("K150") — wie kommunikationIdsHinzufuegen, aber mit Nr-Auflösung
   * und Warnung statt Abbruch bei nicht auflösbaren Werten (siehe resolveRefs). Der empfohlene Weg
   * für Claude, da find_entries/get_entry die kurze Referenz liefern, nicht die App-ID. */
  kommunikationHinzufuegen?: string[];
  kommunikationEntfernen?: string[];
}

export function validateAenderungAufgabe(raw: Record<string, unknown>): ValidationResult<AenderungAufgabeFields> {
  const out: AenderungAufgabeFields = {};
  if ('titel' in raw) {
    if (!isNonEmptyString(raw.titel)) return { ok: false, error: '"titel" darf nicht leer sein.' };
    out.titel = raw.titel.trim();
  }
  if ('status' in raw) {
    const r = validateEnum(raw.status, TASK_STATUS_VALUES, 'status');
    if (!r.ok) return r;
    out.status = r.value;
  }
  if ('prioritaet' in raw) {
    const r = validateEnum(raw.prioritaet, TASK_PRIO, 'prioritaet');
    if (!r.ok) return r;
    out.prioritaet = r.value;
  }
  if ('faelligAm' in raw) {
    if (typeof raw.faelligAm !== 'string') return { ok: false, error: '"faelligAm" muss ein Text (YYYY-MM-DD) sein.' };
    out.faelligAm = raw.faelligAm;
  }
  if ('kategorie' in raw) {
    const r = validateEnum(raw.kategorie, TASK_KATEGORIEN, 'kategorie');
    if (!r.ok) return r;
    out.kategorie = r.value;
  }
  if ('farbe' in raw) {
    if (typeof raw.farbe !== 'string') return { ok: false, error: '"farbe" muss ein Text sein (Farbname oder konfigurierter Begriff).' };
    out.farbe = raw.farbe;
  }
  if ('wartetAuf' in raw) {
    if (typeof raw.wartetAuf !== 'string') return { ok: false, error: '"wartetAuf" muss ein Text sein.' };
    out.wartetAuf = raw.wartetAuf;
  }
  if ('afns' in raw) {
    if (!isStringArray(raw.afns)) return { ok: false, error: '"afns" muss eine Liste von Texten sein.' };
    out.afns = raw.afns;
  }
  if ('kontaktNamen' in raw) {
    if (!isStringArray(raw.kontaktNamen)) return { ok: false, error: '"kontaktNamen" muss eine Liste von Texten sein.' };
    out.kontaktNamen = raw.kontaktNamen;
  }
  if ('kontaktNamenHinzufuegen' in raw) {
    if (!isStringArray(raw.kontaktNamenHinzufuegen)) return { ok: false, error: '"kontaktNamenHinzufuegen" muss eine Liste von Texten sein.' };
    out.kontaktNamenHinzufuegen = raw.kontaktNamenHinzufuegen;
  }
  if ('kommunikationIdsHinzufuegen' in raw) {
    if (!isStringArray(raw.kommunikationIdsHinzufuegen)) return { ok: false, error: '"kommunikationIdsHinzufuegen" muss eine Liste von Texten sein.' };
    out.kommunikationIdsHinzufuegen = raw.kommunikationIdsHinzufuegen;
  }
  if ('kommunikationIdsEntfernen' in raw) {
    if (!isStringArray(raw.kommunikationIdsEntfernen)) return { ok: false, error: '"kommunikationIdsEntfernen" muss eine Liste von Texten sein.' };
    out.kommunikationIdsEntfernen = raw.kommunikationIdsEntfernen;
  }
  if ('teilprojekt' in raw) {
    if (typeof raw.teilprojekt !== 'string') return { ok: false, error: '"teilprojekt" muss ein Text sein.' };
    out.teilprojekt = raw.teilprojekt;
  }
  if ('kommunikationHinzufuegen' in raw) {
    if (!isStringArray(raw.kommunikationHinzufuegen)) return { ok: false, error: '"kommunikationHinzufuegen" muss eine Liste von Texten sein.' };
    out.kommunikationHinzufuegen = raw.kommunikationHinzufuegen;
  }
  if ('kommunikationEntfernen' in raw) {
    if (!isStringArray(raw.kommunikationEntfernen)) return { ok: false, error: '"kommunikationEntfernen" muss eine Liste von Texten sein.' };
    out.kommunikationEntfernen = raw.kommunikationEntfernen;
  }
  if ('beschreibung' in raw) {
    if (typeof raw.beschreibung !== 'string') return { ok: false, error: '"beschreibung" muss ein Text sein.' };
    out.beschreibung = raw.beschreibung;
  }
  if ('doku' in raw) {
    if (typeof raw.doku !== 'boolean') return { ok: false, error: '"doku" muss true oder false sein.' };
    out.doku = raw.doku;
  }
  return { ok: true, value: out };
}

export interface AenderungKommunikationFields {
  betreff?: string;
  teilprojekt?: string;
  kanal?: Kanal;
  datum?: string;
  inhalt?: string;
  inhaltAnhaengen?: string;
  kontaktNamen?: string[];
  kontaktNamenHinzufuegen?: string[];
  aufgabenIdsHinzufuegen?: string[];
  aufgabenIdsEntfernen?: string[];
  /** App-ID oder Kurzreferenz ("A204") — wie aufgabenIdsHinzufuegen, aber mit Nr-Auflösung und
   * Warnung statt Abbruch bei nicht auflösbaren Werten (siehe resolveRefs). Der empfohlene Weg für
   * Claude, da find_entries/get_entry die kurze Referenz liefern, nicht die App-ID. */
  aufgabenHinzufuegen?: string[];
  aufgabenEntfernen?: string[];
}

export function validateAenderungKommunikation(raw: Record<string, unknown>): ValidationResult<AenderungKommunikationFields> {
  const out: AenderungKommunikationFields = {};
  if ('betreff' in raw) {
    if (!isNonEmptyString(raw.betreff)) return { ok: false, error: '"betreff" darf nicht leer sein.' };
    out.betreff = raw.betreff.trim();
  }
  if ('teilprojekt' in raw) {
    if (typeof raw.teilprojekt !== 'string') return { ok: false, error: '"teilprojekt" muss ein Text sein.' };
    out.teilprojekt = raw.teilprojekt;
  }
  if ('kanal' in raw) {
    const r = validateEnum(raw.kanal, CHANNELS, 'kanal');
    if (!r.ok) return r;
    if (!r.value) return { ok: false, error: '"kanal" darf nicht leer sein.' };
    out.kanal = r.value;
  }
  if ('datum' in raw) {
    if (typeof raw.datum !== 'string') return { ok: false, error: '"datum" muss ein Text (YYYY-MM-DD) sein.' };
    out.datum = raw.datum;
  }
  if ('inhalt' in raw) {
    if (typeof raw.inhalt !== 'string') return { ok: false, error: '"inhalt" muss ein Text sein.' };
    out.inhalt = raw.inhalt;
  }
  if ('inhaltAnhaengen' in raw) {
    if (typeof raw.inhaltAnhaengen !== 'string') return { ok: false, error: '"inhaltAnhaengen" muss ein Text sein.' };
    out.inhaltAnhaengen = raw.inhaltAnhaengen;
  }
  if ('kontaktNamen' in raw) {
    if (!isStringArray(raw.kontaktNamen)) return { ok: false, error: '"kontaktNamen" muss eine Liste von Texten sein.' };
    out.kontaktNamen = raw.kontaktNamen;
  }
  if ('kontaktNamenHinzufuegen' in raw) {
    if (!isStringArray(raw.kontaktNamenHinzufuegen)) return { ok: false, error: '"kontaktNamenHinzufuegen" muss eine Liste von Texten sein.' };
    out.kontaktNamenHinzufuegen = raw.kontaktNamenHinzufuegen;
  }
  if ('aufgabenIdsHinzufuegen' in raw) {
    if (!isStringArray(raw.aufgabenIdsHinzufuegen)) return { ok: false, error: '"aufgabenIdsHinzufuegen" muss eine Liste von Texten sein.' };
    out.aufgabenIdsHinzufuegen = raw.aufgabenIdsHinzufuegen;
  }
  if ('aufgabenIdsEntfernen' in raw) {
    if (!isStringArray(raw.aufgabenIdsEntfernen)) return { ok: false, error: '"aufgabenIdsEntfernen" muss eine Liste von Texten sein.' };
    out.aufgabenIdsEntfernen = raw.aufgabenIdsEntfernen;
  }
  if ('aufgabenHinzufuegen' in raw) {
    if (!isStringArray(raw.aufgabenHinzufuegen)) return { ok: false, error: '"aufgabenHinzufuegen" muss eine Liste von Texten sein.' };
    out.aufgabenHinzufuegen = raw.aufgabenHinzufuegen;
  }
  if ('aufgabenEntfernen' in raw) {
    if (!isStringArray(raw.aufgabenEntfernen)) return { ok: false, error: '"aufgabenEntfernen" muss eine Liste von Texten sein.' };
    out.aufgabenEntfernen = raw.aufgabenEntfernen;
  }
  return { ok: true, value: out };
}

export interface AenderungKontaktFields {
  name?: string;
  rolle?: string;
  telefon?: string;
  email?: string;
}

export function validateAenderungKontakt(raw: Record<string, unknown>): ValidationResult<AenderungKontaktFields> {
  const out: AenderungKontaktFields = {};
  if ('name' in raw) {
    if (!isNonEmptyString(raw.name)) return { ok: false, error: '"name" darf nicht leer sein.' };
    out.name = raw.name.trim();
  }
  if ('rolle' in raw) {
    if (typeof raw.rolle !== 'string') return { ok: false, error: '"rolle" muss ein Text sein.' };
    out.rolle = raw.rolle;
  }
  if ('telefon' in raw) {
    if (typeof raw.telefon !== 'string') return { ok: false, error: '"telefon" muss ein Text sein.' };
    out.telefon = raw.telefon;
  }
  if ('email' in raw) {
    if (typeof raw.email !== 'string') return { ok: false, error: '"email" muss ein Text sein.' };
    out.email = raw.email;
  }
  return { ok: true, value: out };
}

export interface AenderungAbrechnungFields {
  /** App-ID oder Kurzreferenz ("K150") eines Kommunikationseintrags im selben Projekt, mit dem
   * eine bereits angelegte Abrechnung nachträglich verknüpft wird (siehe resolveRefs). Ein leerer
   * Text entfernt eine bestehende Verknüpfung. */
  kommunikation?: string;
  /** Rechnungsdatum, YYYY-MM-DD — zum Nachtragen bei einer bereits angelegten Abrechnung. */
  rechnungsdatum?: string;
  /** Interne Beleg-/Rechnungsnummer. Bewusst als String behandelt (kein number-Feld), damit
   * führende Nullen nicht verloren gehen. */
  belegNr?: string;
  /** Schutz für den Winweb-Abgleich: ist dies gesetzt, wird rechnungsdatum/belegNr nur
   * gespeichert, wenn die Abrechnung zum Zeitpunkt des Schreibens noch KEIN Rechnungsdatum hat —
   * siehe applyAenderungAbrechnung für die atomare Prüfung direkt vor dem Schreiben. Verhindert,
   * dass ein bereits fakturierter Eintrag versehentlich erneut überschrieben wird. */
  nurOhneRechnungsdatum?: boolean;
}

export interface AbrechnungInvoiceFieldsPatch {
  rechnungsdatum?: string;
  belegNr?: string;
  /** true, wenn sich gegenüber "current" tatsächlich etwas ändert — nur dann muss geschrieben
   * werden (Idempotenz: derselbe Aufruf mit bereits gespeicherten Werten löst keine Änderung aus). */
  changed: boolean;
  /** Gesetzt statt geschrieben zu werden, wenn "nurOhneRechnungsdatum" eine echte Änderung
   * verhindert hat — eindeutig von einem reinen "unverändert" (changed: false ohne diesen Grund)
   * zu unterscheiden. */
  skippedReason?: string;
}

/**
 * Reine Entscheidungsfunktion für das Nachtragen von Rechnungsdatum/Belegnummer einer bestehenden
 * Abrechnung — bewusst ohne jeden Zugriff auf Store/Supabase, damit sie sich mit einfachen
 * Testdaten durchspielen lässt. "current" muss der frischest mögliche Stand sein, den der Aufrufer
 * unmittelbar vor dem eigentlichen Schreiben (ohne weiteren await dazwischen) gelesen hat — siehe
 * applyAenderungAbrechnung in inboxStore.ts für die atomare Einbettung.
 */
export function applyAbrechnungInvoiceFields(
  current: { rechnungsdatum?: string; belegNr?: string },
  fields: Pick<AenderungAbrechnungFields, 'rechnungsdatum' | 'belegNr' | 'nurOhneRechnungsdatum'>,
): AbrechnungInvoiceFieldsPatch {
  const rechnungsdatumUnveraendert = fields.rechnungsdatum === undefined || fields.rechnungsdatum === current.rechnungsdatum;
  const belegNrUnveraendert = fields.belegNr === undefined || fields.belegNr === current.belegNr;

  if (fields.nurOhneRechnungsdatum && current.rechnungsdatum && !(rechnungsdatumUnveraendert && belegNrUnveraendert)) {
    return {
      rechnungsdatum: current.rechnungsdatum,
      belegNr: current.belegNr,
      changed: false,
      skippedReason: `Übersprungen: Rechnungsdatum ist bereits gesetzt (${current.rechnungsdatum}) — "nurOhneRechnungsdatum" verhindert das Überschreiben.`,
    };
  }

  return {
    rechnungsdatum: fields.rechnungsdatum !== undefined ? fields.rechnungsdatum : current.rechnungsdatum,
    belegNr: fields.belegNr !== undefined ? fields.belegNr : current.belegNr,
    changed: !rechnungsdatumUnveraendert || !belegNrUnveraendert,
  };
}

export function validateAenderungAbrechnung(raw: Record<string, unknown>): ValidationResult<AenderungAbrechnungFields> {
  const out: AenderungAbrechnungFields = {};
  if ('kommunikation' in raw) {
    if (typeof raw.kommunikation !== 'string') return { ok: false, error: '"kommunikation" muss ein Text sein.' };
    out.kommunikation = raw.kommunikation;
  }
  if ('rechnungsdatum' in raw) {
    if (typeof raw.rechnungsdatum !== 'string' || !isValidCalendarDateString(raw.rechnungsdatum)) {
      return { ok: false, error: '"rechnungsdatum" muss ein gültiges Kalenderdatum im Format YYYY-MM-DD sein.' };
    }
    out.rechnungsdatum = raw.rechnungsdatum;
  }
  if ('belegNr' in raw) {
    if (typeof raw.belegNr !== 'string' || !raw.belegNr.trim()) return { ok: false, error: '"belegNr" darf nicht leer sein.' };
    out.belegNr = raw.belegNr.trim();
  }
  if ('nurOhneRechnungsdatum' in raw) {
    if (typeof raw.nurOhneRechnungsdatum !== 'boolean') return { ok: false, error: '"nurOhneRechnungsdatum" muss true oder false sein.' };
    out.nurOhneRechnungsdatum = raw.nurOhneRechnungsdatum;
  }
  return { ok: true, value: out };
}

export interface AenderungWissenseintragFields {
  titel?: string;
  kategorie?: string;
  inhalt?: string;
  /** Hängt HTML an den bestehenden Inhalt an, statt ihn zu ersetzen — kombinierbar mit "inhalt"
   * im selben Aufruf (analog inhaltAnhaengen bei Kommunikation). */
  inhaltAnhaengen?: string;
  afns?: string[];
}

export function validateAenderungWissenseintrag(raw: Record<string, unknown>): ValidationResult<AenderungWissenseintragFields> {
  const out: AenderungWissenseintragFields = {};
  if ('titel' in raw) {
    if (!isNonEmptyString(raw.titel)) return { ok: false, error: '"titel" darf nicht leer sein.' };
    out.titel = raw.titel.trim();
  }
  if ('kategorie' in raw) {
    if (typeof raw.kategorie !== 'string') return { ok: false, error: '"kategorie" muss ein Text sein.' };
    out.kategorie = raw.kategorie;
  }
  if ('inhalt' in raw) {
    if (typeof raw.inhalt !== 'string') return { ok: false, error: '"inhalt" muss ein Text sein.' };
    out.inhalt = raw.inhalt;
  }
  if ('inhaltAnhaengen' in raw) {
    if (typeof raw.inhaltAnhaengen !== 'string') return { ok: false, error: '"inhaltAnhaengen" muss ein Text sein.' };
    out.inhaltAnhaengen = raw.inhaltAnhaengen;
  }
  if ('afns' in raw) {
    if (!isStringArray(raw.afns)) return { ok: false, error: '"afns" muss eine Liste von Texten sein.' };
    out.afns = raw.afns;
  }
  return { ok: true, value: out };
}
