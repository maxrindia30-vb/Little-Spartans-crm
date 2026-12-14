const API_BASE = import.meta.env?.VITE_API_URL || 'http://localhost:4001/api/v1';

function getAuthHeaders() {
  const token = typeof window !== 'undefined' ? window.localStorage.getItem('ls_api_token') : null;
  return token
    ? { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
    : { 'Content-Type': 'application/json' };
}

export function mapApiCoachToUi(c) {
  return {
    id: c.id,
    userId: c.id,
    name: c.full_name,
    email: c.email,
    phone: c.phone || '',
    photo: c.avatar_url || '',
    status: c.is_active === false ? 'Inactive' : 'Active',
    role: c.role || 'coach',
    designation: c.designation || 'Coach',
    specialization: c.specialization || '',
    qualification: c.qualification || '',
    certification: c.certifications || '',
    experience: c.experience_years ? `${c.experience_years} Yrs` : '',
    workingDays: c.working_days || [],
    rating: c.rating ?? 4.8,
    center: c.primary_location || '',
    createdByName: c.created_by_name || '',
    createdByRole: c.created_by_role || '',
  };
}

export async function fetchSharedCoaches(portal = 'admin') {
  const token = typeof window !== 'undefined' ? window.localStorage.getItem('ls_api_token') : null;
  if (!token) return null;

  const endpoint = portal === 'super_coach' ? '/super-coach/coaches' : '/admin/coaches';
  const res = await fetch(`${API_BASE}${endpoint}`, {
    headers: getAuthHeaders(),
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch coaches (${res.status})`);
  }
  const json = await res.json();
  return (json.coaches || []).map(mapApiCoachToUi);
}

export async function createSharedCoach(payload, portal = 'admin') {
  const token = typeof window !== 'undefined' ? window.localStorage.getItem('ls_api_token') : null;
  if (!token) return null;

  const endpoint = portal === 'super_coach' ? '/super-coach/coaches' : '/admin/coaches';
  const res = await fetch(`${API_BASE}${endpoint}`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Failed to create coach (${res.status})`);
  }
  const json = await res.json();
  return json.coach ? mapApiCoachToUi(json.coach) : null;
}
