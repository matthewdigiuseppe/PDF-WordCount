import React, { useState } from 'react';
import { FileUp, FileText, CheckCircle2, RotateCcw, Settings2, Info } from 'lucide-react';
import { processPdf } from './lib/pdfProcessor';

const App = () => {
  const [file, setFile] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState(null);

  const [options, setOptions] = useState({
    excludeReferences: true,
    excludeTablesAndFigures: true,
    excludeTitlePage: true,
    excludeAppendix: true
  });

  const handleFileUpload = (e) => {
    const uploadedFile = e.target.files[0];
    if (uploadedFile && uploadedFile.type === 'application/pdf') {
      setFile(uploadedFile);
      setError(null);
      startProcessing(uploadedFile, options);
    } else {
      setError('Please upload a valid PDF document.');
    }
  };

  const startProcessing = async (targetFile, currentOptions) => {
    setProcessing(true);
    setError(null);
    try {
      const data = await processPdf(targetFile, currentOptions);
      setResults(data);
    } catch (err) {
      console.error(err);
      setError('Error processing PDF. Some documents might be encrypted or corrupted.');
    } finally {
      setProcessing(false);
    }
  };

  const toggleOption = (key) => {
    const newOptions = { ...options, [key]: !options[key] };
    setOptions(newOptions);
    if (file) {
      startProcessing(file, newOptions);
    }
  };

  const reset = () => {
    setFile(null);
    setResults(null);
    setError(null);
  };

  return (
    <div className="container">
      <header className="hero animate-fade-in">
        <h1>Academic WordCount</h1>
        <p>Precision word counting for journal submissions</p>
      </header>

      <main className="animate-fade-in" style={{ animationDelay: '0.1s' }}>
        {!file ? (
          <div className="glass-card" style={{ padding: '4rem', textAlign: 'center' }}>
            <div className="upload-zone">
              <input
                type="file"
                accept=".pdf"
                id="pdf-upload"
                onChange={handleFileUpload}
                style={{ display: 'none' }}
              />
              <label htmlFor="pdf-upload" style={{ cursor: 'pointer' }}>
                <div style={{
                  width: '80px',
                  height: '80px',
                  background: 'var(--primary)',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 1.5rem',
                  color: 'white',
                  boxShadow: '0 10px 15px -3px rgba(99, 102, 241, 0.4)'
                }}>
                  <FileUp size={40} />
                </div>
                <h2>Drop your PDF here</h2>
                <p style={{ marginTop: '0.5rem', color: 'var(--text-secondary)' }}>
                  Click or drag to upload (Max 50MB)
                </p>
              </label>
            </div>
            {error && <p style={{ color: '#ef4444', marginTop: '1rem' }}>{error}</p>}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: '2rem' }}>
            <div className="glass-card" style={{ padding: '2rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <div style={{ color: 'var(--primary)' }}><FileText size={32} /></div>
                  <div>
                    <h3 style={{ fontSize: '1.25rem' }}>{file.name}</h3>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
                      {(file.size / 1024 / 1024).toFixed(2)} MB • {results ? results.pages.length : '...'} pages
                    </p>
                  </div>
                </div>
                <button onClick={reset} className="button-primary" style={{ background: '#f1f5f9', color: '#64748b' }}>
                  <RotateCcw size={18} /> New File
                </button>
              </div>

              {processing ? (
                <div style={{ textAlign: 'center', padding: '3rem' }}>
                  <div className="loader" style={{
                    width: '40px',
                    height: '40px',
                    border: '3px solid #f3f3f3',
                    borderTop: '3px solid var(--primary)',
                    borderRadius: '50%',
                    animation: 'spin 1s linear infinite',
                    margin: '0 auto 1rem'
                  }}></div>
                  <p>Analyzing document structure...</p>
                </div>
              ) : results ? (
                <div className="results-grid">
                  <div className="main-stat" style={{
                    textAlign: 'center',
                    padding: '2.5rem',
                    background: 'white',
                    borderRadius: 'var(--radius-md)',
                    marginBottom: '2rem',
                    boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.05)'
                  }}>
                    <p style={{ textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-secondary)', fontSize: '0.75rem', fontWeight: 700 }}>Final Word Count</p>
                    <h2 style={{ fontSize: '4rem', color: 'var(--primary)' }}>{results.main.toLocaleString()}</h2>
                    <p style={{ color: 'var(--text-secondary)' }}>Original: {results.total.toLocaleString()} words</p>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                    <BreakdownItem label="Title Page" count={results.titlePage} excluded={options.excludeTitlePage} color="#94a3b8" />
                    <BreakdownItem label="Tables & Figures" count={results.tablesAndFigures} excluded={options.excludeTablesAndFigures} color="#f59e0b" />
                    <BreakdownItem label="References" count={results.references} excluded={options.excludeReferences} color="#ef4444" />
                    <BreakdownItem label="Appendix" count={results.appendix} excluded={options.excludeAppendix} color="#8b5cf6" />
                  </div>
                </div>
              ) : null}
            </div>

            <aside>
              <div className="glass-card" style={{ padding: '1.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                  <Settings2 size={20} color="var(--primary)" />
                  <h3 style={{ fontSize: '1rem' }}>Journal Requirements</h3>
                </div>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
                  Configure what to exclude from the final count based on submission guidelines.
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <ToggleItem
                    label="Title Page"
                    active={options.excludeTitlePage}
                    onClick={() => toggleOption('excludeTitlePage')}
                  />
                  <ToggleItem
                    label="Tables & Figures"
                    active={options.excludeTablesAndFigures}
                    onClick={() => toggleOption('excludeTablesAndFigures')}
                  />
                  <ToggleItem
                    label="References"
                    active={options.excludeReferences}
                    onClick={() => toggleOption('excludeReferences')}
                  />
                  <ToggleItem
                    label="Appendix"
                    active={options.excludeAppendix}
                    onClick={() => toggleOption('excludeAppendix')}
                  />
                </div>

                <div style={{ marginTop: '2rem', padding: '1rem', background: '#f8fafc', borderRadius: 'var(--radius-md)', fontSize: '0.813rem', color: '#64748b' }}>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <Info size={16} style={{ flexShrink: 0 }} />
                    <p>Counts are estimated based on document headers. Verify against journal-specific guidelines.</p>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>

      <style>{`
        @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
        .results-grid { animation: fadeIn 0.4s ease-out; }
      `}</style>
    </div>
  );
};

const ToggleItem = ({ label, active, onClick }) => (
  <div
    onClick={onClick}
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0.75rem',
      background: active ? '#f0f9ff' : 'white',
      borderRadius: 'var(--radius-md)',
      border: `1px solid ${active ? '#bae6fd' : '#e2e8f0'}`,
      cursor: 'pointer',
      transition: 'all 0.2s ease'
    }}
  >
    <span style={{ fontSize: '0.875rem', fontWeight: 500, color: active ? '#0369a1' : '#475569' }}>{label}</span>
    <div style={{
      width: '40px',
      height: '24px',
      background: active ? 'var(--primary)' : '#cbd5e1',
      borderRadius: '12px',
      position: 'relative',
      transition: 'background 0.2s ease'
    }}>
      <div style={{
        width: '18px',
        height: '18px',
        background: 'white',
        borderRadius: '50%',
        position: 'absolute',
        top: '3px',
        left: active ? '19px' : '3px',
        transition: 'left 0.2s ease'
      }} />
    </div>
  </div>
);

const BreakdownItem = ({ label, count, excluded, color }) => (
  <div style={{
    padding: '1.25rem',
    background: 'white',
    borderRadius: 'var(--radius-md)',
    borderLeft: `4px solid ${excluded ? color : '#e2e8f0'}`,
    boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)'
  }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <p style={{ fontSize: '0.875rem', color: '#64748b', fontWeight: 500 }}>{label}</p>
      {excluded && <CheckCircle2 size={16} color={color} />}
    </div>
    <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem', marginTop: '0.5rem' }}>
      <h4 style={{ fontSize: '1.5rem', color: '#1e293b' }}>{count.toLocaleString()}</h4>
      <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>words</span>
    </div>
    <p style={{ fontSize: '0.75rem', color: excluded ? color : '#94a3b8', fontWeight: 600, marginTop: '0.25rem' }}>
      {excluded ? 'EXCLUDED' : 'INCLUDED'}
    </p>
  </div>
);

export default App;
