# Rental Property Management Platform

A comprehensive full-stack application for landlords, property managers, and tenants to manage rental properties, track payments, automate receipts, and handle maintenance requests.

## 🚀 Features

- **Property & Unit Management**: Track multiple properties with detailed unit information
- **Tenant & Lease Management**: Complete tenant profiles with active lease tracking
- **Payment & Rent Tracking**: Record payments, calculate late fees, maintain transaction ledger
- **Automated Receipts & Invoices**: Generate professional PDFs and email them automatically
- **Maintenance Requests**: Tenants submit issues, staff track resolution status
- **Notifications & Reminders**: Automated email alerts for rent due dates and payment confirmations
- **Role-Based Access Control**: Admin, Property Manager, Staff, and Tenant roles
- **Dashboard Analytics**: Revenue charts, occupancy rates, and activity tracking

## 🛠️ Tech Stack

- **Frontend**: React 18 + Vite 5 + React Router 6
- **Styling**: Tailwind CSS 3
- **Backend/Database**: Supabase (PostgreSQL + Auth + Storage + Edge Functions)
- **Deployment**: Netlify
- **Email**: Resend (via Supabase Edge Functions)
- **PDF Generation**: jsPDF + jsPDF-AutoTable

## 📋 Prerequisites

- Node.js 18+ and npm
- GitHub account
- Supabase account (free tier works)
- Netlify account (free tier works)
- Resend account for transactional emails (free tier: 3,000 emails/month)

## 🚀 Quick Start

### 1. Clone the Repository

```bash
git clone https://github.com/yourusername/rental-management-app.git
cd rental-management-app
npm install