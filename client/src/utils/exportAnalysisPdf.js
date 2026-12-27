import html2canvas from 'html2canvas'
import { jsPDF } from 'jspdf'

export async function exportElementToPdf(element, filename) {
  const exportRoot = element.cloneNode(true)
  exportRoot.querySelectorAll(
    '.analysis-page-header,'
    + '.analysis-property-picker,'
    + '.analysis-autosave,'
    + '.analysis-export-button,'
    + '.analysis-feedback',
  ).forEach(node => node.remove())

  exportRoot.style.position = 'fixed'
  exportRoot.style.inset = '0 auto auto -10000px'
  exportRoot.style.width = '1100px'
  exportRoot.style.maxWidth = '1100px'
  exportRoot.style.margin = '0'
  exportRoot.style.padding = '24px'
  exportRoot.style.direction = 'rtl'
  exportRoot.style.background = '#ffffff'
  exportRoot.style.maxHeight = 'none'
  exportRoot.style.overflow = 'visible'
  document.body.appendChild(exportRoot)

  let canvas
  try {
    canvas = await html2canvas(exportRoot, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
      width: 1100,
      windowWidth: 1100,
    })
  } finally {
    exportRoot.remove()
  }

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  })

  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()
  const margin = 5
  const usableWidth = pageWidth - margin * 2
  const usableHeight = pageHeight - margin * 2
  const segmentHeight = Math.floor(canvas.width * usableHeight / usableWidth)
  const pageCount = Math.ceil(canvas.height / segmentHeight)

  for (let page = 0; page < pageCount; page += 1) {
    if (page > 0) pdf.addPage()

    const sourceY = page * segmentHeight
    const sourceHeight = Math.min(segmentHeight, canvas.height - sourceY)
    const pageCanvas = document.createElement('canvas')
    pageCanvas.width = canvas.width
    pageCanvas.height = sourceHeight

    const context = pageCanvas.getContext('2d')
    context.drawImage(
      canvas,
      0,
      sourceY,
      canvas.width,
      sourceHeight,
      0,
      0,
      canvas.width,
      sourceHeight,
    )

    const renderedHeight = usableWidth * sourceHeight / canvas.width
    pdf.addImage(
      pageCanvas.toDataURL('image/jpeg', 0.92),
      'JPEG',
      margin,
      margin,
      usableWidth,
      renderedHeight,
    )
  }

  pdf.save(filename)
}
