# Database SQL Files

This folder contains all SQL scripts for the Nex AI application.

## 📋 Main Files

| File | Purpose | Status |
|------|---------|--------|
| `event-system-v4.sql` | ⭐ **Complete event system** - Tables, RLS, Functions | ✅ Active |
| `grant-event-permission.sql` | Grant event creation permission to users | Run as needed |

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

## 🚀 Fresh Setup Order

```
1. ../supabase-schema.sql (main schema)
2. event-system-v4.sql
3. setup-storage.sql
4. grant-event-permission.sql (for yourself)
```

---

## ⚠️ Notes

- `event-system-v4.sql` is idempotent (safe to run multiple times)
- Always backup before running migrations
- Test in development first
