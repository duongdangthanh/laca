import { Link } from 'react-router-dom';
export default function NotFoundPage() {
  return (
    <div className="container-app py-24 text-center">
      <div className="font-display font-black text-6xl text-pink">404</div>
      <p className="text-muted-2 mt-3 mb-6">Trang này không tồn tại.</p>
      <Link to="/" className="btn-primary">Về trang chủ</Link>
    </div>
  );
}
