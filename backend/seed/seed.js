/**
 * ──────────────────────────────────────────────────────────
 * Dwellio Database Seeder — DEVELOPMENT USE ONLY
 *
 * Seeds the database with demo data matching the frontend's
 * hardcoded values. Passwords are for development/testing only.
 *
 * Usage: npm run seed
 * ──────────────────────────────────────────────────────────
 */

import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

import User from '../src/models/User.js';
import Household from '../src/models/Household.js';
import Expense from '../src/models/Expense.js';
import Settlement from '../src/models/Settlement.js';
import RecurringExpense from '../src/models/RecurringExpense.js';
import Chore from '../src/models/Chore.js';
import Bill from '../src/models/Bill.js';
import ShoppingItem from '../src/models/ShoppingItem.js';
import Activity from '../src/models/Activity.js';
import Announcement from '../src/models/Announcement.js';
import Notification from '../src/models/Notification.js';
import { calculateEqualSplitPaise } from '../src/services/balance.service.js';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/dwellio';

async function seed() {
  console.log('\n🌱 Dwellio Seeder — Starting...\n');
  console.log('⚠️  WARNING: This seeder is for DEVELOPMENT use only.');
  console.log('⚠️  All passwords are placeholders. NEVER use them in production.\n');

  await mongoose.connect(MONGODB_URI);
  console.log(`Connected to: ${MONGODB_URI}\n`);

  // ─── Clean everything ──────────────────────────────
  await Promise.all([
    User.deleteMany({}),
    Household.deleteMany({}),
    Expense.deleteMany({}),
    Settlement.deleteMany({}),
    RecurringExpense.deleteMany({}),
    Chore.deleteMany({}),
    Bill.deleteMany({}),
    ShoppingItem.deleteMany({}),
    Activity.deleteMany({}),
    Announcement.deleteMany({}),
    Notification.deleteMany({}),
  ]);
  console.log('🗑️  Cleared all collections');

  // ─── Create Users ──────────────────────────────────
  // DEVELOPMENT-ONLY password: "password123"
  // DO NOT use this password in production
  const DEV_PASSWORD = 'password123';

  const [harshil, aarav, riya, dev] = await User.create([
    { name: 'Harshil', email: 'harshil@email.com', password: DEV_PASSWORD, role: 'Admin', color: '#243B36', joined: new Date('2025-01-15') },
    { name: 'Aarav', email: 'aarav@email.com', password: DEV_PASSWORD, role: 'Member', color: '#4A7C6A', joined: new Date('2025-01-20') },
    { name: 'Riya', email: 'riya@email.com', password: DEV_PASSWORD, role: 'Member', color: '#8B6B4A', joined: new Date('2025-02-10') },
    { name: 'Dev', email: 'dev@email.com', password: DEV_PASSWORD, role: 'Member', color: '#6B4A8B', joined: new Date('2025-03-05') },
  ]);
  console.log(`👤 Created ${4} users`);

  const userIds = { harshil, aarav, riya, dev };
  const allIds = [harshil._id, aarav._id, riya._id, dev._id];

  // ─── Create Household ──────────────────────────────
  const household = await Household.create({
    name: 'The Green House',
    shortName: 'GH',
    location: 'Mumbai, Maharashtra',
    address: 'Block C, Green View Apartments, Andheri West, Mumbai 400053',
    established: 'Jan 2025',
    wifi: { name: 'GreenHouse_5G', password: 'greenhouse@2025' },
    security: { gateCode: '4821', note: 'Watchman on duty 10pm–6am' },
    houseRules: [
      'Quiet hours: 11pm – 8am',
      'Clean up after cooking',
      'No guests overnight without notice',
      'Common areas cleaned by Sunday',
      'Shared groceries tracked on Dwellio',
    ],
    members: allIds,
  });

  // Link all users to household
  await User.updateMany({ _id: { $in: allIds } }, { household: household._id });
  console.log(`🏠 Created household: ${household.name}`);

  // ─── Create Expenses ───────────────────────────────
  const rawExpenses = [
    { title: 'Groceries', payer: aarav._id, createdBy: aarav._id, amount: 1240, date: '2026-09-12', time: '7:42 PM', settled: false, splitType: 'equal', participants: allIds },
    { title: 'Electricity', payer: dev._id, createdBy: dev._id, amount: 2340, date: '2026-09-11', time: '9:15 AM', settled: false, splitType: 'equal', participants: allIds },
    { title: 'Internet', payer: harshil._id, createdBy: harshil._id, amount: 999, date: '2026-09-08', time: '3:00 PM', settled: false, splitType: 'equal', participants: allIds },
    { title: 'Cleaning supplies', payer: riya._id, createdBy: riya._id, amount: 640, date: '2026-09-06', time: '6:30 PM', settled: true, splitType: 'equal', participants: [riya._id, harshil._id, aarav._id] },
    { title: 'Dinner out', payer: aarav._id, createdBy: aarav._id, amount: 2800, date: '2026-09-04', time: '9:00 PM', settled: true, splitType: 'equal', participants: allIds },
    { title: 'Kitchen utensils', payer: harshil._id, createdBy: harshil._id, amount: 1450, date: '2026-09-02', time: '2:15 PM', settled: true, splitType: 'equal', participants: allIds },
  ].map((e) => {
    const amountPaise = Math.round(e.amount * 100);
    return {
      ...e,
      amountPaise,
      shares: calculateEqualSplitPaise(amountPaise, e.participants),
      status: 'active',
      household: household._id,
    };
  });
  const expenses = await Expense.create(rawExpenses);
  console.log(`💰 Created ${expenses.length} expenses`);

  // ─── Create Chores ─────────────────────────────────
  const chores = await Chore.create([
    { label: 'Clean kitchen', assignee: harshil._id, creator: harshil._id, section: 'today', done: false, dueDate: '2026-09-12', household: household._id },
    { label: 'Take out trash', assignee: aarav._id, creator: harshil._id, section: 'today', done: false, dueDate: '2026-09-12', household: household._id },
    { label: 'Vacuum living room', assignee: harshil._id, creator: riya._id, section: 'today', done: false, dueDate: '2026-09-12', household: household._id },
    { label: 'Clean bathroom', assignee: riya._id, creator: riya._id, section: 'mine', done: false, dueDate: '2026-09-13', household: household._id },
    { label: 'Wipe counters', assignee: harshil._id, creator: harshil._id, section: 'mine', done: true, dueDate: '2026-09-11', household: household._id },
    { label: 'Buy groceries', assignee: dev._id, creator: aarav._id, section: 'house', done: false, dueDate: '2026-09-14', household: household._id },
    { label: 'Fix kitchen light', assignee: aarav._id, creator: harshil._id, section: 'house', done: false, dueDate: '2026-09-15', household: household._id },
    { label: 'Mop floors', assignee: riya._id, creator: riya._id, section: 'house', done: true, dueDate: '2026-09-10', household: household._id },
    { label: 'Clean fridge', assignee: dev._id, creator: dev._id, section: 'house', done: true, dueDate: '2026-09-09', household: household._id },
  ]);
  console.log(`🧹 Created ${chores.length} chores`);

  // ─── Create Bills ──────────────────────────────────
  const bills = await Bill.create([
    { name: 'Electricity', amount: 2340, due: 'Sep 15', daysLeft: 3, status: 'due-soon', payer: dev._id, participants: allIds, icon: 'Zap', household: household._id },
    { name: 'Rent', amount: 48000, due: 'Sep 30', daysLeft: 18, status: 'upcoming', payer: harshil._id, participants: allIds, icon: 'Home', household: household._id },
    { name: 'Internet', amount: 999, due: 'Sep 20', daysLeft: 8, status: 'upcoming', payer: aarav._id, participants: allIds, icon: 'Wifi', household: household._id },
    { name: 'Water', amount: 480, due: 'Sep 25', daysLeft: 13, status: 'upcoming', payer: riya._id, participants: [riya._id, harshil._id, aarav._id], icon: 'Droplets', household: household._id },
    { name: 'Gas', amount: 320, due: 'Aug 30', daysLeft: -13, status: 'paid', payer: harshil._id, participants: [harshil._id, aarav._id], icon: 'Flame', household: household._id },
  ]);
  console.log(`📄 Created ${bills.length} bills`);

  // ─── Create Shopping Items ─────────────────────────
  const shopItems = await ShoppingItem.create([
    { label: 'Milk', quantity: '× 2', category: 'Dairy', addedBy: aarav._id, done: false, household: household._id },
    { label: 'Bread', quantity: '', category: 'Bakery', addedBy: harshil._id, done: false, household: household._id },
    { label: 'Dish soap', quantity: '', category: 'Cleaning', addedBy: harshil._id, done: false, household: household._id },
    { label: 'Tomatoes', quantity: '× 1kg', category: 'Produce', addedBy: riya._id, done: false, household: household._id },
    { label: 'Eggs', quantity: '× 12', category: 'Dairy', addedBy: dev._id, done: false, household: household._id },
    { label: 'Rice', quantity: '× 5kg', category: 'Grains', addedBy: aarav._id, done: false, household: household._id },
    { label: 'Shampoo', quantity: '', category: 'Personal', addedBy: riya._id, done: true, household: household._id },
    { label: 'Coffee', quantity: '× 500g', category: 'Beverages', addedBy: harshil._id, done: true, household: household._id },
  ]);
  console.log(`🛒 Created ${shopItems.length} shopping items`);

  // ─── Create Activity ───────────────────────────────
  const activities = await Activity.create([
    { text: 'Aarav added ₹840 for groceries', actor: aarav._id, type: 'expense', household: household._id, createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000) },
    { text: 'Riya completed "Clean kitchen"', actor: riya._id, type: 'chore', household: household._id, createdAt: new Date(Date.now() - 4 * 60 * 60 * 1000) },
    { text: 'Dev paid electricity bill ₹2,340', actor: dev._id, type: 'bill', household: household._id, createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    { text: 'Harshil added "Dish soap" to shopping', actor: harshil._id, type: 'shopping', household: household._id, createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    { text: 'Aarav settled up with Harshil', actor: aarav._id, type: 'expense', household: household._id, createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) },
    { text: 'Riya added ₹640 for cleaning supplies', actor: riya._id, type: 'expense', household: household._id, createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000) },
  ]);
  console.log(`📋 Created ${activities.length} activity records`);

  // ─── Create Announcements ──────────────────────────
  const announcements = await Announcement.create([
    { author: harshil._id, text: 'Plumber coming on Saturday between 10–12pm. Please keep bathroom free.', household: household._id, createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000) },
    { author: aarav._id, text: 'Grocery restock done! Fridge is full.', household: household._id, createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    { author: riya._id, text: 'Reminder: rent is due on the 30th. Please transfer to Harshil by then.', household: household._id, createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) },
  ]);
  console.log(`📢 Created ${announcements.length} announcements`);

  // ─── Create Seed Notifications (for Harshil) ───────
  const notifications = await Notification.create([
    {
      recipient: harshil._id,
      actor: aarav._id,
      type: 'expense',
      title: '💰 Aarav added an expense',
      message: 'Groceries Restock · ₹1,240 (Your share: ₹310)',
      entityId: expenses[0]._id.toString(),
      entityType: 'expense',
      isRead: false,
      actionUrl: '/expenses',
      metadata: { amount: 1240, title: 'Groceries Restock' },
      household: household._id,
      createdAt: new Date(Date.now() - 45 * 60 * 1000),
    },
    {
      recipient: harshil._id,
      actor: riya._id,
      type: 'chore',
      title: '🧹 Riya completed a chore',
      message: 'Clean the kitchen · 15 pts earned',
      entityId: chores[0]._id.toString(),
      entityType: 'chore',
      isRead: false,
      actionUrl: '/chores',
      metadata: { chore: 'Clean the kitchen' },
      household: household._id,
      createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000),
    },
    {
      recipient: harshil._id,
      actor: dev._id,
      type: 'shopping',
      title: '🛒 Dev added an item',
      message: 'Milk & Whole Wheat Bread · Pantry',
      entityId: shopItems[0]._id.toString(),
      entityType: 'shopping',
      isRead: true,
      actionUrl: '/shopping',
      metadata: { item: 'Milk & Whole Wheat Bread' },
      household: household._id,
      createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
    },
    {
      recipient: harshil._id,
      actor: aarav._id,
      type: 'bill',
      title: '📄 Aarav marked a bill as paid',
      message: 'Electricity Bill (₹3,200) · Paid for September',
      entityId: bills[0]._id.toString(),
      entityType: 'bill',
      isRead: true,
      actionUrl: '/bills',
      metadata: { bill: 'Electricity Bill', amount: 3200 },
      household: household._id,
      createdAt: new Date(Date.now() - 48 * 60 * 60 * 1000),
    },
  ]);
  console.log(`🔔 Created ${notifications.length} seed notifications`);

  // ─── Summary ───────────────────────────────────────
  console.log('\n✅ Seeding complete!\n');
  console.log('  Login credentials (DEVELOPMENT ONLY):');
  console.log('  ┌──────────────────────────────────────┐');
  console.log('  │ Email: harshil@email.com              │');
  console.log('  │ Password: password123                  │');
  console.log('  │ (Also works for aarav, riya, dev)     │');
  console.log('  └──────────────────────────────────────┘\n');

  await mongoose.disconnect();
  process.exit(0);
}

seed().catch((err) => {
  console.error('❌ Seeding failed:', err);
  process.exit(1);
});
