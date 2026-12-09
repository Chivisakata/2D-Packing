import React from 'react';

export const DEFAULT_SHAPE = 'RECTANGLE';
export const MAX_DIMENSION = 1000000;

const clampDimension = (val, fallback = 100) => {
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return fallback;
  return Math.min(MAX_DIMENSION, num);
};
//clamdim cho từng item trong shape config

export const SHAPE_CONFIG = {
  RECTANGLE: {
    id: 'RECTANGLE',
    name: 'Hình chữ nhật',
    defaultDimensions: { w: 100, h: 100 },
    fields: [
      { key: 'w', width: 68 },
      { key: 'h', width: 68, separator: 'x' }
    ],
    toApiPayload: (dims) => ({
      ShapeName: 'Rectangle',
      Width: clampDimension(dims?.w, 100),
      Height: clampDimension(dims?.h, 100)
    })
  },
  CIRCLE: {
    id: 'CIRCLE',
    name: 'Hình tròn',
    defaultDimensions: { d: 100 },
    fields: [
      { key: 'd', prefix: 'Ø:', width: 76 }
    ],
    toApiPayload: (dims) => ({
      ShapeName: 'Circle',
      Radius: clampDimension(dims?.d, 100) / 2
    })
  },
  HEXAGON: {
    id: 'HEXAGON',
    name: 'Lục giác đều',
    defaultDimensions: { a: 100 },
    fields: [
      { key: 'a', prefix: 'Cạnh:', width: 76 }
    ],
    toApiPayload: (dims) => ({
      ShapeName: 'RegularHexagon',
      SideLength: clampDimension(dims?.a, 100)
    })
  },
  ELLIPSE: {
    id: 'ELLIPSE',
    name: 'Ellipse',
    defaultDimensions: { rx: 100, ry: 150 },
    fields: [
      { key: 'rx', width: 68 },
      { key: 'ry', width: 68, separator: 'x' }
    ],
    toApiPayload: (dims) => ({
      ShapeName: 'Ellipse',
      MajorAxis: clampDimension(dims?.rx, 100),
      MinorAxis: clampDimension(dims?.ry, 100)
    })
  }
};

export const SHAPE_LIST = Object.values(SHAPE_CONFIG);
//chuyển đổi shape config thành mảng

// Nhận diện loại hình chuẩn từ dữ liệu đã chuẩn hóa của apiService
export function detectShapeId(cuttingPart = {}) {
  const rawShape = cuttingPart.shape ?? '';
  const shapeStr = String(rawShape).toLowerCase();

  if (cuttingPart.sideLength !== undefined || shapeStr.includes('hexagon') || rawShape === 3 || rawShape === 5) {
    return 'HEXAGON';
  }
  if (
    cuttingPart.radiusX !== undefined ||
    cuttingPart.majorAxis !== undefined ||
    shapeStr.includes('ellipse') ||
    rawShape === 4 ||
    rawShape === 6
  ) {
    return 'ELLIPSE';
  }
  if (
    (cuttingPart.radius !== undefined && cuttingPart.radiusX === undefined) ||
    shapeStr.includes('circle') ||
    rawShape === 2
  ) {
    return 'CIRCLE';
  }
  return 'RECTANGLE';
}

// Mô tả ngắn gọn hiển thị trong danh sách chi tiết trên tấm
const fmt = (n) => Number((Number(n) || 0).toFixed(2));

export function getBoxDescription(box) {
  const { width: w, height: h, cuttingPart = {} } = box;
  //sao chép dữ liệu từ box để lấy width, height và cuttingPart
  const shapeId = detectShapeId(cuttingPart);
  //goi hàm detectShapeId để xác định loại hình dạng dựa trên cuttingPart

  switch (shapeId) {
    case 'HEXAGON': {
      const side = cuttingPart.sideLength ?? Math.min(w, h) / 2;
      return `Lục giác đều (cạnh ${fmt(side)} cm)`;
    }
    case 'ELLIPSE':
      return `Ellipse (${fmt(w)}×${fmt(h)} cm)`;
    case 'CIRCLE':
      return `Hình tròn (Ø ${fmt(Math.min(w, h))} cm)`;
    default:
      return `Hình chữ nhật (${fmt(Math.min(w, h))}×${fmt(Math.max(w, h))} cm)`;
  }
}

// Vẽ SVG tương ứng cho từng hình
export function renderShapeSvg(box, index, color) {
  const { x, y, width: w, height: h, isRotated, cuttingPart = {} } = box;
  const shapeId = detectShapeId(cuttingPart);

  const commonProps = {
    fill: color,
    fillOpacity: '0.92',
    stroke: '#0f172a',
    strokeOpacity: '0.8',
    strokeWidth: '0.5',
    vectorEffect: 'non-scaling-stroke'
    //không scale stroke khi zoom
  };

  if (shapeId === 'HEXAGON') {
    const cx = x + w / 2;
    const cy = y + h / 2;
    //lấy tâm lục giác dựa trên tọa độ x, y và kích thước w, h
    const rx = isRotated ? w / Math.sqrt(3) : w / 2;
    const ry = isRotated ? h / 2 : h / Math.sqrt(3);
    const angleOffset = isRotated ? Math.PI / 2 : 0;
    //nếu không xoay, chiều rộng khung bao bằng khoảng cách 2 đỉnh trái phải, chiều cao bằng 2 cạnh song song, đỉnh đầu tiên nằm bên phải
    //nếu xoay 90 độ, chiều rộng khung bao bằng khoảng cách 2 cạnh song song, chiều cao bằng khoảng cách 2 đỉnh trên dưới, đỉnh đầu tiên nằm trên cùng

    const points = Array.from({ length: 6 }, (_, i) => {
      const angle = (Math.PI / 3) * i + angleOffset;
      return `${(cx + rx * Math.cos(angle)).toFixed(2)},${(cy + ry * Math.sin(angle)).toFixed(2)}`;
      //Công thức lượng giác cơ bản chuyển từ tọa độ cực (bán kính, góc) sang tọa độ Đề-các (X, Y) trên mặt phẳng. Hàm .toFixed(2) làm tròn 2 chữ số thập phân
    }).join(' ');
    // tính tọa độ 6 đỉnh 
    //mỗi đỉnh cách nhau 60 độ 
    //nối tất cả các đỉnh bằng dấu cách để tạo thành chuỗi điểm cho polygon

    return <polygon key={index} points={points} {...commonProps} />;
    // trả về thẻ polygon, nối các đỉnh bằng thuộc tính points, áp dụng các thuộc tính chung
    //key là thuộc tính quan trọng trong React để xác định duy nhất mỗi phần tử trong danh sách
    
  }

  if (shapeId === 'ELLIPSE') {
    return (
      <ellipse
        key={index}
        cx={x + w / 2}
        cy={y + h / 2}
        rx={w / 2}
        ry={h / 2}
        {...commonProps}
      />
    );
  }

  if (shapeId === 'CIRCLE') {
    return (
      <circle
        key={index}
        cx={x + w / 2}
        cy={y + h / 2}
        r={Math.min(w, h) / 2}
        {...commonProps}
      />
    );
  }

  return <rect key={index} x={x} y={y} width={w} height={h} {...commonProps} />;
}