// Thin wrapper over Garmin's FIT SDK. Works in Node and in the browser (Web Worker).
// See docs/SPEC.md FR-IMP-03.
import { Decoder, Profile, Stream } from "@garmin/fitsdk";

/** Decoded messages keyed by the SDK's messagesKey, e.g. `setMesgs`, `sessionMesgs`. */
export type FitMessages = Record<string, Array<Record<string, unknown>>>;

export interface DecodeResult {
  messages: FitMessages;
  errors: string[];
}

export function isFit(bytes: Uint8Array): boolean {
  return Decoder.isFIT(streamOf(bytes));
}

export function decodeFit(bytes: Uint8Array): DecodeResult {
  const decoder = new Decoder(streamOf(bytes));
  if (!decoder.isFIT()) {
    return { messages: {}, errors: ["Not a FIT file"] };
  }
  const { messages, errors } = decoder.read({
    convertTypesToStrings: true,
    convertDateTimesToDates: true,
    includeUnknownData: false,
  });
  return {
    messages: messages as unknown as FitMessages,
    errors: errors.map((e: unknown) =>
      e instanceof Error ? e.message : String(e),
    ),
  };
}

function streamOf(bytes: Uint8Array) {
  // Copy into a standalone ArrayBuffer so a view into a larger buffer (e.g. from JSZip) decodes correctly.
  const copy = bytes.slice();
  return Stream.fromArrayBuffer(copy.buffer as ArrayBuffer);
}

const types = Profile.types as unknown as Record<
  string,
  Record<string, string>
>;

/**
 * Resolve Garmin's exercise name for a (category, subtype) pair.
 * `category` is the decoded string (e.g. "pullUp"); the subtype enum lives in `<category>ExerciseName`.
 */
export function garminExerciseName(
  category: string | undefined,
  subtype: number | undefined,
): string | undefined {
  if (!category || subtype === undefined || subtype === null) return undefined;
  const table = types[`${category}ExerciseName`];
  return table?.[String(subtype)];
}
