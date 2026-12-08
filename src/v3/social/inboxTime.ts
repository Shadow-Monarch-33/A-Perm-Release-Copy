function localDay(timestamp: number) {
  return new Date(timestamp).toLocaleDateString();
}

// Compare calendar days rather than subtracting 24 hours: a DST transition
// can make yesterday either 23 or 25 hours long.
export function noticeDay(isoDate: string, now = Date.now()) {
  const date = localDay(Date.parse(isoDate));
  if (date === localDay(now)) return "Today";
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  return date === localDay(+yesterday) ? "Yesterday" : "Earlier";
}
