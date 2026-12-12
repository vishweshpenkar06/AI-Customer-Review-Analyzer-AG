import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useReviews } from '../context/ReviewContext';
import { analyzeReviewBatch, hasApiKey } from '../services/geminiService';
import toast from 'react-hot-toast';
import Papa from 'papaparse';
import { businessesAPI } from '../services/api';
import { Modal } from '../components/UI/Modal';

const PLATFORMS = ['Google', 'Yelp', 'Amazon', 'TripAdvisor', 'Trustpilot', 'Facebook', 'Other'];

export default function UploadReviews() {
  const { user } = useAuth();
  const { addReviews, addAnalysis, setIsAnalyzing, setAnalyzeProgress } = useReviews();
  const navigate = useNavigate();

  const [text, setText] = useState('');
  const [csvReviews, setCsvReviews] = useState(null);
  const [platform, setPlatform] = useState('Google');
  const [dragOver, setDragOver] = useState(false);
  const [csvHeaders, setCsvHeaders] = useState([]);
  const [csvRows, setCsvRows] = useState([]);
  const [csvMap, setCsvMap] = useState({ text: '', rating: '', date: '' });
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const parseLines = (raw) => raw.split(/\n\n+/).map(s => s.trim()).filter(s => s.length > 10);

  const handleCsvFile = (file) => {
    Papa.parse(file, {
      header: true, skipEmptyLines: true,
      complete: ({ data, meta }) => {
        if (!data.length) { toast.error('CSV appears empty.'); return; }
        setCsvHeaders(meta.fields || []);
        setCsvRows(data);
        const tf = (meta.fields||[]).find(f => /review|text|comment|content/i.test(f));
        const rf = (meta.fields||[]).find(f => /rating|star|score/i.test(f));
        const df = (meta.fields||[]).find(f => /date|time|created/i.test(f));
        setCsvMap({ text: tf||'', rating: rf||'', date: df||'' });
        setCsvModalOpen(true);
      },
      error: () => toast.error('Failed to parse CSV.'),
    });
  };

  const importCsv = () => {
    if (!csvMap.text) { toast.error('Please select the review text column.'); return; }
    // ponytail: keep structured rows (rating/date/source) — joining into the textarea used to discard them
    const reviews = csvRows.map(row => ({
      rawText: row[csvMap.text] || '',
      starRating: csvMap.rating ? Number(row[csvMap.rating]) || null : null,
      reviewDate: csvMap.date ? row[csvMap.date] : null,
      source: platform.toLowerCase(),
    })).filter(r => r.rawText.length > 5);
    if (!reviews.length) { toast.error('No usable rows found with the selected columns.'); return; }
    setCsvReviews(reviews);
    setText(reviews.map(r => r.rawText).join('\n\n'));
    setCsvModalOpen(false);
    toast.success(`${reviews.length} reviews imported from CSV!`);
  };

  const handleDrop = (e) => {
    e.preventDefault(); setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file?.name.match(/\.csv$/i)) handleCsvFile(file);
    else toast.error('Please drop a CSV file.');
  };

  const handleAnalyze = async () => {
    if (!text.trim()) { toast.error('Please paste some reviews first.'); return; }
    if (!hasApiKey()) {
      toast.error('Please add your Gemini API key in Settings first!');
      navigate('/settings');
      return;
    }

    const lines = parseLines(text);
    if (!lines.length) { toast.error('Could not parse any reviews. Separate them with blank lines.'); return; }

    setLoading(true);
    setIsAnalyzing(true);
    setAnalyzeProgress({ current: 0, total: lines.length });

    try {
      // CSV imports carry rating/date/source; pasted text gets the selected platform
      const toUpload = csvReviews ?? lines.map(rawText => ({ rawText, source: platform.toLowerCase() }));

      // ponytail: await is load-bearing — addReviews returns a Promise, and the old
      // sync usage made analyzeReviewBatch(Promise) skip analysis entirely
      const newReviews = await addReviews(toUpload);
      const analyses = await analyzeReviewBatch(
        newReviews,
        user?.industry || 'General',
        (curr, total) => setAnalyzeProgress({ current: curr, total })
      );

      for (let i = 0; i < analyses.length; i++) {
        if (newReviews[i]) {
          try {
            await addAnalysis({ ...analyses[i], reviewId: newReviews[i].id });
          } catch (e) {
            console.warn('Analysis save failed for review', newReviews[i].id, e);
          }
        }
      }

      setCsvReviews(null);
      setText('');
      toast.success(`✅ ${newReviews.length} reviews analyzed successfully!`);
      navigate('/home');
    } catch (err) {
      console.error(err);
      if (err.message === 'NO_API_KEY') {
        toast.error('Gemini API key missing. Go to Settings → API Key.');
        navigate('/settings');
      } else {
        toast.error(`Analysis failed: ${err.message}`);
      }
    } finally {
      setLoading(false);
      setIsAnalyzing(false);
      setAnalyzeProgress({ current: 0, total: 0 });
    }
  };

  const loadSample = async () => {
    try {
      const bizId = user?.business_id || (await businessesAPI.list()).businesses?.[0]?.id;
      if (!bizId) { toast.error('No business found. Create one first.'); return; }
      const result = await businessesAPI.loadSample(bizId);
      toast.success(result.added ? `${result.added} sample reviews loaded.` : 'Sample reviews already loaded.');
      setTimeout(() => window.location.reload(), 600);
    } catch (err) {
      toast.error(err.message || 'Failed to load sample reviews');
    }
  };

  const count = parseLines(text).length;

  return (
    <div className="page-content" style={{ maxWidth: '800px' }}>
      <div className="page-header">
        <div>
          <h1>Add reviews</h1>
          <p>Paste them, import a CSV, or try the sample set — we will find the causes.</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={loadSample}>Load sample reviews</button>
      </div>

      {/* Platform selector */}
      <div style={{ marginBottom: '20px' }}>
        <label className="form-label" style={{ marginBottom: '10px', display: 'block' }}>Where are these reviews from?</label>
        <div className="pill-group">
          {PLATFORMS.map(p => (
            <button key={p} className={`pill ${platform === p ? 'active' : ''}`}
              onClick={() => setPlatform(p)}>{p}</button>
          ))}
        </div>
      </div>

      {/* Text area */}
      <div className="card" style={{ padding: '24px', marginBottom: '16px' }}>
        <label className="form-label" style={{ display: 'block', marginBottom: '10px' }}>
          Paste reviews here <span style={{ color: 'var(--text-muted)' }}>(one review per paragraph, separated by blank lines)</span>
        </label>
        <textarea
          id="review-textarea"
          className="form-textarea"
          value={text}
          onChange={e => {
            setText(e.target.value);
            // Editing after a CSV import makes the stored row metadata stale.
            if (csvReviews) setCsvReviews(null);
          }}
          placeholder={`The food was absolutely incredible! Best pasta I've had in years...\n\nTerrible experience. Waited 45 minutes for our food...\n\nLovely ambiance and great wine selection...`}
          style={{ minHeight: '280px', fontSize: '0.875rem' }}
        />
        {text.length > 0 && (
          <div style={{ marginTop: '8px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            {count} review{count !== 1 ? 's' : ''} detected
          </div>
        )}
      </div>

      {/* CSV Upload */}
      <div className="divider-text" style={{ marginBottom: '16px' }}>OR upload a CSV file</div>
      <div
        id="csv-drop-zone"
        onDragOver={e => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => document.getElementById('csv-input').click()}
        style={{
          border: `2px dashed ${dragOver ? 'var(--accent)' : 'var(--border)'}`,
          borderRadius: 'var(--radius-md)', padding: '40px',
          textAlign: 'center', cursor: 'pointer',
          background: dragOver ? 'rgba(99,102,241,0.06)' : 'var(--bg-glass)',
          transition: 'all var(--transition)', marginBottom: '24px',
        }}
      >
        <div style={{ fontSize: '2.5rem', marginBottom: '12px' }}>📂</div>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '4px' }}>
          Drag & drop a <strong>.csv</strong> file here
        </p>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>or click to browse · Supports Google, Yelp, Amazon exports</p>
        <input id="csv-input" type="file" accept=".csv" style={{ display: 'none' }}
          onChange={e => e.target.files[0] && handleCsvFile(e.target.files[0])}/>
      </div>

      {/* Analyze Button */}
      <button
        id="analyze-btn"
        className="btn btn-primary btn-lg"
        style={{ width: '100%' }}
        onClick={handleAnalyze}
        disabled={loading || !text.trim()}
      >
        {loading ? (
          <><span className="spinner" style={{width:'18px',height:'18px',borderWidth:'2px'}}/> Analyzing reviews…</>
        ) : (
          <>✨ Analyze {count > 0 ? `${count} ` : ''}Reviews</>
        )}
      </button>

      {!hasApiKey() && (
        <div className="alert alert-warning" style={{ marginTop: '16px' }}>
          ⚠️ You need a <strong>Gemini API key</strong> to analyze reviews.{' '}
          <button className="btn btn-ghost btn-sm" style={{ display: 'inline', padding: '0 4px', color: 'var(--warning)' }}
            onClick={() => navigate('/settings')}>
            Set it up in Settings →
          </button>
        </div>
      )}

      {/* CSV Column Mapping Modal */}
      <Modal open={csvModalOpen} onClose={() => setCsvModalOpen(false)} title="Map CSV Columns" width={460}>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '20px' }}>
          {csvRows.length} rows detected. Tell us which columns contain your review data.
        </p>
        {[
          { key: 'text', label: 'Review text column *', required: true },
          { key: 'rating', label: 'Star rating column (optional)' },
          { key: 'date',   label: 'Review date column (optional)' },
        ].map(({ key, label }) => (
          <div key={key} className="form-group" style={{ marginBottom: '14px' }}>
            <label className="form-label">{label}</label>
            <select className="form-select" value={csvMap[key]}
              onChange={e => setCsvMap({ ...csvMap, [key]: e.target.value })}>
              <option value="">— Skip —</option>
              {csvHeaders.map(h => <option key={h} value={h}>{h}</option>)}
            </select>
          </div>
        ))}
        <button className="btn btn-primary" style={{ width: '100%', marginTop: '8px' }} onClick={importCsv}>
          Import {csvRows.length} reviews
        </button>
      </Modal>
    </div>
  );
}
