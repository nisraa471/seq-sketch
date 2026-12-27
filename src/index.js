'use strict';
const { parse, ParseError } = require('./parse');
const { render } = require('./render');

/** Convert diagram source text straight to a drawing. */
function sketch(source, options) {
  return render(parse(source), options);
}

module.exports = { sketch, parse, render, ParseError };
