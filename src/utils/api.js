import { FACULTY_LIST, getFacultyById } from '../data/facultyData';

const ADMIN_TOKEN_KEY = 'srm_faculty_admin_token';

export function getAdminToken() {
  try {
    return window.localStorage.getItem(ADMIN_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setAdminToken(token) {
  try {
    if (token) {
      window.localStorage.setItem(ADMIN_TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(ADMIN_TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export async function fetchFacultyList(filters = {}) {
  const params = new URLSearchParams();
  if (filters.q) params.set('q', filters.q);
  if (filters.dept && filters.dept !== 'ALL') params.set('dept', filters.dept);
  if (filters.building) params.set('building', filters.building);

  const qs = params.toString();
  const url = qs ? `/api/faculty?${qs}` : '/api/faculty';

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (Array.isArray(data.faculty)) {
      return data.faculty;
    }
  } catch {
    // Fallback to bundled data if API is unavailable
  }
  return FACULTY_LIST;
}

export async function createFaculty(payload) {
  const res = await fetch('/api/faculty', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data;
}

export async function fetchFacultyDetail(id) {
  try {
    const res = await fetch(`/api/faculty/${encodeURIComponent(id)}`);
    if (res.status === 404) {
      return { faculty: null, notFound: true, related: [], reports: [] };
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data.faculty) {
      return data;
    }
  } catch {
    // Fallback to bundled data if API is unavailable
  }
  const hasLocalMatch = FACULTY_LIST.some((f) => f.id === id);
  if (!hasLocalMatch && id) {
    return { faculty: null, notFound: true, related: [], reports: [] };
  }
  const fallback = getFacultyById(id);
  return {
    faculty: fallback,
    related: FACULTY_LIST.filter((f) => f.id !== fallback.id).slice(0, 4),
    reports: [],
  };
}

export async function reportCabinStatus(id, type = 'verified', note = '') {
  const res = await fetch(`/api/faculty/${encodeURIComponent(id)}/report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type, note }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function adminLogin(email, password) {
  const res = await fetch('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Invalid credentials');
  }
  setAdminToken(data.token);
  return data;
}

export async function adminLogout() {
  const token = getAdminToken();
  try {
    if (token) {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    }
  } catch {
    // Always clear client token even if network fails
  } finally {
    setAdminToken('');
  }
}

export async function fetchAdminMe() {
  const token = getAdminToken();
  if (!token) return null;
  const res = await fetch('/api/admin/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    setAdminToken('');
    return null;
  }
  return res.json();
}

export async function fetchPendingSubmissions() {
  const token = getAdminToken();
  const res = await fetch('/api/admin/submissions', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data.submissions || [];
}

export async function approveSubmission(id) {
  const token = getAdminToken();
  const res = await fetch(`/api/admin/submissions/${encodeURIComponent(id)}/approve`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data.faculty;
}

export async function rejectSubmission(id) {
  const token = getAdminToken();
  const res = await fetch(`/api/admin/submissions/${encodeURIComponent(id)}/reject`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data;
}
