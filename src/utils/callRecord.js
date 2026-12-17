/**
 * Tải file ghi âm từ /restful/playrecord.
 * Cuộc gọi không có ghi âm thì BE trả JSON ({ status: 300 }) thay vì file âm thanh,
 * nên phải kiểm tra trước khi lưu.
 * Trả về true nếu đã tải, false nếu không có file ghi âm. Lỗi mạng thì throw.
 */
export async function downloadCallRecord(recordUrl, filename) {
  const response = await fetch(recordUrl)
  const type = (response.headers.get('Content-Type') || '').toLowerCase()
  if (!response.ok || /json|text\//.test(type)) return false

  const blob = await response.blob()
  if (!blob.size) return false

  const objectUrl = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => window.URL.revokeObjectURL(objectUrl), 1000)
  return true
}
