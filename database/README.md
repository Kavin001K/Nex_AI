# Database SQL Files

This folder contains all SQL scripts for the Nex AI application.

## 📋 File Index

### Core Systems

| File | Purpose | Run Order |
|------|---------|-----------|
| `event-system-complete.sql` | **Complete event system** (events, applications, roles, media, RLS, functions) | 1 |
| `setup-storage.sql` | Storage bucket setup and policies | 2 |
| `event-images-storage.sql` | Event images storage bucket | 3 |
| `setup-chat-media.sql` | Chat media bucket setup | 4 |

### Fixes & Migrations

| File | Purpose | When to Run |
|------|---------|-------------|
| `fix-rls-policies.sql` | General RLS policy fixes | If RLS issues |
| `fix-connection-requests-rls.sql` | Connection requests RLS fix | If connection errors |
| `fix-notifications-constraint.sql` | Notification constraint fix | If notification errors |
| `supabase-fix-trigger.sql` | Profile trigger fixes | If profile creation issues |

### Optional / One-time

| File | Purpose | When to Run |
|------|---------|-------------|
| `add-resume-visible-column.sql` | Add resume visibility column | Once (migration) |
| `add-sample-connections.sql` | Sample data for testing | Development only |

---

## 🚀 Fresh Setup Order

For a fresh database setup, run in this order:

```bash
1. supabase-schema.sql (in project root - main schema)
2. database/event-system-complete.sql
3. database/setup-storage.sql
4. database/event-images-storage.sql
5. database/setup-chat-media.sql
```

---

## ⚠️ Notes

- Always backup before running migrations
- Test in development first
- The `event-system-complete.sql` is idempotent (safe to run multiple times)
- Check Supabase SQL Editor for errors after running
