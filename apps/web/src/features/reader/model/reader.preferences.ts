export const READER_PREFERENCES_KEY = "fury:text-reader:v1";
export const DEFAULT_READER_PREFERENCES = {
  fontSize: 19,
  lineHeight: 2,
} as const;

export type ReaderPreferences = Readonly<{
  fontSize: number;
  lineHeight: number;
}>;

export const readReaderPreferences = (
  value: string | null,
): ReaderPreferences => {
  if (value === null) return DEFAULT_READER_PREFERENCES;
  try {
    const parsed: unknown = JSON.parse(value);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "fontSize" in parsed &&
      "lineHeight" in parsed &&
      typeof parsed.fontSize === "number" &&
      typeof parsed.lineHeight === "number" &&
      parsed.fontSize >= 16 &&
      parsed.fontSize <= 26 &&
      parsed.lineHeight >= 1.6 &&
      parsed.lineHeight <= 2.4
    ) {
      return { fontSize: parsed.fontSize, lineHeight: parsed.lineHeight };
    }
  } catch {
    return DEFAULT_READER_PREFERENCES;
  }
  return DEFAULT_READER_PREFERENCES;
};
