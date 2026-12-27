#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const { parseArgs } = require('node:util');
const { sketch, ParseError } = require('../src/index.js');

const HELP = `Usage: seq-sketch [options] <file | ->

Draw a sequence diagram from a text description. Use "-" to read stdin.

  -a, --ascii       use only ASCII characters
      --no-footer   do not repeat the participant boxes at the bottom
  -o, --out <file>  write the drawing to a file (UTF-8) instead of stdout
  -h, --help        show this help
`;

function fail(message) {
  process.stderr.write(`seq-sketch: ${message}\n`);
  process.exitCode = 1;
}

function main() {
  let args;
  try {
    args = parseArgs({
      allowPositionals: true,
      options: {
        ascii: { type: 'boolean', short: 'a' },
        'no-footer': { type: 'boolean' },
        out: { type: 'string', short: 'o' },
        help: { type: 'boolean', short: 'h' },
      },
    });
  } catch (err) {
    return fail(err.message);
  }
  const { values, positionals } = args;
  if (values.help) return void process.stdout.write(HELP);
  if (positionals.length !== 1) return fail('expected one input file, or "-" for stdin (see --help)');

  try {
    const source = fs.readFileSync(positionals[0] === '-' ? 0 : positionals[0], 'utf8');
    const drawing = sketch(source, { ascii: values.ascii, footer: !values['no-footer'] });
    if (values.out) fs.writeFileSync(values.out, drawing);
    else process.stdout.write(drawing);
  } catch (err) {
    if (err instanceof ParseError || err.code) return fail(err.message);
    throw err;
  }
}

main();
