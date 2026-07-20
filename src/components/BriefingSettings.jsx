import { useState, useEffect } from 'react';
import briefingScheduler from '../services/briefingScheduler';
import toast from 'react-hot-toast';

const FREQUENCIES = [
  { value: 'none', label: 'Disabled' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
];

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function BriefingSettings() {
  const [schedule, setSchedule] = useState(briefingScheduler.getSchedule());
  const [nextRun, setNextRun] = useState(null);
  const [testLoading, setTestLoading] = useState(false);

  useEffect(() => {
    setNextRun(briefingScheduler.getNextRun());
  }, [schedule]);

  const handleSave = () => {
    briefingScheduler.updateSchedule(schedule);
    toast.success('Briefing schedule saved!');
    setNextRun(briefingScheduler.getNextRun());
  };

  const handleTestBriefing = async () => {
    setTestLoading(true);
    try {
      const briefing = briefingScheduler.generateBriefing(
        { total: 0, avgScore: 0, positive: 0, negative: 0, topThemes: [] },
        []
      );
      briefingScheduler.sendNotification(briefing);
      toast.success('Test briefing sent! Check notifications.');
    } catch (e) {
      toast.error('Failed to send test briefing.');
    } finally {
      setTestLoading(false);
    }
  };

  const handleEnableNotifications = async () => {
    const granted = await briefingScheduler.requestPermission();
    if (granted) {
      toast.success('Notifications enabled!');
    } else {
      toast.error('Notifications blocked. Enable in browser settings.');
    }
  };

  return (
    <div style={{ padding: '20px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)', background: 'var(--bg-elevated)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
        <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
            <line x1="16" y1="2" x2="16" y2="6"/>
            <line x1="8" y1="2" x2="8" y2="6"/>
            <line x1="3" y1="10" x2="21" y2="10"/>
          </svg>
        </div>
        <div>
          <h4 style={{ fontSize: '0.95rem', margin: 0 }}>Scheduled Briefings</h4>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>Get automated executive summaries</p>
        </div>
      </div>

      {/* Enable/Disable */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
        <span style={{ fontSize: '0.9rem' }}>Enable Briefings</span>
        <button
          onClick={() => setSchedule(s => ({ ...s, enabled: !s.enabled }))}
          style={{
            width: '44px', height: '24px', borderRadius: '12px',
            border: 'none', cursor: 'pointer', position: 'relative',
            background: schedule.enabled ? 'var(--accent)' : 'var(--bg-secondary)',
            transition: 'background 0.2s',
          }}
        >
          <div style={{
            width: '20px', height: '20px', borderRadius: '50%',
            background: 'white', position: 'absolute', top: '2px',
            left: schedule.enabled ? '22px' : '2px',
            transition: 'left 0.2s',
            boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
          }}/>
        </button>
      </div>

      {schedule.enabled && (
        <>
          {/* Frequency */}
          <div className="form-group" style={{ marginBottom: '12px' }}>
            <label className="form-label">Frequency</label>
            <div className="pill-group">
              {FREQUENCIES.map(f => (
                <button
                  key={f.value}
                  className={`pill ${schedule.frequency === f.value ? 'active' : ''}`}
                  onClick={() => setSchedule(s => ({ ...s, frequency: f.value }))}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Time */}
          <div className="form-group" style={{ marginBottom: '12px' }}>
            <label className="form-label">Time</label>
            <input
              type="time"
              className="form-input"
              value={schedule.time}
              onChange={e => setSchedule(s => ({ ...s, time: e.target.value }))}
            />
          </div>

          {/* Day (weekly only) */}
          {schedule.frequency === 'weekly' && (
            <div className="form-group" style={{ marginBottom: '12px' }}>
              <label className="form-label">Day of Week</label>
              <select
                className="form-select"
                value={schedule.day}
                onChange={e => setSchedule(s => ({ ...s, day: parseInt(e.target.value) }))}
              >
                {DAYS.map((d, i) => (
                  <option key={i} value={i}>{d}</option>
                ))}
              </select>
            </div>
          )}

          {/* Next Run */}
          {nextRun && (
            <div style={{ padding: '10px', background: 'rgba(99,102,241,0.05)', borderRadius: '8px', marginBottom: '12px', fontSize: '0.85rem' }}>
              <strong>Next briefing:</strong> {nextRun.toLocaleDateString()} at {nextRun.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </div>
          )}

          {/* Notifications */}
          <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
            <button className="btn btn-secondary btn-sm" onClick={handleEnableNotifications}>
              Enable Notifications
            </button>
            <button className="btn btn-secondary btn-sm" onClick={handleTestBriefing} disabled={testLoading}>
              {testLoading ? 'Sending...' : 'Test Briefing'}
            </button>
          </div>
        </>
      )}

      <button className="btn btn-primary" onClick={handleSave} style={{ width: '100%' }}>
        Save Schedule
      </button>
    </div>
  );
}
