// Notes already store an optional leading emoji followed by the message. Split
// the first grapheme, not the first code point, to keep flags and variants intact.
const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });
const emojiGrapheme = /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}{2}|[0-9#*]\uFE0F?\u20E3)/u;

export function splitStatusNote(note: string): { emoji: string; message: string } {
  const first = graphemes.segment(note)[Symbol.iterator]().next().value?.segment;
  const rest = first ? note.slice(first.length) : "";
  if (first && emojiGrapheme.test(first) && (!rest || /^\s/u.test(rest))) {
    return { emoji: first, message: rest.trimStart() };
  }
  return { emoji: "", message: note };
}
