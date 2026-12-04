import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import LoginPage from './pages/LoginPage.jsx';
import ProtocolAIPage from './pages/ProtocolAIPage.jsx';
import AppLayout from './components/AppLayout.jsx';
import Spinner from './components/Spinner.jsx';

function RequireAuth({ children }) {
  const { user, checking } = useAuth();
  const location = useLocation();
  if (checking) {
    return (
      <div className="grid h-full place-items-center">
        <Spinner label="Loading…" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        }
      >
        <Route path="/protocol-ai" element={<ProtocolAIPage />} />
        {/* Future sources get their own route + sidebar entry here. */}
      </Route>
      <Route path="*" element={<Navigate to="/protocol-ai" replace />} />
    </Routes>
  );
}
