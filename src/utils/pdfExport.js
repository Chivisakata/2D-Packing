import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

//Khử dấu tiếng Việt
const removeAccents = (str = '') =>
  String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');

export async function exportLayoutToPdf({ element, sheetW, sheetH, sheetName, gridStep }) {
  if (!element) return;

  const canvas = await html2canvas(element, {
    scale: 1.5,
    useCORS: true,
    backgroundColor: '#ffffff',
    logging: false
  });

  const imgData = canvas.toDataURL('image/jpeg', 0.7);
  //xuất ảnh vừa chụp thành JPEG
  const pdf = new jsPDF({
    orientation: sheetW >= sheetH ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true
  });

  const pdfWidth = pdf.internal.pageSize.getWidth();
  //lấy chiều rộng thực của tờ a4
  const pdfHeight = pdf.internal.pageSize.getHeight();
  //lấy chiều cao thực của tờ a4
  const ratio = Math.min((pdfWidth - 30) / canvas.width, (pdfHeight - 44) / canvas.height);
  //-30 lề ngang và 44 lề dọc 

  const finalWidth = canvas.width * ratio;
  const finalHeight = canvas.height * ratio;
  const xOffset = (pdfWidth - finalWidth) / 2;
  const safeSheetName = removeAccents(sheetName).toUpperCase();

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(15);
  pdf.text(`SO DO CAT PHOI 2D: ${safeSheetName}`, pdfWidth / 2, 12, { align: 'center' });

  pdf.setFontSize(10);
  pdf.setFont('helvetica', 'normal');
  pdf.text(
    `Kich thuoc phoi: Ngang ${sheetW.toLocaleString('vi-VN')} cm  x  Cao ${sheetH.toLocaleString('vi-VN')} cm`,
    pdfWidth / 2,
    18,
    { align: 'center' }
  );

  if (gridStep) {
    pdf.text(
      `Ty le luoi: 1 o = ${Number(gridStep).toLocaleString('vi-VN')} cm`,
      pdfWidth / 2,
      23,
      { align: 'center' }
    );
  }

  pdf.addImage(imgData, 'JPEG', xOffset, 28, finalWidth, finalHeight);
  //dán ảnh vừa chụp vào pdf
  pdf.save(`So_Do_Cat_${safeSheetName.replace(/\s+/g, '_')}.pdf`);
}