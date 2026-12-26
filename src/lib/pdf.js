import jsPDF from 'jspdf'
import 'jspdf-autotable'
import { formatCurrency, formatDate, formatPeriod } from './format'

export const generateReceiptPDF = (paymentData, settings) => {
  const doc = new jsPDF()
  
  // Header
  doc.setFillColor(29, 85, 245)
  doc.rect(0, 0, 210, 40, 'F')
  
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(24)
  doc.text(settings.company_name, 20, 20)
  
  doc.setFontSize(12)
  doc.text('RENT PAYMENT RECEIPT', 20, 30)
  
  // Receipt details
  doc.setTextColor(0, 0, 0)
  doc.setFontSize(10)
  
  let yPos = 60
  
  doc.setFontSize(12)
  doc.text('Receipt Details', 20, yPos)
  yPos += 10
  
  doc.setFontSize(10)
  doc.text(`Receipt Number: ${paymentData.referenceNumber || paymentData.id}`, 20, yPos)
  yPos += 7
  doc.text(`Date: ${formatDate(paymentData.payment_date)}`, 20, yPos)
  yPos += 7
  
  // ✅ NEW: Period line (e.g. "Period: Jan 2027")
  if (paymentData.periodMonth) {
    doc.text(`Period: ${paymentData.periodMonth}`, 20, yPos)
    yPos += 15
  } else {
    yPos += 15
  }
  
  // Tenant information
  doc.setFontSize(12)
  doc.text('Tenant Information', 20, yPos)
  yPos += 10
  
  doc.setFontSize(10)
  doc.text(`Name: ${paymentData.tenantName}`, 20, yPos)
  yPos += 7
  doc.text(`Property: ${paymentData.propertyName}`, 20, yPos)
  yPos += 7
  doc.text(`Unit: ${paymentData.unitNumber}`, 20, yPos)
  yPos += 15
  
  // Payment details table
  const tableData = [
    ['Description', 'Amount'],
    ['Monthly Rent', formatCurrency(paymentData.monthlyRent)],
    ['Late Fees', formatCurrency(paymentData.lateFees || 0)],
    ['Other Charges', formatCurrency(paymentData.otherCharges || 0)],
    ['Total Paid', formatCurrency(paymentData.amount)]
  ]
  
  doc.autoTable({
    startY: yPos,
    head: [tableData[0]],
    body: tableData.slice(1),
    theme: 'grid',
    headStyles: { fillColor: [29, 85, 245] },
    styles: { fontSize: 10 }
  })
  
  yPos = doc.lastAutoTable.finalY + 15
  
  // Payment method
  doc.setFontSize(10)
  doc.text(`Payment Method: ${paymentData.paymentMethod}`, 20, yPos)
  yPos += 7
  doc.text(`Transaction Reference: ${paymentData.referenceNumber || 'N/A'}`, 20, yPos)
  yPos += 20
  
  // Footer
  doc.setDrawColor(200, 200, 200)
  doc.line(20, yPos, 190, yPos)
  yPos += 10
  
  doc.setFontSize(9)
  doc.setTextColor(100, 100, 100)
  doc.text(settings.company_name, 20, yPos)
  yPos += 5
  if (settings.company_address) {
    doc.text(settings.company_address, 20, yPos)
    yPos += 5
  }
  if (settings.company_phone) {
    doc.text(`Phone: ${settings.company_phone}`, 20, yPos)
    yPos += 5
  }
  if (settings.company_email) {
    doc.text(`Email: ${settings.company_email}`, 20, yPos)
  }
  
  return doc
}

export const generateInvoicePDF = (leaseData, settings) => {
  const doc = new jsPDF()
  
  // Header
  doc.setFillColor(29, 85, 245)
  doc.rect(0, 0, 210, 40, 'F')
  
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(24)
  doc.text(settings.company_name, 20, 20)
  
  doc.setFontSize(12)
  doc.text('RENT INVOICE', 20, 30)
  
  // Invoice details
  doc.setTextColor(0, 0, 0)
  doc.setFontSize(10)
  
  let yPos = 60
  
  doc.setFontSize(12)
  doc.text('Invoice Details', 20, yPos)
  yPos += 10
  
  doc.setFontSize(10)
  doc.text(`Invoice Date: ${formatDate(new Date())}`, 20, yPos)
  yPos += 7
  doc.text(`Due Date: ${formatDate(leaseData.dueDate)}`, 20, yPos)
  yPos += 15
  
  // Tenant information
  doc.setFontSize(12)
  doc.text('Tenant Information', 20, yPos)
  yPos += 10
  
  doc.setFontSize(10)
  doc.text(`Name: ${leaseData.tenantName}`, 20, yPos)
  yPos += 7
  doc.text(`Property: ${leaseData.propertyName}`, 20, yPos)
  yPos += 7
  doc.text(`Unit: ${leaseData.unitNumber}`, 20, yPos)
  yPos += 15
  
  // Invoice items table
  const tableData = [
    ['Description', 'Period', 'Amount'],
    ['Monthly Rent', `${formatDate(leaseData.periodStart)} - ${formatDate(leaseData.periodEnd)}`, formatCurrency(leaseData.monthlyRent)],
    ['Late Fees', 'N/A', formatCurrency(leaseData.lateFees || 0)],
    ['Other Charges', leaseData.otherDescription || 'N/A', formatCurrency(leaseData.otherCharges || 0)]
  ]
  
  doc.autoTable({
    startY: yPos,
    head: [tableData[0]],
    body: tableData.slice(1),
    theme: 'grid',
    headStyles: { fillColor: [29, 85, 245] },
    styles: { fontSize: 10 }
  })
  
  yPos = doc.lastAutoTable.finalY + 10
  
  // Total
  doc.setFontSize(12)
  doc.setFont(undefined, 'bold')
  doc.text(`Total Due: ${formatCurrency(leaseData.totalDue)}`, 150, yPos, { align: 'right' })
  
  yPos += 20
  
  // Footer
  doc.setDrawColor(200, 200, 200)
  doc.line(20, yPos, 190, yPos)
  yPos += 10
  
  doc.setFontSize(9)
  doc.setFont(undefined, 'normal')
  doc.setTextColor(100, 100, 100)
  doc.text(settings.company_name, 20, yPos)
  yPos += 5
  if (settings.company_address) {
    doc.text(settings.company_address, 20, yPos)
    yPos += 5
  }
  if (settings.company_phone) {
    doc.text(`Phone: ${settings.company_phone}`, 20, yPos)
    yPos += 5
  }
  if (settings.company_email) {
    doc.text(`Email: ${settings.company_email}`, 20, yPos)
  }
  
  return doc
}

export const downloadPDF = (doc, filename) => {
  doc.save(filename)
}

export const emailPDF = async (doc, email, subject, body) => {
  // Convert PDF to base64
  const pdfBase64 = doc.output('datauristring').split(',')[1]
  
  // Call Edge Function to send email with attachment
  const { data, error } = await supabase.functions.invoke('send-email', {
    body: {
      type: 'custom',
      data: {
        to: email,
        subject,
        body,
        attachment: {
          filename: 'document.pdf',
          content: pdfBase64
        }
      }
    }
  })
  
  if (error) throw error
  
  return data
}