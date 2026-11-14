// Conservative, explicit-range Unicode identifier prototype.
// v-mode requires Node.js 20+ or another JavaScript implementation supporting Unicode Sets.
const blocks: readonly (readonly [number, number])[] = [
  // Latin: core alphabets, Latin extended, Vietnamese diacritics.
  [0x0041,0x005A], [0x0061,0x007A], [0x00C0,0x00FF],
  [0x0100,0x024F], [0x1E00,0x1EFF], [0x2C60,0x2C7F],
  // Greek (including polytonic), Cyrillic incl. extended alphabets.
  [0x0370,0x03FF], [0x1F00,0x1FFF],
  [0x0400,0x052F], [0x1C80,0x1C8F], [0xA640,0xA69F],
  // Hebrew, Ethiopic (Ge'ez), Thaana: ordinary letters and vocalization marks.
  [0x0590,0x05FF], // Hebrew
  [0x0780,0x07BF], // Thaana
  [0x1200,0x137F], [0x1380,0x139F], // Ethiopic + Supplement
  [0x2D80,0x2DDF], [0xAB00,0xAB2F], // Ethiopic Extended + Extended-A
  [0x1E7E0,0x1E7FF], // Ethiopic Extended-B
  // Arabic in core and expanded ranges; no Arabic presentation forms.
  [0x0600,0x06FF], [0x0750,0x077F], [0x0870,0x089F], [0x08A0,0x08FF],
  // Indic: major modern writing systems and selected historic ones.
  [0x0900,0x097F], [0x0980,0x09FF], [0x0A00,0x0A7F],
  [0x0A80,0x0AFF], [0x0B00,0x0B7F], [0x0B80,0x0BFF],
  [0x0C00,0x0C7F], [0x0C80,0x0CFF], [0x0D00,0x0D7F],
  [0x0D80,0x0DFF], [0x0F00,0x0FFF],
  [0x1900,0x194F], [0x1B00,0x1B7F], [0x1C50,0x1C7F],
  [0xA800,0xA82F], [0xA880,0xA8DF], [0xA900,0xA92F],
  [0xA930,0xA95F], [0xAA00,0xAA5F], [0xABC0,0xABFF],
  [0x11000,0x1107F], [0x11080,0x110CF], [0x11100,0x1114F],
  [0x11180,0x111DF], [0x11200,0x1124F], [0x11280,0x112AF],
  [0x11300,0x1137F], [0x11400,0x1147F], [0x11480,0x114DF],
  [0x11580,0x115FF], [0x11600,0x1165F], [0x11680,0x116CF],
  [0x11700,0x1174F], [0x11800,0x1184F], [0x11900,0x1195F],
  [0x11A00,0x11A4F], [0x11A50,0x11AAF], [0x11C00,0x11C6F],
  [0x11C70,0x11CBF], [0x11D00,0x11D5F], [0x11D60,0x11DAF],
  [0x11F00,0x11F5F],
  // Southeast Asian writing systems.
  [0x0E00,0x0E7F], [0x0E80,0x0EFF], [0x1000,0x109F],
  [0x1780,0x17FF], [0x19E0,0x19FF], [0x1A00,0x1A1F],
  [0x1A20,0x1AAF], [0x1B80,0x1BBF], [0x1BC0,0x1BFF],
  [0x1C00,0x1C4F], [0xA980,0xA9DF], [0xAA60,0xAA7F],
  [0xAA80,0xAADF], [0xABC0,0xABFF],
  [0x1700,0x171F], [0x1720,0x173F], [0x1740,0x175F],
  [0x1760,0x177F], [0x1950,0x197F], [0x1980,0x19DF],
  // Caucasus: Armenian, Georgian, Caucasian Albanian.
  [0x0530,0x058F], [0x10A0,0x10FF], [0x1C90,0x1CBF],
  [0x2D00,0x2D2F], [0xA960,0xA97F], [0x10530,0x1056F],
  // Kana and Hangul, excluding compatibility half-width letters.
  [0x3040,0x309F], [0x30A0,0x30FF], [0x31F0,0x31FF],
  [0x1100,0x11FF], [0x3130,0x318F], [0xAC00,0xD7AF],
  [0xD7B0,0xD7FF],
];
const charRange = ([a,b]: readonly [number, number]) => `\\u{${a.toString(16)}}-\\u{${b.toString(16)}}`;
const allowedRanges = blocks.map(charRange).join('');
const letterTypes = '[\\p{Lu}\\p{Ll}\\p{Lt}\\p{Lo}]';
const disallowed = '[\\p{Default_Ignorable_Code_Point}\\u{115F}\\u{1160}\\u{3164}\\u{FFA0}\\u{F900}-\\u{FAFF}\\u{2F800}-\\u{2FA1F}]';
// Explicit exceptions are all justified by conventional spelling, not phonetic annotation.
const exceptions = '\\u{0259}\\u{3005}\\u{3006}\\u{3007}\\u{3031}-\\u{3035}\\u{303B}\\u{309D}-\\u{309E}\\u{30FC}\\u{30FD}-\\u{30FE}';
const start = `[[[${allowedRanges}\\p{Script=Han}]&&${letterTypes}]--${disallowed}]`;
const startWithExceptions = `[${start}${exceptions}_]`;
// Combining characters for accented Latin/Greek/Cyrillic and included Brahmic and Southeast Asian scripts.
// Restrict to Mn, Mc, Nd; no miscellaneous formatting characters.
const markAndNumber = `[[${allowedRanges}\\u{0300}-\\u{036F}]&&[\\p{Mn}\\p{Mc}\\p{Nd}]]`;
const cont = `[${startWithExceptions}${markAndNumber}0-9]`;
const regex = new RegExp(`^(?:${startWithExceptions}${cont}*)$`, 'v');
const forbiddenRaw = /[\u{F900}-\u{FAFF}\u{2F800}-\u{2FA1F}\u{FB00}-\u{FB4F}\u{FB50}-\u{FDFF}\u{FE70}-\u{FEFF}\u{FF00}-\u{FFEF}\u{212A}\u{212B}]/u;
function isIdentifier(s: string): boolean {
  if (forbiddenRaw.test(s)) return false;
  const n = s.normalize('NFC');
  const m = regex.exec(n);
  return m !== null && m[0] === n;
}
export {isIdentifier, regex};
