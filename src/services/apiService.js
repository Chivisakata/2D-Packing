import { SHAPE_CONFIG, DEFAULT_SHAPE, MAX_DIMENSION } from '../constants/shapes';

const API_BASE_URL = 'https://localhost:7187/api';

const STRATEGY_TO_TYPE = {
  REMAINDER_OPTIMAL: 1,
  BALANCED_DISTRIBUTION: 2
};

// Chuẩn hóa 1 box từ BE (PascalCase hoặc camelCase) về 1 chuẩn camelCase duy nhất
const round2 = (num) => Math.round((Number(num) || 0) * 100) / 100; 
//Khử sai số dấu phẩy dùng cho kích thước
const round4 = (num) => Math.round((Number(num) || 0) * 10000) / 10000; 
//khử sai số dấu phẩy dùng cho tọa độ, tránh lỗi hiển thị khi zoom
const clampDim = (num, fallback = 1) => {
  const parsed = Number(num);
  //chuyển đổi về chuẩn số
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.min(MAX_DIMENSION, round2(parsed));
  //Number.isFinite(parsed) kiểm tra số có hữu hạn không
  //nếu không phải số hữu hạn hoặc nhỏ hơn hoặc bằng 0 thì trả về fallback, nếu hợp lệ thì trả về giá trị đã được làm tròn và giới hạn bởi MAX_DIMENSION

};

function normalizeBox(box = {}) {
  //nhận vào đối tượng JSON trả về từ BE chứa các boundbox
  const isRotated = Boolean(box.IsRotated ?? box.isRotated ?? false);
  const rawW = round2(box.Width ?? box.width ?? 0);
  const rawH = round2(box.Height ?? box.height ?? 0);
  const part = box.CuttingPart ?? box.cuttingPart ?? {};
  //Lưu để gọi lại các lần bên dưới 

  return {
    x: round4(box.X ?? box.x ?? 0),
    y: round4(box.Y ?? box.y ?? 0),
    width: isRotated ? rawH : rawW,
    height: isRotated ? rawW : rawH,
    //đảo chiều nếu có cờ isRotated
    stockSheetId: Number(box.sTockSheetID ?? box.STockSheetID ?? box.stockSheetId ?? 1),
    isRotated,
    cuttingPart: {
      id: part.ID ?? part.id,
      //lấy id
      shape: part.Shape ?? part.shape ?? part.$type,
      //lấy tên loại hình
      sideLength: part.SideLength !== undefined ? round2(part.SideLength) : part.sideLength !== undefined ? round2(part.sideLength) : undefined,
      //lục giác đều có cạnh, nếu không có thì undefined
      radius: part.Radius !== undefined ? round2(part.Radius) : part.radius !== undefined ? round2(part.radius) : undefined,
      //hình tròn có bán kính, nếu không có thì undefined
      radiusX: part.RadiusX !== undefined ? round2(part.RadiusX) : part.radiusX !== undefined ? round2(part.radiusX) : undefined,
      //ellipse trục X, nếu không có thì undefined
      radiusY: part.RadiusY !== undefined ? round2(part.RadiusY) : part.radiusY !== undefined ? round2(part.radiusY) : undefined,
      //ellipse trục Y, nếu không có thì undefined
      majorAxis: part.MajorAxis !== undefined ? round2(part.MajorAxis) : part.majorAxis !== undefined ? round2(part.majorAxis) : undefined,
      //ellipse trục lớn, nếu không có thì undefined
      minorAxis: part.MinorAxis !== undefined ? round2(part.MinorAxis) : part.minorAxis !== undefined ? round2(part.minorAxis) : undefined,
      //ellipse trục nhỏ, nếu không có thì undefined
      width: part.Width !== undefined ? round2(part.Width) : part.width !== undefined ? round2(part.width) : undefined,
      //hình chữ nhật có chiều rộng, nếu không có thì undefined
      height: part.Height !== undefined ? round2(part.Height) : part.height !== undefined ? round2(part.height) : undefined
      //hình chữ nhật có chiều cao, nếu không có thì undefined
    }
  };
}
// Chuẩn hóa bản ghi lịch sử từ BE về camelCase và kẹp kích thước không vượt MAX_DIMENSION

function normalizeHistory(h = {}) {
  const inputData = h.inputData ?? h.InputData ?? {};
  const resultData = h.resultData ?? h.ResultData ?? {};
  //lấy dữ liệu đầu vào và kết quả từ BE, nếu không có thì mặc định là object rỗng

  const rawItems = inputData.items ?? inputData.Items ?? [];
  const rawContainers = inputData.containers ?? inputData.Containers ?? [];
  //lấy mảng items và containers từ dữ liệu đầu vào, nếu không có thì mặc định là mảng rỗng

  const items = rawItems.map((item) => {
    const clampedDims = Object.fromEntries(
      Object.entries(item.dimensions || {}).map(([k, v]) => [k, clampDim(v, 1)])
      //Chuyển một Object thành một Mảng 2 chiều chứa các cặp [key, value] và duyệt từng cặp để áp dụng hàm clampDim cho các giá trị, sau đó chuyển lại thành Object
    );
    return { ...item, dimensions: clampedDims };
  });
  //gọi clampDim cho từng kích thước của từng item để đảm bảo không vượt quá MAX_DIMENSION và không nhỏ hơn 1, sau đó trả về một mảng các item đã được chuẩn hóa.

  const containers = rawContainers.map((c) => ({
    ...c,
    width: clampDim(c.width, 800),
    height: clampDim(c.height, 800)
  }));
  //gọi clampDim cho từng kích thước của từng container để đảm bảo không vượt quá MAX_DIMENSION và không nhỏ hơn 800, sau đó trả về một mảng các container đã được chuẩn hóa.

  const strategy = inputData.strategy ?? inputData.Strategy ?? 'REMAINDER_OPTIMAL';
  const sawKerf = Number(inputData.sawKerf ?? inputData.SawKerf ?? 0);

  const rawBoxes = resultData.placedBoxes ?? resultData.PlacedBoxes ?? (Array.isArray(resultData) ? resultData : []);
  const rawActiveContainers = resultData.containers ?? resultData.Containers ?? containers;
  const activeContainers = rawActiveContainers.map((c) => ({
    ...c,
    width: clampDim(c.width, 800),
    height: clampDim(c.height, 800)
  }));
  //gọi clampDim cho từng kích thước của từng active container để đảm bảo không vượt quá MAX_DIMENSION và không nhỏ hơn 800, sau đó trả về một mảng các active container đã được chuẩn hóa.

  return {
    historyId: h.historyId ?? h.HistoryId,
    title: h.title ?? h.Title ?? 'Sơ đồ cắt phôi',
    createdAt: h.createdAt ?? h.CreatedAt,
    items,
    containers,
    strategy,
    sawKerf,
    //gọi normalizeBox cho từng box trong mảng placedBoxes để chuẩn hóa dữ liệu, nếu không có thì trả về mảng rỗng.
    placedBoxes: Array.isArray(rawBoxes) ? rawBoxes.map(normalizeBox) : [],
    activeContainers
  };
}
//trả về một object chứa các thông tin đã được chuẩn hóa từ bản ghi lịch sử, bao gồm id, tiêu đề, thời gian tạo, mảng items, mảng containers, chiến lược, sawKerf, mảng placedBoxes đã được chuẩn hóa và mảng activeContainers đã được chuẩn hóa.

export async function calculateLayoutApi(items, containers, strategy, sawKerf = 0) {
  const stockSheets = [];
  let sheetIdCounter = 1;

  containers.forEach((c) => {
    const qty = Number(c.quantity) || 1;
    const width = clampDim(c.width, 1);
    const height = clampDim(c.height, 1);
    const name = c.name || 'Tấm phôi';

    for (let i = 0; i < qty; i++) {
      stockSheets.push({
        ID: sheetIdCounter++,
        //cấp id mới, không dùng id do itemtable và container table tạo
        Width: width,
        Height: height,
        Quantity: 1,
        Name: qty > 1 ? `${name} (#${i + 1})` : name
      });
    }
  });

  if (stockSheets.length === 0) {
    stockSheets.push({ ID: 1, Width: 800, Height: 800, Quantity: 1, Name: 'Tấm A' });
  }

  const cuttingPack = [];
  items.forEach((item) => {
    const qty = Number(item.quantity) || 1;
    const shapeConfig = SHAPE_CONFIG[item.shape] || SHAPE_CONFIG[DEFAULT_SHAPE];
    const serialized = JSON.stringify(shapeConfig.toApiPayload(item.dimensions));
    //serialize thành chuỗi JSON sau đó nhét vào cutting pack, để gửi lên BE

    for (let i = 0; i < qty; i++) {
      cuttingPack.push(serialized);
    }
    //nhét vào cutting pack
  });

  const payload = {
    Type: STRATEGY_TO_TYPE[strategy] ?? 1,
    SawKerf: Number(sawKerf) || 0,
    StockSheets: stockSheets,
    CuttingPack: cuttingPack
  };

  const response = await fetch(`${API_BASE_URL}/CalculateLayout`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(errorText || 'Lỗi từ Server');
  }

  const result = await response.json();
  //chuyển đổi JSON về thành object
  const rawBoxes = result?.data || result || [];

  return {
    boxes: Array.isArray(rawBoxes) ? rawBoxes.map(normalizeBox) : [],
    sheets: stockSheets.map((s) => ({
      id: s.ID,
      name: s.Name,
      width: s.Width,
      height: s.Height,
      quantity: 1
    }))
  };
  //kết quả trả về cuối cùng của api
}

export async function registerApi(email, password) {
  const response = await fetch(`${API_BASE_URL}/Auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'Đăng ký thất bại!');
  return data;
}

export async function loginApi(email, password) {
  const response = await fetch(`${API_BASE_URL}/Auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'Đăng nhập thất bại!');
  return data;
}

export async function saveHistoryApi(userId, title, inputData, resultData) {
  const response = await fetch(`${API_BASE_URL}/History/save`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, title, inputData, resultData })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'Lưu lịch sử thất bại!');
  return data;
}

export async function deleteHistoryApi(historyId) {
  const response = await fetch(`${API_BASE_URL}/History/${historyId}`, {
    method: 'DELETE'
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'Xóa lịch sử thất bại!');
  return data;
}

export async function getUserHistoriesApi(userId) {
  const response = await fetch(`${API_BASE_URL}/History/user/${userId}`);
  const data = await response.json();
  if (!response.ok) throw new Error('Không thể tải lịch sử!');
  return Array.isArray(data) ? data.map(normalizeHistory) : [];
}