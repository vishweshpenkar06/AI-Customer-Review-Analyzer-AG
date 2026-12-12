import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useReviews } from '../context/ReviewContext';
import { useTheme } from '../hooks/useTheme';
import { getActiveProvider } from '../services/geminiService';
import { FREE_MODELS } from '../services/huggingface';
import { Modal } from '../components/UI/Modal';
import { syncAPI, businessesAPI, briefingsAPI, alertsAPI, feedbackAPI, authAPI, causesAPI } from '../services/api';
import toast from 'react-hot-toast';

const INDUSTRIES = ['Restaurant & Café', 'Hotel & Hospitality', 'Retail', 'E-commerce', 'Health & Beauty', 'Fitness & Gym', 'Healthcare & Clinic', 'Services', 'Other'];
const TABS = ['Profile', 'AI Provider', 'Review Sync', 'Briefings', 'Alerts', 'Subscription', 'Data Backup', 'Danger Zone'];
const FREE_LIMIT = 50;

export default function Settings() {
  const { user, updateUser } = useAuth();
  const { reviews, responses, analyses, chatHistory, deleteAllData, addReviews, addAnalysis } = useReviews();
  const { theme, setTheme } = useTheme();
  const [tab, setTab] = useState('Profile');
  const [profile, setProfile] = useState({
    businessName: user?.businessName || '',
    industry: user?.industry || 'Other',
    location: user?.location || '',
  });
  const [deleteModal, setDeleteModal] = useState(false);
  const [myBusinesses, setMyBusinesses] = useState([]);
  const [accountModal, setAccountModal] = useState(false);
  const [accountPassword, setAccountPassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [feedbackType, setFeedbackType] = useState('general');
  const [sendingFeedback, setSendingFeedback] = useState(false);
  const [sampleBusy, setSampleBusy] = useState(false);
  const [aiUsage, setAiUsage] = useState(null);

  // Sync state
  const [syncConfig, setSyncConfig] = useState(null);
  const [syncPlatform, setSyncPlatform] = useState('google');
  const [syncApiKey, setSyncApiKey] = useState('');
  const [syncExternalId, setSyncExternalId] = useState('');
  const [syncInterval, setSyncInterval] = useState(360);
  const [syncing, setSyncing] = useState(false);
  const [syncLoading, setSyncLoading] = useState(true);

  // Briefing state
  const [briefingEnabled, setBriefingEnabled] = useState(false);
  const [briefingFreq, setBriefingFreq] = useState('daily');
  const [briefingTime, setBriefingTime] = useState('09:00');
  const [briefingEmail, setBriefingEmail] = useState('');
  const [briefingLoading, setBriefingLoading] = useState(true);

  // Alert state
  const [alertEnabled, setAlertEnabled] = useState(false);
  const [alertThreshold, setAlertThreshold] = useState(30);
  const [alertWebhook, setAlertWebhook] = useState('');
  const [alertEmail, setAlertEmail] = useState('');
  const [alertLoading, setAlertLoading] = useState(true);

  useEffect(() => {
    if (tab === 'Review Sync') {
      setSyncLoading(true);
      syncAPI.getConfig().then(({ configs }) => {
        const cfg = configs?.[0];
        if (cfg) {
          setSyncConfig(cfg);
          setSyncPlatform(cfg.platform);
          setSyncExternalId(cfg.external_id);
          setSyncInterval(cfg.sync_interval_minutes);
        }
      }).catch(() => {}).finally(() => setSyncLoading(false));
    }
    if (tab === 'Briefings') {
      setBriefingLoading(true);
      briefingsAPI.getConfig().then(({ config }) => {
        if (config) {
          setBriefingEnabled(!!config.enabled);
          setBriefingFreq(config.frequency);
          setBriefingTime(config.time_of_day);
          setBriefingEmail(config.email_to || '');
        }
      }).catch(() => {}).finally(() => setBriefingLoading(false));
    }
    if (tab === 'Alerts') {
      setAlertLoading(true);
      alertsAPI.getConfig().then(({ config }) => {
        if (config) {
          setAlertEnabled(!!config.enabled);
          setAlertThreshold(config.threshold_score);
          setAlertWebhook('');
          setAlertEmail(config.email_to || '');
        }
      }).catch(() => {}).finally(() => setAlertLoading(false));
    }
  }, [tab]);

  useEffect(() => {
    businessesAPI.list()
      .then(({ businesses }) => setMyBusinesses(businesses || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (tab !== 'Subscription') return;
    (async () => {
      try {
        const bizId = await getBusinessId();
        if (bizId) setAiUsage(await causesAPI.usage(bizId));
      } catch { /* meter is best-effort */ }
    })();
  }, [tab]);

  const saveProfile = async () => {
    setSaving(true);
    try {
      if (await updateUser(profile)) toast.success('Profile saved!');
      else toast.error('Failed to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAll = async () => {
    try {
      await deleteAllData();
      setDeleteModal(false);
      toast.success('All data deleted.');
    } catch (err) {
      toast.error(err.message || 'Failed to delete data.');
    }
  };

  const switchActiveBusiness = (id) => {
    localStorage.setItem('reviewiq_business_id', id);
    toast.success('Business switched. Reloading…');
    setTimeout(() => window.location.reload(), 500);
  };

  const handleExportAccount = async () => {
    try {
      const data = await authAPI.exportData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ReviewIQ_MyData_${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Your data export is downloading.');
    } catch (err) {
      toast.error(err.message || 'Failed to export your data');
    }
  };

  const handleDeleteAccount = async () => {
    setDeletingAccount(true);
    try {
      await authAPI.deleteAccount(accountPassword);
      localStorage.removeItem('reviewiq_token');
      localStorage.removeItem('reviewiq_business_id');
      window.location.href = '/login';
    } catch (err) {
      toast.error(err.message || 'Failed to delete account');
      setDeletingAccount(false);
    }
  };

  const getBusinessId = async () => {
    const { businesses } = await businessesAPI.list();
    return businesses?.[0]?.id;
  };

  const handleLoadSample = async () => {
    setSampleBusy(true);
    try {
      const bizId = await getBusinessId();
      if (!bizId) { toast.error('No business found. Create one first.'); return; }
      const result = await businessesAPI.loadSample(bizId);
      toast.success(result.added ? `${result.added} sample reviews loaded.` : 'Sample reviews already loaded.');
      setTimeout(() => window.location.reload(), 700);
    } catch (err) {
      toast.error(err.message || 'Failed to load sample reviews');
    } finally {
      setSampleBusy(false);
    }
  };

  const handleRemoveSample = async () => {
    setSampleBusy(true);
    try {
      const bizId = await getBusinessId();
      if (!bizId) { toast.error('No business found.'); return; }
      const result = await businessesAPI.removeSample(bizId);
      toast.success(`${result.deleted} sample reviews removed.`);
      setTimeout(() => window.location.reload(), 700);
    } catch (err) {
      toast.error(err.message || 'Failed to remove sample reviews');
    } finally {
      setSampleBusy(false);
    }
  };

  const sendFeedback = async () => {
    if (!feedbackMessage.trim()) { toast.error('Write a short message first.'); return; }
    setSendingFeedback(true);
    try {
      await feedbackAPI.send({ type: feedbackType, message: feedbackMessage.trim() });
      setFeedbackMessage('');
      toast.success('Thanks — feedback sent.');
    } catch (err) {
      toast.error(err.message || 'Failed to send feedback');
    } finally {
      setSendingFeedback(false);
    }
  };

  const handleSaveSync = async () => {
    if (!syncApiKey || !syncExternalId) { toast.error('Fill in all fields.'); return; }
    try {
      const { businesses } = await businessesAPI.list();
      const bizId = businesses?.[0]?.id;
      if (!bizId) { toast.error('No business found. Create one first.'); return; }
      await syncAPI.saveConfig({
        businessId: bizId,
        platform: syncPlatform,
        apiKey: syncApiKey,
        externalId: syncExternalId,
        syncIntervalMinutes: syncInterval,
      });
      toast.success('Sync configured! Reviews will be pulled automatically.');
      setSyncConfig({ platform: syncPlatform, external_id: syncExternalId, sync_interval_minutes: syncInterval, enabled: 1 });
    } catch (err) {
      toast.error(err.message || 'Failed to save sync config');
    }
  };

  const handleToggleSync = async () => {
    try {
      const { businesses } = await businessesAPI.list();
      const bizId = businesses?.[0]?.id;
      await syncAPI.toggle(bizId);
      setSyncConfig(prev => prev ? { ...prev, enabled: prev.enabled ? 0 : 1 } : prev);
      toast.success(syncConfig?.enabled ? 'Sync paused' : 'Sync resumed');
    } catch { toast.error('Failed to toggle sync'); }
  };

  const handleDeleteSync = async () => {
    try {
      const { businesses } = await businessesAPI.list();
      const bizId = businesses?.[0]?.id;
      await syncAPI.deleteConfig(bizId);
      setSyncConfig(null);
      setSyncApiKey('');
      setSyncExternalId('');
      toast.success('Sync config deleted');
    } catch { toast.error('Failed to delete sync config'); }
  };

  const handleManualSync = async () => {
    setSyncing(true);
    try {
      const { businesses } = await businessesAPI.list();
      const bizId = businesses?.[0]?.id;
      if (!bizId) { toast.error('No business found'); return; }
      const result = await syncAPI.trigger(bizId);
      toast.success(`Synced! ${result.added} new reviews added (${result.total} total).`);
    } catch (err) {
      toast.error(err.message || 'Sync failed');
    } finally {
      setSyncing(false);
    }
  };

  const usagePercent = Math.min(100, Math.round((reviews.length / FREE_LIMIT) * 100));
  const isPro = user?.subscriptionTier === 'pro';

  return (
    <div className="page-content" style={{ maxWidth: '760px' }}>
      <div className="page-header">
        <h1>Settings</h1>
        <p>Manage your business profile, AI provider, and notifications.</p>
      </div>

      {/* Tabs */}
      <div className="pill-group" style={{ marginBottom: '28px' }}>
        {TABS.map(t => (
          <button key={t} className={`pill ${tab === t ? 'active' : ''}`}
            onClick={() => setTab(t)}
            style={{ color: t === 'Danger Zone' && tab !== t ? 'var(--danger)' : '' }}>
            {t}
          </button>
        ))}
      </div>

      {/* Profile */}
      {tab === 'Profile' && (
        <div className="card" style={{ padding: '28px' }}>
          <h3 style={{ marginBottom: '20px' }}>Business Profile</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div className="form-group">
              <label className="form-label">Business name</label>
              <input id="profile-business-name" type="text" className="form-input"
                value={profile.businessName}
                onChange={e => setProfile({ ...profile, businessName: e.target.value })}/>
            </div>
            {myBusinesses.length > 1 && (
              <div className="form-group">
                <label className="form-label">Active business</label>
                <select className="form-select" value={localStorage.getItem('reviewiq_business_id') || myBusinesses[0]?.id || ''}
                  onChange={e => switchActiveBusiness(e.target.value)}>
                  {myBusinesses.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>
            )}
            <div className="form-group">
              <label className="form-label">Industry</label>
              <select className="form-select" value={profile.industry}
                onChange={e => setProfile({ ...profile, industry: e.target.value })}>
                {INDUSTRIES.map(i => <option key={i}>{i}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">City / Location</label>
              <input id="profile-location" type="text" className="form-input" placeholder="New York, London…"
                value={profile.location}
                onChange={e => setProfile({ ...profile, location: e.target.value })}/>
            </div>
            <div className="form-group">
              <label className="form-label">Email</label>
              <input type="email" className="form-input" value={user?.email || ''} disabled
                style={{ opacity: 0.6 }}/>
            </div>
            <div className="form-group">
              <label className="form-label">Theme</label>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button className={`pill ${theme === 'light' ? 'active' : ''}`} onClick={() => setTheme('light')}>☀️ Light</button>
                <button className={`pill ${theme === 'dark' ? 'active' : ''}`} onClick={() => setTheme('dark')}>🌙 Dark</button>
              </div>
            </div>
            <button className="btn btn-primary" onClick={saveProfile} disabled={saving}>
              {saving ? 'Saving…' : 'Save Profile'}
            </button>

            <div style={{ borderTop: '1px solid var(--border)', paddingTop: '18px', marginTop: '6px' }}>
              <h4 style={{ fontSize: '0.95rem', marginBottom: '4px' }}>Help us improve</h4>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '10px' }}>
                What confused you, what is missing, or what broke? We read every note.
              </p>
              <select className="form-select" value={feedbackType}
                onChange={e => setFeedbackType(e.target.value)}
                style={{ marginBottom: '10px' }}>
                <option value="general">General feedback</option>
                <option value="idea">Idea for a feature</option>
                <option value="confusing">Something confused me</option>
                <option value="bug">Something is broken</option>
              </select>
              <textarea className="form-textarea" value={feedbackMessage}
                onChange={e => setFeedbackMessage(e.target.value)}
                maxLength={2000}
                placeholder="Tell us in your own words…"
                style={{ minHeight: '90px', marginBottom: '10px' }}/>
              <button className="btn btn-secondary" onClick={sendFeedback} disabled={sendingFeedback}>
                {sendingFeedback ? 'Sending…' : 'Send feedback'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* API Key */}
      {tab === 'AI Provider' && (
        <div className="card" style={{ padding: '28px' }}>
          <h3 style={{ marginBottom: '8px' }}>AI Provider</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: '20px' }}>
            ReviewIQ supports multiple AI providers. All API keys are stored server-side and never exposed to the browser.
          </p>

          <div className="alert alert-info" style={{ marginBottom: '20px' }}>
            Active provider: <strong>{getActiveProvider().name}</strong> ({getActiveProvider().model})
          </div>

          <div style={{ padding: '20px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)', background: 'var(--bg-elevated)', marginBottom: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
              <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#FFD21E', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '0.8rem' }}>HF</div>
              <div>
                <h4 style={{ fontSize: '0.95rem', margin: 0 }}>HuggingFace (Free Tier)</h4>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>DeepSeek R1, Llama 3.1, Mistral, and more</p>
              </div>
            </div>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: 0 }}>
              HuggingFace API key is configured server-side by the administrator via the <code>HUGGINGFACE_API_KEY</code> environment variable.
            </p>
          </div>

          <div style={{ padding: '20px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)', background: 'var(--bg-elevated)', marginBottom: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
              <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'var(--gradient-accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '0.8rem', color: 'white' }}>G</div>
              <div>
                <h4 style={{ fontSize: '0.95rem', margin: 0 }}>Google Gemini (Server Proxy)</h4>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>Primary AI — Gemini 1.5 Flash</p>
              </div>
            </div>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: 0 }}>
              Gemini API key is configured server-side via the <code>GEMINI_API_KEY</code> environment variable.
            </p>
          </div>

          <div style={{ marginBottom: '20px' }}>
            <h4 style={{ fontSize: '0.95rem', marginBottom: '12px' }}>Available Free Models</h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '12px' }}>
              {Object.entries(FREE_MODELS).map(([key, model]) => (
                <div key={key} style={{ padding: '14px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)', background: 'var(--bg-secondary)' }}>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem', marginBottom: '4px' }}>{model.name}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '6px' }}>{model.description}</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                    {model.strengths.map(s => (
                      <span key={s} style={{ fontSize: '0.65rem', padding: '2px 6px', borderRadius: '4px', background: 'rgba(99,102,241,0.1)', color: 'var(--accent)' }}>{s}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Briefings */}
      {tab === 'Briefings' && (
        <div className="card" style={{ padding: '28px' }}>
          <h3 style={{ marginBottom: '8px' }}>Scheduled Briefings</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: '20px' }}>
            Get automated executive summaries delivered to your email on a schedule.
          </p>
          {briefingLoading ? (
            <p style={{ color: 'var(--text-muted)' }}>Loading…</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                <input type="checkbox" checked={briefingEnabled}
                  onChange={e => setBriefingEnabled(e.target.checked)}
                  style={{ width: 16, height: 16 }}/>
                <span>Enable scheduled briefings</span>
              </label>
              {briefingEnabled && (
                <>
                  <div className="form-group" style={{ maxWidth: 320 }}>
                    <label className="form-label">Frequency</label>
                    <select className="form-select" value={briefingFreq}
                      onChange={e => setBriefingFreq(e.target.value)}>
                      <option value="daily">Daily</option>
                      <option value="weekly">Weekly</option>
                    </select>
                  </div>
                  <div className="form-group" style={{ maxWidth: 320 }}>
                    <label className="form-label">Time of day</label>
                    <input type="time" className="form-input" value={briefingTime}
                      onChange={e => setBriefingTime(e.target.value)}/>
                  </div>
                  <div className="form-group" style={{ maxWidth: 400 }}>
                    <label className="form-label">Email recipient (optional, defaults to account email)</label>
                    <input type="email" className="form-input" placeholder="you@company.com"
                      value={briefingEmail} onChange={e => setBriefingEmail(e.target.value)}/>
                  </div>
                </>
              )}
              <div style={{ display: 'flex', gap: '8px' }}>
                <button className="btn btn-primary" onClick={async () => {
                  try {
                    const { businesses } = await businessesAPI.list();
                    const bizId = businesses?.[0]?.id;
                    if (!bizId) { toast.error('No business found.'); return; }
                    await briefingsAPI.saveConfig({
                      businessId: bizId,
                      enabled: briefingEnabled,
                      frequency: briefingFreq,
                      timeOfDay: briefingTime,
                      emailTo: briefingEmail || undefined,
                    });
                    toast.success('Briefing config saved.');
                  } catch (err) { toast.error(err.message || 'Failed to save'); }
                }}>Save Briefing Config</button>
                <button className="btn btn-secondary" onClick={async () => {
                  try {
                    const { businesses } = await businessesAPI.list();
                    const bizId = businesses?.[0]?.id;
                    if (!bizId) { toast.error('No business found.'); return; }
                    await briefingsAPI.trigger(bizId);
                    toast.success('Briefing triggered.');
                  } catch (err) { toast.error(err.message || 'Trigger failed'); }
                }}>Send Now</button>
                <button className="btn btn-secondary" onClick={async () => {
                  try {
                    const bizId = await getBusinessId();
                    if (!bizId) { toast.error('No business found.'); return; }
                    const preview = await causesAPI.digestPreview(bizId);
                    const blob = new Blob([preview.html], { type: 'text/html' });
                    window.open(URL.createObjectURL(blob), '_blank');
                    toast.success('Digest preview opened in a new tab.');
                  } catch (err) { toast.error(err.message || 'Preview failed'); }
                }}>Preview digest</button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Alerts */}
      {tab === 'Alerts' && (
        <div className="card" style={{ padding: '28px' }}>
          <h3 style={{ marginBottom: '8px' }}>Sentiment Alerts</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: '20px' }}>
            Get notified when a strongly negative review arrives via webhook or email.
          </p>
          {alertLoading ? (
            <p style={{ color: 'var(--text-muted)' }}>Loading…</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                <input type="checkbox" checked={alertEnabled}
                  onChange={e => setAlertEnabled(e.target.checked)}
                  style={{ width: 16, height: 16 }}/>
                <span>Enable sentiment alerts</span>
              </label>
              {alertEnabled && (
                <>
                  <div className="form-group" style={{ maxWidth: 320 }}>
                    <label className="form-label">Alert when sentiment score ≤</label>
                    <input type="number" className="form-input" min="0" max="100"
                      value={alertThreshold}
                      onChange={e => setAlertThreshold(Number(e.target.value))}/>
                  </div>
                  <div className="form-group" style={{ maxWidth: 400 }}>
                    <label className="form-label">Slack webhook URL (optional)</label>
                    <input type="url" className="form-input" placeholder="https://hooks.slack.com/…"
                      value={alertWebhook} onChange={e => setAlertWebhook(e.target.value)}/>
                  </div>
                  <div className="form-group" style={{ maxWidth: 400 }}>
                    <label className="form-label">Email recipient (optional, defaults to account email)</label>
                    <input type="email" className="form-input" placeholder="you@company.com"
                      value={alertEmail} onChange={e => setAlertEmail(e.target.value)}/>
                  </div>
                </>
              )}
              <button className="btn btn-primary" onClick={async () => {
                try {
                  const { businesses } = await businessesAPI.list();
                  const bizId = businesses?.[0]?.id;
                  if (!bizId) { toast.error('No business found.'); return; }
                  await alertsAPI.saveConfig({
                    businessId: bizId,
                    enabled: alertEnabled,
                    thresholdScore: alertThreshold,
                    webhookUrl: alertWebhook || undefined,
                    emailTo: alertEmail || undefined,
                  });
                  toast.success('Alert config saved.');
                } catch (err) { toast.error(err.message || 'Failed to save'); }
              }}>Save Alert Config</button>
            </div>
          )}
        </div>
      )}

      {/* Review Sync */}
      {tab === 'Review Sync' && (
        <div className="card" style={{ padding: '28px' }}>
          <h3 style={{ marginBottom: '8px' }}>Auto-Sync Reviews</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: '20px' }}>
            Pull reviews automatically from Google Business Profile or Yelp. New reviews are synced every hour and auto-analyzed.
          </p>

          {syncLoading ? (
            <div style={{ textAlign: 'center', padding: '20px', color: 'var(--text-muted)' }}>Loading...</div>
          ) : syncConfig ? (
            <div>
              <div className="alert alert-success" style={{ marginBottom: '16px' }}>
                {syncConfig.enabled ? '✅ Sync active' : '⏸ Sync paused'} — {syncConfig.platform === 'google' ? 'Google Business Profile' : 'Yelp'}
                {syncConfig.last_sync_at && ` · Last synced: ${new Date(syncConfig.last_sync_at).toLocaleString()}`}
              </div>

              <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
                <button className="btn btn-primary" onClick={handleManualSync} disabled={syncing}>
                  {syncing ? <><span className="spinner" style={{width:'14px',height:'14px',borderWidth:'2px'}}/> Syncing…</> : '⟳ Sync Now'}
                </button>
                <button className="btn btn-secondary" onClick={handleToggleSync}>
                  {syncConfig.enabled ? '⏸ Pause' : '▶ Resume'}
                </button>
                <button className="btn btn-danger btn-sm" onClick={handleDeleteSync}>Remove</button>
              </div>

              <div style={{ padding: '16px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)', background: 'var(--bg-secondary)' }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '4px' }}>Business ID</div>
                <div style={{ fontSize: '0.9rem', fontFamily: 'monospace' }}>{syncConfig.external_id}</div>
              </div>
            </div>
          ) : (
            <div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '20px' }}>
                <button
                  className={`card ${syncPlatform === 'google' ? 'active' : ''}`}
                  style={{ padding: '20px', cursor: 'pointer', border: syncPlatform === 'google' ? '2px solid var(--accent)' : '1px solid var(--border)', background: syncPlatform === 'google' ? 'rgba(99,102,241,0.08)' : 'var(--bg-secondary)', textAlign: 'center' }}
                  onClick={() => setSyncPlatform('google')}
                >
                  <div style={{ fontSize: '1.5rem', marginBottom: '6px' }}>G</div>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>Google Business</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Google Places API</div>
                </button>
                <button
                  className={`card ${syncPlatform === 'yelp' ? 'active' : ''}`}
                  style={{ padding: '20px', cursor: 'pointer', border: syncPlatform === 'yelp' ? '2px solid var(--accent)' : '1px solid var(--border)', background: syncPlatform === 'yelp' ? 'rgba(99,102,241,0.08)' : 'var(--bg-secondary)', textAlign: 'center' }}
                  onClick={() => setSyncPlatform('yelp')}
                >
                  <div style={{ fontSize: '1.5rem', marginBottom: '6px' }}>Y</div>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>Yelp</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Yelp Fusion API</div>
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '20px' }}>
                <div className="form-group">
                  <label className="form-label">
                    {syncPlatform === 'google' ? 'Google Places API Key' : 'Yelp API Key'}
                  </label>
                  <input
                    type="password"
                    className="form-input"
                    placeholder={syncPlatform === 'google' ? 'AIza...' : 'Bearer token...'}
                    value={syncApiKey}
                    onChange={e => setSyncApiKey(e.target.value)}
                  />
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                    {syncPlatform === 'google' ? (
                      <>Get at <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--info)' }}>Google Cloud Console</a> — enable Places API</>
                    ) : (
                      <>Get at <a href="https://www.yelp.com/developers/v3/manage_app" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--info)' }}>Yelp Developers</a></>
                    )}
                  </p>
                </div>

                <div className="form-group">
                  <label className="form-label">
                    {syncPlatform === 'google' ? 'Place ID' : 'Business ID'}
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder={syncPlatform === 'google' ? 'ChIJN1t_tDeuEmsRUsoyG83frY4...' : 'sF4rSRkxYh8wHw...'}
                    value={syncExternalId}
                    onChange={e => setSyncExternalId(e.target.value)}
                  />
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                    {syncPlatform === 'google' ? (
                      <>Find at <a href="https://developers.google.com/maps/documentation/places/web-service/place-id-finder" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--info)' }}>Place ID Finder</a></>
                    ) : (
                      <>Find in your Yelp business page URL: yelp.com/biz/<strong>your-business-id</strong></>
                    )}
                  </p>
                </div>

                <div className="form-group">
                  <label className="form-label">Sync Interval</label>
                  <select className="form-select" value={syncInterval}
                    onChange={e => setSyncInterval(Number(e.target.value))}>
                    <option value={60}>Every hour</option>
                    <option value={360}>Every 6 hours</option>
                    <option value={720}>Every 12 hours</option>
                    <option value={1440}>Once a day</option>
                  </select>
                </div>
              </div>

              <button className="btn btn-primary" onClick={handleSaveSync} style={{ width: '100%' }}>
                Enable Auto-Sync
              </button>
            </div>
          )}

          <div className="alert alert-info" style={{ marginTop: '20px', fontSize: '0.85rem' }}>
            New reviews are automatically analyzed for sentiment. You can then draft responses via the Auto-Responder.
          </div>
        </div>
      )}

      {/* Subscription */}
      {tab === 'Subscription' && (
        <div className="card" style={{ padding: '28px' }}>
          <h3 style={{ marginBottom: '20px' }}>Subscription</h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
            <span style={{
              padding: '6px 16px', borderRadius: '99px', fontWeight: 700, fontSize: '0.9rem',
              background: isPro ? 'var(--gradient-accent)' : 'var(--bg-elevated)',
              color: isPro ? 'white' : 'var(--text-secondary)',
              border: isPro ? 'none' : '1px solid var(--border)',
            }}>{isPro ? '✨ Pro' : '🆓 Free'}</span>
            <span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
              {isPro ? '$19/month · Unlimited everything' : '$0/month · 50 reviews/month'}
            </span>
          </div>

          {!isPro && (
            <>
              <div style={{ marginBottom: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>Reviews used this month</span>
                  <span style={{ fontSize: '0.875rem', fontWeight: 600, color: usagePercent >= 80 ? 'var(--danger)' : 'var(--text-primary)' }}>
                    {reviews.length} / {FREE_LIMIT}
                  </span>
                </div>
                <div style={{ height: '8px', background: 'var(--bg-elevated)', borderRadius: '99px', overflow: 'hidden' }}>
                  <div style={{
                    height: '100%', borderRadius: '99px',
                    width: `${usagePercent}%`,
                    background: usagePercent >= 80 ? 'var(--danger)' : 'var(--gradient-accent)',
                    transition: 'width 0.5s ease',
                  }}/>
                </div>
              </div>

              {aiUsage && (
                <div style={{ marginBottom: '16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                    <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>AI analyses this month</span>
                    <span style={{ fontSize: '0.875rem', fontWeight: 600 }}>
                      {aiUsage.reviewsAnalyzed} / {aiUsage.limits.reviewsAnalyzed}
                    </span>
                  </div>
                  <div style={{ height: '8px', background: 'var(--bg-elevated)', borderRadius: '99px', overflow: 'hidden' }}>
                    <div style={{
                      height: '100%', borderRadius: '99px',
                      width: `${Math.min(100, Math.round((aiUsage.reviewsAnalyzed / aiUsage.limits.reviewsAnalyzed) * 100))}%`,
                      background: 'var(--gradient-accent)',
                    }}/>
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '6px' }}>
                    Reply drafts: {aiUsage.repliesDrafted} / {aiUsage.limits.repliesDrafted} this month
                  </div>
                </div>
              )}

              <div style={{ padding: '20px', background: 'rgba(99,102,241,0.08)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-accent)', marginBottom: '16px' }}>
                <h3 style={{ marginBottom: '8px', fontSize: '1.1rem' }}>✨ Upgrade to Pro — $19/month</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '16px' }}>
                  {['Unlimited reviews/month', 'Unlimited AI responses', 'Full trend analysis', 'PDF reports & email digests', 'Priority support'].map(f => (
                    <div key={f} style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', display: 'flex', gap: '6px' }}>
                      <span style={{ color: 'var(--success)' }}>✓</span> {f}
                    </div>
                  ))}
                </div>
                <button className="btn btn-primary" style={{ width: '100%' }}
                  onClick={() => toast('Pro is not sold yet. Send us feedback in Profile to register interest.', { icon: 'ℹ️' })}>
                  Register interest
                </button>
              </div>
            </>
          )}

          {isPro && (
            <div className="alert alert-success">
              ✅ You're on Pro! All features unlocked.
              <br/>              <small>AI responses used: {responses.length} · Reviews this month: {reviews.length}</small>
            </div>
          )}

          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '12px' }}>
            Usage stats: {reviews.length} reviews · {analyses.length} analyses · {responses.length} AI responses
          </div>
        </div>
      )}

      {/* Data Backup */}
      {tab === 'Data Backup' && (
        <div className="card" style={{ padding: '28px' }}>
          <h3 style={{ marginBottom: '8px' }}>Data Backup & Restore</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: '20px' }}>
            Export all your data as a JSON file, or restore from a previous backup.
          </p>

          <div style={{ padding: '20px', borderRadius: 'var(--radius-sm)', border: '1px dashed var(--border)', background: 'var(--bg-secondary)', marginBottom: '16px' }}>
            <h4 style={{ marginBottom: '6px', fontSize: '0.95rem' }}>Demo data</h4>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '12px' }}>
              Load a realistic set of example reviews with ready-made insights, or remove them. Real reviews are never touched.
            </p>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button className="btn btn-primary btn-sm" onClick={handleLoadSample} disabled={sampleBusy}>
                {sampleBusy ? 'Loading…' : 'Load sample reviews'}
              </button>
              <button className="btn btn-secondary btn-sm" onClick={handleRemoveSample} disabled={sampleBusy}>
                Remove sample reviews
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            {/* Export */}
            <div style={{ padding: '20px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)', background: 'var(--bg-elevated)' }}>
              <h4 style={{ marginBottom: '8px', fontSize: '0.95rem' }}>Export Data</h4>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '14px' }}>
                Download a backup of all reviews, analyses, responses, and chat history.
              </p>
              <button className="btn btn-primary" style={{ width: '100%' }} onClick={() => {
                const backup = {
                  version: 1,
                  exportedAt: new Date().toISOString(),
                  reviews,
                  analyses,
                  responses,
                  chatHistory,
                  draftQueue: [],
                  executiveBriefing: '',
                  user,
                };
                const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `ReviewIQ_Backup_${new Date().toISOString().split('T')[0]}.json`;
                a.click();
                URL.revokeObjectURL(url);
                toast.success('Backup exported successfully!');
              }}>
                Export Backup
              </button>
            </div>

            {/* Import */}
            <div style={{ padding: '20px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)', background: 'var(--bg-elevated)' }}>
              <h4 style={{ marginBottom: '8px', fontSize: '0.95rem' }}>Restore Data</h4>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '14px' }}>
                Import data from a ReviewIQ backup file. This will merge with existing data.
              </p>
              <input
                id="restore-file-input"
                type="file"
                accept=".json"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = async (ev) => {
                    try {
                      const backup = JSON.parse(ev.target.result);
                      if (!backup.version || !backup.reviews) {
                        toast.error('Invalid backup file format.');
                        return;
                      }
                      // ponytail: backend assigns new IDs on insert, so dedupe by
                      // content and remap old review IDs before restoring analyses
                      const keyOf = r => `${r.source || 'manual'}|${r.reviewDate || ''}|${r.rawText}`;
                      const existingByKey = new Map(reviews.map(r => [keyOf(r), r]));
                      const idMap = new Map();
                      const newReviews = [];
                      (backup.reviews || []).forEach(r => {
                        const existing = existingByKey.get(keyOf(r));
                        if (existing) idMap.set(r.id, existing.id);
                        else newReviews.push(r);
                      });

                      const added = newReviews.length ? await addReviews(newReviews) : [];
                      newReviews.forEach((r, i) => { if (added[i]) idMap.set(r.id, added[i].id); });

                      const analyzedIds = new Set(analyses.map(a => a.reviewId));
                      let restoredAnalyses = 0;
                      for (const a of backup.analyses || []) {
                        const reviewId = idMap.get(a.reviewId);
                        if (!reviewId || analyzedIds.has(reviewId)) continue;
                        try {
                          await addAnalysis({ ...a, reviewId });
                          analyzedIds.add(reviewId);
                          restoredAnalyses++;
                        } catch { /* skip an analysis whose review could not be restored */ }
                      }

                      toast.success(`Restored ${added.length} reviews, ${restoredAnalyses} analyses.`);
                    } catch {
                      toast.error('Failed to parse backup file.');
                    }
                  };
                  reader.readAsText(file);
                }}
              />
              <button className="btn btn-secondary" style={{ width: '100%' }} onClick={async () => {
                document.getElementById('restore-file-input').click();
              }}>
                Import Backup
              </button>
            </div>
          </div>

          <div className="alert alert-info" style={{ marginTop: '16px' }}>
            Backup includes: {reviews.length} reviews, {analyses.length} analyses, {responses.length} responses, {chatHistory.length} chat messages
          </div>
        </div>
      )}

      {/* Danger Zone */}
      {tab === 'Danger Zone' && (
        <div className="card" style={{ padding: '28px', border: '1px solid rgba(244,63,94,0.3)' }}>
          <h3 style={{ marginBottom: '8px', color: 'var(--danger)' }}>⚠️ Danger Zone</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: '20px' }}>
            These actions are permanent and cannot be undone.
          </p>
          <div style={{ padding: '20px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)', background: 'var(--bg-elevated)', marginBottom: '12px' }}>
            <h4 style={{ marginBottom: '6px', fontSize: '0.95rem' }}>Export my data</h4>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '14px' }}>
              Download a complete copy of your account and business data as JSON.
            </p>
            <button className="btn btn-secondary" onClick={handleExportAccount}>Export my data</button>
          </div>
          <div style={{ padding: '20px', borderRadius: 'var(--radius-sm)', border: '1px solid rgba(244,63,94,0.2)', background: 'var(--danger-bg)', marginBottom: '12px' }}>
            <h4 style={{ marginBottom: '6px', fontSize: '0.95rem' }}>Delete all data</h4>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '14px' }}>
              This will permanently delete all your reviews, analyses, responses, and reports. Your account will remain.
            </p>
            <button className="btn btn-danger" onClick={() => setDeleteModal(true)}>
              Delete All Data
            </button>
          </div>
          <div style={{ padding: '20px', borderRadius: 'var(--radius-sm)', border: '1px solid rgba(244,63,94,0.2)', background: 'var(--danger-bg)' }}>
            <h4 style={{ marginBottom: '6px', fontSize: '0.95rem' }}>Delete my account</h4>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '14px' }}>
              Permanently delete your account and every business you own. This cannot be undone.
            </p>
            <button className="btn btn-danger" onClick={() => setAccountModal(true)}>
              Delete My Account
            </button>
          </div>
        </div>
      )}

      <Modal open={accountModal} onClose={() => setAccountModal(false)} title="Delete your account" width={400}>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '14px' }}>
          Enter your password to permanently delete your account. Consider exporting your data first.
        </p>
        <input type="password" className="form-input" placeholder="Your password"
          value={accountPassword} onChange={e => setAccountPassword(e.target.value)} style={{ marginBottom: '18px' }}/>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button className="btn btn-danger" style={{ flex: 1 }} onClick={handleDeleteAccount} disabled={deletingAccount || !accountPassword}>
            {deletingAccount ? 'Deleting…' : 'Delete forever'}
          </button>
          <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setAccountModal(false)}>Cancel</button>
        </div>
      </Modal>

      <Modal open={deleteModal} onClose={() => setDeleteModal(false)} title="Confirm deletion" width={400}>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '20px' }}>
          Are you sure? This will permanently delete <strong>{reviews.length} reviews</strong>, {analyses.length} analyses, and {responses.length} AI responses. This cannot be undone.
        </p>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button className="btn btn-danger" style={{ flex: 1 }} onClick={handleDeleteAll}>Yes, delete everything</button>
          <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setDeleteModal(false)}>Cancel</button>
        </div>
      </Modal>
    </div>
  );
}
