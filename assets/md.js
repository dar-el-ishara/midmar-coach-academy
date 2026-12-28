/* Minimal, dependency-free Markdown renderer for the lesson texts.
   Handles: headings, bold, italic, inline code, fenced code, tables,
   ordered/unordered lists, blockquotes, hr, links, paragraphs. */
(function (global) {
  'use strict';

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function inline(s) {
    s = esc(s);
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[\s(«])\*([^*\n]+)\*(?=[\s).،؛:»!]|$)/g, '$1<em>$2</em>');
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    return s;
  }

  var RE_UL = /^\s*[-*•]\s+/;
  var RE_OL = /^\s*(\d+|[٠-٩]+)[.)]\s+/;
  var RE_HR = /^\s*(-{3,}|_{3,}|\*{3,})\s*$/;

  function isTableLine(l) { return /^\s*\|/.test(l); }
  function isTableSep(l) { return /^\s*\|[\s:|-]+\|\s*$/.test(l); }

  function renderTable(lines) {
    var rows = lines.map(function (l) {
      return l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(function (c) { return c.trim(); });
    });
    var head = rows[0];
    var body = rows.slice(1).filter(function (r) { return !r.every(function (c) { return /^[-: ]*$/.test(c); }); });
    var out = '<table><thead><tr>';
    head.forEach(function (c) { out += '<th>' + inline(c) + '</th>'; });
    out += '</tr></thead><tbody>';
    body.forEach(function (r) {
      out += '<tr>';
      for (var i = 0; i < head.length; i++) out += '<td>' + inline(r[i] || '') + '</td>';
      out += '</tr>';
    });
    return out + '</tbody></table>';
  }

  function render(md) {
    if (!md) return '';
    var lines = String(md).replace(/\r\n/g, '\n').split('\n');
    var out = [];
    var i = 0;
    var para = [];

    function flushPara() {
      if (!para.length) return;
      out.push('<p>' + inline(para.join(' ')) + '</p>');
      para = [];
    }

    while (i < lines.length) {
      var line = lines[i];

      // fenced code
      if (/^\s*```/.test(line)) {
        flushPara();
        var buf = [];
        i++;
        while (i < lines.length && !/^\s*```/.test(lines[i])) { buf.push(lines[i]); i++; }
        i++;
        out.push('<pre><code>' + esc(buf.join('\n')) + '</code></pre>');
        continue;
      }

      // table
      if (isTableLine(line) && i + 1 < lines.length && isTableSep(lines[i + 1])) {
        flushPara();
        var tbl = [];
        while (i < lines.length && isTableLine(lines[i])) { tbl.push(lines[i]); i++; }
        out.push(renderTable(tbl));
        continue;
      }

      if (!line.trim()) { flushPara(); i++; continue; }

      if (RE_HR.test(line)) { flushPara(); out.push('<hr>'); i++; continue; }

      var h = /^(#{1,6})\s+(.*)$/.exec(line);
      if (h) {
        flushPara();
        var lvl = Math.min(6, h[1].length + 2);
        out.push('<h' + lvl + '>' + inline(h[2]) + '</h' + lvl + '>');
        i++;
        continue;
      }

      if (/^\s*>\s?/.test(line)) {
        flushPara();
        var q = [];
        while (i < lines.length && /^\s*>\s?/.test(lines[i])) { q.push(lines[i].replace(/^\s*>\s?/, '')); i++; }
        out.push('<blockquote>' + inline(q.join(' ')) + '</blockquote>');
        continue;
      }

      if (RE_UL.test(line) || RE_OL.test(line)) {
        flushPara();
        var ordered = RE_OL.test(line) && !RE_UL.test(line);
        var tag = ordered ? 'ol' : 'ul';
        var items = [];
        while (i < lines.length && (RE_UL.test(lines[i]) || RE_OL.test(lines[i]))) {
          var cur = lines[i].replace(RE_UL, '').replace(RE_OL, '');
          items.push(cur);
          i++;
          // continuation lines (indented)
          while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !RE_UL.test(lines[i]) && !RE_OL.test(lines[i])) {
            items[items.length - 1] += ' ' + lines[i].trim();
            i++;
          }
        }
        out.push('<' + tag + '>' + items.map(function (t) { return '<li>' + inline(t) + '</li>'; }).join('') + '</' + tag + '>');
        continue;
      }

      para.push(line.trim());
      i++;
    }
    flushPara();
    return out.join('\n');
  }

  global.MD = { render: render, inline: inline, esc: esc };
})(window);
