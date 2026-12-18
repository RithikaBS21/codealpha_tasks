import { API_BASE_URL } from '../utils/constants';

export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request(path, { method = 'GET', body, token, timeoutMs = 15000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const text = await response.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }

    if (!response.ok) {
      const detail =
        data?.detail ||
        (Array.isArray(data?.detail) ? data.detail[0]?.msg : null) ||
        `Request failed with status ${response.status}`;
      throw new ApiError(
        typeof detail === 'string' ? detail : JSON.stringify(detail),
        response.status
      );
    }

    return data;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err.name === 'AbortError') {
      throw new ApiError('The server took too long to respond. Please try again.', 408);
    }
    throw new ApiError(
      'Unable to reach the TravelMate AI backend server. Ensure the API server is running.',
      0
    );
  } finally {
    clearTimeout(timer);
  }
}

export const api = {
  getHealth: () => request('/health'),

  getCategories: () => request('/api/categories'),

  getSuggestions: (category, limit = 6) => {
    const params = new URLSearchParams({ limit: String(limit) });
    if (category && category !== 'All') params.set('category', category);
    return request(`/api/suggestions?${params.toString()}`);
  },

  getFaqs: ({ q, category, verificationStatus, page = 1, pageSize = 12 } = {}) => {
    const params = new URLSearchParams({
      page: String(page),
      page_size: String(pageSize),
    });
    if (q) params.set('q', q);
    if (category && category !== 'All') params.set('category', category);
    if (verificationStatus && verificationStatus !== 'All') {
      params.set('verification_status', verificationStatus);
    }
    return request(`/api/faqs?${params.toString()}`);
  },

  getFaqById: (id) => request(`/api/faqs/${encodeURIComponent(id)}`),

  sendChat: ({ message, sessionId, privacyMode }) =>
    request('/api/chat', {
      method: 'POST',
      body: {
        message,
        session_id: sessionId || null,
        privacy_mode: Boolean(privacyMode),
      },
    }),

  submitFeedback: ({ faqId, rating, comment, privacyMode }) =>
    request('/api/feedback', {
      method: 'POST',
      body: {
        faq_id: faqId || null,
        rating,
        comment: comment || null,
        privacy_mode: Boolean(privacyMode),
      },
    }),

  adminLogin: ({ username, password }) =>
    request('/api/admin/login', {
      method: 'POST',
      body: { username, password },
    }),

  adminLogout: (token) =>
    request('/api/admin/logout', { method: 'POST', token }),

  adminCreateFaq: (faqData, token) =>
    request('/api/admin/faqs', { method: 'POST', body: faqData, token }),

  adminUpdateFaq: (id, faqData, token) =>
    request(`/api/admin/faqs/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: faqData,
      token,
    }),

  adminDeleteFaq: (id, token) =>
    request(`/api/admin/faqs/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      token,
    }),

  adminImportFaqs: (faqs, skipDuplicates, token) =>
    request('/api/admin/faqs/import', {
      method: 'POST',
      body: { faqs, skip_duplicates: skipDuplicates },
      token,
    }),

  adminExportFaqs: (token) =>
    request('/api/admin/faqs/export', { token }),

  adminGetAnalytics: (token) =>
    request('/api/admin/analytics', { token }),

  adminGetUnanswered: (reviewStatus, token) => {
    const query =
      reviewStatus && reviewStatus !== 'all'
        ? `?review_status=${encodeURIComponent(reviewStatus)}`
        : '';
    return request(`/api/admin/unanswered${query}`, { token });
  },

  adminUpdateUnansweredStatus: (id, reviewStatus, token) =>
    request(`/api/admin/unanswered/${id}`, {
      method: 'PATCH',
      body: { review_status: reviewStatus },
      token,
    }),
};
