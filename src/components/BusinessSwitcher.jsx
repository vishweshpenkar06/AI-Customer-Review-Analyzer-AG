import { useState, useEffect } from 'react';
import { businessesAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

export default function BusinessSwitcher() {
  const { user, updateUser } = useAuth();
  const [businesses, setBusinesses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');

  useEffect(() => {
    loadBusinesses();
  }, []);

  const loadBusinesses = async () => {
    try {
      const { businesses: list } = await businessesAPI.list();
      setBusinesses(list);
    } catch (err) {
      toast.error('Failed to load businesses');
    } finally {
      setLoading(false);
    }
  };

  const switchBusiness = (business) => {
    updateUser({ business_id: business.id, businessName: business.name });
    toast.success(`Switched to ${business.name}`);
  };

  const createBusiness = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return;

    try {
      const { business } = await businessesAPI.create({ name: newName });
      setBusinesses(prev => [business, ...prev]);
      setNewName('');
      setShowCreate(false);
      toast.success('Business created');
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (loading) return <div className="spinner" />;

  return (
    <div className="card" style={{ padding: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
        <h3 style={{ margin: 0, fontSize: '0.95rem' }}>Your Businesses</h3>
        <button className="btn btn-secondary btn-sm" onClick={() => setShowCreate(!showCreate)}>
          {showCreate ? 'Cancel' : '+ New'}
        </button>
      </div>

      {showCreate && (
        <form onSubmit={createBusiness} style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
          <input
            type="text"
            className="form-input"
            placeholder="Business name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            style={{ flex: 1 }}
          />
          <button type="submit" className="btn btn-primary btn-sm">Create</button>
        </form>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {businesses.map((biz) => (
          <div
            key={biz.id}
            onClick={() => switchBusiness(biz)}
            style={{
              padding: '12px',
              borderRadius: '8px',
              border: user?.business_id === biz.id ? '2px solid var(--teal)' : '1px solid var(--border)',
              cursor: 'pointer',
              background: user?.business_id === biz.id ? 'var(--teal-light)' : 'transparent',
              transition: 'all 0.15s ease',
            }}
          >
            <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{biz.name}</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-tertiary)', marginTop: '4px' }}>
              {biz.industry} · {biz.role}
            </div>
          </div>
        ))}
      </div>

      {businesses.length === 0 && !showCreate && (
        <p style={{ color: 'var(--text-tertiary)', fontSize: '0.85rem', textAlign: 'center' }}>
          No businesses yet. Create one to get started.
        </p>
      )}
    </div>
  );
}
