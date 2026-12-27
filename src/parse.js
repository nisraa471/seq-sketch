'use strict';

class ParseError extends Error {
  constructor(message, line) {
    super(line ? `line ${line}: ${message}` : message);
    this.name = 'ParseError';
    this.line = line;
  }
}

/**
 * Parse diagram source into { title, participants, steps }.
 * Steps refer to participants by index, in left-to-right order.
 */
function parse(source) {
  const participants = []; // { id, label, declared }
  const indexById = new Map();
  const steps = [];
  let title = '';

  // Look a participant up, adding it the first time it is mentioned.
  const resolve = (id) => {
    if (!indexById.has(id)) {
      indexById.set(id, participants.length);
      participants.push({ id, label: id, declared: false });
    }
    return indexById.get(id);
  };

  source.replace(/^\uFEFF/, '').split(/\r?\n/).forEach((raw, i) => {
    const lineNo = i + 1;
    // Control characters (tabs included) would break the grid alignment.
    const line = raw.replace(/\p{Cc}/gu, ' ').trim();
    if (!line || line.startsWith('#')) return;

    let m;
    if ((m = /^title\s*:\s*(.*)$/i.exec(line))) {
      title = m[1];
      return;
    }
    if ((m = /^participant\s+(.+?)(?:\s+as\s+(.+))?$/i.exec(line)) && !m[1].includes('->')) {
      const [, id, label] = m;
      const known = participants[indexById.get(id)];
      if (known) {
        throw new ParseError(
          known.declared
            ? `participant "${id}" is declared twice`
            : `declare participant "${id}" before using it`,
          lineNo
        );
      }
      const p = participants[resolve(id)];
      p.label = label || id;
      p.declared = true;
      return;
    }
    if ((m = /^note\s+over\s+([^:]+?)\s*:\s*(.+)$/i.exec(line))) {
      const ids = m[1].split(',').map((s) => s.trim());
      if (ids.length > 2 || ids.some((s) => !s)) {
        throw new ParseError('a note goes over one participant, or two separated by a comma', lineNo);
      }
      const cols = ids.map(resolve);
      steps.push({ type: 'note', from: Math.min(...cols), to: Math.max(...cols), text: m[2] });
      return;
    }
    if ((m = /^([^:]+?)\s*(-->|->)\s*([^:]+?)\s*(?::\s*(.*))?$/.exec(line))) {
      const from = resolve(m[1]);
      const to = resolve(m[3]);
      steps.push({ type: 'message', from, to, dashed: m[2] === '-->', text: m[4] || '' });
      return;
    }
    throw new ParseError(`cannot understand "${line}"`, lineNo);
  });

  if (!participants.length) throw new ParseError('the diagram has no participants');
  return { title, participants, steps };
}

module.exports = { parse, ParseError };
