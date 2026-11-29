import React, { useState, useEffect } from 'react';
import { AdminLayout } from '../../../components/admin/AdminLayout';
import { useLanguage } from '../../../context/LanguageContext';

interface AuditLogItem {
  id: string;
  action: string;
  entity: string;
  entityId: string;
  details: any;
  createdAt: string;
  user: {
    firstName: string;
    lastName: string;
    email: string | null;
    role: string;
  } | null;
}

const ACTION_LABELS: Record<string, { en: string; am: string }> = {
  ALL: { en: 'All', am: 'ሁሉም' },
  CREATE: { en: 'Create', am: 'መፍጠር' },
  UPDATE: { en: 'Update', am: 'ማሻሻል' },
  DELETE: { en: 'Delete', am: 'መሰረዝ' },
  LOGIN: { en: 'Login', am: 'መግባት' },
  LOGOUT: { en: 'Logout', am: 'መውጣት' },
};

export const AuditLogsPage: React.FC = () => {
  const { language } = useLanguage();
  const isAm = language === 'am';

  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterAction, setFilterAction] = useState('ALL');

  const token =
    localStorage.getItem('token') ||
    localStorage.getItem('accessToken') ||
    localStorage.getItem('eyob_auth_token');

  const fetchLogs = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/v1/admin/audit-logs', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.status === 'success') {
        setLogs(data.data);
      }
    } catch (err) {
      console.error('Failed to load audit logs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  const filteredLogs =
    filterAction === 'ALL' ? logs : logs.filter((l) => l.action === filterAction);

  return (
    <AdminLayout activePath="/admin/audit-logs">
      <div className="space-y-6 text-[#FAF7F2]">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#2A221D]">
          <div>
            <span className="text-[10px] uppercase tracking-widest text-[#D4AF37] font-bold block mb-0.5">
              {isAm ? 'የደህንነት መዝገብ' : 'Compliance Trace'}
            </span>
            <h1 className="text-2xl font-serif font-bold text-[#FAF7F2]">
              {isAm ? 'የኦዲት መዝገቦች' : 'System Audit Logs'}
            </h1>
          </div>
          <button
            onClick={fetchLogs}
            className="px-3.5 py-2 rounded-lg bg-[#181412] border border-[#2A221D] text-[#FAF7F2] text-xs font-semibold hover:border-[#D4AF37]/50 transition flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
          >
            <span className={`material-symbols-outlined text-sm text-[#D4AF37] ${loading ? 'animate-spin' : ''}`}>
              sync
            </span>
            <span>{isAm ? 'አድስ' : 'Refresh'}</span>
          </button>
        </div>

        {/* Action Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {['ALL', 'CREATE', 'UPDATE', 'DELETE', 'LOGIN', 'LOGOUT'].map((act) => {
            const label = ACTION_LABELS[act]
              ? isAm
                ? ACTION_LABELS[act].am
                : ACTION_LABELS[act].en
              : act;
            return (
              <button
                key={act}
                onClick={() => setFilterAction(act)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  filterAction === act
                    ? 'bg-[#D4AF37] text-[#0E0B09]'
                    : 'bg-[#181412] text-[#A39B90] border border-[#2A221D] hover:text-[#FAF7F2]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Logs Table */}
        <div className="bg-[#181412] rounded-xl border border-[#2A221D] shadow-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#0E0B09] text-[#A39B90] font-bold border-b border-[#2A221D] uppercase text-[10px] tracking-wider">
                  <th className="py-3 px-4">{isAm ? 'ጊዜ' : 'Timestamp'}</th>
                  <th className="py-3 px-4">{isAm ? 'ድርጊት' : 'Action'}</th>
                  <th className="py-3 px-4">{isAm ? 'አካል' : 'Entity'}</th>
                  <th className="py-3 px-4">{isAm ? 'መለያ' : 'Target ID'}</th>
                  <th className="py-3 px-4">{isAm ? 'ተጠቃሚ' : 'Operator'}</th>
                  <th className="py-3 px-4">{isAm ? 'ዝርዝር' : 'Details'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2A221D]">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-[#A39B90]">
                      {loading
                        ? isAm
                          ? 'መዝገቦች በመጫን ላይ...'
                          : 'Loading audit records...'
                        : isAm
                        ? 'ምንም መዝገብ አልተገኘም።'
                        : 'No audit records found.'}
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-[#0E0B09]/60 transition-colors">
                      <td className="py-3 px-4 text-[#A39B90] font-mono text-[11px] whitespace-nowrap">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                            log.action === 'CREATE'
                              ? 'bg-emerald-950/70 text-emerald-300 border-emerald-800/60'
                              : log.action === 'DELETE'
                              ? 'bg-rose-950/70 text-rose-300 border-rose-800/60'
                              : log.action === 'UPDATE'
                              ? 'bg-amber-950/70 text-[#D4AF37] border-[#D4AF37]/40'
                              : 'bg-[#0E0B09] text-[#A39B90] border-[#2A221D]'
                          }`}
                        >
                          {ACTION_LABELS[log.action]
                            ? isAm
                              ? ACTION_LABELS[log.action].am
                              : ACTION_LABELS[log.action].en
                            : log.action}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-bold text-[#FAF7F2]">{log.entity}</td>
                      <td className="py-3 px-4 font-mono text-[#A39B90] text-[11px]">
                        {log.entityId}
                      </td>
                      <td className="py-3 px-4 text-[#FAF7F2]">
                        {log.user ? `${log.user.firstName} ${log.user.lastName}` : isAm ? 'ሲስተም' : 'System'}
                      </td>
                      <td className="py-3 px-4 text-[#A39B90] font-mono text-[11px] max-w-xs truncate">
                        {log.details ? JSON.stringify(log.details) : '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};

export default AuditLogsPage;
