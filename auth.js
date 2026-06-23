/**
 * Client-side JWT auth helper for ABSU site.
 * Talks to server endpoints: POST /api/auth/login and /api/auth/register
 */

const AUTH_TOKEN_KEY = 'absu_auth_token';
const USER_DATA_KEY = 'absu_user_info';
const API_BASE = '/api/auth';

const saveAuth = (token, user) => {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
    localStorage.setItem(USER_DATA_KEY, JSON.stringify(user));
};

const clearAuth = () => {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(USER_DATA_KEY);
};

const getToken = () => localStorage.getItem(AUTH_TOKEN_KEY);
const getUser = () => {
    const s = localStorage.getItem(USER_DATA_KEY);
    return s ? JSON.parse(s) : null;
};

const fetchJSON = async (url, opts = {}) => {
    const res = await fetch(url, opts);
    const text = await res.text();
    try { return { ok: res.ok, status: res.status, data: text ? JSON.parse(text) : null }; }
    catch (e) { return { ok: res.ok, status: res.status, data: text } }
};

const AuthSystem = {
    login: async (email, password) => {
        try {
            const { ok, status, data } = await fetchJSON(`${API_BASE}/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });
            if (!ok) return { success: false, status, message: data && data.message ? data.message : 'Login failed' };
            // server returns token and user info
            saveAuth(data.token, { _id: data._id, name: data.name, email: data.email, role: data.role });
            AuthSystem.updateNavState();
            return { success: true, user: getUser() };
        } catch (err) {
            return { success: false, message: err.message || 'Network error' };
        }
    },

    register: async (userData) => {
        try {
            const { ok, status, data } = await fetchJSON(`${API_BASE}/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(userData)
            });
            if (!ok) return { success: false, status, message: data && data.message ? data.message : 'Registration failed' };
            saveAuth(data.token, { _id: data._id, name: data.name, email: data.email, role: data.role });
            AuthSystem.updateNavState();
            return { success: true, user: getUser() };
        } catch (err) {
            return { success: false, message: err.message || 'Network error' };
        }
    },

    logout: (redirect = 'index.html') => {
        clearAuth();
        AuthSystem.updateNavState();
        window.location.href = redirect;
    },

    isAuthenticated: () => {
        return !!getToken() && !!getUser();
    },

    getUser: () => getUser(),

    getAuthHeaders: () => {
        const token = getToken();
        return token ? { Authorization: `Bearer ${token}` } : {};
    },

    protectRoute: (requiredRole) => {
        if (!AuthSystem.isAuthenticated()) {
            window.location.href = 'portal.html?redirect=' + encodeURIComponent(window.location.href);
            return false;
        }
        const user = AuthSystem.getUser();
        if (requiredRole && (!user || user.role !== requiredRole)) {
            window.location.href = 'index.html';
            return false;
        }
        return true;
    },

    updateNavState: () => {
        const portalBtn = document.querySelector('.cta-btn');
        const navLinks = document.querySelector('.nav-links');
        // remove existing logout link if any
        const existing = document.getElementById('logout-nav-link');
        if (existing) existing.remove();

        if (AuthSystem.isAuthenticated()) {
            const user = AuthSystem.getUser();
            if (portalBtn && user) {
                portalBtn.innerText = user.role === 'admin' ? 'System Dashboard' : 'My Account';
                portalBtn.href = user.role === 'admin' ? 'admin.html' : 'portal.html';
            }
            if (navLinks) {
                const li = document.createElement('li');
                li.id = 'logout-nav-link';
                const a = document.createElement('a');
                a.href = '#';
                a.innerText = 'Logout';
                a.addEventListener('click', (e) => { e.preventDefault(); AuthSystem.logout(); });
                li.appendChild(a);
                navLinks.appendChild(li);
            }
        } else if (portalBtn) {
            portalBtn.innerText = 'Portal';
            portalBtn.href = 'portal.html';
        }
    }
};

// Auto-logout when server responds with 401 on fetch wrappers can be implemented by consumer.

// Expose for pages
window.AuthSystem = AuthSystem;

// Initial call to update nav state on page load
document.addEventListener('DOMContentLoaded', AuthSystem.updateNavState);
