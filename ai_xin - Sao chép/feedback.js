'use strict';
const form = document.getElementById('reportForm');
form.addEventListener('submit', event => {
  event.preventDefault();
  const report = [
    'LUNA Alpha 0.3.0',
    'Thời điểm: ' + new Date().toISOString(),
    'Trình duyệt: ' + navigator.userAgent,
    'Mức ảnh hưởng: ' + document.getElementById('severity').value,
    'Vấn đề: ' + document.getElementById('problem').value.trim(),
    'Các bước: ' + (document.getElementById('steps').value.trim() || '(chưa ghi)'),
    'Kết quả mong đợi: ' + (document.getElementById('expected').value.trim() || '(chưa ghi)')
  ].join('\n\n');
  document.getElementById('reportText').textContent = report;
  const blob = new Blob([report], { type:'text/plain;charset=utf-8' });
  const link = document.getElementById('downloadReport');
  if (link.dataset.url) URL.revokeObjectURL(link.dataset.url);
  link.href = URL.createObjectURL(blob);
  link.dataset.url = link.href;
  document.getElementById('result').hidden = false;
  document.getElementById('result').scrollIntoView({ behavior:'smooth' });
});
