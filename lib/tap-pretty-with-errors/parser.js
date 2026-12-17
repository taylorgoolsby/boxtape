
const through = require('through2')
const yaml = require('js-yaml')

const re = {
  ok: /^( {4})?(not )?ok\b(?:\s+(\d+))?(?:\s+(?:(?:\s*-\s*)?(.*)))?/,
  plan: /^( {4})?(\d+)\.\.(\d+)/,
  comment: /^\s*#\s?(.*)$/,
  unbuffered_subtest: /^#\sSUBTEST:\s*(.+)/i,
  version: /^TAP\s+version\s+(\d+)/i,
  label_todo: /^(.*?)\s+#\s*TODO\s*(.*)$/i,
  label_skip: /^(.*?)\s+#\s*SKIP\s*(.*)$/i,
  diag_open: /^\s+---$/,
  diag_close: /^\s+\.\.\.$/,
  bail_out: /^Bail out!.*$/,
}

function Parser() {
  let linePart = ''
  let lineNum = 0
  let state = 'normal'
  let diagLines = []
  let bailing = false

  function parseLine(line) {
    if (bailing) return null

    if (state === 'in-diag') {
      const match = re.diag_close.exec(line)

      if (!match) {
        diagLines.push(line)
        return null
      }

      state = 'normal'

      try {
        const diagText = diagLines.join('\n').replace(/\\'/g, "''")
        const value = yaml.load(diagText)

        if (value.expected === 'undefined') value.expected = undefined
        if (value.actual === 'undefined') value.actual = undefined

        diagLines = []

        return { type: 'diag', value }
      } catch (error) {
        diagLines = []

        return {
          type: 'parseError',
          line: lineNum,
          message: 'failed to parse yaml in diagnostic block',
          reason: error,
        }
      }
    }

    let match = re.version.exec(line)

    if (match) {
      const version = /^\d+(\.\d+)*?$/.test(match[1])
        ? Number(match[1])
        : match[1]

      return { type: 'version', value: version }
    }

    match = re.comment.exec(line)

    if (match) {
      if (re.unbuffered_subtest.exec(line)) return null

      return { type: 'comment', value: match[1] }
    }

    match = re.ok.exec(line)

    if (match) {
      const isChild = !!match[1]
      const ok = !match[2]
      const number = match[3] && Number(match[3])
      const name = match[4] || ''

      const assertObj = {
        type: 'assert',
        isChild,
        ok,
        number,
        name,
        skipReason: null,
        todoReason: null,
      }

      let labelMatch = re.label_skip.exec(name)

      if (labelMatch) {
        assertObj.name = labelMatch[1]
        assertObj.skipReason = labelMatch[2]
      }

      labelMatch = re.label_todo.exec(name)

      if (labelMatch) {
        assertObj.name = labelMatch[1]
        assertObj.todoReason = labelMatch[2]
      }

      return assertObj
    }

    match = re.plan.exec(line)

    if (match) {
      const isChild = !!match[1]

      return {
        type: 'plan',
        isChild,
        start: Number(match[2]),
        end: Number(match[3]),
      }
    }

    match = re.diag_open.exec(line)

    if (match) {
      state = 'in-diag'
      return null
    }

    if (line.length === 0) return null

    match = re.bail_out.exec(line)

    if (match) bailing = true

    return { type: 'extra', value: line }
  }

  return through(
    { objectMode: true },

    function transform(chunk, enc, cb) {
      const lines = (linePart + chunk).split('\n')

      for (const line of lines.slice(0, -1)) {
        lineNum++

        const obj = parseLine(line)

        if (obj) this.push(obj)
      }

      linePart = lines[lines.length - 1]

      cb()
    },

    function flush(cb) {
      if (linePart) {
        lineNum++

        const obj = parseLine(linePart)

        if (obj) this.push(obj)
      }

      cb()
    }
  )
}

module.exports = Parser
