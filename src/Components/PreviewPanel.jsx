import React, { useState, useRef, useEffect, useMemo } from 'react';
import { usePacking } from '../context/PackingContext';
import { getBoxDescription, renderShapeSvg } from '../constants/shapes';
import { exportLayoutToPdf } from '../utils/pdfExport';
import './PreviewPanel.css';

const AUTO_COLORS = [
  '#3b82f6', '#10b981', '#f59e0b', '#ef4444',
  '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16',
  '#f97316', '#14b8a6', '#6366f1', '#a855f7'
];

// Không gian tọa độ chuẩn của SVG để tránh giới hạn float/CTM của trình duyệt
const SVG_RENDER_BASE = 1000;
//hàm lấy kích thước 1 ô lưới dựa trên kích thước lớn nhất của tấm và số ô lưới mục tiêu (mặc định là 25).
function getAdaptiveGridStep(maxDimension, targetCells = 25) {
  if (!maxDimension || maxDimension <= 0) return 10;
  const rawStep = maxDimension / targetCells;
  //chia lấy bước thô
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep) + 1e-9));
  //tính xem 32 lớn cỡ 10 mũ mấy, lấy phần nguyên của số mũ đó
  //lấy 10 mũ ngươc lại cho số nguyên mới có -> hàng chục của rawStep
  //+ 1e-9 để khử sai số dấu phẩy, để math.floor không bị trừ 1 khi log10 ra đúng bậc
  //tính xem số đầu vào đi cùng với hàng chục trăm hay nghìn
  const normalized = rawStep / magnitude;
  //chia lấy phần nguyên của rawStep cho hàng chục, ví dụ 32 / 10 = 3.2, 320 / 100 = 3.2, 3200 / 1000 = 3.2


  let niceFactor = 10;
  if (normalized <= 1.5) niceFactor = 1;
  else if (normalized <= 3.5) niceFactor = 2;
  else if (normalized <= 7.5) niceFactor = 5;
  //chọn hệ số làm tròn để có bước lưới đẹp hơn, ví dụ 1, 2, 5, 10, 20, 50, 100...
 
  return Math.max(1, niceFactor * magnitude);
  //sau đó trả lại phần chục hoặc trăm hoặc nghìn tương ứng với số đầu vào ban đầu
  //kết quả thu được là một số đẹp, ví dụ 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000...


}

export default function PreviewPanel() {
  const { activeContainers: containers, placedBoxes, loading, userSession, showToast } = usePacking();

  const [selectedSheetIndex, setSelectedSheetIndex] = useState(0);
  const [showPackedDropdown, setShowPackedDropdown] = useState(false);

  const exportRef = useRef(null);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowPackedDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);
  //lắng nghe sự kiện click chuột ra ngoài dropdown để đóng dropdown khi click ra ngoài

  const hasResults = placedBoxes.length > 0 && containers.length > 0;
  //kiểm tra xem có kết quả xếp chưa, nếu có thì mới hiển thị tấm và chi tiết
  const safeSheetIndex = selectedSheetIndex < containers.length ? selectedSheetIndex : 0;
  //nếu selectedSheetIndex vượt quá số lượng tấm, thì mặc định chọn tấm đầu tiên
  const currentSheet = hasResults ? containers[safeSheetIndex] : null;
  //lấy tấm hiện tại dựa trên selectedSheetIndex, nếu không có kết quả thì currentSheet = null
  const sheetW = currentSheet ? Number(currentSheet.width) || 800 : 800;
  //lấy chiều rộng tấm hiện tại, nếu không có kết quả thì mặc định là 800
  const sheetH = currentSheet ? Number(currentSheet.height) || 800 : 800;
  //lấy chiều cao tấm hiện tại, nếu không có kết quả thì mặc định là 800
  const currentSheetId = currentSheet?.id ?? safeSheetIndex + 1;
  //lấy id của tấm hiện tại, nếu không có kết quả thì mặc định là safeSheetIndex + 1

  const currentSheetBoxes = useMemo(
    () => (hasResults ? placedBoxes.filter((box) => box.stockSheetId === currentSheetId) : []),
    [hasResults, placedBoxes, currentSheetId]
  );
  //lọc riêng ra những chi tiết thuôc tấm phôi đang được chọn

  //hàm lấy danh sách chi tiết trên tấm hiện tại
  const packedSummary = useMemo(() => {
    const counts = new Map();
    //tạo dữ liệu dạng key-value để đếm số lượng chi tiết cùng loại trên tấm hiện tại
    currentSheetBoxes.forEach((box) => {
      const label = getBoxDescription(box);
      counts.set(label, (counts.get(label) || 0) + 1);
      //đếm số lần xuất hiện của chi tiết đó
    });
    return Array.from(counts.entries());
    // chuyển đổi Map thành mảng các cặp [label, count] để hiển thị trong dropdown
  }, [currentSheetBoxes]);
  //use memo để tính toán danh sách chi tiết đã xếp trên tấm hiện tại, tránh tính toán lại khi không cần thiết


  //hàm cấp màu cho kích thước khác nhau 
  const sizeColorMap = useMemo(() => {
    const map = new Map();
    placedBoxes.forEach(({ width: w, height: h }) => {
      if (!w || !h) return;
      const key = `${Math.min(w, h)}x${Math.max(w, h)}`;
      //cạnh nhỏ luôn đứng trước
      if (!map.has(key)) {
        map.set(key, AUTO_COLORS[map.size % AUTO_COLORS.length]);
        //nếu vượt 12 loại màu thì tự động chia phần dư để đổi sang màu khác
      }
    });
    return map;
  }, [placedBoxes]);

  //tính tổng diện tích sử dụng
  let usedArea = 0;
  for (const box of currentSheetBoxes) {
  const boxArea = box.width * box.height;
  usedArea += boxArea;
  }
  //làm tròn diện tích sử dụng
  const roundedUsedArea = Math.round(usedArea * 100) / 100;
  //diện tích tấm phôi
  const totalSheetArea = sheetW * sheetH;
  //hiệu xuất bằng diện tích sử dụng chia diện tích phôi
  const efficiency = hasResults && totalSheetArea > 0
    ? ((usedArea / totalSheetArea) * 100).toFixed(2)
    : '0.00';

    //hàm xuất pdf
 const handleExportPDF = async () => {
    if (!userSession) {
      showToast('Bạn cần phải đăng nhập để xuất file PDF!', 'warning');
      return;
    }
    try {
      await exportLayoutToPdf({
        element: exportRef.current,
        sheetW,
        sheetH,
        gridStep: gridStepCm,
        sheetName: currentSheet?.name || `Tam ${safeSheetIndex + 1}`
      });
    } catch (error) {
      console.error('Lỗi xuất PDF:', error);
      showToast(`Không thể xuất PDF: ${error.message || 'Vui lòng thử lại!'}`, 'error');
    }
  };

  // Quy đổi toàn bộ kích thước thực (cm) sang không gian vẽ chuẩn 0..1000
  const maxDim = Math.max(sheetW, sheetH);
  //lấy chiều dài lớn nhất
  const renderScale = SVG_RENDER_BASE / maxDim;
  //tính hệ số thu phóng bằng 1000/ maxdim, 
  const renderW = sheetW * renderScale;
  //nhân với tỉ lệ
  const renderH = sheetH * renderScale;
  //nhân với tỉ lệ
  const pad = SVG_RENDER_BASE * 0.01;
  //khoảng trống lề bao quanh phôi

  const gridStepCm = getAdaptiveGridStep(maxDim);
  //gọi hàm getAdaptiveGridStep để tính kích thước 1 ô
  const renderGridStep = gridStepCm * renderScale;
  //nhân với tỉ lệ để hiển thị đồng bộ


  return (
    <div className="right-column">
      <div className="preview-body">
        <div className="preview-header-row">
          <h2 className="preview-title">
            Kết Quả Tối Ưu{' '}
            {loading && <span className="preview-loading-tag">(Đang tính toán...)</span>}
          </h2>
          <span className="grid-scale-badge">
            1 ô lưới = {gridStepCm.toLocaleString('vi-VN')} cm
          </span>
        </div>

        <div id="previewContainer" className="preview-box">
          <div ref={exportRef} className="preview-export-stage">
            <svg
              id="canvasSheet"
              className="preview-canvas"
              width="100%"
              height="100%"
              preserveAspectRatio="xMidYMid meet"
              viewBox={`${-pad} ${-pad} ${renderW + pad * 2} ${renderH + pad * 2}`}
            >
              <defs>
                <pattern
                  id="grid"
                  width={renderGridStep}
                  height={renderGridStep}
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d={`M ${renderGridStep} 0 L 0 0 0 ${renderGridStep}`}
                    fill="none"
                    stroke="#cbd5e1"
                    strokeWidth="1"
                    vectorEffect="non-scaling-stroke"
                  />
                </pattern>
              </defs>
              <rect width={renderW} height={renderH} fill="url(#grid)" />

              <rect
                x="0"
                y="0"
                width={renderW}
                height={renderH}
                fill="none"
                stroke="#0f172a"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
              />

              {currentSheetBoxes.length > 0 ? (
                currentSheetBoxes.map((box, index) => {
                  if (!box.width || !box.height) return null;
                  const sizeKey = `${Math.min(box.width, box.height)}x${Math.max(box.width, box.height)}`;
                  const color = sizeColorMap.get(sizeKey) || AUTO_COLORS[0];
                  const scaledBox = {
                    ...box,
                    x: box.x * renderScale,
                    y: box.y * renderScale,
                    width: box.width * renderScale,
                    height: box.height * renderScale
                  };
                  return renderShapeSvg(scaledBox, index, color);
                })
              ) : (
                <text
                  x={renderW / 2}
                  y={renderH / 2}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="#94a3b8"
                  fontSize={Math.max(renderH * 0.032, 14)}
                  fontWeight="600"
                >
                  {loading
                    ? 'Đang xử lý thuật toán...'
                    : hasResults
                      ? 'Tấm phôi này chưa được sử dụng'
                      : 'Nhấn "BẮT ĐẦU TỐI ƯU" để hiển thị sơ đồ cắt'}
                </text>
              )}
            </svg>
          </div>
        </div>
      </div>

      <div className="stats-footer">
        <div className="stats-group">
          <label className="stats-label">Hiển thị tấm kết quả:</label>
          <div className="stats-select-wrapper">
            <i className="fa-solid fa-layer-group stats-select-icon"></i>
            <select
              className="stats-select"
              value={safeSheetIndex}
              onChange={(e) => setSelectedSheetIndex(Number(e.target.value))}
            >
              {(hasResults ? containers : []).map((c, idx) => (
                <option key={c.id || idx} value={idx}>
                  {c.name || `Tấm ${idx + 1}`} ({c.width}x{c.height} cm)
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="stats-group" ref={dropdownRef}>
          <label className="stats-label">Chi tiết trên tấm này:</label>
          <button
            type="button"
            className="stats-unpacked-btn"
            onClick={() => setShowPackedDropdown((prev) => !prev)}
          >
            <span className="unpacked-text">
              <i className="fa-solid fa-circle-check packed-icon"></i>
              <span>{currentSheetBoxes.length} chi tiết đã xếp</span>
            </span>
            <i className="fa-solid fa-chevron-down chevron-icon"></i>
          </button>

          {showPackedDropdown && (
            <div className="unpacked-dropdown">
              <div className="unpacked-dropdown-header">Danh sách chi tiết đã xếp trên tấm</div>
              {packedSummary.length > 0 ? (
                packedSummary.map(([label, count]) => (
                  <div key={label} className="unpacked-item packed-item">
                    <span>• {label}</span>
                    <span className="packed-item-count">x{count}</span>
                  </div>
                ))
              ) : (
                <div className="packed-empty">Chưa có chi tiết nào trên tấm này</div>
              )}
            </div>
          )}
        </div>

        <div className="stats-group">
          <label className="stats-label">Diện tích sử dụng:</label>
         <div className="area-row">
            <span className="area-value">{roundedUsedArea.toLocaleString()} cm²</span>
            <span className="area-efficiency">({efficiency}%)</span>
          </div>
        </div>

        <div className="stats-group stats-group--end">
          <label className="stats-label stats-label--hidden">Xuất File</label>
          <button
            type="button"
            className="btn-export-pdf"
            onClick={handleExportPDF}
            disabled={!hasResults}
          >
            <i className="fa-solid fa-file-pdf"></i> Xuất PDF
          </button>
        </div>
      </div>
    </div>
  );
}