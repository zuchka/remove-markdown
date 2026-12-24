// Generated from index.js by scripts/build-esm.mjs. Do not edit directly.

// Skip code, HTML and angle-delimited link destinations when looking for a web autolink.
// The final alternative follows the existing comparison and HTML matching boundaries.
const webAutolink = /(?:\\|\][(:][ \t\r\n]*)?<(https?:\/\/[^\s<>/?#\x00-\x1f\x7f][^\s<>\x00-\x1f\x7f]*)>/;
const autolinkTokens = new RegExp([
  /\\\\/,
  webAutolink,
  // A backtick in the info string rules out a backtick fence, but is valid in a tilde fence.
  /(?:^|\n) {0,3}(?<fence>`{3,}(?!`)(?![^`\n]*`)|~{3,})[^\n]*[\s\S]*?(?:\n {0,3}(?=\k<fence>)(?:`+|~+)[ \t]*\r?(?=\n|$)|$)/,
  // Inline backtick runs are paired in linear time per paragraph inside protectAutolinks.
  /`+/,
  /<!--[\s\S]*?(?:-->|$)|<!\[CDATA\[[\s\S]*?(?:\]\]>|$)|<\?[\s\S]*?(?:\?>|$)/,
  /<(?:\/?[a-z][a-z0-9-]*(?=[\s/>])|![a-z])(?:[^"'>]|"[^"]*(?:"|$)|'[^']*(?:'|$))*>?/,
  /[ \t]<=?(?=\s)|<[^>]*(?:>|$)/,
].map(pattern => pattern.source).join('|'), 'gi');

const horizontalRule = /^ {0,3}((?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/gm;

// Double literal marker characters so even caller-provided replacement text round-trips.
function escapeMarker(text) {
  return text.replace(/\uE000/g, '\uE000\uE000');
}

function afterIndent(whitespace, column) {
  for (const char of whitespace) column += char === '\t' ? 4 - column % 4 : 1;
  return column;
}

// Four columns start a code block only where a new paragraph could start.
// Inside a list item, count those columns from the item's content margin.
function maskIndentedCode(text) {
  if (!/^(?: {4}| {0,3}\t)/m.test(text)) return text;

  let paragraph = false;
  const margins = [0];
  return text.replace(/([ \t]*)([^\r\n]*)(\r\n|[\r\n]|$)/g, (line, indent, content, ending) => {
    if (!content) {
      paragraph = false;
      return line;
    }
    const column = afterIndent(indent, 0);
    while (column < margins[margins.length - 1]) margins.pop();
    if (!paragraph && column >= margins[margins.length - 1] + 4) {
      // Keep source offsets while hiding both apparent URLs and delimiters in this code line.
      return '\uE000'.repeat(indent.length + content.length) + ending;
    }
    paragraph = content.search(horizontalRule) < 0 && !/^(?:#{1,6}(?:\s|$)|`{3,}[^`]*$|~{3,}|(?:=+|-+)\s*$)/.test(content);
    const marker = paragraph && /^([-+*]|\d{1,9}[.)])([ \t]+)/.exec(content);
    if (marker) {
      const markerEnd = column + marker[1].length;
      const margin = afterIndent(marker[2], markerEnd);
      margins.push(margin - markerEnd > 4 ? markerEnd + 1 : margin);
    }
    return line;
  });
}

function autolinkContext(beforeRules, output) {
  const masked = maskIndentedCode(beforeRules);
  if (masked === beforeRules) return output;
  if (beforeRules === output) return masked;

  // Remove exactly the source ranges removed from output, even if a mask hid a rule.
  let start = 0;
  let scan = '';
  for (const rule of beforeRules.matchAll(horizontalRule)) {
    scan += masked.slice(start, rule.index);
    start = rule.index + rule[0].length;
  }
  return scan + masked.slice(start);
}

// Check only the list or paragraph around an indented line. A flush-left
// nonblank line resets the list margins, so adjacent blocks are independent.
function codeLineLookup(text) {
  const nextFlushLeft = /\n[^ \t\r\n]/g;
  let blockStart = 0;
  let mask = '';
  let start = -1;
  let end = -1;
  let isCode = false;
  return function (offset) {
    if (offset >= start && offset < end) return isCode ? end : -1;
    start = text.lastIndexOf('\n', offset - 1) + 1;
    end = text.indexOf('\n', offset);
    if (end < 0) end = text.length;
    isCode = false;
    if (/^(?: {4}| {0,3}\t)/.test(text.slice(start, start + 4))) {
      if (start < blockStart || start >= blockStart + mask.length) {
        blockStart = start;
        while (blockStart > 0 && /[ \t\r\n]/.test(text[blockStart])) {
          blockStart = blockStart < 2 ? 0 : text.lastIndexOf('\n', blockStart - 2) + 1;
        }
        nextFlushLeft.lastIndex = start;
        const next = nextFlushLeft.exec(text);
        mask = maskIndentedCode(text.slice(blockStart, next ? next.index : text.length));
      }
      isCode = mask[start - blockStart] === '\uE000';
    }
    return isCode ? end : -1;
  };
}

// Inline code cannot cross a blank line. Fences, HTML and angle-delimited
// Markdown destinations can, so visit their possible openers before each URL.
const contextStart = /<|`{3}|~{3}|\][(:](?=[ \t\r\n]*<https?:\/\/)/gi;

const plainAngles = new RegExp(webAutolink.source + '|' + /<[^>]*(?:>|$)/.source, 'gi');
const needsTokenContext = /[`\\]|~{3}|\][(:]|<(?!https?:\/\/)/i;

function protectAutolinks(text, beforeRules, urls) {
  let copied = 0;
  let result = '';
  const hasMarker = text.includes('\uE000');
  function literal(end) {
    const part = text.slice(copied, end);
    return hasMarker ? escapeMarker(part) : part;
  }
  function keep(at, url) {
    result += literal(at) + '\uE000' + urls.length + '\uE001';
    urls.push(url);
    copied = at + url.length + 2;
  }

  // With no backticks, fences, escapes, HTML or link destinations, recognize
  // angles in bulk. The second alternative consumes malformed angle ranges.
  if (!needsTokenContext.test(text)) {
    const scan = autolinkContext(beforeRules, text);
    plainAngles.lastIndex = 0;
    let token;
    while ((token = plainAngles.exec(scan))) {
      if (token[1]) keep(token.index, token[1]);
    }
    return result + literal();
  }

  const candidates = /<https?:\/\//gi;
  const loneCR = /\r(?!\n)/.test(beforeRules);
  let codeLine = loneCR ? null : codeLineLookup(beforeRules);
  let lastCandidate = -1;
  let candidate;
  while ((candidate = candidates.exec(beforeRules))) {
    if (!codeLine || codeLine(candidate.index) < 0) lastCandidate = candidate.index;
  }
  if (lastCandidate < 0) return literal();

  let scan = text;
  if (text !== beforeRules || loneCR) {
    scan = autolinkContext(beforeRules, text);
    codeLine = null;
  }
  const blank = scan.includes('\r\n') ? '\n\r\n' : '\n\n';
  const blankLineEnd = /\n[ \t]*\r?\n/g;
  let tickParaEnd = -1;
  let ticksByLen = null;
  function inlineCodeEnd(offset, runLen) {
    if (offset >= tickParaEnd) {
      blankLineEnd.lastIndex = offset;
      const gap = blankLineEnd.exec(scan);
      tickParaEnd = gap ? gap.index : scan.length;
      ticksByLen = new Map();
      let p = scan.indexOf('`', offset);
      while (p !== -1 && p < tickParaEnd) {
        let end = p + 1;
        while (end < tickParaEnd && scan.charCodeAt(end) === 96) end++;
        const run = end - p;
        let entry = ticksByLen.get(run);
        if (!entry) {
          entry = { positions: [], cursor: 0 };
          ticksByLen.set(run, entry);
        }
        entry.positions.push(p);
        p = scan.indexOf('`', end);
      }
    }
    const entry = ticksByLen.get(runLen);
    if (!entry) return -1;
    const { positions } = entry;
    while (entry.cursor < positions.length && positions[entry.cursor] <= offset) entry.cursor++;
    return entry.cursor < positions.length ? positions[entry.cursor] + runLen : -1;
  }

  let cursor = 0;
  while (cursor <= lastCandidate) {
    contextStart.lastIndex = cursor;
    const event = contextStart.exec(scan);
    if (!event || event.index > lastCandidate) break;
    const boundary = scan.slice(cursor, event.index).lastIndexOf(blank);
    if (boundary >= 0) cursor += boundary + blank.length - 1;
    autolinkTokens.lastIndex = cursor;
    do {
      const token = autolinkTokens.exec(scan);
      if (!token) return result + literal();
      let [match, url, fence] = token;
      // Fences close on at most three spaces of indentation. Other multiline
      // tokens can change length if an indented line hides their closing delimiter.
      if (codeLine && !fence) {
        const end = codeLine(token.index);
        if (end >= 0) {
          cursor = end;
          break;
        }
      }
      if (!fence && match[0] === '`') {
        const closeEnd = inlineCodeEnd(token.index, match.length);
        if (closeEnd >= 0) {
          match = scan.slice(token.index, closeEnd);
          autolinkTokens.lastIndex = closeEnd;
        }
      }
      if (codeLine && !fence) {
        // For a code span, comment or generic <...> range, masking its interior
        // leaves its closing delimiter intact. HTML attributes can also hide quotes.
        if (/\n(?: {4}| {0,3}\t)/.test(match) &&
            (/^<(?:\/?[a-z]|![a-z])/i.test(match) || codeLine(autolinkTokens.lastIndex - 1) >= 0)) {
          scan = autolinkContext(beforeRules, text);
          codeLine = null;
          tickParaEnd = -1;
          break;
        }
      }
      if (url && match[0] === '<') keep(token.index, url);
      cursor = autolinkTokens.lastIndex;
    } while (cursor <= event.index);
  }
  return result + literal();
}

// Remember nested and unmatched delimiters so an incomplete image does not
// repeatedly scan the rest of its paragraph or hide a complete image inside it.
function delimiterLookup(text, tokens, opening, closing) {
  const known = new Map();
  return function (start) {
    if (known.has(start)) return known.get(start);
    const stack = [start];
    tokens.lastIndex = start + 1;
    let match;
    while ((match = tokens.exec(text))) {
      const token = match[0];
      if (token === opening) stack.push(match.index);
      else if (token === closing) {
        const at = stack.pop();
        if (!stack.length) return match.index;
        known.set(at, match.index);
      } else if (token[0] === '\n' || token[0] === '\r') break;
    }
    for (const at of stack) known.set(at, -1);
    return -1;
  };
}

const simpleDestination = /\([^()\[\]\\'"<>\r\n]*\)/.source;
const simpleImageLabel = /\[([^\[\]\\\r\n]*)\]/.source;
const simpleImage = new RegExp('!' + simpleImageLabel + simpleDestination, 'g');
// Escaped image openers and nontrivial labels or destinations need context.
const complexImageContext = new RegExp([
  /\\!/.source,
  '!(?=\\[)(?!' + simpleImageLabel + simpleDestination + ')',
  /\](?=\()/.source + '(?!' + simpleDestination + ')',
].join('|'));
const blankLine = /(?:\n|\r(?!\n))[ \t]*[\r\n]/;
const imageTokens = new RegExp([
  /\\[\\!\[\]()]/.source, simpleImage.source,
  /\]/.source + simpleDestination, /!\[|\[|\]\(|\]/.source, blankLine.source,
].join('|'), 'g');

const escapedChar = /\\[^\r\n]/;
const labelDelimiters = new RegExp([escapedChar, /[\[\]]/, blankLine].map(p => p.source).join('|'), 'g');
const destinationDelimiters = new RegExp([
  escapedChar,
  /<(?:\\.|[^<>\\\r\n])*>/,
  /[ \t](?:"(?:\\.|[^"\\\r\n])*"|'(?:\\.|[^'\\\r\n])*')/,
  /[()]/, blankLine,
].map(p => p.source).join('|'), 'g');

// Reduce inline images to their visible labels before the separator sees links.
// Leave surrounding links intact, including links that wrap an image badge.
function resolveInlineImages(text, keepAlt) {
  const complex = complexImageContext.exec(text);
  const replacement = keepAlt ? '$1' : '';
  if (!complex) return text.replace(simpleImage, replacement);
  const labelEnd = delimiterLookup(text, labelDelimiters, '[', ']');
  const urlEnd = delimiterLookup(text, destinationDelimiters, '(', ')');
  // Complete paragraphs before the first unusual delimiter can still use the native replacement.
  let copied = Math.max(0, text.lastIndexOf('\n\n', complex.index));
  let result = copied ? text.slice(0, copied).replace(simpleImage, replacement) : '';
  imageTokens.lastIndex = copied;
  const visibleLabelEnds = [];
  let openBrackets = 0;
  let match;
  while ((match = imageTokens.exec(text))) {
    const token = match[0];
    const at = match.index;
    if (match[1] !== undefined) {
      result += text.slice(copied, at) + (keepAlt ? match[1] : '');
      copied = imageTokens.lastIndex;
    } else if (token[0] === '\n' || token[0] === '\r') {
      openBrackets = 0;
    } else if (token[0] === ']') {
      if (!openBrackets) continue;
      openBrackets--;
      if (token === ']') continue;
      const end = token.endsWith(')') ? imageTokens.lastIndex - 1 : urlEnd(at + 1);
      if (end < 0) continue;
      if (visibleLabelEnds.length && visibleLabelEnds[visibleLabelEnds.length - 1] === at) {
        visibleLabelEnds.pop();
        result += text.slice(copied, at);
        copied = end + 1;
      }
      imageTokens.lastIndex = end + 1;
    } else if (token === '![' || token === '[') {
      openBrackets++;
      if (token === '[' && !visibleLabelEnds.length) continue;
      const close = labelEnd(imageTokens.lastIndex - 1);
      if (close < 0 || text[close + 1] !== '(') continue;
      const end = urlEnd(close + 1);
      if (end < 0) continue;
      result += text.slice(copied, at);
      if (keepAlt) {
        copied = imageTokens.lastIndex;
        visibleLabelEnds.push(close);
      } else {
        openBrackets--;
        copied = imageTokens.lastIndex = end + 1;
      }
    }
  }
  return copied ? result + text.slice(copied) : text;
}

function isLineBreak(code) {
  return code === 10 || code === 13 || code === 0x2028 || code === 0x2029;
}

function isWhitespaceCode(code, text, index) {
  if (code <= 127) return code === 32 || (code >= 9 && code <= 13);
  return /\s/.test(text[index]);
}

function isWordCode(code) {
  return (code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122) || code === 95;
}

const otherLineBreaks = /[\r\u2028\u2029]/;

function findLineEnd(text, from, hasOtherLb) {
  if (!hasOtherLb) {
    const nl = text.indexOf('\n', from);
    return nl === -1 ? text.length : nl;
  }
  const len = text.length;
  let i = from;
  while (i < len && !isLineBreak(text.charCodeAt(i))) i++;
  return i;
}

// Linear-time equivalent of /^(\n)?\s{0,}#{1,6}\s*( (.+))? +#+$|^(\n)?\s{0,}#{1,6}\s*( (.+))?$/gm.
function stripAtxHeaders(text) {
  let hIdx = text.indexOf('#');
  if (hIdx === -1) return text;
  const len = text.length;
  const hasOtherLb = otherLineBreaks.test(text);
  let out = '';
  let copied = 0;
  let pos = 0;

  while (hIdx !== -1) {
    let wsStart = hIdx;
    while (wsStart > pos && isWhitespaceCode(text.charCodeAt(wsStart - 1), text, wsStart - 1)) wsStart--;
    let matchStart = -1;
    if (wsStart === 0 || isLineBreak(text.charCodeAt(wsStart - 1))) {
      matchStart = wsStart;
    } else {
      for (let k = wsStart; k < hIdx; k++) {
        if (isLineBreak(text.charCodeAt(k))) { matchStart = k + 1; break; }
      }
    }
    if (matchStart === -1) {
      pos = findLineEnd(text, hIdx + 1, hasOtherLb) + 1;
      hIdx = pos < len ? text.indexOf('#', pos) : -1;
      continue;
    }

    const nl = text.charCodeAt(matchStart) === 10 ? '\n' : '';
    let cur = hIdx;
    let hashCount = 0;
    while (cur < len && hashCount < 6 && text.charCodeAt(cur) === 35) { cur++; hashCount++; }
    const hashEnd = cur;
    let p = hashEnd;
    let lastLb = -1;
    while (p < len && isWhitespaceCode(text.charCodeAt(p), text, p)) {
      if (isLineBreak(text.charCodeAt(p))) lastLb = p;
      p++;
    }
    if (p === len) {
      out += text.slice(copied, matchStart) + nl;
      copied = len;
      break;
    }

    const lineStart = lastLb === -1 ? hashEnd : lastLb + 1;
    const lineEnd = findLineEnd(text, p, hasOtherLb);
    let lastSpace = p - 1;
    while (lastSpace >= lineStart && text.charCodeAt(lastSpace) !== 32) lastSpace--;
    if (lastSpace >= lineStart) {
      let contentStart = lastSpace + 1;
      let contentEnd = lineEnd;
      let h = lineEnd;
      while (h > p && text.charCodeAt(h - 1) === 35) h--;
      if (h < lineEnd) {
        if (h === p && lastSpace === p - 1) contentStart = contentEnd;
        else if (h > contentStart && text.charCodeAt(h - 1) === 32) contentEnd = h - 1;
      }
      out += text.slice(copied, matchStart) + nl + text.slice(contentStart, contentEnd);
      copied = lineEnd;
      pos = lineEnd + 1;
    } else if (lastLb !== -1) {
      out += text.slice(copied, matchStart) + nl;
      copied = lastLb;
      pos = lastLb > matchStart && isLineBreak(text.charCodeAt(lastLb - 1)) ? lastLb : lastLb + 1;
    } else {
      pos = lineEnd + 1;
    }
    hIdx = pos < len ? text.indexOf('#', pos) : -1;
  }
  return copied ? out + text.slice(copied) : text;
}

// Linear-time equivalent of the variable-length backreference delimiter passes:
//   * emphasis:  /([\*]+)(\S)(.*?\S)??\1/g             (ch='*', minRun=1, wordBoundary=false)
//   _ emphasis:  /(^|\W)([_]+)(\S)(.*?\S)??\2($|\W)/g  (ch='_', minRun=1, wordBoundary=true)
//   code fence:  /(`{3,})(.*?)\1/gm                    (ch='`', minRun=3, wordBoundary=false)
function stripDelimitedRuns(text, ch, minRun, wordBoundary) {
  const needle = minRun > 1 ? ch.repeat(minRun) : ch;
  let pos = text.indexOf(needle);
  if (pos === -1) return text;
  const len = text.length;
  const chCode = ch.charCodeAt(0);
  const hasOtherLb = otherLineBreaks.test(text);
  let out = '';
  let copied = 0;
  let consumedEnd = -1;
  const starts = [];
  const ends = [];
  const closeCaps = [];
  const sufMax = [];

  while (pos !== -1 && pos < len) {
    const lineEnd = findLineEnd(text, pos, hasOtherLb);
    starts.length = 0;
    ends.length = 0;
    closeCaps.length = 0;
    while (pos !== -1 && pos < lineEnd) {
      let end = pos + 1;
      while (end < lineEnd && text.charCodeAt(end) === chCode) end++;
      const runLen = end - pos;
      let closeCap = 0;
      if (minRun > 1) {
        closeCap = runLen >= minRun ? runLen : 0;
      } else if (!wordBoundary || end === len || !isWordCode(text.charCodeAt(end))) {
        closeCap = pos > 0 && !isWhitespaceCode(text.charCodeAt(pos - 1), text, pos - 1) ? runLen : runLen - 1;
      }
      starts.push(pos);
      ends.push(end);
      closeCaps.push(closeCap);
      pos = text.indexOf(needle, end);
    }

    const m = starts.length;
    sufMax.length = m;
    let maxSoFar = 0;
    for (let i = m - 1; i >= 0; i--) {
      sufMax[i] = maxSoFar;
      if (closeCaps[i] > maxSoFar) maxSoFar = closeCaps[i];
    }

    let i = 0;
    while (i < m) {
      const s = starts[i];
      const e = ends[i];
      const runLen = e - s;
      if (wordBoundary && s > 0 && (s - 1 <= consumedEnd || isWordCode(text.charCodeAt(s - 1)))) {
        i++;
        continue;
      }
      let openCap;
      let kSelf;
      if (minRun > 1) {
        openCap = runLen >= minRun ? runLen : 0;
        kSelf = runLen >= 2 * minRun ? (runLen >> 1) : 0;
      } else {
        openCap = e < lineEnd && !isWhitespaceCode(text.charCodeAt(e), text, e) ? runLen : runLen - 1;
        const canSelf = !wordBoundary || e === len || !isWordCode(text.charCodeAt(e));
        kSelf = canSelf && runLen >= 3 ? ((runLen - 1) >> 1) : 0;
      }
      const kLater = openCap < sufMax[i] ? openCap : sufMax[i];

      if (kLater >= minRun && kLater > kSelf) {
        let j = i + 1;
        while (closeCaps[j] < kLater) j++;
        const js = starts[j];
        const je = ends[j];
        const closePos = minRun > 1 ? js : wordBoundary ? je - kLater
          : (js > 0 && !isWhitespaceCode(text.charCodeAt(js - 1), text, js - 1) ? js : js + 1);
        const matchEnd = closePos + kLater;
        out += text.slice(copied, s) + text.slice(s + kLater, closePos);
        copied = matchEnd;
        if (wordBoundary) {
          if (je < len) consumedEnd = je;
          i = j + 1;
        } else if (matchEnd < je) {
          starts[j] = matchEnd;
          i = j;
        } else {
          i = j + 1;
        }
      } else if (kSelf >= minRun) {
        if (minRun > 1) {
          out += text.slice(copied, s);
          copied = s + 2 * kSelf;
          if (copied < e) starts[i] = copied; else i++;
        } else if (wordBoundary) {
          out += text.slice(copied, s) + text.slice(s + kSelf, e - kSelf);
          copied = e;
          if (e < len) consumedEnd = e;
          i++;
        } else {
          out += text.slice(copied, s) + ch;
          copied = s + 2 * kSelf + 1;
          if (copied < e) starts[i] = copied; else i++;
        }
      } else {
        i++;
      }
    }
  }
  return copied ? out + text.slice(copied) : text;
}

function htmlRegex(options) {
  let regex = /<[^>]*>/g;
  if (options.htmlTagsToSkip && options.htmlTagsToSkip.length > 0) {
    // Create a regex that matches tags not in htmlTagsToSkip (evaluated on slice ending at last `>`).
    const tags = options.htmlTagsToSkip.join('|');
    regex = new RegExp(`<(?!\\/?(${tags})(?=>|\\s))[^>]*>`, 'g');
  }
  return regex;
}

function stripHtml(text, regex) {
  const lastGt = text.lastIndexOf('>');
  if (lastGt === -1) return text;
  const head = text.slice(0, lastGt + 1);
  const tail = text.slice(lastGt + 1);
  const spacedComparison = /[ \t]<=?(?=\s)/;
  if (spacedComparison.test(head)) {
    // Match the operator from its leading whitespace, before < can start an HTML match.
    const htmlOrComparison = new RegExp(spacedComparison.source + '|' + regex.source, 'g');
    return head.replace(htmlOrComparison, match => match[0] === '<' ? '' : match) + tail;
  }
  return head.replace(regex, '') + tail;
}

function stripFootnotes(text) {
  if (!text.includes('[^')) return text;
  let lastLine = text.length;
  while (lastLine > 0 && !isLineBreak(text.charCodeAt(lastLine - 1))) lastLine--;
  const dropIfClosed = match => match.includes(']', 3) ? '' : match;
  if (lastLine === 0) return text.replace(/\[\^(?:.+?\](?:: .*?$)?|.*)/g, dropIfClosed);
  return (
    text.slice(0, lastLine).replace(/\[\^(?:.+?\]|.*)/g, dropIfClosed) +
    text.slice(lastLine).replace(/\[\^(?:.+?\](?:: .*?$)?|.*)/g, dropIfClosed)
  );
}

function stripImages(text, options) {
  return text.replace(
    /\!\[(?:(.*?)\][\[\(].*?[\]\)]|.*)/g,
    (match, alt) => alt === undefined ? match : (options.useImgAltText ? alt : ''),
  );
}

function stripInlineLinks(text, options) {
  return text.replace(
    /\[(?:([\s\S]*?)\]\s*[\(\[](.*?)[\)\]]|[\s\S]*)/g,
    (match, label, url) => label === undefined ? match : (options.replaceLinksWithURL ? url : label),
  );
}

const punctuation = /[\p{P}\p{S}]/u;

// Remove single tildes that delimit strikethrough: an opening tilde comes before
// text and a closing one after it, on the same line. Others are plain text, as in
// "~5 to ~6" and "~/.bashrc".
function stripTildes(text) {
  let start = text.indexOf('~');
  if (start === -1) return text;
  const removed = [];
  let openers = [];
  let end = start;
  while (start !== -1) {
    if (/[\r\n\u2028\u2029]/.test(text.slice(end, start))) openers = [];
    end = start + 1;
    while (text[end] === '~') end++;
    const before = text[start - 1] || ' ';
    const after = text[end] || ' ';
    const spaceBefore = /\s/.test(before);
    const spaceAfter = /\s/.test(after);
    const opens = !spaceAfter && (!punctuation.test(after) || spaceBefore || punctuation.test(before));
    const closes = !spaceBefore && (!punctuation.test(before) || spaceAfter || punctuation.test(after));
    let at = start;
    if (closes) while (at < end && openers.length) removed.push(openers.pop(), at++);
    if (opens) while (at < end) openers.push(at++);
    start = text.indexOf('~', end);
  }
  let out = '';
  let copied = 0;
  for (const index of removed.sort((a, b) => a - b)) {
    out += text.slice(copied, index);
    copied = index + 1;
  }
  return out + text.slice(copied);
}

function stripEmphasis(text) {
  return stripDelimitedRuns(stripDelimitedRuns(text, '*', 1, false), '_', 1, true);
}

// Preserve full-string $` and $' expansion when applying a native replacement template to a single match.
function replaceMatched(match, pattern, replacement, offset, full) {
  if (!/\$[`']/.test(replacement)) return match.replace(pattern, replacement);
  const expanded = replacement.replace(/\$([$`'])/g, (_, kind) => {
    if (kind === '$') return '$$';
    const slice = kind === '`' ? full.slice(0, offset) : full.slice(offset + match.length);
    return slice.replace(/\$/g, '$$$$');
  });
  return match.replace(pattern, expanded);
}

export default function removeMarkdown(md, options) {
  options = options || {};
  options.listUnicodeChar = options.hasOwnProperty('listUnicodeChar') ? options.listUnicodeChar : false;
  options.stripListLeaders = options.hasOwnProperty('stripListLeaders') ? options.stripListLeaders : true;
  options.stripMdxImports = options.hasOwnProperty('stripMdxImports') ? options.stripMdxImports : false;
  options.gfm = options.hasOwnProperty('gfm') ? options.gfm : true;
  options.useImgAltText = options.hasOwnProperty('useImgAltText') ? options.useImgAltText : true;
  options.abbr = options.hasOwnProperty('abbr') ? options.abbr : false;
  options.replaceLinksWithURL = options.hasOwnProperty('replaceLinksWithURL') ? options.replaceLinksWithURL : false;
  options.separateLinksAndTexts = options.hasOwnProperty('separateLinksAndTexts') ? options.separateLinksAndTexts : null;
  options.htmlTagsToSkip = options.hasOwnProperty('htmlTagsToSkip') ? options.htmlTagsToSkip : [];
  options.throwError = options.hasOwnProperty('throwError') ? options.throwError : false;

  var output = md || '';

  if (options.stripMdxImports) {
    // Inspect the original structure before list markers, rules or fences are removed.
    // This intentionally supports only a leading block of imports, not all MDX ESM.
    const identifier = '[A-Za-z_$][\\w$]*';
    const specifier = `${identifier}(?:\\s+as\\s+${identifier})?\\s*`;
    const namedImports = `\\{\\s*(?:${specifier}(?:,\\s*${specifier})*(?:,\\s*)?)?\\}`;
    const namespaceImport = `\\*\\s+as\\s+${identifier}`;
    const bindings = `(?:${identifier}(?:\\s*,\\s*(?:${namedImports}|${namespaceImport}))?|${namedImports}|${namespaceImport})`;
    const modulePath = String.raw`(?:"(?:\\[^\r\n]|[^"\\\r\n])*"|'(?:\\[^\r\n]|[^'\\\r\n])*')`;
    const blankLines = '(?:[\\t ]*\\r?\\n)*';
    const importRegex = new RegExp(
      `^${blankLines}import[\\t ]+(?:${bindings}\\s+from\\s+)?${modulePath}` +
      `[\\t ]*(?:;[\\t ]*)?(?:\\r?\\n|$)${blankLines}`
    );

    let match;
    while ((match = output.match(importRegex))) {
      output = output.substring(match[0].length);
    }
  }

  // Remove horizontal rules (stripListHeaders conflict with this rule, which is why it has been moved to the top)
  const beforeRules = output;
  output = output.replace(horizontalRule, '');

  try {
    // Keep URL punctuation out of the list, link, emphasis and code replacements.
    let urls;
    if (/<https?:\/\//i.test(output)) {
      urls = [];
      output = protectAutolinks(output, beforeRules, urls);
    }
    if (options.stripListLeaders) {
      if (options.listUnicodeChar) {
        const rawBullet = '' + options.listUnicodeChar;
        const bullet = urls ? escapeMarker(rawBullet) : rawBullet;
        const listLeaderPattern = /^(?=[\s*\-+\d])([\s\t]*)(?:([\*\-\+]|\d+\.)\s+|(?=\S|$))/gm;
        if (bullet.includes('$')) {
          const replacement = bullet + ' $1';
          output = output.replace(listLeaderPattern, (match, indent, marker, offset, full) =>
            marker ? replaceMatched(match, /^([\s\t]*)([\*\-\+]|\d+\.)\s+/, replacement, offset, full) : match,
          );
        } else {
          const prefix = bullet + ' ';
          output = output.replace(listLeaderPattern, (match, indent, marker) =>
            marker ? prefix + indent : match,
          );
        }
      } else {
        output = output.replace(/^([^\S\r\n\u2028\u2029]*)([\*\-\+]|\d+\.)\s+/gm, '$1');
      }
    }
    if (options.gfm) {
      output = output
      // Header
        .replace(/\n={2,}/g, '\n')
        // Fenced codeblocks
        .replace(/~{3}.*(\n)?/g, (match, nl) => nl ? '' : match)
        // Strikethrough
        .replace(/~~/g, '')
        // Fenced codeblocks with backticks
        .replace(/```.*(?:\n([\s\S]*?)```)?/g, (match, code) => code === undefined ? match : code.trim());
    }
    if (options.abbr) {
      // Remove abbreviations
      let removedAbbr = false;
      output = output.replace(/\*\[.*(\n)?/g, (match, nl) =>
        !removedAbbr && nl && match.indexOf(']:', 2) !== -1 ? (removedAbbr = true, '') : match,
      );
    }

    const htmlReplaceRegex = htmlRegex(options);

    if (options.separateLinksAndTexts) {
      if (output.includes('![')) output = resolveInlineImages(output, options.useImgAltText);
      const rawSep = '' + options.separateLinksAndTexts;
      const lastParen = output.lastIndexOf(')');
      if (lastParen !== -1) {
        const sep = urls ? escapeMarker(rawSep) : rawSep;
        const head = output.slice(0, lastParen + 1);
        const tail = output.slice(lastParen + 1);
        const sepLinkPattern = /\[([^\]]+)(?:\]\(([^)]+)\))?/g;
        if (sep.includes('$')) {
          const replacement = '$1' + sep + '$2';
          output = head.replace(sepLinkPattern, (match, text, url, offset) =>
            url === undefined ? match : replaceMatched(match, /\[([^\]]+)\]\(([^)]+)\)/, replacement, offset, output),
          ) + tail;
        } else {
          output = head.replace(sepLinkPattern, (match, text, url) =>
            url === undefined ? match : text + sep + url,
          ) + tail;
        }
      }
    }

    output = stripHtml(output, htmlReplaceRegex)
      // Remove setext-style headers
      .replace(/^[=\-]{2,}\s*$/g, '');
    // Remove footnotes?
    output = stripFootnotes(output);
    if (output.includes(']: ')) {
      let from = output.length;
      while (from > 0 && !isLineBreak(output.charCodeAt(from - 1))) from--;
      const open = output.indexOf('[', from);
      if (open !== -1 && output.indexOf(']: ', open + 1) !== -1) {
        const start = Math.max(0, from - 2);
        output = output.slice(0, start) + output.slice(start).replace(/\s{0,2}\[.*?\]: .*?$/g, '');
      }
    }
    // Remove images and inline links
    output = stripImages(output, options);
    output = stripInlineLinks(output, options)
      // Remove blockquotes
      .replace(/^(\n)?\s{0,3}>\s?/gm, '$1')
      // .replace(/(^|\n)\s{0,3}>\s?/g, '\n\n')
      // Remove reference-style links?
      .replace(/^\s{1,2}\[(.*?)\]: (\S+)( ".*?")?\s*$/g, '');
    // Remove atx-style headers
    output = stripAtxHeaders(output);
    // Remove * and _ emphasis, and single-line code blocks (already handled multiline above in gfm section)
    output = stripEmphasis(output);
    output = stripDelimitedRuns(output, '`', 3, false)
      // Remove inline code
      .replace(/`(.+?)`/g, '$1');
      // // Replace two or more newlines with exactly two? Not entirely sure this belongs here...
      // .replace(/\n{2,}/g, '\n\n')
      // // Remove newlines in a paragraph
      // .replace(/(\S+)\n\s*(\S+)/g, '$1 $2')
    // Replace strike through
    output = stripTildes(output);
    if (urls) {
      output = output.replace(/\uE000(?:\uE000|(\d+)\uE001)/g, (_, index) => index === undefined ? '\uE000' : urls[index]);
    }
  } catch(e) {
    if (options.throwError) throw e;

    console.error("remove-markdown encountered error: %s", e);
    return md;
  }
  return output;
};
