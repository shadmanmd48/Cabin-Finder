import { useCallback, useEffect, useState } from 'react';
import { Check, Lock, LogOut, MapPin, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import Navbar from '../components/common/Navbar';
import Footer from '../components/common/Footer';
import FacultyAvatar from '../components/common/FacultyAvatar';
import {
  adminLogin,
  adminLogout,
  approveSubmission,
  fetchAdminMe,
  fetchPendingSubmissions,
  rejectSubmission,
} from '../utils/api';

export default function AdminPage() {
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [adminEmail, setAdminEmail] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [submissions, setSubmissions] = useState([]);
  const [loadingList, setLoadingList] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [notice, setNotice] = useState('');

  const loadSubmissions = useCallback(async () => {
    setLoadingList(true);
    try {
      const items = await fetchPendingSubmissions();
      setSubmissions(items);
    } catch (err) {
      setNotice(err.message || 'Could not load submissions');
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'Admin Review — SRM Faculty Finder';
    fetchAdminMe()
      .then((res) => {
        if (res?.admin?.email) {
          setAdminEmail(res.admin.email);
          loadSubmissions();
        }
      })
      .finally(() => setCheckingAuth(false));
  }, [loadSubmissions]);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (loggingIn) return;
    setLoginError('');
    setLoggingIn(true);
    try {
      const res = await adminLogin(email, password);
      setAdminEmail(res.admin.email);
      setPassword('');
      await loadSubmissions();
    } catch (err) {
      setLoginError(err.message || 'Invalid credentials');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await adminLogout();
    setAdminEmail('');
    setSubmissions([]);
    setNotice('');
  };

  const handleApprove = async (item) => {
    if (busyId) return;
    setBusyId(item.id);
    setNotice('');
    try {
      await approveSubmission(item.id);
      setSubmissions((prev) => prev.filter((s) => s.id !== item.id));
      setNotice(`Approved ${item.name} — now visible in the directory.`);
    } catch (err) {
      setNotice(err.message || 'Could not approve submission');
    } finally {
      setBusyId('');
    }
  };

  const handleReject = async (item) => {
    if (busyId) return;
    setBusyId(item.id);
    setNotice('');
    try {
      await rejectSubmission(item.id);
      setSubmissions((prev) => prev.filter((s) => s.id !== item.id));
      setNotice(`Rejected and removed ${item.name}.`);
    } catch (err) {
      setNotice(err.message || 'Could not reject submission');
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="min-h-screen directory-gradient text-text-primary flex flex-col overflow-x-hidden">
      <Navbar variant="sky" />

      <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 pt-8 pb-16">
        {checkingAuth ? (
          <div className="rounded-2xl bg-white border border-sky-100 p-10 text-center text-sm text-text-secondary">
            Checking admin session...
          </div>
        ) : !adminEmail ? (
          <section className="max-w-md mx-auto rounded-2xl bg-white border border-sky-100 shadow-[0_16px_42px_-12px_rgba(15,60,150,0.16)] p-6 sm:p-8">
            <div className="flex items-center gap-3 pb-4 border-b border-sky-100">
              <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200 text-primary flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-lg font-semibold text-ink-navy">Admin sign in</h1>
                <p className="text-xs text-text-secondary">
                  Review and approve submitted faculty cabins
                </p>
              </div>
            </div>

            <form onSubmit={handleLogin} className="mt-5 flex flex-col gap-4">
              {loginError && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
                  {loginError}
                </div>
              )}

              <div>
                <label htmlFor="admin-email" className="block text-xs font-medium text-ink-navy mb-1">
                  Admin email
                </label>
                <input
                  id="admin-email"
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter admin email"
                  className="w-full rounded-xl border border-sky-200 px-3.5 py-2.5 text-sm text-ink-navy focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </div>

              <div>
                <label htmlFor="admin-password" className="block text-xs font-medium text-ink-navy mb-1">
                  Password
                </label>
                <input
                  id="admin-password"
                  required
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter admin password"
                  className="w-full rounded-xl border border-sky-200 px-3.5 py-2.5 text-sm text-ink-navy focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </div>

              <button
                type="submit"
                disabled={loggingIn}
                className="min-h-[44px] rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary/90 disabled:opacity-60 transition-colors"
              >
                {loggingIn ? 'Signing in...' : 'Sign in'}
              </button>
            </form>
          </section>
        ) : (
          <section className="flex flex-col gap-6">
            <div className="rounded-2xl bg-white border border-sky-100 p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 shadow-[0_10px_30px_-10px_rgba(15,60,150,0.12)]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h1 className="text-xl font-semibold text-ink-navy">Pending faculty submissions</h1>
                  <p className="text-xs text-text-secondary">Signed in as {adminEmail}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={loadSubmissions}
                  disabled={loadingList}
                  className="min-h-[40px] px-3.5 rounded-xl bg-sky-50 border border-sky-200 text-ink-navy text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-sky-100 disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="min-h-[40px] px-3.5 rounded-xl bg-white border border-border text-text-secondary text-xs font-semibold inline-flex items-center gap-1.5 hover:text-ink-navy hover:bg-surface-muted"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign out</span>
                </button>
              </div>
            </div>

            {notice && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-medium text-emerald-800">
                {notice}
              </div>
            )}

            {loadingList && submissions.length === 0 ? (
              <div className="rounded-2xl bg-white border border-sky-100 p-10 text-center text-sm text-text-secondary">
                Loading pending submissions...
              </div>
            ) : submissions.length === 0 ? (
              <div className="rounded-2xl bg-white border border-sky-100 p-10 text-center flex flex-col items-center gap-2">
                <p className="text-base font-semibold text-ink-navy">No pending submissions</p>
                <p className="text-xs text-text-secondary">
                  New faculty cabins submitted from the directory will appear here for approval.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {submissions.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-2xl bg-white border border-sky-100 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_6px_20px_-10px_rgba(15,60,150,0.1)]"
                  >
                    <div className="flex items-start gap-4 min-w-0">
                      <FacultyAvatar
                        src={item.photo}
                        alt={item.name}
                        initials={item.initials}
                        gradient={item.avatarGradient}
                        className="w-12 h-12 rounded-xl object-cover shrink-0"
                        textSizeClass="text-sm"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base font-semibold text-ink-navy">{item.name}</h2>
                          <span className="px-2 py-0.5 rounded-md bg-amber-tint text-amber-text text-[11px] font-semibold">
                            Pending
                          </span>
                        </div>
                        <p className="text-xs text-text-secondary mt-0.5">
                          {item.designation} · {item.department}
                        </p>
                        <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-sky-50 border border-sky-100 px-2.5 py-1 text-xs font-medium text-ink-navy tabular-nums">
                          <MapPin className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                          <span>
                            {item.building} · {item.floor} · {item.cabin}
                          </span>
                        </div>
                        {(item.email || item.phone) && (
                          <p className="text-xs text-text-secondary mt-1.5">
                            {[item.email, item.phone].filter(Boolean).join(' · ')}
                          </p>
                        )}
                        {item.about && (
                          <p className="text-xs text-text-secondary mt-1.5 line-clamp-2">
                            {item.about}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleApprove(item)}
                        className="min-h-[40px] px-4 rounded-xl bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-emerald-700 disabled:opacity-60"
                      >
                        <Check className="w-4 h-4" />
                        <span>Accept</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleReject(item)}
                        className="min-h-[40px] px-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-red-100 disabled:opacity-60"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
}
