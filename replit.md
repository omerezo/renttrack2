# RentTrack - Property Rent Collection Management System

## Overview

RentTrack is a full-stack web application for managing rent collection across multiple store properties. The system enables property managers to track payments, manage expenses, handle shareholder distributions, and generate monthly/annual reports. Built with React frontend and Express backend, it uses PostgreSQL for data persistence and integrates with Replit's authentication and object storage services.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter for lightweight client-side routing
- **State Management**: TanStack React Query for server state, with custom hooks per domain entity
- **UI Components**: shadcn/ui component library built on Radix UI primitives
- **Styling**: Tailwind CSS with CSS custom properties for theming
- **Internationalization**: i18next with English and Arabic language support (RTL-aware)
- **Charts**: Recharts for data visualization on dashboard and reports

### Backend Architecture
- **Framework**: Express.js with TypeScript
- **API Design**: RESTful endpoints defined in `shared/routes.ts` with Zod schemas for validation
- **Database ORM**: Drizzle ORM with PostgreSQL dialect
- **Build Tool**: esbuild for server bundling, Vite for client bundling

### Data Layer
- **Database**: PostgreSQL (provisioned via Replit)
- **Schema Location**: `shared/schema.ts` contains all table definitions
- **Core Entities**:
  - `stores` - Property/store information with tenant details and rent amounts
  - `payments` - Rent payment records linked to stores and collectors
  - `expenses` - Operational expense tracking with allocation status
  - `shareholders` - Ownership stake percentages
  - `distributions` - Profit distribution records per period
  - `bank_accounts` - Bank account tracking with optional connection to main system or wallets
  - `bank_transactions` - Manual deposits/withdrawals recorded per bank account
  - `users` and `sessions` - Authentication (managed by Replit Auth)

### Authentication & Authorization
- **Provider**: Custom username/password authentication (replaced Replit OIDC)
- **Password Security**: bcrypt password hashing with salt rounds
- **Session Storage**: PostgreSQL-backed sessions via connect-pg-simple with 1-week TTL
- **Implementation**: Located in `server/replit_integrations/auth/`
  - `storage.ts` - User CRUD operations with bcrypt password hashing
  - `replitAuth.ts` - Passport-local strategy, session setup, RBAC middleware
  - `routes.ts` - Auth API endpoints with Zod validation
- **Protected Routes**: All API routes use `isAuthenticated` middleware
- **Default Admin**: username "admin", password "admin123" (should be changed after first login)

### Role-Based Access Control (RBAC)
- **User Roles**: Four role levels defined in `shared/models/auth.ts`
  - `collector` (level 1): Can only record payments
  - `viewer` (level 2): Read-only access to dashboard, reports, payments
  - `owner` (level 3): Full access except user management
  - `admin` (level 4): Full access including user management
- **Admin Features**: Create users, assign roles, change passwords, delete users
- **Middleware**: Role-based middleware in `server/replit_integrations/auth/replitAuth.ts`
  - `canRecordPayment` - collectors, owners, admins
  - `canView` - viewers, owners, admins
  - `canEdit` - owners, admins
  - `isAdmin` - admins only
- **Frontend Protection**: Sidebar dynamically shows/hides menu items based on role
- **Admin Page**: User management at `/users` for role assignment

### File Storage
- **Service**: Google Cloud Storage via Replit Object Storage integration
- **Use Case**: Receipt image uploads for payment records
- **Implementation**: Presigned URL upload flow in `server/replit_integrations/object_storage/`
- **Client Component**: Uppy-based ObjectUploader component

### Shared Code Pattern
The `shared/` directory contains code used by both client and server:
- `schema.ts` - Drizzle table definitions and Zod insert schemas
- `routes.ts` - API contract with path definitions and response schemas
- `models/auth.ts` - User and session table definitions

### Development vs Production
- **Development**: Vite dev server with HMR, proxied through Express
- **Production**: Static file serving from `dist/public`, bundled server in `dist/index.cjs`

## External Dependencies

### Database
- **PostgreSQL**: Primary data store, connection via `DATABASE_URL` environment variable
- **Drizzle Kit**: Schema migrations via `npm run db:push`

### Authentication Services
- **Passport-Local**: Username/password authentication strategy
- **Required Secrets**: `SESSION_SECRET` (auto-provided by Replit)

### Object Storage
- **Google Cloud Storage**: File uploads via Replit's sidecar service at `http://127.0.0.1:1106`
- **Optional Secret**: `PUBLIC_OBJECT_SEARCH_PATHS` for public file access

### Frontend Libraries
- **Radix UI**: Accessible component primitives (dialogs, dropdowns, forms, etc.)
- **Uppy**: File upload management with dashboard modal and S3 integration
- **Recharts**: Chart components for analytics visualization
- **date-fns**: Date formatting utilities

### Key NPM Packages
- `drizzle-orm` / `drizzle-kit` - Database ORM and migrations
- `@tanstack/react-query` - Server state management
- `zod` - Runtime schema validation
- `passport` - Authentication middleware
- `react-hook-form` - Form state management with `@hookform/resolvers`