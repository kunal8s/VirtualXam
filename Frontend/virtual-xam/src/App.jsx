import { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Signin from './pages/auth/Signin';
import SignupStudent from './pages/auth/SignupStudent';
import SignupTeacher from './pages/auth/SignupTeacher';
import AdminDashboard from './pages/admin/AdminDashboard';
import StudentDashboard from './pages/student/StudentDashboard';
import TeacherDashboard from './pages/teacher/TeacherDashboard';
import TestTaking from './pages/student/TestTaking';
import ProtectedRoute from './components/ProtectedRoute';
import ToastContainer from './components/Toast';
import { isAuthenticated, getUserRole } from './utils/auth';
import './App.css';

function App() {
  const [loading, setLoading] = useState(true);
  const [isAuth, setIsAuth] = useState(false);
  const [userRole, setUserRole] = useState(null);

  useEffect(() => {
    // Check authentication status on app load
    const checkAuth = () => {
      const auth = isAuthenticated();
      const role = getUserRole();
      setIsAuth(auth);
      setUserRole(role);
      setLoading(false);
    };

    checkAuth();
  }, []);

  if (loading) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        height: '100vh',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
      }}>
        <div style={{ color: 'white', fontSize: '1.2rem' }}>Loading...</div>
      </div>
    );
  }

  return (
    <Router>
      <ToastContainer />
      <Routes>
        {/* Auth Routes - redirect if already logged in */}
        <Route 
          path="/signin" 
          element={
            isAuth ? (
              <Navigate to={
                userRole === 'admin' ? '/admin/dashboard' :
                userRole === 'teacher' ? '/teacher/dashboard' :
                '/student/dashboard'
              } replace />
            ) : (
              <Signin />
            )
          } 
        />
        <Route 
          path="/signup/student" 
          element={isAuth ? <Navigate to="/student/dashboard" replace /> : <SignupStudent />} 
        />
        <Route 
          path="/signup/teacher" 
          element={isAuth ? <Navigate to="/teacher/dashboard" replace /> : <SignupTeacher />} 
        />
        
        {/* Protected Dashboard Routes */}
        <Route 
          path="/student/dashboard" 
          element={
            <ProtectedRoute allowedRoles={['student']}>
              <StudentDashboard />
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/student/test/:testId/take" 
          element={
            <ProtectedRoute allowedRoles={['student']}>
              <TestTaking />
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/teacher/dashboard" 
          element={
            <ProtectedRoute allowedRoles={['teacher']}>
              <TeacherDashboard />
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/admin/dashboard" 
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminDashboard />
            </ProtectedRoute>
          } 
        />
        
        {/* Default redirect */}
        <Route 
          path="/" 
          element={
            isAuth ? (
              <Navigate to={
                userRole === 'admin' ? '/admin/dashboard' :
                userRole === 'teacher' ? '/teacher/dashboard' :
                '/student/dashboard'
              } replace />
            ) : (
              <Navigate to="/signin" replace />
            )
          } 
        />
      </Routes>
    </Router>
  );
}

export default App;
