import { StrictMode } from 'react' // trình kiểm tra lỗi của react khi đóng gói tự mất
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom' // Thư viện quản lý routing trong ứng dụng React chặn trình duyệt làm mới trang

import './index.css'
import App from './App.jsx'
// Lấy phần tử theo id và render ứng dụng React vào đó
createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* Bọc toàn bộ ứng dụng trong BrowserRouter để quản lý routing */}
    <BrowserRouter>
      <App /> {/* các hàm đều được gọi ra dưới dạng thẻ đóng */}
    </BrowserRouter> 
  </StrictMode>,
)