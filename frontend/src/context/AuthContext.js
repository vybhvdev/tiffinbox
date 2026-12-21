import React, { createContext, useContext, useState, useEffect } from 'react';
import { login as apiLogin, register as apiRegister, getMe as apiGetMe } from '../services/api';
import { createInitialDemoUser } from '../demo/demoData';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isDemo, setIsDemo] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const savedUser = localStorage.getItem('user');
    const savedAdmin = localStorage.getItem('isAdmin') === 'true';
    const savedDemo = localStorage.getItem('isDemo') === 'true';
    const wantsDemo = new URLSearchParams(window.location.search).get('demo') === 'user';

    if (token && savedUser) {
      try {
        setUser(JSON.parse(savedUser));
        setIsAdmin(savedAdmin);
        setIsDemo(!savedAdmin && savedDemo);
      } catch {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        localStorage.removeItem('isAdmin');
        localStorage.removeItem('isDemo');
      }
      // Refresh the cached user from the server (real accounts only) so a
      // plan activated after this device last synced shows correctly.
      if (!savedAdmin && !savedDemo) {
        apiGetMe()
          .then((res) => {
            const freshUser = res.data?.user;
            if (freshUser) {
              localStorage.setItem('user', JSON.stringify(freshUser));
              setUser(freshUser);
            }
          })
          .catch(() => { /* keep cached user; API may be offline */ });
      }
    } else if (wantsDemo) {
      const demoUser = createInitialDemoUser();
      localStorage.setItem('token', 'demo-user-token');
      localStorage.setItem('user', JSON.stringify(demoUser));
      localStorage.setItem('isAdmin', 'false');
      localStorage.setItem('isDemo', 'true');
      setUser(demoUser);
      setIsAdmin(false);
      setIsDemo(true);
    }
    setLoading(false);
  }, []);

  const login = async (identifier, password) => {
    const res = await apiLogin({ phone: identifier, identifier, password });
    const { token, isAdmin: adminFlag, admin, user: regularUser } = res.data;
    const isAdminSession = Boolean(adminFlag || admin);
    const sessionAccount = isAdminSession
      ? (admin || { name: 'Admin', isAdmin: true })
      : regularUser;

    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(sessionAccount));
    localStorage.setItem('isAdmin', isAdminSession ? 'true' : 'false');
    localStorage.setItem('isDemo', 'false');
    setUser(sessionAccount);
    setIsAdmin(isAdminSession);
    setIsDemo(false);
    return sessionAccount;
  };

  const demoUserLogin = () => {
    const demoUser = createInitialDemoUser();
    localStorage.setItem('token', 'demo-user-token');
    localStorage.setItem('user', JSON.stringify(demoUser));
    localStorage.setItem('isAdmin', 'false');
    localStorage.setItem('isDemo', 'true');
    setUser(demoUser);
    setIsAdmin(false);
    setIsDemo(true);
    return demoUser;
  };

  const register = async (name, phone, password) => {
    const res = await apiRegister({ name, phone, password });
    return res.data;
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('isAdmin');
    localStorage.removeItem('isDemo');
    setUser(null);
    setIsAdmin(false);
    setIsDemo(false);
  };

  const updateUser = (updatedUser) => {
    setUser(prev => {
      const next = { ...(prev || {}), ...updatedUser };
      localStorage.setItem('user', JSON.stringify(next));
      return next;
    });
  };

  return (
    <AuthContext.Provider value={{ user, isAdmin, isDemo, loading, login, demoUserLogin, register, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
