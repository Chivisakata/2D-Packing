import React, { createContext, useContext, useState, useCallback } from 'react';
import { DEFAULT_SHAPE, SHAPE_CONFIG, MAX_DIMENSION } from '../constants/shapes';
import { calculateLayoutApi, saveHistoryApi } from '../services/apiService';

const PackingContext = createContext(null);
// Tạo một context để chia sẻ trạng thái và hàm xử lý giữa các component trong ứng dụng đóng gói 2D.

const createDefaultItems = () => [
  {
    id: Date.now() + 1,
    shape: DEFAULT_SHAPE,
    dimensions: { ...SHAPE_CONFIG[DEFAULT_SHAPE].defaultDimensions },
    quantity: 5
  }
];

const createDefaultContainers = () => [
  { id: Date.now(), name: 'Tấm A', width: 800, height: 800, quantity: 1 }
];

const expandContainers = (list = []) => {
  const expanded = [];
  let sheetIdCounter = 1;
  //tạo mảng cho từng tấm phôi riêng lẻ

  list.forEach((c) => {
    const qty = Number(c.quantity) || 1;
    const width = Math.min(MAX_DIMENSION, Number(c.width) || 800);
    const height = Math.min(MAX_DIMENSION, Number(c.height) || 800);
    const name = c.name || 'Tấm phôi';

    for (let i = 0; i < qty; i++) {
      expanded.push({
        id: sheetIdCounter++,
        name: qty > 1 ? `${name} (#${i + 1})` : name,
        width,
        height,
        quantity: 1
      });
    }
  });
  //tạo ra từng tấm phôi riêng lẻ dựa trên số lượng của từng tấm trong danh sách ban đầu, mỗi tấm được gán một id duy nhất và tên hiển thị.

  return expanded;
};

export function PackingProvider({ children }) {
  const [userSession, setUserSession] = useState(() => {
    const saved = localStorage.getItem('userSession');
    if (!saved) return null;
    try {
      return JSON.parse(saved);
    } catch {
      localStorage.removeItem('userSession');
      return null;
    }
  });
  //cho đoạn khởi tạo session từ localStorage để giữ trạng thái đăng nhập của người dùng khi tải lại trang
  //đặt chúng vào useState để React quản lý trạng thái của chúng và không bị gọi lại khi component re-render
  //children là các component con được bọc bởi PackingProvider, cho phép chúng truy cập vào context và sử dụng các giá trị và hàm xử lý được cung cấp.

  const [toast, setToast] = useState(null);
  const [items, setItems] = useState(createDefaultItems);
  const [containers, setContainers] = useState(createDefaultContainers);
  const [activeContainers, setActiveContainers] = useState([]);
  const [strategy, setStrategy] = useState('REMAINDER_OPTIMAL');
  const [sawKerf, setSawKerf] = useState(0);
  const [placedBoxes, setPlacedBoxes] = useState([]);
  const [loading, setLoading] = useState(false);
  //set loading để vô hiệu hóa nút tối ưu hóa trong khi đang tính toán, tránh việc người dùng nhấn nhiều lần gây ra lỗi hoặc kết quả không chính xác.

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

const login = useCallback((user) => {
    localStorage.setItem('userSession', JSON.stringify(user));
    setUserSession(user);
    showToast('Đăng nhập thành công!', 'success');
  }, [showToast]);
  const logout = useCallback(() => {
    localStorage.removeItem('userSession');
    setUserSession(null);
    showToast('Đăng xuất thành công!', 'success');
  }, [showToast]);

  const handleReset = useCallback(() => {
    setItems(createDefaultItems());
    setContainers(createDefaultContainers());
    setActiveContainers([]);
    setStrategy('REMAINDER_OPTIMAL');
    setSawKerf(0);
    setPlacedBoxes([]);
  }, []);

  const handleOptimize = useCallback(async () => {
    setLoading(true);
    try {
      const { boxes, sheets } = await calculateLayoutApi(
        items,
        containers,
        strategy,
        Number(sawKerf) || 0
      );
      setActiveContainers(sheets);
      setPlacedBoxes(boxes);
    } catch (err) {
      showToast(`Không thể tính toán tối ưu: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  }, [items, containers, strategy, sawKerf, showToast]);

  const handleSaveHistory = useCallback(async () => {
  if (!userSession?.userId) {
    showToast('Bạn cần đăng nhập để lưu kết quả!', 'warning');
    return;
  }
  //dùng ? để kiểm tra userSession có tồn tại và có userId hay không, nếu không thì hiển thị thông báo yêu cầu đăng nhập.

  try {
    const now = new Date();
    const title = `Sơ đồ cắt phôi ngày ${now.toLocaleDateString('vi-VN')} ${now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`;

    // Tráo ngược lại kích thước gốc cho các chi tiết đã xoay để khớp với format gốc từ API
    const rawPlacedBoxes = placedBoxes.map((box) =>
      box.isRotated
        ? { ...box, width: box.height, height: box.width }
        : box
    );

    await saveHistoryApi(
      userSession.userId,
      title,
      { items, containers, strategy, sawKerf: Number(sawKerf) || 0 },
      { placedBoxes: rawPlacedBoxes, containers: activeContainers }
    );
    showToast('Đã lưu lịch sử cắt thành công!', 'success');
  } catch (err) {
    showToast(`Không thể lưu kết quả: ${err.message}`, 'error');
  }
}, [userSession, items, containers, strategy, sawKerf, placedBoxes, activeContainers, showToast]);

  const handleLoadHistory = useCallback((history) => {
    setItems(history.items);
    setContainers(history.containers);
    setStrategy(history.strategy);
    setSawKerf(history.sawKerf ?? 0);
    setPlacedBoxes(history.placedBoxes);

    const activeConts = history.activeContainers.some((c) => Number(c.quantity) > 1)
      ? expandContainers(history.activeContainers)
      : history.activeContainers;
    setActiveContainers(activeConts);
  }, []);

  return (
    <PackingContext.Provider
      value={{
        userSession,
        login,
        logout,
        toast,
        showToast,
        items,
        setItems,
        containers,
        setContainers,
        activeContainers,
        strategy,
        setStrategy,
        sawKerf,
        setSawKerf,
        placedBoxes,
        loading,
        hasResults: placedBoxes.length > 0,
        handleReset,
        handleOptimize,
        handleSaveHistory,
        handleLoadHistory
      }}
    >
      {children}
    </PackingContext.Provider>
  );
}

export function usePacking() {
  const ctx = useContext(PackingContext);
  if (!ctx) throw new Error('usePacking phải được dùng bên trong PackingProvider');
  return ctx;
}