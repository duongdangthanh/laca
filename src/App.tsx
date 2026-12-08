import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import PublicLayout from './components/PublicLayout';
import MemberLayout from './components/MemberLayout';
import HomePage from './pages/HomePage';
import RankingPage from './pages/RankingPage';
import ProfilePage from './pages/ProfilePage';
import LoginPage from './pages/LoginPage';
import NotFoundPage from './pages/NotFoundPage';
import EditProfilePage from './pages/app/EditProfilePage';
import DashboardPage from './pages/app/DashboardPage';
import SubmitResultPage from './pages/app/SubmitResultPage';
import RatingPage from './pages/app/RatingPage';
import NotificationsPage from './pages/app/NotificationsPage';
import { isMock } from './lib/api';
import AccountManagementPage from './pages/app/AccountManagementPage';

function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' });
    else window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollManager />
      {isMock && (
        <div className="bg-ink text-muted-5 text-xs text-center py-1">Chế độ demo · dữ liệu mẫu (chưa bật dữ liệu Atlas)</div>
      )}
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<HomePage />} />
          <Route path="nhap-ket-qua" element={<SubmitResultPage />} />
          <Route path="bang-xep-hang" element={<RankingPage />} />
          <Route path="thanh-vien/:id" element={<ProfilePage />} />
          <Route path="dang-nhap" element={<LoginPage key="login" />} />
          <Route path="dang-ky" element={<LoginPage key="register" register />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
        <Route path="app" element={<MemberLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="nhap-ket-qua" element={<SubmitResultPage memberLayout />} />
          <Route path="quan-ly-tai-khoan" element={<AccountManagementPage />} />
          <Route path="duyet-tai-khoan" element={<Navigate to="/app/quan-ly-tai-khoan" replace />} />
          <Route path="ho-so" element={<EditProfilePage />} />
          <Route path="rating" element={<RatingPage />} />
          <Route path="thong-bao" element={<NotificationsPage />} />
        </Route>
      </Routes>
    </>
  );
}
