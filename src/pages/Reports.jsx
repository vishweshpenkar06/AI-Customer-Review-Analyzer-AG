import { useState, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useReviews } from '../context/ReviewContext';
import { EmptyState } from '../components/UI/EmptyState';
import { useNavigate } from 'react-router-dom';
import { ProgressRing } from '../components/UI/ProgressRing';
import toast from 'react-hot-toast';
import jsPDF from 'jspdf';

export default function Reports() {
  const { user } = useAuth();
  const { reviews, analyses, reports: savedReports, addReport, getStats } = useReviews();
  const navigate = useNavigate();
  const [generating, setGenerating] = useState(false);
  const reportRef = useRef(null);

  const stats = getStats();

  if (!reviews.length) {
    return (
      <div className="page-content">
        <div className="page-header"><h1>Reports</h1></div>
        <EmptyState icon="📋" title="No data yet"
          description="Upload and analyze reviews to generate reports."
          action={() => navigate('/upload')} actionLabel="Upload reviews →"/>
      </div>
    );
  }

  const generatePDF = async () => {
    setGenerating(true);
    try {
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageW = doc.internal.pageSize.getWidth();
      let y = 20;

      // Header
      doc.setFillColor(99, 102, 241);
      doc.rect(0, 0, pageW, 14, 'F');
      doc.setFontSize(11); doc.setTextColor(255,255,255); doc.setFont('helvetica','bold');
      doc.text('ReviewIQ — Sentiment Analysis Report', 14, 9);
      doc.setFont('helvetica','normal'); doc.setFontSize(9);
      doc.text(new Date().toLocaleDateString('en', { year:'numeric', month:'long', day:'numeric' }), pageW - 14, 9, { align: 'right' });

      y = 24;
      // Business name
      doc.setTextColor(30,30,60); doc.setFontSize(18); doc.setFont('helvetica','bold');
      doc.text(user?.businessName || 'My Business', 14, y); y += 8;
      doc.setFontSize(10); doc.setTextColor(100,116,139); doc.setFont('helvetica','normal');
      doc.text(`Industry: ${user?.industry || 'General'} · Location: ${user?.location || 'N/A'}`, 14, y); y += 14;

      // Divider
      doc.setDrawColor(230,230,240); doc.line(14, y, pageW - 14, y); y += 10;

      // Summary stats
      doc.setTextColor(30,30,60); doc.setFontSize(14); doc.setFont('helvetica','bold');
      doc.text('Summary', 14, y); y += 8;
      doc.setFontSize(10); doc.setFont('helvetica','normal'); doc.setTextColor(60,60,80);
      const summaryLines = [
        `Total Reviews Analyzed: ${stats.total}`,
        `Overall Sentiment Score: ${stats.avgScore}/100`,
        `Positive: ${stats.positive} (${Math.round((stats.positive/stats.total)*100)}%)`,
        `Neutral: ${stats.neutral} (${Math.round((stats.neutral/stats.total)*100)}%)`,
        `Negative: ${stats.negative} (${Math.round((stats.negative/stats.total)*100)}%)`,
        stats.avgRating ? `Average Star Rating: ${stats.avgRating.toFixed(1)} / 5` : '',
      ].filter(Boolean);
      summaryLines.forEach(line => { doc.text(line, 14, y); y += 7; });
      y += 6;

      // Top Themes
      if (stats.topThemes?.length) {
        doc.line(14, y, pageW - 14, y); y += 10;
        doc.setFontSize(14); doc.setFont('helvetica','bold'); doc.setTextColor(30,30,60);
        doc.text('Top Themes', 14, y); y += 8;
        doc.setFontSize(10); doc.setFont('helvetica','normal'); doc.setTextColor(60,60,80);
        stats.topThemes.slice(0,6).forEach(({ name, count }, i) => {
          doc.text(`${i + 1}. ${name} — ${count} mention${count !== 1 ? 's' : ''}`, 14, y); y += 7;
        });
        y += 6;
      }

      // Sample Reviews
      const posReviews = reviews.filter(r => analyses.find(a => a.reviewId === r.id && a.sentimentLabel === 'positive')).slice(0,3);
      const negReviews = reviews.filter(r => analyses.find(a => a.reviewId === r.id && a.sentimentLabel === 'negative')).slice(0,3);

      if (posReviews.length) {
        doc.line(14, y, pageW - 14, y); y += 10;
        doc.setFontSize(14); doc.setFont('helvetica','bold'); doc.setTextColor(16,185,129);
        doc.text('Positive Highlights', 14, y); y += 8;
        doc.setFont('helvetica','normal'); doc.setFontSize(9); doc.setTextColor(60,60,80);
        posReviews.forEach(r => {
          if (y > 260) { doc.addPage(); y = 20; }
          const lines = doc.splitTextToSize(`"${r.rawText.substring(0, 200)}${r.rawText.length > 200 ? '…' : ''}"`, pageW - 28);
          doc.text(lines, 14, y); y += (lines.length * 6) + 4;
        });
        y += 4;
      }

      if (negReviews.length) {
        if (y > 220) { doc.addPage(); y = 20; }
        doc.line(14, y, pageW - 14, y); y += 10;
        doc.setFontSize(14); doc.setFont('helvetica','bold'); doc.setTextColor(244, 63, 94);
        doc.text('Areas for Improvement', 14, y); y += 8;
        doc.setFont('helvetica','normal'); doc.setFontSize(9); doc.setTextColor(60,60,80);
        negReviews.forEach(r => {
          if (y > 260) { doc.addPage(); y = 20; }
          const lines = doc.splitTextToSize(`"${r.rawText.substring(0, 200)}${r.rawText.length > 200 ? '…' : ''}"`, pageW - 28);
          doc.text(lines, 14, y); y += (lines.length * 6) + 4;
        });
      }

      // Footer
      const totalPages = doc.internal.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFontSize(8); doc.setTextColor(150);
        doc.text(`Generated by ReviewIQ · Page ${i} of ${totalPages}`, pageW / 2, 290, { align: 'center' });
      }

      const title = `ReviewIQ Report — ${user?.businessName || 'Business'} — ${new Date().toLocaleDateString()}`;
      doc.save(`${title}.pdf`);
      addReport({ title });
      toast.success('PDF report downloaded!');
    } catch (e) {
      console.error(e);
      toast.error('Report generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="page-content">
      <div className="page-header">
        <h1>Reports</h1>
        <p>Generate and download AI sentiment reports for your business.</p>
      </div>

      {/* Report Preview */}
      <div className="card" style={{ padding: '28px', marginBottom: '20px' }} ref={reportRef}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px', flexWrap: 'wrap', gap: '16px' }}>
          <div>
            <h2 style={{ marginBottom: '4px' }}>{user?.businessName || 'My Business'}</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
              {user?.industry} · {new Date().toLocaleDateString('en', { year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
          </div>
          <div style={{ textAlign: 'center' }}>
            {stats && <ProgressRing score={stats.avgScore} size={100}/>}
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>Overall Score</div>
          </div>
        </div>
        {stats && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '14px', marginBottom: '24px' }}>
            {[
              { label: 'Total Reviews', value: stats.total, icon: '📝' },
              { label: 'Positive',  value: `${Math.round((stats.positive/stats.total)*100)}%`, icon: '✅', color: 'var(--success)' },
              { label: 'Negative',  value: `${Math.round((stats.negative/stats.total)*100)}%`, icon: '⚠️', color: 'var(--danger)'  },
              { label: 'Avg Rating', value: stats.avgRating ? `${stats.avgRating.toFixed(1)} ★` : 'N/A', icon: '⭐' },
            ].map((s, i) => (
              <div key={i} style={{ padding: '14px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-sm)' }}>
                <div style={{ fontSize: '1.2rem', marginBottom: '6px' }}>{s.icon}</div>
                <div style={{ fontSize: '1.4rem', fontWeight: 800, color: s.color || 'var(--text-primary)' }}>{s.value}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{s.label}</div>
              </div>
            ))}
          </div>
        )}
        {stats?.topThemes?.length > 0 && (
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '10px', fontWeight: 600, textTransform: 'uppercase' }}>TOP THEMES</div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {stats.topThemes.slice(0,6).map(t => (
                <span key={t.name} style={{
                  padding: '4px 12px', borderRadius: '99px',
                  background: 'rgba(99,102,241,0.12)', border: '1px solid rgba(99,102,241,0.2)',
                  fontSize: '0.8rem', color: 'var(--accent-light)',
                }}>
                  {t.name} · {t.count}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Download Button */}
      <button className="btn btn-primary btn-lg" onClick={generatePDF} disabled={generating}
        style={{ marginBottom: '24px' }}>
        {generating ? (
          <><span className="spinner" style={{width:'18px', height:'18px', borderWidth:'2px'}}/> Generating PDF…</>
        ) : '⬇️ Download PDF Report'}
      </button>

      {/* Saved Reports */}
      {savedReports.length > 0 && (
        <div>
          <h3 style={{ marginBottom: '14px', fontSize: '0.95rem' }}>Previous Reports</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {savedReports.map(r => (
              <div key={r.id} className="card" style={{ padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{r.title}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                    {new Date(r.generatedAt).toLocaleString()}
                  </div>
                </div>
                <button className="btn btn-secondary btn-sm" onClick={generatePDF}>⬇️ Re-download</button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
