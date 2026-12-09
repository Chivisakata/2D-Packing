import React from 'react';
import { SHAPE_CONFIG, SHAPE_LIST, DEFAULT_SHAPE, MAX_DIMENSION } from '../constants/shapes';
import { usePacking } from '../context/PackingContext';
import './PackingTables.css';

export default function ItemsTable() {
  const { items, setItems } = usePacking();

  const handleAddItem = () => {
    setItems([
      ...items,
      {
        //cú pháp ... gỡ bỏ lớp bọc bên ngoài
        //lấy toàn bộ mảng cũ và thêm 1 phần tử mới vào cuối mảng
        id: Date.now(),
        shape: DEFAULT_SHAPE,
        dimensions: { ...SHAPE_CONFIG[DEFAULT_SHAPE].defaultDimensions },
        quantity: 5
        //tạo ra bản sao độc lập của tượng mặc định là hình chữ nhật để không trỏ trùng một đối tượng
      }
      //không dùng push vì push sẽ thay đổi mảng cũ, React không nhận ra sự thay đổi
    ]);
  };

  const handleDeleteItem = (id) => {
    setItems(items.filter((item) => item.id !== id));
    //lọc ra tất cả các phần tử có id khác với id được truyền vào, tức là xóa phần tử có id đó
  };

  const handleShapeChange = (id, newShape) => {
    const config = SHAPE_CONFIG[newShape] || SHAPE_CONFIG[DEFAULT_SHAPE];
    setItems(
      items.map((item) =>
        item.id === id
          ? { ...item, shape: newShape, dimensions: { ...config.defaultDimensions } }
          : item
          //nếu id trùng thì thay đổi shape và dimensions, còn không thì giữ nguyên
      )
    );
  };

  const handleDimensionChange = (id, key, value) => {
    if (value !== '' && !/^\d*\.?\d{0,2}$/.test(value)) return;
    if (value !== '' && Number(value) > MAX_DIMENSION) return;
    //id = id của item, key = w/h/d/a/rx/ry, value = giá trị mới
    // d*: Phần nguyên — cho phép 0 hoặc nhiều chữ số (0–9)
    // .?: Dấu chấm thập phân — dấu chấm \. có thể xuất hiện 0 hoặc 1 lần
    // d{0,2}: Phần thập phân — sau dấu chấm chỉ được phép nhập từ 0 đến tối đa 2 chữ số  

    setItems(
      items.map((item) =>
        item.id === id
          ? { ...item, dimensions: { ...item.dimensions, [key]: value } }
          : item
          //dùng [key] thay vì key để lấy giá trị bên trong của key, nếu dùng key thì sẽ tạo ra 1 thuộc tính mới tên là key
      )
    );
  };

  //rời khỏi ô nhập liệu
  const handleDimensionBlur = (id, key, value) => {
    //chuyển thành số thực vì thẻ input luôn trả về chuỗi
    const parsed = parseFloat(value);
    const validValue = !isNaN(parsed) && parsed > 0
      ? Math.min(MAX_DIMENSION, Math.round(parsed * 100) / 100)
      : 1;
    //nếu là số và lớn hơn 0 thì làm tròn đến 2 chữ số thập phân, còn không thì gán giá trị mặc định là 1
    setItems(
      items.map((item) =>
        item.id === id
          ? { ...item, dimensions: { ...item.dimensions, [key]: validValue } }
          : item
      )
    );
  };

  const handleQuantityChange = (id, qty) => {
    setItems(
      items.map((item) => {
        if (item.id !== id) return item;
        //chuyển thành số nguyên, nếu là chuỗi rỗng thì giữ nguyên, nếu là số âm thì gán giá trị là 1
        const parsed = qty === '' ? '' : Math.max(1, Math.floor(Number(qty)));
        return { ...item, quantity: parsed };
      })
    );
  };

  const renderDimensionInputs = (item) => {
    const config = SHAPE_CONFIG[item.shape] || SHAPE_CONFIG[DEFAULT_SHAPE];

    return (
      //dùng fragment để không tạo ra thẻ div thừa, tránh ảnh hưởng đến layout
      //render đúng ô nhập liêu cho từng hình
      <div className="flex-center">
        {config.fields.map((field) => (
          <React.Fragment key={field.key}>
            {field.prefix && (
              <span style={{ fontSize: '10px', color: '#94a3b8' }}>{field.prefix}</span>
            )}
            {field.separator && (
              <span style={{ color: '#94a3b8' }}>{field.separator}</span>
            )}
            <input
              type="text"
              inputMode="decimal"
              value={item.dimensions[field.key] ?? ''}
              onChange={(e) => handleDimensionChange(item.id, field.key, e.target.value)}
              onBlur={(e) => handleDimensionBlur(item.id, field.key, e.target.value)}
              onFocus={(e) => e.target.select()}
              className="input-style"
              style={{ width: `${field.width}px` }}
            />
          </React.Fragment>
        ))}
      </div>
    );
  };

  return (
    <div className="packing-card items-card">
      <div>
        <h2 className="card-title">Chi tiết cần cắt</h2>

        <div className="table-wrapper">
          <table className="custom-table">
            <thead>
              <tr>
                <th style={{ textAlign: 'left', width: '140px' }}>Hình dạng</th>
                <th>Thông số (cm)</th>
                <th style={{ width: '64px' }}>Số lượng</th>
                <th style={{ width: '32px' }}></th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td style={{ textAlign: 'left' }}>
                    <select
                      value={item.shape}
                      onChange={(e) => handleShapeChange(item.id, e.target.value)}
                      className="select-style"
                      style={{ width: '100%' }}
                    >
                      {SHAPE_LIST.map((shape) => (
                        <option key={shape.id} value={shape.id}>
                          {shape.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>{renderDimensionInputs(item)}</td>
                  <td>
                    <input
                      type="number"
                      min="1"
                      value={item.quantity ?? ''}
                      onChange={(e) => handleQuantityChange(item.id, e.target.value)}
                      onFocus={(e) => e.target.select()}
                      className="input-style"
                      style={{ width: '48px', fontWeight: 'bold' }}
                    />
                  </td>
                  <td>
                    <button className="btn-delete" onClick={() => handleDeleteItem(item.id)}>
                      <span style={{ fontStyle: 'normal' }}>✕</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'center', paddingTop: '8px' }}>
        <button className="btn-add" onClick={handleAddItem}>
          <span style={{ fontStyle: 'normal' }}>Thêm</span>
        </button>
      </div>
    </div>
  );
}