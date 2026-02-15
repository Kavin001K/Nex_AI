# Event Management System - Complete Enhancement Guide

## 🎯 Overview

This document details the comprehensive enhancements made to the Nex AI Event Management System.

---

## 📊 Database Enhancements

### Run this SQL in Supabase:
**File:** `enhance-event-system-v2.sql`

### New Event Table Columns:

| Column | Type | Purpose |
|--------|------|---------|
| `status` | TEXT | Event lifecycle: draft, published, cancelled, completed, archived |
| `registration_start_date` | TIMESTAMP | When registration opens |
| `registration_end_date` | TIMESTAMP | When registration closes |
| `is_paid` | BOOLEAN | Paid event flag |
| `ticket_price` | DECIMAL | Price per ticket |
| `currency` | TEXT | Currency code (default: INR) |
| `auto_approve` | BOOLEAN | Auto-approve registrations |
| `requires_approval` | BOOLEAN | Manual approval required |
| `enable_waitlist` | BOOLEAN | Allow waitlist when full |
| `waitlist_limit` | INTEGER | Max waitlist size |
| `checked_in_count` | INTEGER | Attendees checked in |

### New Application Table Columns:

| Column | Type | Purpose |
|--------|------|---------|
| `payment_status` | TEXT | not_required, pending, completed, refunded |
| `payment_amount` | DECIMAL | Amount paid |
| `payment_id` | TEXT | External payment reference |
| `payment_date` | TIMESTAMP | When payment was made |
| `waitlist_position` | INTEGER | Position in waitlist |
| `promoted_from_waitlist_at` | TIMESTAMP | When promoted |
| `cancellation_reason` | TEXT | Why cancelled |

---

## 🔧 New SQL Functions

### 1. `apply_to_event_v2()`
Enhanced registration with:
- Registration window validation
- Payment handling
- Automatic waitlist management
- Capacity checking

### 2. `confirm_event_payment()`
Confirms payment and generates entry pass.

### 3. `cancel_event_registration()`
Handles cancellation with:
- Refund eligibility calculation
- Automatic waitlist promotion

### 4. `promote_from_waitlist()`
Automatically promotes users when spots open.

### 5. `get_event_registration_status()`
Returns comprehensive status for UI display.

### 6. `update_event_status()`
Automatically moves events to 'completed' when ended.

---

## 📱 UI Enhancements

### Create Event Screen (6 Steps)
1. **Basic Info** - Title, description, category
2. **Date & Time** - Event schedule
3. **Location** - Venue details
4. **Preview** - Review before media
5. **Gallery** - Posters and photos
6. **⭐ NEW: Advanced Settings** - Paid events, approval, waitlist

### New Advanced Settings:
- **Paid Event Toggle** - Enable ticket pricing
- **Ticket Price Input** - Set amount with currency
- **Require Approval** - Manual registration approval
- **Enable Waitlist** - Allow overflow signups
- **Settings Summary** - Review all options

---

## 🔐 Role-Based Access

### Event Roles Permissions:

| Role | Approve | Check-in | Manage Staff | Edit Event |
|------|---------|----------|--------------|------------|
| Chairman | ✅ | ✅ | ✅ | ✅ |
| Coordinator | ✅ | ✅ | ❌ | ✅ |
| Organizer | ❌ | ✅ | ❌ | ❌ |
| Volunteer | ❌ | ✅ | ❌ | ❌ |

---

## 🔄 Automatic Features

### Event Lifecycle:
```
draft → published → (event happens) → completed → archived
            ↓
        cancelled
```

### Registration Flow:
```
User Applies
    ↓
┌───────────────────┐
│ Check Capacity    │
└───────────────────┘
    ↓           ↓
  Full        Available
    ↓           ↓
┌─────────┐ ┌─────────────┐
│Waitlist │ │ Check Paid  │
└─────────┘ └─────────────┘
                ↓
         ┌──────────────┐
         │Free │ Paid   │
         └──────────────┘
         ↓           ↓
     Approved    Payment
                 Pending
                    ↓
               Confirm →  Approved
```

### Waitlist Promotion:
When an approved attendee cancels:
1. System checks for waitlisted users
2. Promotes first in line
3. Generates entry pass
4. Updates attendee count
5. Reorders remaining waitlist

---

## 📋 Validation Rules

1. **No registration after event starts**
2. **Registration window enforcement**
3. **Capacity limits respected**
4. **Duplicate prevention**
5. **Payment verification for paid events**

---

## 🎨 Event Card States

| State | Button | Color |
|-------|--------|-------|
| Can Register | "Register" | Purple |
| Almost Full | "Quick!" | Amber |
| Registered (Approved) | "View Pass" | Green |
| Pending Approval | "Pending" | Gray |
| Waitlisted | "Waitlisted" | Amber |
| Full | "Full" | Gray |
| Event Started | "Event Started" | Gray |

---

## 🚀 Implementation Checklist

- [x] Database schema enhancements
- [x] Registration functions
- [x] Payment functions
- [x] Waitlist management
- [x] Cancellation handling
- [x] Create Event UI (6 steps)
- [x] Advanced Settings step
- [x] Role-based permissions
- [x] Event Management Screen
- [x] Scanner with Entry/Exit modes

### To Complete:
- [ ] Payment gateway integration (Razorpay/Stripe)
- [ ] Email notifications
- [ ] Push notifications for waitlist promotion
- [ ] Certificate generation
- [ ] Event analytics dashboard

---

## 📝 Testing

1. Create a new event with paid ticket
2. Set "Require Approval" to true
3. Register as another user
4. Verify pending status
5. Approve in Event Management
6. Test entry scanning
7. Cancel and verify waitlist promotion
