// This is a convenience expansion, never an authorization grant. Only send
// the new question and a validated identifier, never previous answers or stock.
export function resolveFollowup(question, turns, files) {
  const last = turns.at(-1)?.answer;
  if (last?.status !== 'ok') return question;
  const input = question.trim();
  if (files) {
    // The current file list is still sent for server-side ownership and expiry checks.
    if (files.length !== 1 || !last.sources?.length ||
        last.sources.some(source => source.document !== files[0].document)) return question;
    const match = input.match(/^(?:and |what about )?(?:its|that document's|that file's) (delivery time|payment terms|warranty|return window)\??$/i);
    return match ? 'What are the ' + match[1] + ' terms in this PDF?' : question;
  }
  const sources = last.sources ?? [];
  const codes = new Set([...(last.products ?? []), ...sources].map(row => row.sku));
  if (codes.size !== 1 || new Set(sources.map(row => row.supplier)).size > 1) return question;
  const [code] = codes;
  if (typeof code !== 'string' || !/^[A-Z0-9-]{1,64}$/.test(code)) return question;
  const match = input.match(/^(?:(?:and |what about |what is )?(?:its |the )?(?:stock|current stock|quantity|supplier delivery time|delivery time|warranty|payment terms|return window)|how much is left now|(?:uska|iska) stock kitna hai|(?:उसका|इसका) स्टॉक कितना है)[?।]?$/i);
  if (!match || !/^(?:and |what about |what is its |its |how much is left now|uska |iska |उसका |इसका )/i.test(input)) return question;
  const task = input.replace(/[?।]$/, '').replace(/^(?:and |uska |iska |उसका |इसका )/i, '')
    .replace(/^what about /i, '').replace(/\bits /i, 'the ');
  return task + ' for SKU ' + code + '?';
}
