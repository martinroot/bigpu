const costForm = document.querySelector('#cost-form');
if (costForm) {
  const money = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'});
  const value = id => Number(document.getElementById(id).value);
  function calculate() {
    const valid = costForm.checkValidity();
    const replicas = value('replicas');
    const hourly = replicas * value('rate') + value('overhead');
    const output = replicas * value('throughput') * value('utilization') / 100 * 3600;
    const results = {
      'token-cost': hourly * 1e6 / output,
      'job-cost': hourly * 1000 / value('jobs'),
      'fleet-cost': hourly
    };
    for (const [id, amount] of Object.entries(results)) {
      document.getElementById(id).textContent = valid ? money.format(amount) : '—';
    }
  }
  costForm.addEventListener('submit', event => event.preventDefault());
  costForm.addEventListener('input', calculate);
  costForm.addEventListener('change', calculate);
  calculate();
}

const dataset = document.querySelector('#dataset');
if (dataset) {
  const schemas = {
    routing: {fields: ['input', 'label'], examples: [
      {input: 'I received two invoices for the same subscription.', label: 'billing'},
      {input: 'SSO login stopped after a domain change.', label: 'identity'},
      {input: 'Can you export last month’s usage?', label: 'reporting'}
    ]},
    extraction: {fields: ['input', 'output'], examples: [
      {input: 'Invoice TX-14 totals USD 320.', output: '{"id":"TX-14","total":320,"currency":"USD"}'},
      {input: 'Invoice LN-25 totals EUR 72.', output: '{"id":"LN-25","total":72,"currency":"EUR"}'}
    ]},
    tone: {fields: ['prompt', 'response'], examples: [
      {prompt: 'A shipment will arrive two days late.', response: 'Your order is now due on Thursday. You can follow the updated delivery in your account.'},
      {prompt: 'An invoice is ready.', response: 'Your latest invoice is available in Billing.'}
    ]}
  };
  const taskType = document.getElementById('task-type');
  const validation = document.getElementById('validation');
  const download = document.getElementById('sample-download');
  let revision = 0;

  function parseCSV(text) {
    const rows = [];
    let row = [], field = '', quoted = false, closed = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (quoted) {
        if (ch !== '"') field += ch;
        else if (text[i + 1] === '"') { field += '"'; i++; }
        else { quoted = false; closed = true; }
      } else if (ch === ',' || ch === '\n' || ch === '\r') {
        row.push(field);
        field = '';
        closed = false;
        if (ch !== ',') {
          rows.push(row);
          row = [];
          if (ch === '\r' && text[i + 1] === '\n') i++;
        }
      } else if (ch === '"' && !field && !closed) {
        quoted = true;
      } else {
        if (closed || ch === '"') throw new Error('Invalid CSV quoting.');
        field += ch;
      }
    }
    if (quoted) throw new Error('A quoted CSV field is incomplete.');
    if (row.length || field || closed) rows.push([...row, field]);
    const header = rows.shift()?.map(key => key.trim()) ?? [];
    if (!header.length || new Set(header).size !== header.length) throw new Error('Use one row of unique CSV headers.');
    return rows.filter(values => values.some(value => value.trim())).map(values => {
      if (values.length !== header.length) throw new Error('A CSV row has a different column count from the header.');
      return Object.fromEntries(header.map((key, i) => [key, values[i]]));
    });
  }

  function report(records) {
    const {fields} = schemas[taskType.value];
    if (!records.length) throw new Error('No example rows found.');
    const seen = new Set();
    let bad = 0, duplicates = 0, valid = 0;
    for (const record of records) {
      if (!record || Array.isArray(record) || !fields.every(key => typeof record[key] === 'string' && record[key].trim())) {
        bad++;
        continue;
      }
      if (taskType.value === 'extraction') {
        try {
          const output = JSON.parse(record.output);
          if (!output || typeof output !== 'object' || Array.isArray(output)) throw new Error();
        } catch {
          bad++;
          continue;
        }
      }
      const key = JSON.stringify(fields.map(field => record[field].trim()));
      if (seen.has(key)) duplicates++;
      else { valid++; seen.add(key); }
    }
    validation.textContent = valid + ' valid unique · ' + bad + ' invalid · ' + duplicates + ' duplicate rows';
  }

  async function inspectFile() {
    const file = dataset.files[0];
    const current = ++revision;
    if (!file) { validation.textContent = 'Select a file or try sample data.'; return; }
    try {
      if (file.size > 1048576) throw new Error('Choose a file under 1 MiB.');
      if (!/\.(csv|jsonl)$/i.test(file.name)) throw new Error('Choose a CSV or JSONL file.');
      const text = (await file.text()).replace(/^\uFEFF/, '');
      if (current !== revision) return;
      const records = /\.csv$/i.test(file.name) ? parseCSV(text) :
        text.split(/\r?\n/).filter(line => line.trim()).map((line, i) => {
          try { return JSON.parse(line); } catch { throw new Error('Invalid JSON in record ' + (i + 1) + '.'); }
        });
      report(records);
    } catch (error) {
      if (current === revision) validation.textContent = error.message;
    }
  }

  function updateSchema() {
    const {fields, examples} = schemas[taskType.value];
    const suffix = taskType.value === 'extraction' ? ' Output must contain a JSON object as text.' : '';
    document.getElementById('schema-hint').textContent = 'Required fields: ' + fields.join(', ') + '.' + suffix;
    download.href = 'data:application/x-ndjson;charset=utf-8,' + encodeURIComponent(examples.map(x => JSON.stringify(x)).join('\n') + '\n');
    inspectFile();
  }
  dataset.addEventListener('change', inspectFile);
  taskType.addEventListener('change', updateSchema);
  document.getElementById('sample').addEventListener('click', () => {
    revision++;
    dataset.value = '';
    report(schemas[taskType.value].examples);
  });
  updateSchema();
}
