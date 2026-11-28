import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router';
import { api } from '../lib/api.js';
import { useToast } from './ToastContext.jsx';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    api('/auth/me').then((d) => setUser(d.user)).catch(() => {}).finally(() => setReady(true));
  }, []);

  useEffect(() => {
    const ended = () => setUser(null);
    window.addEventListener('session-ended', ended);
    return () => window.removeEventListener('session-ended', ended);
  }, []);

  const login = useCallback(async (path, body) => {
    const data = await api(path, { method: 'POST', body });
    setUser(data.user);
    return data.user;
  }, []);

  const logout = async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
      navigate('/');
      setUser(null);
      toast('Logged out.');
    } catch (error) {
      toast(error.message, 'error');
    }
  };

  const toggleWishlist = async (productId) => {
    if (!user) {
      toast('Log in to save items to your wishlist.', 'error');
      navigate('/login', { state: { from: location.pathname + location.search } });
      return;
    }
    const saved = user.wishlist.includes(productId);
    try {
      const data = await api(`/account/wishlist/${productId}`, { method: saved ? 'DELETE' : 'PUT' });
      setUser(data.user);
      toast(saved ? 'Removed from wishlist.' : 'Saved to wishlist.');
    } catch (error) {
      toast(error.message, 'error');
    }
  };

  return (
    <AuthContext.Provider value={{ user, setUser, ready, login, logout, toggleWishlist }}>{children}</AuthContext.Provider>
  );
}
