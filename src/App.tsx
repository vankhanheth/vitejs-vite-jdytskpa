import { useState, useMemo, useEffect } from 'react';

const SUPA_URL = 'https://ezevhegnaapoknpcdclo.supabase.co';
const SUPA_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImV6ZXZoZWduYWFwb2tucGNkY2xvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg1NjczNzQsImV4cCI6MjA5NDE0MzM3NH0.eWxWvHhhk4jJ3iEYRZAO3FLv6shHsZkQQAbQQsUKdZY';

const api = async (path, opts = {}) => {
  const res = await fetch(`${SUPA_URL}/rest/v1/${path}`, {
    headers: {
      apikey: SUPA_KEY,
      Authorization: `Bearer ${SUPA_KEY}`,
      'Content-Type': 'application/json',
      Prefer: opts.prefer || 'return=representation',
    },
    ...opts,
  });
  if (!res.ok) {
    const e = await res.text();
    throw new Error(e);
  }
  const text = await res.text();
  return text ? JSON.parse(text) : [];
};

const toApp = (p) => ({
  id: p.id,
  name: p.name,
  chain: p.chain,
  category: p.category,
  status: p.status,
  targetPts: p.target_pts,
  earnedPts: p.earned_pts,
  startDate: p.start_date || '',
  deadline: p.deadline || '',
  note: p.note || '',
});
const toAppC = (c) => ({
  id: c.id,
  projectId: c.project_id,
  date: c.date || '',
  type: c.type,
  amount: Number(c.amount),
  note: c.note || '',
});
const toAppR = (r) => ({
  id: r.id,
  projectId: r.project_id,
  tokenSymbol: r.token_symbol,
  tokenAmount: Number(r.token_amount),
  sellPrice: Number(r.sell_price),
  receiveDate: r.receive_date || '',
  note: r.note || '',
});

const chains = [
  'Ethereum',
  'Arbitrum',
  'Optimism',
  'ZkSync',
  'Base',
  'Solana',
  'Sui',
  'Aptos',
  'Other',
];
const statuses = ['Đang làm', 'Hoàn thành', 'Dừng'];
const categories = [
  'Layer 1',
  'Layer 2',
  'Perp DEX',
  'Spot DEX',
  'Lending',
  'Bridge',
  'NFT',
  'GameFi',
  'DeFi',
  'Wallet',
  'Launchpad',
  'Khác',
];
const costTypes = ['Gas Fee', 'Swap', 'Bridge', 'Mint', 'Stake', 'Khác'];
const statusColors = {
  'Đang làm': '#f59e0b',
  'Hoàn thành': '#10b981',
  Dừng: '#ef4444',
};
const statusBg = {
  'Đang làm': '#fef3c7',
  'Hoàn thành': '#d1fae5',
  Dừng: '#fee2e2',
};
const fmt = (n) =>
  Number(n).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const fmtN = (n) =>
  Number(n).toLocaleString('en-US', { maximumFractionDigits: 4 });

export default function App() {
  const [tab, setTab] = useState('projects');
  const [projects, setProjects] = useState([]);
  const [costs, setCosts] = useState([]);
  const [revenues, setRevenues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const [showProjForm, setShowProjForm] = useState(false);
  const [showCostForm, setShowCostForm] = useState(false);
  const [showRevForm, setShowRevForm] = useState(false);
  const [editProj, setEditProj] = useState(null);
  const [editCost, setEditCost] = useState(null);
  const [editRev, setEditRev] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [filterStatus, setFilterStatus] = useState('Tất cả');
  const [filterCategory, setFilterCategory] = useState('Tất cả');
  const [focusProjectId, setFocusProjectId] = useState(null);

  const emptyProj = {
    name: '',
    chain: 'Ethereum',
    category: 'Khác',
    status: 'Đang làm',
    targetPts: '',
    earnedPts: '',
    startDate: '',
    deadline: '',
    note: '',
  };
  const emptyCost = {
    projectId: '',
    date: '',
    type: 'Gas Fee',
    amount: '',
    note: '',
  };
  const emptyRev = {
    projectId: '',
    tokenSymbol: '',
    tokenAmount: '',
    sellPrice: '',
    receiveDate: '',
    note: '',
  };
  const [projForm, setProjForm] = useState(emptyProj);
  const [costForm, setCostForm] = useState(emptyCost);
  const [revForm, setRevForm] = useState(emptyRev);

  // --- load data ---
  useEffect(() => {
    loadAll();
  }, []);
  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [ps, cs, rs] = await Promise.all([
        api('projects?select=*&order=id.asc'),
        api('costs?select=*&order=id.asc'),
        api('revenues?select=*&order=id.asc'),
      ]);
      setProjects(ps.map(toApp));
      setCosts(cs.map(toAppC));
      setRevenues(rs.map(toAppR));
    } catch (e) {
      setError('Không thể kết nối Supabase: ' + e.message);
    }
    setLoading(false);
  };

  // --- derived ---
  const costsByProject = useMemo(() => {
    const m = {};
    costs.forEach((c) => {
      m[c.projectId] = (m[c.projectId] || 0) + Number(c.amount);
    });
    return m;
  }, [costs]);
  const revenuesByProject = useMemo(() => {
    const m = {};
    revenues.forEach((r) => {
      if (!m[r.projectId]) m[r.projectId] = { total: 0, rows: [] };
      const val = Number(r.tokenAmount) * Number(r.sellPrice);
      m[r.projectId].total += val;
      m[r.projectId].rows.push({ ...r, value: val });
    });
    return m;
  }, [revenues]);
  const lastActivityByProject = useMemo(() => {
    const m = {};
    costs.forEach((c) => {
      if (!m[c.projectId] || c.date > m[c.projectId]) m[c.projectId] = c.date;
    });
    return m;
  }, [costs]);
  const profitByProject = (pid) =>
    (revenuesByProject[pid]?.total || 0) - (costsByProject[pid] || 0);
  const totalCost = costs.reduce((s, c) => s + Number(c.amount), 0);
  const totalRevenue = revenues.reduce(
    (s, r) => s + Number(r.tokenAmount) * Number(r.sellPrice),
    0
  );
  const totalProfit = totalRevenue - totalCost;
  const totalTarget = projects.reduce((s, p) => s + Number(p.targetPts), 0);
  const totalEarned = projects.reduce((s, p) => s + Number(p.earnedPts), 0);
  const usedCategories = useMemo(
    () => [...new Set(projects.map((p) => p.category).filter(Boolean))],
    [projects]
  );
  const filteredProjects = projects.filter(
    (p) =>
      (filterStatus === 'Tất cả' || p.status === filterStatus) &&
      (filterCategory === 'Tất cả' || p.category === filterCategory)
  );
  const filteredCosts = focusProjectId
    ? costs.filter((c) => c.projectId === focusProjectId)
    : costs;
  const filteredRevenues = focusProjectId
    ? revenues.filter((r) => r.projectId === focusProjectId)
    : revenues;

  // --- CRUD ---
  const saveProj = async () => {
    if (!projForm.name) return;
    setSaving(true);
    const body = {
      name: projForm.name,
      chain: projForm.chain,
      category: projForm.category,
      status: projForm.status,
      target_pts: Number(projForm.targetPts) || 0,
      earned_pts: Number(projForm.earnedPts) || 0,
      start_date: projForm.startDate || null,
      deadline: projForm.deadline || null,
      note: projForm.note,
    };
    try {
      if (editProj) {
        const [r] = await api(`projects?id=eq.${editProj}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
        setProjects((ps) => ps.map((p) => (p.id === editProj ? toApp(r) : p)));
      } else {
        const [r] = await api('projects', {
          method: 'POST',
          body: JSON.stringify(body),
        });
        setProjects((ps) => [...ps, toApp(r)]);
      }
      setShowProjForm(false);
      setEditProj(null);
      setProjForm(emptyProj);
    } catch (e) {
      alert('Lỗi: ' + e.message);
    }
    setSaving(false);
  };

  const saveCost = async () => {
    if (!costForm.projectId || !costForm.amount) return;
    setSaving(true);
    const body = {
      project_id: Number(costForm.projectId),
      date: costForm.date || null,
      type: costForm.type,
      amount: Number(costForm.amount),
      note: costForm.note,
    };
    try {
      if (editCost) {
        const [r] = await api(`costs?id=eq.${editCost}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
        setCosts((cs) => cs.map((c) => (c.id === editCost ? toAppC(r) : c)));
      } else {
        const [r] = await api('costs', {
          method: 'POST',
          body: JSON.stringify(body),
        });
        setCosts((cs) => [...cs, toAppC(r)]);
      }
      setShowCostForm(false);
      setEditCost(null);
      setCostForm(emptyCost);
    } catch (e) {
      alert('Lỗi: ' + e.message);
    }
    setSaving(false);
  };

  const saveRev = async () => {
    if (!revForm.projectId || !revForm.tokenAmount || !revForm.sellPrice)
      return;
    setSaving(true);
    const body = {
      project_id: Number(revForm.projectId),
      token_symbol: revForm.tokenSymbol,
      token_amount: Number(revForm.tokenAmount),
      sell_price: Number(revForm.sellPrice),
      receive_date: revForm.receiveDate || null,
      note: revForm.note,
    };
    try {
      if (editRev) {
        const [r] = await api(`revenues?id=eq.${editRev}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
        setRevenues((rs) =>
          rs.map((r2) => (r2.id === editRev ? toAppR(r) : r2))
        );
      } else {
        const [r] = await api('revenues', {
          method: 'POST',
          body: JSON.stringify(body),
        });
        setRevenues((rs) => [...rs, toAppR(r)]);
      }
      setShowRevForm(false);
      setEditRev(null);
      setRevForm(emptyRev);
    } catch (e) {
      alert('Lỗi: ' + e.message);
    }
    setSaving(false);
  };

  const handleConfirmDelete = async () => {
    setSaving(true);
    try {
      const { type, id } = confirmDelete;
      if (type === 'proj') {
        await api(`projects?id=eq.${id}`, { method: 'DELETE', prefer: '' });
        setProjects((ps) => ps.filter((p) => p.id !== id));
        setCosts((cs) => cs.filter((c) => c.projectId !== id));
        setRevenues((rs) => rs.filter((r) => r.projectId !== id));
        if (focusProjectId === id) setFocusProjectId(null);
      } else if (type === 'cost') {
        await api(`costs?id=eq.${id}`, { method: 'DELETE', prefer: '' });
        setCosts((cs) => cs.filter((c) => c.id !== id));
      } else {
        await api(`revenues?id=eq.${id}`, { method: 'DELETE', prefer: '' });
        setRevenues((rs) => rs.filter((r) => r.id !== id));
      }
    } catch (e) {
      alert('Lỗi: ' + e.message);
    }
    setConfirmDelete(null);
    setSaving(false);
  };

  const openEditProj = (p) => {
    setEditProj(p.id);
    setProjForm({ ...p });
    setShowProjForm(true);
  };
  const openEditCost = (c) => {
    setEditCost(c.id);
    setCostForm({ ...c });
    setShowCostForm(true);
  };
  const openEditRev = (r) => {
    setEditRev(r.id);
    setRevForm({ ...r });
    setShowRevForm(true);
  };

  // --- UI helpers ---
  const Input = ({ label, onChange, ...props }) => (
    <div style={{ marginBottom: 10 }}>
      <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 3 }}>
        {label}
      </div>
      <input
        {...props}
        onChange={onChange}
        style={{
          width: '100%',
          padding: '6px 10px',
          borderRadius: 6,
          border: '1px solid #d1d5db',
          fontSize: 14,
          boxSizing: 'border-box',
          background: '#fafafa',
        }}
      />
    </div>
  );
  const Sel = ({ label, options, ...props }) => (
    <div style={{ marginBottom: 10 }}>
      <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 3 }}>
        {label}
      </div>
      <select
        {...props}
        style={{
          width: '100%',
          padding: '6px 10px',
          borderRadius: 6,
          border: '1px solid #d1d5db',
          fontSize: 14,
          background: '#fafafa',
          boxSizing: 'border-box',
        }}
      >
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </div>
  );
  const Modal = ({ title, onClose, onSave, children }) => (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.4)',
        zIndex: 100,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          background: '#fff',
          borderRadius: 12,
          padding: 24,
          width: 380,
          maxHeight: '90vh',
          overflowY: 'auto',
          boxShadow: '0 20px 60px rgba(0,0,0,0.2)',
        }}
      >
        <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 16 }}>
          {title}
        </div>
        {children}
        <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
          <button
            onClick={onSave}
            disabled={saving}
            style={{
              flex: 1,
              padding: '8px 0',
              background: '#6366f1',
              color: '#fff',
              border: 'none',
              borderRadius: 8,
              fontWeight: 600,
              cursor: 'pointer',
              opacity: saving ? 0.6 : 1,
            }}
          >
            {saving ? 'Đang lưu...' : 'Lưu'}
          </button>
          <button
            onClick={onClose}
            style={{
              flex: 1,
              padding: '8px 0',
              background: '#f3f4f6',
              border: 'none',
              borderRadius: 8,
              cursor: 'pointer',
            }}
          >
            Hủy
          </button>
        </div>
      </div>
    </div>
  );
  const ProfitBadge = ({ value }) => (
    <span
      style={{
        fontWeight: 700,
        fontSize: 13,
        color: value > 0 ? '#10b981' : value < 0 ? '#ef4444' : '#9ca3af',
      }}
    >
      {value >= 0 ? '▲' : '▼'} ${fmt(Math.abs(value))}{' '}
      {value > 0 ? 'lãi' : value < 0 ? 'lỗ' : 'hòa'}
    </span>
  );

  if (loading)
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100vh',
          gap: 12,
          fontFamily: 'Inter,sans-serif',
        }}
      >
        <div
          style={{
            width: 40,
            height: 40,
            border: '4px solid #e5e7eb',
            borderTop: '4px solid #6366f1',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite',
          }}
        />
        <div style={{ color: '#6b7280', fontSize: 14 }}>
          Đang kết nối Supabase...
        </div>
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      </div>
    );

  if (error)
    return (
      <div style={{ padding: 24, fontFamily: 'Inter,sans-serif' }}>
        <div
          style={{
            background: '#fee2e2',
            borderRadius: 12,
            padding: 16,
            color: '#991b1b',
          }}
        >
          <div style={{ fontWeight: 700, marginBottom: 6 }}>❌ Lỗi kết nối</div>
          <div style={{ fontSize: 13 }}>{error}</div>
          <button
            onClick={loadAll}
            style={{
              marginTop: 12,
              padding: '6px 16px',
              background: '#ef4444',
              color: '#fff',
              border: 'none',
              borderRadius: 8,
              cursor: 'pointer',
              fontWeight: 600,
            }}
          >
            Thử lại
          </button>
        </div>
      </div>
    );

  return (
    <div
      style={{
        fontFamily: 'Inter, sans-serif',
        background: '#f1f5f9',
        minHeight: '100vh',
        padding: 16,
      }}
    >
      {/* Header */}
      <div
        style={{
          background: 'linear-gradient(135deg,#6366f1,#8b5cf6)',
          borderRadius: 14,
          padding: '18px 20px',
          marginBottom: 16,
          color: '#fff',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <div>
          <div style={{ fontSize: 20, fontWeight: 800 }}>
            🪂 Airdrop Tracker
          </div>
          <div style={{ fontSize: 12, opacity: 0.85 }}>
            Dữ liệu lưu trên Supabase ☁️
          </div>
        </div>
        <button
          onClick={loadAll}
          style={{
            background: 'rgba(255,255,255,0.2)',
            border: 'none',
            borderRadius: 8,
            padding: '6px 12px',
            color: '#fff',
            cursor: 'pointer',
            fontSize: 13,
          }}
        >
          🔄 Sync
        </button>
      </div>

      {/* Summary */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2,1fr)',
          gap: 10,
          marginBottom: 12,
        }}
      >
        {[
          {
            label: 'Tổng dự án',
            value: projects.length,
            icon: '📁',
            color: '#6366f1',
          },
          {
            label: 'Points đạt',
            value: `${totalEarned.toLocaleString()} / ${totalTarget.toLocaleString()}`,
            icon: '🎯',
            color: '#8b5cf6',
          },
          {
            label: 'Tổng chi phí',
            value: `$${fmt(totalCost)}`,
            icon: '💸',
            color: '#f59e0b',
          },
          {
            label: 'Tổng doanh thu',
            value: `$${fmt(totalRevenue)}`,
            icon: '💰',
            color: '#10b981',
          },
        ].map((c) => (
          <div
            key={c.label}
            style={{
              background: '#fff',
              borderRadius: 10,
              padding: '12px 10px',
              textAlign: 'center',
              boxShadow: '0 1px 4px rgba(0,0,0,0.07)',
            }}
          >
            <div style={{ fontSize: 20 }}>{c.icon}</div>
            <div style={{ fontWeight: 700, fontSize: 14, color: c.color }}>
              {c.value}
            </div>
            <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 2 }}>
              {c.label}
            </div>
          </div>
        ))}
      </div>
      <div
        style={{
          background: '#fff',
          borderRadius: 10,
          padding: '12px 16px',
          marginBottom: 16,
          boxShadow: '0 1px 4px rgba(0,0,0,0.07)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <span style={{ fontWeight: 700, fontSize: 14 }}>
          📊 Tổng lợi nhuận / lỗ
        </span>
        <ProfitBadge value={totalProfit} />
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
        {[
          ['projects', '📋 Dự án'],
          ['costs', '💸 Chi phí'],
          ['revenues', '💰 Doanh thu'],
        ].map(([k, l]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            style={{
              padding: '8px 14px',
              borderRadius: 8,
              border: 'none',
              fontWeight: 600,
              cursor: 'pointer',
              fontSize: 12,
              background: tab === k ? '#6366f1' : '#fff',
              color: tab === k ? '#fff' : '#374151',
              boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
            }}
          >
            {l}
          </button>
        ))}
      </div>

      {/* ===== PROJECTS ===== */}
      {tab === 'projects' && (
        <>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 8,
            }}
          >
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              style={{
                padding: '6px 12px',
                borderRadius: 8,
                border: '1px solid #d1d5db',
                fontSize: 13,
                background: '#fff',
              }}
            >
              {['Tất cả', ...statuses].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <button
              onClick={() => {
                setProjForm(emptyProj);
                setEditProj(null);
                setShowProjForm(true);
              }}
              style={{
                padding: '7px 14px',
                background: '#6366f1',
                color: '#fff',
                border: 'none',
                borderRadius: 8,
                fontWeight: 600,
                cursor: 'pointer',
                fontSize: 13,
              }}
            >
              + Thêm dự án
            </button>
          </div>
          <div
            style={{
              display: 'flex',
              gap: 6,
              flexWrap: 'wrap',
              marginBottom: 12,
            }}
          >
            {['Tất cả', ...usedCategories].map((cat) => (
              <button
                key={cat}
                onClick={() => setFilterCategory(cat)}
                style={{
                  padding: '4px 12px',
                  borderRadius: 20,
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: 12,
                  fontWeight: 600,
                  background: filterCategory === cat ? '#6366f1' : '#e5e7eb',
                  color: filterCategory === cat ? '#fff' : '#374151',
                }}
              >
                {cat}
              </button>
            ))}
          </div>

          {filteredProjects.map((p, idx) => {
            const pct =
              p.targetPts > 0
                ? Math.min(100, Math.round((p.earnedPts / p.targetPts) * 100))
                : 0;
            const spent = costsByProject[p.id] || 0;
            const rev = revenuesByProject[p.id]?.total || 0;
            const profit = profitByProject(p.id);
            const lastAct = lastActivityByProject[p.id];
            const costCount = costs.filter((c) => c.projectId === p.id).length;
            const revRows = revenuesByProject[p.id]?.rows || [];
            return (
              <div
                key={p.id}
                style={{
                  background: '#fff',
                  borderRadius: 12,
                  padding: 14,
                  marginBottom: 10,
                  boxShadow: '0 1px 4px rgba(0,0,0,0.07)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      gap: 10,
                      alignItems: 'flex-start',
                    }}
                  >
                    <div
                      style={{
                        minWidth: 28,
                        height: 28,
                        borderRadius: '50%',
                        background: 'linear-gradient(135deg,#6366f1,#8b5cf6)',
                        color: '#fff',
                        fontWeight: 700,
                        fontSize: 13,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        marginTop: 1,
                      }}
                    >
                      {idx + 1}
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 15 }}>
                        {p.name}
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          gap: 6,
                          marginTop: 3,
                          flexWrap: 'wrap',
                        }}
                      >
                        <span style={{ fontSize: 11, color: '#6b7280' }}>
                          ⛓ {p.chain}
                        </span>
                        {p.category && (
                          <span
                            style={{
                              fontSize: 11,
                              padding: '1px 8px',
                              borderRadius: 20,
                              background: '#ede9fe',
                              color: '#6366f1',
                              fontWeight: 600,
                            }}
                          >
                            {p.category}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div
                    style={{ display: 'flex', gap: 6, alignItems: 'center' }}
                  >
                    <span
                      style={{
                        padding: '3px 10px',
                        borderRadius: 20,
                        fontSize: 11,
                        fontWeight: 600,
                        color: statusColors[p.status],
                        background: statusBg[p.status],
                      }}
                    >
                      {p.status}
                    </span>
                    <button
                      onClick={() => openEditProj(p)}
                      style={{
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        fontSize: 15,
                      }}
                    >
                      ✏️
                    </button>
                    <button
                      onClick={() =>
                        setConfirmDelete({ type: 'proj', id: p.id })
                      }
                      style={{
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        fontSize: 15,
                      }}
                    >
                      🗑️
                    </button>
                  </div>
                </div>
                <div style={{ marginTop: 10 }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: 12,
                      color: '#374151',
                      marginBottom: 4,
                    }}
                  >
                    <span>
                      🎯 Points: <b>{Number(p.earnedPts).toLocaleString()}</b> /{' '}
                      {Number(p.targetPts).toLocaleString()}
                    </span>
                    <span
                      style={{
                        fontWeight: 700,
                        color: pct >= 100 ? '#10b981' : '#6366f1',
                      }}
                    >
                      {pct}%
                    </span>
                  </div>
                  <div
                    style={{
                      background: '#e5e7eb',
                      borderRadius: 20,
                      height: 8,
                    }}
                  >
                    <div
                      style={{
                        height: 8,
                        borderRadius: 20,
                        width: `${pct}%`,
                        background:
                          pct >= 100
                            ? '#10b981'
                            : 'linear-gradient(90deg,#6366f1,#8b5cf6)',
                        transition: 'width .4s',
                      }}
                    />
                  </div>
                </div>
                <div
                  style={{
                    marginTop: 10,
                    padding: '8px 10px',
                    background: '#fafafa',
                    borderRadius: 8,
                    border: '1px solid #f0f0f0',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <div style={{ fontSize: 12, color: '#6b7280' }}>
                      💸 Chi phí:{' '}
                      <b style={{ color: '#ef4444' }}>${fmt(spent)}</b>
                      <span style={{ marginLeft: 6, color: '#9ca3af' }}>
                        ({costCount} giao dịch)
                      </span>
                    </div>
                    <button
                      onClick={() => {
                        setTab('costs');
                        setFocusProjectId(p.id);
                      }}
                      style={{
                        fontSize: 11,
                        color: '#6366f1',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        fontWeight: 600,
                      }}
                    >
                      Xem →
                    </button>
                  </div>
                  {lastAct && (
                    <div
                      style={{ fontSize: 11, color: '#9ca3af', marginTop: 2 }}
                    >
                      📅 Gần nhất: {lastAct}
                    </div>
                  )}
                </div>
                <div
                  style={{
                    marginTop: 6,
                    padding: '8px 10px',
                    background: '#f0fdf4',
                    borderRadius: 8,
                    border: '1px solid #bbf7d0',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <div style={{ fontSize: 12, color: '#374151' }}>
                      💰 Doanh thu:{' '}
                      <b style={{ color: '#10b981' }}>${fmt(rev)}</b>
                      {revRows.length > 0 && (
                        <span style={{ marginLeft: 6, color: '#9ca3af' }}>
                          ({revRows.length} lần claim)
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => {
                        setTab('revenues');
                        setFocusProjectId(p.id);
                      }}
                      style={{
                        fontSize: 11,
                        color: '#10b981',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        fontWeight: 600,
                      }}
                    >
                      Xem →
                    </button>
                  </div>
                  {revRows.length > 0 && (
                    <div
                      style={{
                        marginTop: 4,
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 4,
                      }}
                    >
                      {revRows.map((r) => (
                        <span
                          key={r.id}
                          style={{
                            fontSize: 11,
                            padding: '2px 8px',
                            background: '#dcfce7',
                            borderRadius: 20,
                            color: '#166534',
                          }}
                        >
                          {fmtN(r.tokenAmount)} {r.tokenSymbol} @ ${r.sellPrice}{' '}
                          = ${fmt(r.value)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div
                  style={{
                    marginTop: 6,
                    padding: '8px 10px',
                    borderRadius: 8,
                    border: `1px solid ${profit >= 0 ? '#bbf7d0' : '#fecaca'}`,
                    background: profit >= 0 ? '#f0fdf4' : '#fff5f5',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <span
                    style={{ fontSize: 12, fontWeight: 600, color: '#374151' }}
                  >
                    📊 Lợi nhuận
                  </span>
                  <ProfitBadge value={profit} />
                </div>
                <div
                  style={{
                    display: 'flex',
                    gap: 16,
                    marginTop: 8,
                    fontSize: 12,
                    color: '#6b7280',
                  }}
                >
                  {p.startDate && <span>🚀 {p.startDate}</span>}
                  {p.deadline && <span>⏰ {p.deadline}</span>}
                </div>
                {p.note && (
                  <div
                    style={{
                      marginTop: 6,
                      fontSize: 12,
                      color: '#6b7280',
                      fontStyle: 'italic',
                    }}
                  >
                    📝 {p.note}
                  </div>
                )}
              </div>
            );
          })}
          {filteredProjects.length === 0 && (
            <div style={{ textAlign: 'center', color: '#9ca3af', padding: 40 }}>
              Chưa có dự án nào
            </div>
          )}
        </>
      )}

      {/* ===== COSTS ===== */}
      {tab === 'costs' && (
        <>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 10,
              gap: 8,
            }}
          >
            <select
              value={focusProjectId || ''}
              onChange={(e) =>
                setFocusProjectId(
                  e.target.value ? Number(e.target.value) : null
                )
              }
              style={{
                flex: 1,
                padding: '6px 10px',
                borderRadius: 8,
                border: '1px solid #d1d5db',
                fontSize: 13,
                background: '#fff',
              }}
            >
              <option value="">Tất cả dự án</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <button
              onClick={() => {
                setCostForm({
                  ...emptyCost,
                  projectId: focusProjectId || projects[0]?.id || '',
                });
                setEditCost(null);
                setShowCostForm(true);
              }}
              style={{
                padding: '7px 14px',
                background: '#6366f1',
                color: '#fff',
                border: 'none',
                borderRadius: 8,
                fontWeight: 600,
                cursor: 'pointer',
                fontSize: 13,
                whiteSpace: 'nowrap',
              }}
            >
              + Thêm
            </button>
          </div>
          <div
            style={{
              background: '#fff',
              borderRadius: 12,
              padding: 14,
              marginBottom: 12,
              boxShadow: '0 1px 4px rgba(0,0,0,0.07)',
            }}
          >
            <div style={{ fontWeight: 700, marginBottom: 10 }}>
              💸 Chi phí theo dự án
            </div>
            {projects.map((p) => {
              const spent = costsByProject[p.id] || 0;
              const last = lastActivityByProject[p.id];
              const cnt = costs.filter((c) => c.projectId === p.id).length;
              return (
                <div
                  key={p.id}
                  onClick={() =>
                    setFocusProjectId(focusProjectId === p.id ? null : p.id)
                  }
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '7px 8px',
                    borderRadius: 8,
                    marginBottom: 2,
                    cursor: 'pointer',
                    background:
                      focusProjectId === p.id ? '#ede9fe' : 'transparent',
                  }}
                >
                  <div>
                    <span style={{ fontWeight: 600, fontSize: 13 }}>
                      {p.name}
                    </span>
                    <span
                      style={{ fontSize: 11, color: '#9ca3af', marginLeft: 6 }}
                    >
                      {cnt} giao dịch
                    </span>
                    {last && (
                      <span
                        style={{
                          fontSize: 11,
                          color: '#9ca3af',
                          marginLeft: 6,
                        }}
                      >
                        · {last}
                      </span>
                    )}
                  </div>
                  <span
                    style={{ fontWeight: 700, color: '#ef4444', fontSize: 13 }}
                  >
                    ${fmt(spent)}
                  </span>
                </div>
              );
            })}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginTop: 8,
                paddingTop: 8,
                borderTop: '1px solid #f3f4f6',
                fontWeight: 700,
              }}
            >
              <span>Tổng</span>
              <span style={{ color: '#ef4444' }}>
                $
                {fmt(
                  focusProjectId
                    ? costsByProject[focusProjectId] || 0
                    : totalCost
                )}
              </span>
            </div>
          </div>
          {[...filteredCosts]
            .sort((a, b) => b.date.localeCompare(a.date))
            .map((c) => {
              const proj = projects.find((p) => p.id === Number(c.projectId));
              return (
                <div
                  key={c.id}
                  style={{
                    background: '#fff',
                    borderRadius: 10,
                    padding: 12,
                    marginBottom: 8,
                    boxShadow: '0 1px 4px rgba(0,0,0,0.07)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>
                      <span style={{ color: '#6366f1' }}>
                        {proj?.name || '?'}
                      </span>{' '}
                      · {c.type}
                    </div>
                    <div
                      style={{ fontSize: 12, color: '#6b7280', marginTop: 2 }}
                    >
                      {c.date}
                      {c.note ? ` · ${c.note}` : ''}
                    </div>
                  </div>
                  <div
                    style={{ display: 'flex', alignItems: 'center', gap: 8 }}
                  >
                    <span style={{ fontWeight: 700, color: '#ef4444' }}>
                      ${fmt(c.amount)}
                    </span>
                    <button
                      onClick={() => openEditCost(c)}
                      style={{
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        fontSize: 14,
                      }}
                    >
                      ✏️
                    </button>
                    <button
                      onClick={() =>
                        setConfirmDelete({ type: 'cost', id: c.id })
                      }
                      style={{
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        fontSize: 14,
                      }}
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              );
            })}
          {filteredCosts.length === 0 && (
            <div style={{ textAlign: 'center', color: '#9ca3af', padding: 40 }}>
              Chưa có chi phí nào
            </div>
          )}
        </>
      )}

      {/* ===== REVENUES ===== */}
      {tab === 'revenues' && (
        <>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 10,
              gap: 8,
            }}
          >
            <select
              value={focusProjectId || ''}
              onChange={(e) =>
                setFocusProjectId(
                  e.target.value ? Number(e.target.value) : null
                )
              }
              style={{
                flex: 1,
                padding: '6px 10px',
                borderRadius: 8,
                border: '1px solid #d1d5db',
                fontSize: 13,
                background: '#fff',
              }}
            >
              <option value="">Tất cả dự án</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <button
              onClick={() => {
                setRevForm({
                  ...emptyRev,
                  projectId: focusProjectId || projects[0]?.id || '',
                });
                setEditRev(null);
                setShowRevForm(true);
              }}
              style={{
                padding: '7px 14px',
                background: '#10b981',
                color: '#fff',
                border: 'none',
                borderRadius: 8,
                fontWeight: 600,
                cursor: 'pointer',
                fontSize: 13,
                whiteSpace: 'nowrap',
              }}
            >
              + Thêm
            </button>
          </div>
          <div
            style={{
              background: '#fff',
              borderRadius: 12,
              padding: 14,
              marginBottom: 12,
              boxShadow: '0 1px 4px rgba(0,0,0,0.07)',
            }}
          >
            <div style={{ fontWeight: 700, marginBottom: 10 }}>
              📊 Tổng kết theo dự án
            </div>
            {projects.map((p) => {
              const rev = revenuesByProject[p.id]?.total || 0;
              const cost = costsByProject[p.id] || 0;
              const profit = rev - cost;
              return (
                <div
                  key={p.id}
                  onClick={() =>
                    setFocusProjectId(focusProjectId === p.id ? null : p.id)
                  }
                  style={{
                    padding: '8px 8px',
                    borderRadius: 8,
                    marginBottom: 4,
                    cursor: 'pointer',
                    background:
                      focusProjectId === p.id ? '#f0fdf4' : 'transparent',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <span style={{ fontWeight: 600, fontSize: 13 }}>
                      {p.name}
                    </span>
                    <ProfitBadge value={profit} />
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      gap: 16,
                      marginTop: 3,
                      fontSize: 12,
                      color: '#6b7280',
                    }}
                  >
                    <span>
                      💰 <b style={{ color: '#10b981' }}>${fmt(rev)}</b>
                    </span>
                    <span>
                      💸 <b style={{ color: '#ef4444' }}>${fmt(cost)}</b>
                    </span>
                  </div>
                </div>
              );
            })}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginTop: 8,
                paddingTop: 8,
                borderTop: '1px solid #f3f4f6',
                fontWeight: 700,
                fontSize: 13,
              }}
            >
              <span>Tổng lợi nhuận</span>
              <ProfitBadge
                value={
                  focusProjectId ? profitByProject(focusProjectId) : totalProfit
                }
              />
            </div>
          </div>
          {[...filteredRevenues]
            .sort((a, b) => b.receiveDate.localeCompare(a.receiveDate))
            .map((r) => {
              const proj = projects.find((p) => p.id === Number(r.projectId));
              const val = Number(r.tokenAmount) * Number(r.sellPrice);
              return (
                <div
                  key={r.id}
                  style={{
                    background: '#fff',
                    borderRadius: 10,
                    padding: 12,
                    marginBottom: 8,
                    boxShadow: '0 1px 4px rgba(0,0,0,0.07)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>
                        <span style={{ color: '#10b981' }}>
                          {proj?.name || '?'}
                        </span>{' '}
                        · {r.tokenSymbol}
                      </div>
                      <div
                        style={{ fontSize: 12, color: '#6b7280', marginTop: 2 }}
                      >
                        {fmtN(r.tokenAmount)} token × ${r.sellPrice} ={' '}
                        <b style={{ color: '#10b981' }}>${fmt(val)}</b>
                      </div>
                      <div
                        style={{ fontSize: 11, color: '#9ca3af', marginTop: 2 }}
                      >
                        {r.receiveDate}
                        {r.note ? ` · ${r.note}` : ''}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        onClick={() => openEditRev(r)}
                        style={{
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          fontSize: 14,
                        }}
                      >
                        ✏️
                      </button>
                      <button
                        onClick={() =>
                          setConfirmDelete({ type: 'rev', id: r.id })
                        }
                        style={{
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          fontSize: 14,
                        }}
                      >
                        🗑️
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          {filteredRevenues.length === 0 && (
            <div style={{ textAlign: 'center', color: '#9ca3af', padding: 40 }}>
              Chưa có doanh thu nào
            </div>
          )}
        </>
      )}

      {/* Confirm Delete */}
      {confirmDelete && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.4)',
            zIndex: 200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              background: '#fff',
              borderRadius: 12,
              padding: 24,
              width: 300,
              textAlign: 'center',
              boxShadow: '0 20px 60px rgba(0,0,0,0.2)',
            }}
          >
            <div style={{ fontSize: 36, marginBottom: 10 }}>🗑️</div>
            <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 8 }}>
              Xác nhận xóa
            </div>
            <div style={{ fontSize: 13, color: '#6b7280', marginBottom: 20 }}>
              {confirmDelete.type === 'proj'
                ? 'Xóa dự án? Toàn bộ chi phí & doanh thu liên quan cũng bị xóa.'
                : confirmDelete.type === 'cost'
                ? 'Xóa chi phí này?'
                : 'Xóa doanh thu này?'}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                onClick={handleConfirmDelete}
                disabled={saving}
                style={{
                  flex: 1,
                  padding: '9px 0',
                  background: '#ef4444',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 8,
                  fontWeight: 600,
                  cursor: 'pointer',
                  opacity: saving ? 0.6 : 1,
                }}
              >
                {saving ? 'Đang xóa...' : 'Xóa'}
              </button>
              <button
                onClick={() => setConfirmDelete(null)}
                style={{
                  flex: 1,
                  padding: '9px 0',
                  background: '#f3f4f6',
                  border: 'none',
                  borderRadius: 8,
                  cursor: 'pointer',
                }}
              >
                Hủy
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Project Modal */}
      {showProjForm && (
        <Modal
          title={editProj ? 'Sửa dự án' : 'Thêm dự án mới'}
          onClose={() => {
            setShowProjForm(false);
            setEditProj(null);
          }}
          onSave={saveProj}
        >
          <Input
            label="Tên dự án *"
            defaultValue={projForm.name}
            onBlur={(e) => setProjForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="VD: Hyperliquid"
          />
          <div style={{ marginBottom: 10 }}>
            <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 3 }}>
              Blockchain
            </div>
            <input
              list="chain-list"
              defaultValue={projForm.chain}
              onBlur={(e) =>
                setProjForm((f) => ({ ...f, chain: e.target.value }))
              }
              placeholder="Chọn hoặc tự điền..."
              style={{
                width: '100%',
                padding: '6px 10px',
                borderRadius: 6,
                border: '1px solid #d1d5db',
                fontSize: 14,
                background: '#fafafa',
                boxSizing: 'border-box',
              }}
            />
            <datalist id="chain-list">
              {chains.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
          <div style={{ marginBottom: 10 }}>
            <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 3 }}>
              Phân loại
            </div>
            <input
              list="cat-list"
              defaultValue={projForm.category}
              onBlur={(e) =>
                setProjForm((f) => ({ ...f, category: e.target.value }))
              }
              placeholder="Chọn hoặc tự điền..."
              style={{
                width: '100%',
                padding: '6px 10px',
                borderRadius: 6,
                border: '1px solid #d1d5db',
                fontSize: 14,
                background: '#fafafa',
                boxSizing: 'border-box',
              }}
            />
            <datalist id="cat-list">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
          <Sel
            label="Trạng thái"
            value={projForm.status}
            onChange={(e) =>
              setProjForm((f) => ({ ...f, status: e.target.value }))
            }
            options={statuses}
          />
          <Input
            label="Mục tiêu Point"
            type="number"
            defaultValue={projForm.targetPts}
            onBlur={(e) =>
              setProjForm((f) => ({ ...f, targetPts: e.target.value }))
            }
            placeholder="10000"
          />
          <Input
            label="Point đã đạt"
            type="number"
            defaultValue={projForm.earnedPts}
            onBlur={(e) =>
              setProjForm((f) => ({ ...f, earnedPts: e.target.value }))
            }
            placeholder="0"
          />
          <Input
            label="Ngày bắt đầu"
            type="date"
            defaultValue={projForm.startDate}
            onBlur={(e) =>
              setProjForm((f) => ({ ...f, startDate: e.target.value }))
            }
          />
          <Input
            label="Deadline"
            type="date"
            defaultValue={projForm.deadline}
            onBlur={(e) =>
              setProjForm((f) => ({ ...f, deadline: e.target.value }))
            }
          />
          <Input
            label="Ghi chú"
            defaultValue={projForm.note}
            onBlur={(e) => setProjForm((f) => ({ ...f, note: e.target.value }))}
            placeholder="..."
          />
        </Modal>
      )}

      {/* Cost Modal */}
      {showCostForm && (
        <Modal
          title={editCost ? 'Sửa chi phí' : 'Thêm chi phí'}
          onClose={() => {
            setShowCostForm(false);
            setEditCost(null);
          }}
          onSave={saveCost}
        >
          <div style={{ marginBottom: 10 }}>
            <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 3 }}>
              Dự án *
            </div>
            <select
              value={costForm.projectId}
              onChange={(e) =>
                setCostForm((f) => ({
                  ...f,
                  projectId: Number(e.target.value),
                }))
              }
              style={{
                width: '100%',
                padding: '6px 10px',
                borderRadius: 6,
                border: '1px solid #d1d5db',
                fontSize: 14,
                background: '#fafafa',
                boxSizing: 'border-box',
              }}
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <Input
            label="Ngày"
            type="date"
            defaultValue={costForm.date}
            onBlur={(e) => setCostForm((f) => ({ ...f, date: e.target.value }))}
          />
          <Sel
            label="Loại phí"
            value={costForm.type}
            onChange={(e) =>
              setCostForm((f) => ({ ...f, type: e.target.value }))
            }
            options={costTypes}
          />
          <Input
            label="Số tiền (USD) *"
            type="number"
            step="0.01"
            defaultValue={costForm.amount}
            onBlur={(e) =>
              setCostForm((f) => ({ ...f, amount: e.target.value }))
            }
            placeholder="0.00"
          />
          <Input
            label="Ghi chú"
            defaultValue={costForm.note}
            onBlur={(e) => setCostForm((f) => ({ ...f, note: e.target.value }))}
            placeholder="..."
          />
        </Modal>
      )}

      {/* Revenue Modal */}
      {showRevForm && (
        <Modal
          title={editRev ? 'Sửa doanh thu' : 'Thêm doanh thu'}
          onClose={() => {
            setShowRevForm(false);
            setEditRev(null);
          }}
          onSave={saveRev}
        >
          <div style={{ marginBottom: 10 }}>
            <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 3 }}>
              Dự án *
            </div>
            <select
              value={revForm.projectId}
              onChange={(e) =>
                setRevForm((f) => ({ ...f, projectId: Number(e.target.value) }))
              }
              style={{
                width: '100%',
                padding: '6px 10px',
                borderRadius: 6,
                border: '1px solid #d1d5db',
                fontSize: 14,
                background: '#fafafa',
                boxSizing: 'border-box',
              }}
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <Input
            label="Ký hiệu token (VD: ZK, ARB)"
            defaultValue={revForm.tokenSymbol}
            onBlur={(e) =>
              setRevForm((f) => ({ ...f, tokenSymbol: e.target.value }))
            }
            placeholder="ZK"
          />
          <Input
            label="Số lượng token nhận được *"
            type="number"
            defaultValue={revForm.tokenAmount}
            onBlur={(e) =>
              setRevForm((f) => ({ ...f, tokenAmount: e.target.value }))
            }
            placeholder="5000"
          />
          <Input
            label="Giá bán (USD / token) *"
            type="number"
            step="0.0001"
            defaultValue={revForm.sellPrice}
            onBlur={(e) =>
              setRevForm((f) => ({ ...f, sellPrice: e.target.value }))
            }
            placeholder="0.05"
          />
          {revForm.tokenAmount && revForm.sellPrice && (
            <div
              style={{
                padding: '8px 12px',
                background: '#f0fdf4',
                borderRadius: 8,
                marginBottom: 10,
                fontSize: 13,
                fontWeight: 600,
                color: '#166534',
              }}
            >
              💰 Tổng nhận: $
              {fmt(Number(revForm.tokenAmount) * Number(revForm.sellPrice))}
            </div>
          )}
          <Input
            label="Ngày nhận / bán"
            type="date"
            defaultValue={revForm.receiveDate}
            onBlur={(e) =>
              setRevForm((f) => ({ ...f, receiveDate: e.target.value }))
            }
          />
          <Input
            label="Ghi chú"
            defaultValue={revForm.note}
            onBlur={(e) => setRevForm((f) => ({ ...f, note: e.target.value }))}
            placeholder="..."
          />
        </Modal>
      )}
    </div>
  );
}
