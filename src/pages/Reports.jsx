import { useState, useMemo } from 'react';
import { useReviews } from '../context/ReviewContext';
import toast from 'react-hot-toast';

const TIME_RANGES = [
  { label: 'Last 7 days', days: 7 },
  { label: 'Last 30 days', days: 30 },
  { label: 'Last 90 days', days: 90 },
  { label: 'All time', days: Infinity },
];

export default function Reports() {
  const { reviews, analyses, responses, executiveBriefing } = useReviews();
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedRange, setSelectedRange] = useState(3); // All time
  const [activeTab, setActiveTab] = useState('pdf');
  const [exportingExcel, setExportingExcel] = useState(false);

  const filteredReviews = useMemo(() => {
    const days = TIME_RANGES[selectedRange].days;
    if (days === Infinity) return reviews;
    const cutoff = Date.now() - days * 86400000;
    // createdAt is a SQLite datetime string — comparing it to an epoch number filtered out everything
    return reviews.filter(r => new Date(r.createdAt || r.reviewDate).getTime() >= cutoff);
  }, [reviews, selectedRange]);

  const filteredAnalyses = useMemo(() => {
    const ids = new Set(filteredReviews.map(r => r.id));
    return analyses.filter(a => ids.has(a.reviewId));
  }, [analyses, filteredReviews]);

  const stats = useMemo(() => {
    if (!filteredAnalyses.length) return null;
    let totalScore = 0, pos = 0, neu = 0, neg = 0;
    const themeCounts = {};
    filteredAnalyses.forEach(a => {
      totalScore += (a.sentimentScore || 50);
      if (a.sentimentLabel === 'positive') pos++;
      else if (a.sentimentLabel === 'negative') neg++;
      else neu++;
      (a.themes || []).forEach(t => { themeCounts[t] = (themeCounts[t] || 0) + 1; });
    });
    const topThemes = Object.entries(themeCounts).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 10);
    return { total: filteredAnalyses.length, avgScore: Math.round(totalScore / filteredAnalyses.length), positive: pos, neutral: neu, negative: neg, topThemes };
  }, [filteredAnalyses]);

  const generatePDF = async () => {
    if (!filteredReviews.length) {
      toast.error('No data available for the selected time range.');
      return;
    }

    setIsGenerating(true);
    try {
      const { jsPDF } = await import('jspdf');
      await import('jspdf-autotable');
      const doc = new jsPDF();
        const s = stats;

        // Dark background
        doc.setFillColor(3, 4, 11);
        doc.rect(0, 0, 210, 297, 'F');

        // Header
        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(28);
        doc.text('ReviewIQ Report', 20, 30);

        doc.setFontSize(12);
        doc.setTextColor(0, 240, 255);
        doc.text(`EXECUTIVE BRIEFING \u2014 ${TIME_RANGES[selectedRange].label.toUpperCase()}`, 20, 42);

        // Date
        doc.setFontSize(9);
        doc.setTextColor(100, 116, 139);
        doc.text(`Generated: ${new Date().toLocaleString()}`, 20, 50);

        // Divider
        doc.setDrawColor(255, 255, 255, 0.1);
        doc.line(20, 54, 190, 54);

        // Stats Box
        doc.setFillColor(20, 24, 40);
        doc.roundedRect(20, 60, 170, 35, 3, 3, 'F');

        doc.setTextColor(255, 255, 255);
        doc.setFontSize(11);
        doc.text(`Total Reviews: ${s.total}`, 28, 73);
        doc.text(`Avg Sentiment: ${s.avgScore}/100`, 100, 73);
        doc.setTextColor(16, 185, 129);
        doc.text(`Positive: ${s.positive}`, 28, 83);
        doc.setTextColor(245, 158, 11);
        doc.text(`Neutral: ${s.neutral}`, 70, 83);
        doc.setTextColor(244, 63, 94);
        doc.text(`Negative: ${s.negative}`, 112, 83);

        let yPos = 105;

        // Executive Briefing
        if (executiveBriefing) {
          doc.setTextColor(139, 92, 246);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(13);
          doc.text('AI EXECUTIVE BRIEFING', 20, yPos);
          yPos += 8;

          doc.setTextColor(200, 200, 200);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(10);
          const splitBriefing = doc.splitTextToSize(executiveBriefing, 170);
          doc.text(splitBriefing, 20, yPos);
          yPos += splitBriefing.length * 5 + 10;
        }

        // Top Themes
        doc.setTextColor(0, 240, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(13);
        doc.text('TOP THEMES', 20, yPos);
        yPos += 8;

        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        s.topThemes.slice(0, 7).forEach((t, i) => {
          if (yPos > 270) return;
          doc.text(`${i + 1}. ${t.name} (${t.count} mentions)`, 25, yPos);
          yPos += 7;
        });

        yPos += 8;

        // Sentiment Summary
        if (yPos < 260) {
          doc.setTextColor(0, 240, 255);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(13);
          doc.text('SENTIMENT SUMMARY', 20, yPos);
          yPos += 8;

          doc.setTextColor(200, 200, 200);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(10);
          const pctPos = s.total ? Math.round((s.positive / s.total) * 100) : 0;
          const pctNeg = s.total ? Math.round((s.negative / s.total) * 100) : 0;
          doc.text(`Positive: ${pctPos}% | Neutral: ${100 - pctPos - pctNeg}% | Negative: ${pctNeg}%`, 25, yPos);
          yPos += 7;
          doc.text(`Overall sentiment score: ${s.avgScore}/100 (${s.avgScore >= 70 ? 'Healthy' : s.avgScore >= 40 ? 'Needs attention' : 'Critical'})`, 25, yPos);
        }

        // Footer
        doc.setTextColor(100, 116, 139);
        doc.setFontSize(8);
        doc.text('Report generated by ReviewIQ \u2014 AI-Powered Review Intelligence', 20, 290);

        doc.save(`ReviewIQ_Report_${TIME_RANGES[selectedRange].label.replace(/\s/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`);
        toast.success('Report generated successfully!');
      } catch (e) {
        toast.error('Failed to generate PDF.');
        console.error(e);
      } finally {
        setIsGenerating(false);
      }
  };

  const exportCSV = () => {
    if (!filteredReviews.length) {
      toast.error('No data to export.');
      return;
    }

    const headers = ['Date', 'Platform', 'Rating', 'Review Text', 'Sentiment', 'Score', 'Themes', 'Emotions'];
    const rows = filteredReviews.map(r => {
      const a = analyses.find(x => x.reviewId === r.id);
      return [
        r.reviewDate || '',
        r.platformLabel || '',
        r.starRating || '',
        `"${(r.rawText || '').replace(/"/g, '""')}"`,
        a?.sentimentLabel || '',
        a?.sentimentScore || '',
        `"${(a?.themes || []).join(', ')}"`,
        `"${(a?.emotions || []).join(', ')}"`,
      ].join(',');
    });

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ReviewIQ_Export_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('CSV exported successfully!');
  };

  return (
    <div className="page-content" style={{ maxWidth: '800px' }}>
      <div className="page-header">
        <h1>Reports & Export</h1>
        <p>Generate PDF briefings or export your data</p>
      </div>

      {/* Time Range Selector */}
      <div className="card" style={{ padding: '20px', marginBottom: '20px' }}>
        <label className="form-label" style={{ marginBottom: '10px', display: 'block' }}>Time Range</label>
        <div className="pill-group">
          {TIME_RANGES.map((r, i) => (
            <button key={r.label} className={`pill ${selectedRange === i ? 'active' : ''}`}
              onClick={() => setSelectedRange(i)}>{r.label}</button>
          ))}
        </div>
        <div style={{ marginTop: '12px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          {filteredReviews.length} reviews, {filteredAnalyses.length} analyses in selected range
        </div>
      </div>

      {/* Stats Preview */}
      {stats && (
        <div className="stats-grid" style={{ marginBottom: '20px' }}>
          <div className="card" style={{ padding: '16px', textAlign: 'center' }}>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text-primary)' }}>{stats.total}</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Reviews</div>
          </div>
          <div className="card" style={{ padding: '16px', textAlign: 'center' }}>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--accent-cyan)' }}>{stats.avgScore}</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Avg Score</div>
          </div>
          <div className="card" style={{ padding: '16px', textAlign: 'center' }}>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--success)' }}>{stats.positive}</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Positive</div>
          </div>
          <div className="card" style={{ padding: '16px', textAlign: 'center' }}>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--danger)' }}>{stats.negative}</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Negative</div>
          </div>
        </div>
      )}

      {/* Tab Switcher */}
      <div className="pill-group" style={{ marginBottom: '20px' }}>
        <button className={`pill ${activeTab === 'pdf' ? 'active' : ''}`} onClick={() => setActiveTab('pdf')}>PDF Report</button>
        <button className={`pill ${activeTab === 'excel' ? 'active' : ''}`} onClick={() => setActiveTab('excel')}>Excel Export</button>
        <button className={`pill ${activeTab === 'csv' ? 'active' : ''}`} onClick={() => setActiveTab('csv')}>CSV Export</button>
      </div>

      {/* Export Cards */}
      <div className="card" style={{ padding: '40px', textAlign: 'center' }}>
        {activeTab === 'pdf' && (
          <>
            <div style={{
              width: '80px', height: '80px', borderRadius: '50%',
              background: 'linear-gradient(135deg, var(--accent-cyan), var(--accent-indigo))',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              margin: '0 auto 24px', boxShadow: '0 0 40px rgba(99,102,241,0.3)',
            }}>
              <span style={{ fontSize: '2rem' }}>📄</span>
            </div>
            <h2 style={{ fontSize: '1.4rem', marginBottom: '8px' }}>Generate PDF Briefing</h2>
            <p style={{ color: 'var(--text-muted)', marginBottom: '24px', fontSize: '0.9rem', maxWidth: '400px', margin: '0 auto 24px' }}>
              Professional report with stats, AI executive briefing, and top themes for {TIME_RANGES[selectedRange].label.toLowerCase()}.
            </p>
            <button
              className="btn btn-ai"
              onClick={generatePDF}
              disabled={isGenerating || !filteredReviews.length}
              style={{ width: '100%', maxWidth: '320px', padding: '16px', fontSize: '1.05rem' }}
            >
              {isGenerating ? (
                <><span className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px' }} /> Generating...</>
              ) : (
                'Generate Briefing PDF'
              )}
            </button>
          </>
        )}

        {activeTab === 'excel' && (
          <>
            <div style={{
              width: '80px', height: '80px', borderRadius: '50%',
              background: 'linear-gradient(135deg, #10B981, #059669)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              margin: '0 auto 24px', boxShadow: '0 0 40px rgba(16,185,129,0.3)',
            }}>
              <span style={{ fontSize: '2rem' }}>📊</span>
            </div>
            <h2 style={{ fontSize: '1.4rem', marginBottom: '8px' }}>Export as Excel</h2>
            <p style={{ color: 'var(--text-muted)', marginBottom: '24px', fontSize: '0.9rem', maxWidth: '400px', margin: '0 auto 24px' }}>
              Multi-sheet workbook with Reviews, Statistics, Themes, and Responses tabs.
            </p>
            <button
              className="btn btn-primary"
              onClick={async () => {
                if (!filteredReviews.length) { toast.error('No data to export.'); return; }
                setExportingExcel(true);
                try {
                  const { downloadExcel } = await import('../services/exportService');
                  await downloadExcel({
                    reviews: filteredReviews,
                    analyses: filteredAnalyses,
                    stats,
                    responses,
                  }, `ReviewIQ_Data_${new Date().toISOString().split('T')[0]}.xlsx`);
                  toast.success('Excel exported successfully!');
                } catch (e) {
                  toast.error('Failed to export Excel.');
                  console.error(e);
                } finally {
                  setExportingExcel(false);
                }
              }}
              disabled={exportingExcel || !filteredReviews.length}
              style={{ width: '100%', maxWidth: '320px', padding: '16px', fontSize: '1.05rem' }}
            >
              {exportingExcel ? (
                <><span className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px' }} /> Exporting...</>
              ) : (
                `Export ${filteredReviews.length} Reviews as Excel`
              )}
            </button>
          </>
        )}

        {activeTab === 'csv' && (
          <>
            <div style={{
              width: '80px', height: '80px', borderRadius: '50%',
              background: 'linear-gradient(135deg, var(--success), #059669)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              margin: '0 auto 24px', boxShadow: '0 0 40px rgba(16,185,129,0.3)',
            }}>
              <span style={{ fontSize: '2rem' }}>📋</span>
            </div>
            <h2 style={{ fontSize: '1.4rem', marginBottom: '8px' }}>Export as CSV</h2>
            <p style={{ color: 'var(--text-muted)', marginBottom: '24px', fontSize: '0.9rem', maxWidth: '400px', margin: '0 auto 24px' }}>
              Simple comma-separated format for any spreadsheet app or data tool.
            </p>
            <button
              className="btn btn-secondary"
              onClick={exportCSV}
              disabled={!filteredReviews.length}
              style={{ width: '100%', maxWidth: '320px', padding: '16px', fontSize: '1.05rem' }}
            >
              Export {filteredReviews.length} Reviews as CSV
            </button>
          </>
        )}
      </div>
    </div>
  );
}
