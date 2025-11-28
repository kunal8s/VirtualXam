// Authentication utility functions

export const getStoredUser = () => {
  try {
    const userStr = localStorage.getItem('user');
    const token = localStorage.getItem('token');
    
    if (!userStr || !token) {
      return null;
    }
    
    return JSON.parse(userStr);
  } catch (error) {
    console.error('Error parsing user data:', error);
    return null;
  }
};

export const getStoredToken = () => {
  return localStorage.getItem('token');
};

export const isAuthenticated = () => {
  const user = getStoredUser();
  const token = getStoredToken();
  return !!(user && token);
};

export const clearAuth = () => {
  localStorage.removeItem('user');
  localStorage.removeItem('token');
};

export const setAuth = (user, token) => {
  localStorage.setItem('user', JSON.stringify(user));
  localStorage.setItem('token', token);
};

export const getUserRole = () => {
  const user = getStoredUser();
  return user?.role || null;
};

export const getUserId = () => {
  const user = getStoredUser();
  return user?.id || user?._id || null;
};

export const getUserEmail = () => {
  const user = getStoredUser();
  return user?.email || null;
};


