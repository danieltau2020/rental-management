import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

export async function sendEmail(
  to: string,
  subject: string,
  html: string,
  attachments?: Array<{ filename: string; content: string }>
) {
  if (!RESEND_API_KEY) {
    throw new Error("RESEND_API_KEY is not configured");
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${RESEND_API_KEY}`,
    },
    body: JSON.stringify({
      from: "Rental Management <noreply@rentalmanagement.com>",
      to: [to],
      subject,
      html,
      attachments,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to send email: ${error}`);
  }

  return await response.json();
}

export function generateReceiptHTML(data: {
  companyName: string;
  companyEmail: string;
  tenantName: string;
  propertyName: string;
  unitNumber: string;
  amount: number;
  paymentDate: string;
  paymentMethod: string;
  referenceNumber: string;
}) {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background-color: #1d55f5; color: white; padding: 20px; text-align: center; }
        .content { padding: 20px; background-color: #f9f9f9; }
        .receipt-details { background-color: white; padding: 20px; border-radius: 8px; margin: 20px 0; }
        .detail-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #eee; }
        .detail-row:last-child { border-bottom: none; }
        .label { font-weight: bold; color: #666; }
        .amount { font-size: 24px; font-weight: bold; color: #1d55f5; }
        .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>${data.companyName}</h1>
          <p>Rent Payment Receipt</p>
        </div>
        <div class="content">
          <p>Dear ${data.tenantName},</p>
          <p>Thank you for your rent payment. Here are the details:</p>
          <div class="receipt-details">
            <div class="detail-row">
              <span class="label">Property:</span>
              <span>${data.propertyName}</span>
            </div>
            <div class="detail-row">
              <span class="label">Unit:</span>
              <span>${data.unitNumber}</span>
            </div>
            <div class="detail-row">
              <span class="label">Payment Date:</span>
              <span>${data.paymentDate}</span>
            </div>
            <div class="detail-row">
              <span class="label">Payment Method:</span>
              <span>${data.paymentMethod}</span>
            </div>
            <div class="detail-row">
              <span class="label">Reference Number:</span>
              <span>${data.referenceNumber}</span>
            </div>
            <div class="detail-row">
              <span class="label">Amount Paid:</span>
              <span class="amount">$${data.amount.toFixed(2)}</span>
            </div>
          </div>
          <p>If you have any questions, please contact us at ${data.companyEmail}.</p>
          <p>Thank you for being a valued tenant!</p>
        </div>
        <div class="footer">
          <p>&copy; ${new Date().getFullYear()} ${data.companyName}. All rights reserved.</p>
        </div>
      </div>
    </body>
    </html>
  `;
}

export function generateReminderHTML(data: {
  companyName: string;
  tenantName: string;
  propertyName: string;
  unitNumber: string;
  amount: number;
  dueDate: string;
}) {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background-color: #f59e0b; color: white; padding: 20px; text-align: center; }
        .content { padding: 20px; background-color: #f9f9f9; }
        .reminder-box { background-color: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #f59e0b; }
        .amount { font-size: 24px; font-weight: bold; color: #f59e0b; }
        .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>${data.companyName}</h1>
          <p>Rent Payment Reminder</p>
        </div>
        <div class="content">
          <p>Dear ${data.tenantName},</p>
          <p>This is a friendly reminder that your rent payment is due soon.</p>
          <div class="reminder-box">
            <p><strong>Property:</strong> ${data.propertyName}</p>
            <p><strong>Unit:</strong> ${data.unitNumber}</p>
            <p><strong>Amount Due:</strong> <span class="amount">$${data.amount.toFixed(2)}</span></p>
            <p><strong>Due Date:</strong> ${data.dueDate}</p>
          </div>
          <p>Please ensure your payment is made on time to avoid any late fees.</p>
          <p>If you have already made this payment, please disregard this notice.</p>
          <p>Thank you!</p>
        </div>
        <div class="footer">
          <p>&copy; ${new Date().getFullYear()} ${data.companyName}. All rights reserved.</p>
        </div>
      </div>
    </body>
    </html>
  `;
}