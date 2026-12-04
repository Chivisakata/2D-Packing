import React from 'react'; //lấy thư viện React để sử dụng JSX và các tính năng của React
import { Routes, Route } from 'react-router-dom'; //lấy các thành phần Routes và Route từ thư viện react-router-dom để quản lý routing trong ứng dụng React
import { PackingProvider, usePacking } from './context/PackingContext'; //import thành phần chứa dữ liệu của toàn ứng dụng và hook usePacking từ PackingContext để quản lý trạng thái và dữ liệu của ứng dụng
import Navbar from './Components/Navbar'; 
import ItemsTable from './Components/ItemsTable'; 
import ContainersTable from './Components/ContainersTable';
import OptimizationOptions from './Components/OptimizationOptions';
import PreviewPanel from './Components/PreviewPanel'; 
import SeoSection from './Components/SeoSection';
import Footer from './Components/Footer';
import Login from './Components/Login';
import Register from './Components/Register';
import Contact from './Components/Contact';
import History from './Components/History';

function HomePage() {
  return (
    <main className="main-container">
      <div className="header-title">
        <h1>2D Packing & Cutting Calculator</h1>
        <p>Công Cụ Ước Tính & Tối Ưu Bố Trí Cắt Chi Tiết Đa Dạng Hình Dạng</p>
      </div>

      <div className="layout-grid">
        <div className="left-column">
          <ItemsTable />
          <ContainersTable />
          <OptimizationOptions />
        </div>

        <PreviewPanel />
      </div>

      <SeoSection />
    </main>
  );
}

function AppShell() {
  const { toast } = usePacking(); // Sử dụng hook usePacking để lấy thông tin toast từ PackingContext

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
      {toast && (
        <div className={`toast-notification ${toast.type}`}>
          {toast.message}
        </div> // Cấu trúc điều kiện nếu A thì B để hiển thị thông báo toast nếu có
      )}

      <Navbar />

      <Routes>
       <Route path="/" element={<HomePage />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/history" element={<History />} />
        <Route path="*" element={<div className="main-container"><h1>404 - Không tìm thấy trang</h1></div>} />
      </Routes> 
      <Footer />
    </div>
  );
}

export default function App() {
  //Vì toast nằm trong PackingProvider nên phải bọc AppShell trong PackingProvider để các component con có thể truy cập vào context
  return (
    <PackingProvider>
      <AppShell />
    </PackingProvider>
  );
}