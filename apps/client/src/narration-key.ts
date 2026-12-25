/** Stable key for a narrated line (FNV-1a over the normalised text), shared by the client and the recording script. */
export function narrationKey(text: string): string {
  const s = text.replace(/\s+/g, ' ').trim();
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** The text as it should be spoken: Roman numerals for Ages read as words, symbols spelled out. */
export function speakable(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
    .replace(/\bAge (I|II|III|IV|V)\b/g, (_, r: string) => `Age ${({ I: 'one', II: 'two', III: 'three', IV: 'four', V: 'five' } as Record<string, string>)[r]}`)
    .replace(/\+(\d)/g, 'plus $1').replace(/−(\d)/g, 'minus $1').replace(/(\d)\/(\d)/g, '$1 of $2');
}
