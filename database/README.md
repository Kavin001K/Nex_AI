# Database SQL Files

This folder contains all SQL scripts for the Nex AI application.

## 📋 Main System Files

| File | Purpose | Status |
|------|---------|--------|
| `event-system-v4.sql` | ⭐ **Complete event system** - Tables, RLS, Functions | ✅ Run First |
| `event-rbac-system.sql` | 🔐 **RBAC roles** - Staff, permissions, invites | ✅ Run Second |
| `push-notifications-system.sql` | 📱 **Push notifications** - Tokens, preferences, queue | ✅ Run Third |
| `payment-system.sql` | 💳 **Payments** - Orders, transactions, Razorpay | ✅ Run Fourth |
| `event-analytics-system.sql` | 📊 **Analytics** - Views, dashboards | ✅ Run Fifth |
| `grant-event-permission.sql` | Grant event creation permission to users | Run as needed |

## 🚀 Fresh Setup Order

Run these in order in Supabase SQL Editor:

```
1. ../supabase-schema.sql (main schema - if starting fresh)
2. event-system-v4.sql
3. event-rbac-system.sql
4. push-notifications-system.sql
5. payment-system.sql
6. event-analytics-system.sql
7. setup-storage.sql
8. grant-event-permission.sql (for yourself)
```

## 🔧 Setup & Configuration

| File | Purpose |
|------|---------|
| `setup-storage.sql` | Storage bucket setup |
| `event-images-storage.sql` | Event images storage |
| `setup-chat-media.sql` | Chat media bucket |

## 🔧 Fixes (Run if needed)

| File | Purpose |
|------|---------|
| `fix-rls-policies.sql` | General RLS fixes |
| `fix-connection-requests-rls.sql` | Connection requests fix |
| `fix-notifications-constraint.sql` | Notification fix |
| `supabase-fix-trigger.sql` | Profile trigger fix |

## 🧪 Development Only

| File | Purpose |
|------|---------|
| `add-sample-connections.sql` | Sample test data |
| `add-resume-visible-column.sql` | Resume visibility migration |

---

## 📱 Feature Files Summary

### Event System V4 (`event-system-v4.sql`)
- ✅ Events table with paid event support
- ✅ Event applications & roles
- ✅ Recursion-free RLS policies
- ✅ Smart registration flow
- ✅ QR ticket scanning

### Push Notifications (`push-notifications-system.sql`)
- ✅ Push tokens storage
- ✅ Notification preferences per user
- ✅ Notification queue for scheduled sends
- ✅ Notification log for tracking

### Payment System (`payment-system.sql`)
- ✅ Payment orders
- ✅ Transaction logging
- ✅ Refund tracking
- ✅ Razorpay integration ready

### Analytics (`event-analytics-system.sql`)
- ✅ Event analytics view
- ✅ Organizer dashboard
- ✅ Attendee management
- ✅ Revenue tracking

---

## 🔄 Drizzle ORM Integration

This project uses a hybrid approach for database management:

### TypeScript Schema (Drizzle ORM)
Location: `shared/schema.ts`
- **Purpose**: TypeScript type definitions and Zod validation
- **Use for**: Type safety, runtime validation, basic table definitions
- **Run with**: `npm run db:push` (drizzle-kit push)

### Raw SQL Files (This folder)
- **Purpose**: Complex database features that Drizzle doesn't support
- **Use for**: 
  - Row Level Security (RLS) policies
  - Database functions (PL/pgSQL)
  - Triggers
  - Complex indexes
  - Stored procedures

### Best Practices
1. **Table structure changes** → Update `shared/schema.ts` first, then run `drizzle-kit push`
2. **RLS/Triggers/Functions** → Create SQL files in this folder, run manually in Supabase SQL Editor
3. **Keep in sync** → If you modify tables via SQL, update `shared/schema.ts` to match
4. **Naming convention** → SQL files should be descriptive: `feature-name-description.sql`

---

## ⚠️ Notes

- All SQL files are idempotent (safe to run multiple times)
- Always backup before running migrations
- Test in development first
- Some functions require `event-system-v4.sql` to be run first
