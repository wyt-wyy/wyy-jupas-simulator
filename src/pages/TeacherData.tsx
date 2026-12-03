import { useRef, useState } from 'react'
import { useApp } from '../context/AppContext'
import {
  downloadText,
  mergeCsvIntoProgrammes,
  parseProgrammeDataset,
  programmesToCsv,
} from '../lib/importExport'

export function TeacherData() {
  const { dataset, programmes, replaceDataset, resetDataset, usingOverride } = useApp()
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  function exportJson() {
    downloadText(
      'wyy-jupas-programmes.json',
      JSON.stringify(dataset, null, 2),
      'application/json',
    )
    setMessage('Exported JSON.')
    setError(null)
  }

  function exportCsv() {
    downloadText('wyy-jupas-programmes.csv', programmesToCsv(programmes), 'text/csv')
    setMessage('Exported CSV (stats & core fields). Full weightings/requirements stay in JSON.')
    setError(null)
  }

  async function onFile(file: File) {
    setError(null)
    setMessage(null)
    const text = await file.text()
    try {
      if (file.name.toLowerCase().endsWith('.csv')) {
        const merged = mergeCsvIntoProgrammes(text, programmes)
        replaceDataset({
          ...dataset,
          meta: {
            ...dataset.meta,
            updated: new Date().toISOString().slice(0, 10),
            version: `${dataset.meta.version}+csv`,
          },
          programmes: merged,
        })
        setMessage(`Imported CSV into ${merged.length} programmes (browser override).`)
      } else {
        const parsed = parseProgrammeDataset(JSON.parse(text))
        replaceDataset(parsed)
        setMessage(`Imported JSON with ${parsed.programmes.length} programmes (browser override).`)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed')
    }
  }

  return (
    <section className="section">
      <p className="section__label">Teacher tools</p>
      <h2>Update programme data</h2>
      <p className="section__lead">
        Export the current dataset, edit offline, then import JSON (full records) or CSV (stats /
        basic fields). Imports save as a browser override — they do not rewrite the repo file.
      </p>

      <div className="panel">
        <p>
          Active dataset: <strong>{dataset.meta.title}</strong> · v{dataset.meta.version} · updated{' '}
          {dataset.meta.updated}
        </p>
        <p className="muted">{dataset.meta.disclaimer}</p>
        <p>
          Source:{' '}
          {usingOverride ? (
            <strong>Browser override (imported)</strong>
          ) : (
            <strong>Bundled starter JSON</strong>
          )}{' '}
          · {programmes.length} programmes
        </p>
        <div className="cta-row">
          <button type="button" className="btn btn-solid" onClick={exportJson}>
            Export JSON
          </button>
          <button type="button" className="btn btn-ghost" onClick={exportCsv}>
            Export CSV
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => fileRef.current?.click()}
          >
            Import JSON / CSV
          </button>
          {usingOverride ? (
            <button type="button" className="btn btn-danger" onClick={resetDataset}>
              Reset to starter data
            </button>
          ) : null}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".json,.csv,application/json,text/csv"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void onFile(f)
            e.target.value = ''
          }}
        />
        {message ? <p style={{ color: 'var(--ok)', marginTop: '1rem' }}>{message}</p> : null}
        {error ? <p style={{ color: 'var(--danger)', marginTop: '1rem' }}>{error}</p> : null}
      </div>

      <div className="panel" style={{ marginTop: '1rem' }}>
        <h3>Where permanent updates go</h3>
        <p>
          For school-wide updates, edit <code>src/data/programmes.json</code> in the project (or
          replace it after validating an export), then redeploy. See the teacher data-update guide
          in the project docs store.
        </p>
        <p className="note" style={{ marginBottom: 0 }}>
          Always mark placeholder rows clearly until official JUPAS / university figures are
          confirmed. Missing year metrics should be left null so the app shows N/A.
        </p>
      </div>
    </section>
  )
}
