# ProductIQ — AI Product Intelligence Platform

**Exercise 7 | Professional AI Engineer Track**

**Tagline:** Identify. Understand. Stay Informed.

## 1. Project Overview

ProductIQ is an AI-powered product intelligence platform that helps users identify and understand everyday products.

Users can upload product images, scan barcodes or QR codes, and receive AI-generated information about products, including their ingredients, composition, nutritional information, materials, warnings, and usage instructions.

The goal is to make product information easier to access and understand through artificial intelligence.

## 2. Main Features

### Product Identification and Analysis
- Upload one or multiple product images.
- Identify products using AI vision capabilities.
- Extract packaging information using OCR.
- Identify product names, brands, manufacturers, and categories.
- Analyze product-specific information such as ingredients, materials, specifications, and warnings.

### Barcode and QR Code Scanner
- Scan barcodes and QR codes using the camera.
- Look up food products using Open Food Facts.
- Automatically use AI image analysis when a product is not found in the barcode database.
- Save identified products and their scan records.

### Product Library
- Organize identified products into categories.
- Support custom product categories.
- Access previously identified products.

### Product History
- Save individual product scans.
- View previous scan records and their analysis.
- Keep separate records when the same product is scanned multiple times.

### AI Product Chat
- Ask questions about individual products.
- Ask questions about products within a category.
- Compare products using available product information.

### Saved Products
- Save products for convenient future reference.

## 3. Technology Stack

| Technology | Purpose |
|---|---|
| Next.js 15 | Full-stack application framework |
| React 19 | User interface |
| TypeScript | Type safety |
| Tailwind CSS 4 | Styling |
| Neon PostgreSQL | Database hosting |
| Prisma ORM | Database access and management |
| OpenRouter | AI model integration |
| Cloudinary | Product image storage |
| Tesseract.js | OCR and packaging text extraction |
| ZXing | Barcode and QR code scanning |
| Open Food Facts | Food product information lookup |
| Zod | Data validation |
| Lucide React | Icons |

## 4. Application Architecture

ProductIQ uses Next.js App Router for both the frontend and backend.

- **Frontend:** React components and TypeScript.
- **Backend:** Next.js API route handlers.
- **Database:** Neon PostgreSQL accessed through Prisma.
- **AI integration:** OpenRouter API.
- **Image storage:** Cloudinary.
- **Product identification:** AI vision, OCR, and barcode lookup.

## 5. Database

The application uses PostgreSQL with Prisma.

Main database models include:

- `Product` — Stores identified product information.
- `Category` — Stores product categories.
- `ProductScan` — Stores individual scan records and image URLs.
- `ProductAnalysis` — Stores AI-generated product analysis.
- `Conversation` — Stores product and category conversations.
- `Message` — Stores individual chat messages.

## 6. Environment Variables

The application requires the following environment variables:

```env
DATABASE_URL=
OPENROUTER_API_KEY=
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

Optional:

```env
OPENROUTER_MODEL=
```

**Important:** Actual API keys and database credentials must remain private and should never be committed to GitHub.

## 7. Getting Started

### Prerequisites

- Node.js
- npm
- Neon PostgreSQL database
- OpenRouter API key
- Cloudinary account

### Installation

Clone the repository and enter the project directory:

```bash
npm install
```

Configure the required environment variables in `.env`.

Generate the Prisma client:

```bash
npx prisma generate
```

Start the development server:

```bash
npm run dev
```

Open the application:

```text
http://localhost:3000
```

## 8. Project Objective

ProductIQ demonstrates how modern full-stack development and artificial intelligence can work together to solve a practical problem.

It combines product identification, image processing, OCR, barcode recognition, database management, and AI-powered conversations in one application.

The platform focuses on helping users understand products they already own or encounter, rather than purchasing products.

---

**Project:** ProductIQ — AI Product Intelligence Platform  
**Course:** Professional AI Engineer Track  
**Exercise:** 7