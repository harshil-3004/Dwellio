import { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { useAuth } from './AuthContext';
import { useNotification } from './NotificationContext';
import api from '../utils/api';
import { getLocalDateStr, readJsonStorage, writeJsonStorage } from '../utils/helpers';

const HouseholdContext = createContext(null);

const DEFAULT_BALANCES = {
  youOwe: 0,
  youOwePaise: 0,
  owedToYou: 0,
  owedToYouPaise: 0,
  netBalance: 0,
  netBalancePaise: 0,
  youOweList: [],
  owedToYouList: [],
  allDebts: [],
  memberSummaries: [],
  smartSettlementEnabled: false,
};

const DEFAULT_SETTLEMENT_PLAN = {
  enabled: false,
  originalTransactionsCount: 0,
  optimizedTransactionsCount: 0,
  paymentsSaved: 0,
  transactions: [],
  originalDebts: [],
};

function cacheKeyForUser(userId) {
  return `dwellio_offline_snapshot_${userId || 'anon'}`;
}

function queueKeyForUser(userId) {
  return `dwellio_offline_queue_${userId || 'anon'}`;
}

export function HouseholdProvider({ children }) {
  const { user, isAuthenticated, refreshUser } = useAuth();
  const { socket, syncHouseholdSocket, refetchNotifications } = useNotification();

  const currentUserId = user?.id || user?._id || null;

  const [household, setHousehold] = useState(null);
  const [houseRules, setHouseRules] = useState([]);
  const [members, setMembers] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [recurringExpenses, setRecurringExpenses] = useState([]);
  const [settlements, setSettlements] = useState([]);
  const [balances, setBalances] = useState(DEFAULT_BALANCES);
  const [settlementPlan, setSettlementPlan] = useState(DEFAULT_SETTLEMENT_PLAN);
  const [chores, setChores] = useState([]);
  const [bills, setBills] = useState([]);
  const [shopping, setShopping] = useState([]);
  const [meals, setMeals] = useState([]);
  const [mealSummary, setMealSummary] = useState(null);
  const [activity, setActivity] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [awayPeriods, setAwayPeriods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasHousehold, setHasHousehold] = useState(false);
  const [error, setError] = useState(null);

  const ledgerRefreshTimerRef = useRef(null);
  const activityRefreshTimerRef = useRef(null);

  const fetchBalances = useCallback(async () => {
    try {
      const data = await api.get('/households/current/balances');
      if (data) setBalances(data);
      return data;
    } catch (err) {
      console.warn('[Dwellio] Error fetching balances:', err.message);
      return null;
    }
  }, []);

  const fetchSettlementPlan = useCallback(async () => {
    try {
      const data = await api.get('/households/current/settlement-plan');
      if (data) setSettlementPlan(data);
      return data;
    } catch (err) {
      console.warn('[Dwellio] Error fetching settlement plan:', err.message);
      return null;
    }
  }, []);

  const fetchSettlements = useCallback(async () => {
    try {
      const data = await api.get('/settlements');
      if (data) setSettlements(data);
      return data;
    } catch (err) {
      console.warn('[Dwellio] Error fetching settlements:', err.message);
      return null;
    }
  }, []);

  const fetchActivity = useCallback(async () => {
    try {
      const data = await api.get('/activity?limit=20');
      if (Array.isArray(data)) setActivity(data);
      return data;
    } catch {
      return null;
    }
  }, []);

  const fetchMeals = useCallback(async (from, to) => {
    try {
      const start = from || getLocalDateStr(0);
      const end = to || getLocalDateStr(14);
      const [mealList, summary] = await Promise.all([
        api.get(`/meals?from=${encodeURIComponent(start)}&to=${encodeURIComponent(end)}`).catch(() => null),
        api.get('/meals/summary').catch(() => null),
      ]);
      if (Array.isArray(mealList)) setMeals(mealList);
      if (summary) setMealSummary(summary);
      return mealList;
    } catch {
      return null;
    }
  }, []);

  // Coalesce burst balance/activity refreshes caused by REST response + Socket.IO events
  const scheduleLedgerRefresh = useCallback(() => {
    if (ledgerRefreshTimerRef.current) {
      clearTimeout(ledgerRefreshTimerRef.current);
    }
    ledgerRefreshTimerRef.current = setTimeout(() => {
      Promise.all([fetchBalances(), fetchSettlementPlan(), fetchActivity()]);
    }, 80);
  }, [fetchBalances, fetchSettlementPlan, fetchActivity]);

  const scheduleActivityRefresh = useCallback(() => {
    if (activityRefreshTimerRef.current) {
      clearTimeout(activityRefreshTimerRef.current);
    }
    activityRefreshTimerRef.current = setTimeout(() => {
      fetchActivity();
    }, 80);
  }, [fetchActivity]);

  useEffect(() => {
    return () => {
      if (ledgerRefreshTimerRef.current) clearTimeout(ledgerRefreshTimerRef.current);
      if (activityRefreshTimerRef.current) clearTimeout(activityRefreshTimerRef.current);
    };
  }, []);

  const resetDomainState = useCallback(() => {
    setHousehold(null);
    setMembers([]);
    setHouseRules([]);
    setExpenses([]);
    setRecurringExpenses([]);
    setSettlements([]);
    setBalances(DEFAULT_BALANCES);
    setSettlementPlan(DEFAULT_SETTLEMENT_PLAN);
    setChores([]);
    setBills([]);
    setShopping([]);
    setMeals([]);
    setMealSummary(null);
    setActivity([]);
    setAnnouncements([]);
    setAwayPeriods([]);
    setHasHousehold(false);
  }, []);

  const applyHouseholdPayload = useCallback((hData) => {
    const cleanHousehold = {
      id: hData.id || hData._id,
      name: hData.name,
      shortName: hData.shortName,
      location: hData.location || '',
      address: hData.address || '',
      established: hData.established || '',
      wifi: hData.wifi || { name: '', password: '' },
      security: hData.security || { gateCode: '', note: '' },
      inviteCode: hData.inviteCode || null,
      inviteExpiresAt: hData.inviteExpiresAt || null,
      smartSettlementEnabled: !!hData.smartSettlementEnabled,
      categorySkipAway: hData.categorySkipAway || {
        Rent: false,
        Groceries: true,
        Utilities: false,
        Internet: false,
        Food: true,
        Household: false,
        Transport: false,
        Other: false,
      },
    };
    setHousehold(cleanHousehold);
    setHouseRules(hData.houseRules || []);
    setMembers(hData.members || []);
    setHasHousehold(true);
    return cleanHousehold;
  }, []);

  const enqueueOfflineAction = useCallback(
    (action) => {
      const qKey = queueKeyForUser(currentUserId);
      const current = readJsonStorage(qKey, []);
      const next = [...current, { ...action, queuedAt: Date.now() }];
      writeJsonStorage(qKey, next);
      window.dispatchEvent(new CustomEvent('dwellio:queue-updated', { detail: { count: next.length } }));
    },
    [currentUserId]
  );

  const fetchAll = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      setError(null);
      resetDomainState();
      return;
    }

    setLoading(true);
    setError(null);

    const snapshot = readJsonStorage(cacheKeyForUser(currentUserId), null);
    if (typeof navigator !== 'undefined' && !navigator.onLine && snapshot?.household) {
      applyHouseholdPayload({ ...snapshot.household, houseRules: snapshot.houseRules, members: snapshot.members });
      setExpenses(snapshot.expenses || []);
      setRecurringExpenses(snapshot.recurringExpenses || []);
      setSettlements(snapshot.settlements || []);
      setBalances(snapshot.balances || DEFAULT_BALANCES);
      setSettlementPlan(snapshot.settlementPlan || DEFAULT_SETTLEMENT_PLAN);
      setChores(snapshot.chores || []);
      setBills(snapshot.bills || []);
      setShopping(snapshot.shopping || []);
      setMeals(snapshot.meals || []);
      setMealSummary(snapshot.mealSummary || null);
      setActivity(snapshot.activity || []);
      setAnnouncements(snapshot.announcements || []);
      setLoading(false);
      return;
    }

    try {
      const hData = await api.get('/households/current');
      if (hData) {
        const cleanHousehold = applyHouseholdPayload(hData);

        const [
          expData,
          recData,
          stData,
          balData,
          planData,
          choreData,
          billData,
          shopData,
          mealData,
          mealSumData,
          actData,
          annData,
          awayData,
        ] = await Promise.all([
          api.get('/expenses').catch(() => []),
          api.get('/recurring-expenses').catch(() => []),
          api.get('/settlements').catch(() => []),
          api.get('/households/current/balances').catch(() => null),
          api.get('/households/current/settlement-plan').catch(() => null),
          api.get('/chores').catch(() => []),
          api.get('/bills').catch(() => []),
          api.get('/shopping').catch(() => []),
          api.get(`/meals?from=${encodeURIComponent(getLocalDateStr(0))}&to=${encodeURIComponent(getLocalDateStr(14))}`).catch(() => []),
          api.get('/meals/summary').catch(() => null),
          api.get('/activity').catch(() => []),
          api.get('/announcements').catch(() => []),
          api.get('/away').catch(() => []),
        ]);

        setExpenses(expData || []);
        setRecurringExpenses(recData || []);
        setSettlements(stData || []);
        if (balData) setBalances(balData);
        if (planData) setSettlementPlan(planData);
        setChores(choreData || []);
        setBills(billData || []);
        setShopping(shopData || []);
        setMeals(mealData || []);
        if (mealSumData) setMealSummary(mealSumData);
        setActivity(actData || []);
        setAnnouncements(annData || []);
        setAwayPeriods(awayData || []);

        writeJsonStorage(cacheKeyForUser(currentUserId), {
          cachedAt: Date.now(),
          household: cleanHousehold,
          houseRules: hData.houseRules || [],
          members: hData.members || [],
          expenses: expData || [],
          recurringExpenses: recData || [],
          settlements: stData || [],
          balances: balData || DEFAULT_BALANCES,
          settlementPlan: planData || DEFAULT_SETTLEMENT_PLAN,
          chores: choreData || [],
          bills: billData || [],
          shopping: shopData || [],
          meals: mealData || [],
          mealSummary: mealSumData || null,
          activity: actData || [],
          announcements: annData || [],
        });
      }
    } catch (err) {
      const msg = err?.message || '';
      const isNoHousehold = msg.includes('not a member') || msg.includes('Household not found');
      if (isNoHousehold) {
        resetDomainState();
      } else if (snapshot?.household && msg.includes('Unable to reach server')) {
        applyHouseholdPayload({ ...snapshot.household, houseRules: snapshot.houseRules, members: snapshot.members });
        setExpenses(snapshot.expenses || []);
        setRecurringExpenses(snapshot.recurringExpenses || []);
        setSettlements(snapshot.settlements || []);
        setBalances(snapshot.balances || DEFAULT_BALANCES);
        setSettlementPlan(snapshot.settlementPlan || DEFAULT_SETTLEMENT_PLAN);
        setChores(snapshot.chores || []);
        setBills(snapshot.bills || []);
        setShopping(snapshot.shopping || []);
        setMeals(snapshot.meals || []);
        setMealSummary(snapshot.mealSummary || null);
        setActivity(snapshot.activity || []);
        setAnnouncements(snapshot.announcements || []);
      } else {
        setError(msg || 'Failed to load household data');
      }
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, currentUserId, applyHouseholdPayload, resetDomainState]);

  useEffect(() => {
    const t = setTimeout(() => {
      fetchAll();
    }, 0);
    return () => clearTimeout(t);
  }, [fetchAll, user?.id]);

  // Replay queued offline actions cleanly when connectivity returns
  useEffect(() => {
    if (!isAuthenticated) return;
    const flushQueue = async () => {
      const qKey = queueKeyForUser(currentUserId);
      const pending = readJsonStorage(qKey, []);
      if (!Array.isArray(pending) || pending.length === 0) return;

      const failed = [];
      for (const op of pending) {
        try {
          if (op.type === 'shopping_add') {
            await api.post('/shopping', op.payload);
          } else if (op.type === 'shopping_toggle') {
            await api.patch(`/shopping/${op.id}/toggle`);
          } else if (op.type === 'chore_toggle') {
            await api.patch(`/chores/${op.id}/toggle`);
          }
        } catch (err) {
          if (err?.message?.includes('Unable to reach server')) {
            failed.push(op);
          }
        }
      }
      writeJsonStorage(qKey, failed);
      window.dispatchEvent(new CustomEvent('dwellio:queue-updated', { detail: { count: failed.length } }));
      if (failed.length < pending.length) {
        fetchAll();
      }
    };

    window.addEventListener('online', flushQueue);
    return () => window.removeEventListener('online', flushQueue);
  }, [isAuthenticated, currentUserId, fetchAll]);

  // ─── Socket.IO Real-Time Sync Across All Modules ──────
  useEffect(() => {
    if (!socket) return;

    const handleExpenseCreated = (newExp) => {
      setExpenses((prev) => [newExp, ...prev.filter((e) => e.id !== newExp.id)]);
      scheduleLedgerRefresh();
    };

    const handleExpenseUpdated = (updatedExp) => {
      setExpenses((prev) => prev.map((e) => (e.id === updatedExp.id ? updatedExp : e)));
      scheduleLedgerRefresh();
    };

    const handleExpenseDeleted = ({ id }) => {
      setExpenses((prev) => prev.filter((e) => e.id !== id));
      scheduleLedgerRefresh();
    };

    const handleExpenseSettled = ({ id }) => {
      setExpenses((prev) => prev.map((e) => (e.id === id ? { ...e, settled: true } : e)));
      scheduleLedgerRefresh();
    };

    const handleExpenseDisputed = (updatedExp) => {
      setExpenses((prev) => prev.map((e) => (e.id === updatedExp.id ? updatedExp : e)));
      window.dispatchEvent(new CustomEvent('dwellio:expense-disputed', { detail: updatedExp }));
    };

    const handleExpenseCommentCreated = (comment) => {
      setExpenses((prev) =>
        prev.map((e) =>
          e.id === comment.expenseId ? { ...e, commentCount: (e.commentCount || 0) + 1 } : e
        )
      );
      window.dispatchEvent(new CustomEvent('dwellio:expense-comment-created', { detail: comment }));
    };

    const handleExpenseCommentUpdated = (comment) => {
      window.dispatchEvent(new CustomEvent('dwellio:expense-comment-updated', { detail: comment }));
    };

    const handleExpenseCommentDeleted = (payload) => {
      setExpenses((prev) =>
        prev.map((e) =>
          e.id === payload.expenseId
            ? { ...e, commentCount: Math.max(0, (e.commentCount || 1) - 1) }
            : e
        )
      );
      window.dispatchEvent(new CustomEvent('dwellio:expense-comment-deleted', { detail: payload }));
    };

    const handleSettlementCreated = (newSt) => {
      setSettlements((prev) => [newSt, ...prev.filter((s) => s.id !== newSt.id)]);
      scheduleLedgerRefresh();
    };

    const handleSettlementDeleted = ({ id }) => {
      setSettlements((prev) => prev.filter((s) => s.id !== id));
      scheduleLedgerRefresh();
    };

    const handleBalanceUpdated = () => {
      scheduleLedgerRefresh();
    };

    const handleRecurringCreated = (item) => {
      setRecurringExpenses((prev) => [item, ...prev.filter((r) => r.id !== item.id)]);
    };

    const handleRecurringUpdated = (item) => {
      setRecurringExpenses((prev) => prev.map((r) => (r.id === item.id ? item : r)));
    };

    const handleRecurringDeleted = ({ id }) => {
      setRecurringExpenses((prev) => prev.filter((r) => r.id !== id));
    };

    const handleChoreCreated = (newChore) => {
      setChores((prev) => [newChore, ...prev.filter((c) => c.id !== newChore.id)]);
      scheduleActivityRefresh();
    };

    const handleChoreUpdated = (updatedChore) => {
      setChores((prev) => prev.map((c) => (c.id === updatedChore.id ? updatedChore : c)));
    };

    const handleChoreToggled = (updatedChore) => {
      setChores((prev) =>
        prev.map((c) =>
          c.id === updatedChore.id
            ? typeof updatedChore.label === 'string'
              ? updatedChore
              : { ...c, done: updatedChore.done }
            : c
        )
      );
      scheduleActivityRefresh();
    };

    const handleChoreDeleted = ({ id }) => {
      setChores((prev) => prev.filter((c) => c.id !== id));
      scheduleActivityRefresh();
    };

    const handleBillCreated = (newBill) => {
      setBills((prev) => [newBill, ...prev.filter((b) => b.id !== newBill.id)]);
      scheduleActivityRefresh();
    };

    const handleBillUpdated = (updatedBill) => {
      setBills((prev) => prev.map((b) => (b.id === updatedBill.id ? updatedBill : b)));
      scheduleActivityRefresh();
    };

    const handleBillDeleted = ({ id }) => {
      setBills((prev) => prev.filter((b) => b.id !== id));
      scheduleActivityRefresh();
    };

    const handleShoppingAdded = (newItem) => {
      setShopping((prev) => [newItem, ...prev.filter((s) => s.id !== newItem.id)]);
    };

    const handleShoppingUpdated = (updatedItem) => {
      setShopping((prev) => prev.map((s) => (s.id === updatedItem.id ? updatedItem : s)));
    };

    const handleShoppingToggled = (updatedItem) => {
      setShopping((prev) =>
        prev.map((s) =>
          s.id === updatedItem.id
            ? typeof updatedItem.label === 'string'
              ? updatedItem
              : { ...s, done: updatedItem.done }
            : s
        )
      );
    };

    const handleShoppingRemoved = ({ id }) => {
      setShopping((prev) => prev.filter((s) => s.id !== id));
    };

    const handleAnnouncementPosted = (newAnn) => {
      setAnnouncements((prev) => [newAnn, ...prev.filter((a) => a.id !== newAnn.id)]);
    };

    const handleAnnouncementUpdated = (updatedAnn) => {
      setAnnouncements((prev) => {
        const list = prev.map((a) => (a.id === updatedAnn.id ? updatedAnn : a));
        return [...list].sort((a, b) => Number(b.pinned) - Number(a.pinned));
      });
    };

    const handleAnnouncementDeleted = ({ id }) => {
      setAnnouncements((prev) => prev.filter((a) => a.id !== id));
    };

    const handleAwayCreated = (item) => {
      setAwayPeriods((prev) => [item, ...prev.filter((a) => a.id !== item.id)]);
    };

    const handleAwayUpdated = (item) => {
      setAwayPeriods((prev) => prev.map((a) => (a.id === item.id ? item : a)));
    };

    const handleAwayCancelled = ({ id }) => {
      setAwayPeriods((prev) => prev.filter((a) => a.id !== id));
    };

    const handleMealUpdated = (updatedMeal) => {
      setMeals((prev) => {
        const exists = prev.some((m) => m.id === updatedMeal.id);
        return exists
          ? prev.map((m) => (m.id === updatedMeal.id ? updatedMeal : m))
          : [...prev, updatedMeal];
      });
    };

    const handleHouseholdUpdated = (updates) => {
      if (updates.houseRules) {
        setHouseRules(updates.houseRules);
      }
      if (updates.members) {
        setMembers(updates.members);
      }
      setHousehold((prev) => (prev ? { ...prev, ...updates } : prev));
      if (updates.smartSettlementEnabled !== undefined) {
        scheduleLedgerRefresh();
      }
    };

    const handleMemberJoined = (payload) => {
      if (Array.isArray(payload?.members)) {
        setMembers(payload.members);
      }
      scheduleLedgerRefresh();
    };

    const handleMemberRemoved = async (payload) => {
      const uid = user?.id || user?._id;
      if (payload?.userId && uid && payload.userId === uid.toString()) {
        await refreshUser();
        resetDomainState();
        return;
      }
      if (Array.isArray(payload?.members)) {
        setMembers(payload.members);
      }
      await refreshUser();
      scheduleLedgerRefresh();
    };

    const handleMemberUpdated = (payload) => {
      if (payload?.userId) {
        setMembers((prev) =>
          prev.map((m) =>
            (m.id || m._id)?.toString() === payload.userId.toString()
              ? { ...m, name: payload.name || m.name, color: payload.color || m.color }
              : m
          )
        );
      }
    };

    socket.on('expense:created', handleExpenseCreated);
    socket.on('expense:updated', handleExpenseUpdated);
    socket.on('expense:deleted', handleExpenseDeleted);
    socket.on('expense:settled', handleExpenseSettled);
    socket.on('expense:disputed', handleExpenseDisputed);
    socket.on('expense:comment_created', handleExpenseCommentCreated);
    socket.on('expense:comment_updated', handleExpenseCommentUpdated);
    socket.on('expense:comment_deleted', handleExpenseCommentDeleted);
    socket.on('settlement:created', handleSettlementCreated);
    socket.on('settlement:deleted', handleSettlementDeleted);
    socket.on('balance:updated', handleBalanceUpdated);
    socket.on('recurring:created', handleRecurringCreated);
    socket.on('recurring:updated', handleRecurringUpdated);
    socket.on('recurring:deleted', handleRecurringDeleted);
    socket.on('chore:created', handleChoreCreated);
    socket.on('chore:updated', handleChoreUpdated);
    socket.on('chore:toggled', handleChoreToggled);
    socket.on('chore:deleted', handleChoreDeleted);
    socket.on('bill:created', handleBillCreated);
    socket.on('bill:updated', handleBillUpdated);
    socket.on('bill:toggled', handleBillUpdated);
    socket.on('bill:deleted', handleBillDeleted);
    socket.on('shopping:added', handleShoppingAdded);
    socket.on('shopping:updated', handleShoppingUpdated);
    socket.on('shopping:toggled', handleShoppingToggled);
    socket.on('shopping:removed', handleShoppingRemoved);
    socket.on('announcement:posted', handleAnnouncementPosted);
    socket.on('announcement:updated', handleAnnouncementUpdated);
    socket.on('announcement:deleted', handleAnnouncementDeleted);
    socket.on('away:created', handleAwayCreated);
    socket.on('away:updated', handleAwayUpdated);
    socket.on('away:cancelled', handleAwayCancelled);
    socket.on('meal:updated', handleMealUpdated);
    socket.on('household:updated', handleHouseholdUpdated);
    socket.on('household:member_joined', handleMemberJoined);
    socket.on('household:member_removed', handleMemberRemoved);
    socket.on('household:member_updated', handleMemberUpdated);

    return () => {
      socket.off('expense:created', handleExpenseCreated);
      socket.off('expense:updated', handleExpenseUpdated);
      socket.off('expense:deleted', handleExpenseDeleted);
      socket.off('expense:settled', handleExpenseSettled);
      socket.off('expense:disputed', handleExpenseDisputed);
      socket.off('expense:comment_created', handleExpenseCommentCreated);
      socket.off('expense:comment_updated', handleExpenseCommentUpdated);
      socket.off('expense:comment_deleted', handleExpenseCommentDeleted);
      socket.off('settlement:created', handleSettlementCreated);
      socket.off('settlement:deleted', handleSettlementDeleted);
      socket.off('balance:updated', handleBalanceUpdated);
      socket.off('recurring:created', handleRecurringCreated);
      socket.off('recurring:updated', handleRecurringUpdated);
      socket.off('recurring:deleted', handleRecurringDeleted);
      socket.off('chore:created', handleChoreCreated);
      socket.off('chore:updated', handleChoreUpdated);
      socket.off('chore:toggled', handleChoreToggled);
      socket.off('chore:deleted', handleChoreDeleted);
      socket.off('bill:created', handleBillCreated);
      socket.off('bill:updated', handleBillUpdated);
      socket.off('bill:toggled', handleBillUpdated);
      socket.off('bill:deleted', handleBillDeleted);
      socket.off('shopping:added', handleShoppingAdded);
      socket.off('shopping:updated', handleShoppingUpdated);
      socket.off('shopping:toggled', handleShoppingToggled);
      socket.off('shopping:removed', handleShoppingRemoved);
      socket.off('announcement:posted', handleAnnouncementPosted);
      socket.off('announcement:updated', handleAnnouncementUpdated);
      socket.off('announcement:deleted', handleAnnouncementDeleted);
      socket.off('away:created', handleAwayCreated);
      socket.off('away:updated', handleAwayUpdated);
      socket.off('away:cancelled', handleAwayCancelled);
      socket.off('meal:updated', handleMealUpdated);
      socket.off('household:updated', handleHouseholdUpdated);
      socket.off('household:member_joined', handleMemberJoined);
      socket.off('household:member_removed', handleMemberRemoved);
      socket.off('household:member_updated', handleMemberUpdated);
    };
  }, [socket, user?.id, user?._id, refreshUser, resetDomainState, scheduleLedgerRefresh, scheduleActivityRefresh]);

  // ─── EXPENSES ──────────────────────────────────────────
  const addExpense = useCallback(
    async (expense) => {
      const clientRequestId = `exp_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
      const created = await api.post('/expenses', {
        title: expense.title,
        description: expense.description || '',
        category: expense.category || 'Other',
        amount: expense.amount,
        payerId: expense.payerId || undefined,
        splitType: expense.splitType || 'equal',
        participantIds: expense.participantIds || [],
        shares: expense.shares || null,
        receipt: expense.receipt ?? null,
        date: expense.date || undefined,
        clientRequestId,
      });

      setExpenses((prev) => [created, ...prev.filter((e) => e.id !== created.id)]);
      scheduleLedgerRefresh();
      return created;
    },
    [scheduleLedgerRefresh]
  );

  const updateExpense = useCallback(
    async (expense) => {
      const updated = await api.put(`/expenses/${expense.id}`, expense);
      setExpenses((prev) => prev.map((e) => (e.id === expense.id ? updated : e)));
      scheduleLedgerRefresh();
      return updated;
    },
    [scheduleLedgerRefresh]
  );

  const deleteExpense = useCallback(
    async (id) => {
      await api.delete(`/expenses/${id}`);
      setExpenses((prev) => prev.filter((e) => e.id !== id));
      scheduleLedgerRefresh();
    },
    [scheduleLedgerRefresh]
  );

  const fetchFilteredExpenses = useCallback(async (params = {}) => {
    const qs = new URLSearchParams({ paginated: '1' });
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '' && v !== 'All') {
        qs.set(k, String(v));
      }
    });
    return api.get(`/expenses?${qs.toString()}`);
  }, []);

  const toggleExpenseDispute = useCallback(async (expenseId, disputed, reason = '') => {
    const updated = await api.patch(`/expenses/${expenseId}/dispute`, { disputed, reason });
    setExpenses((prev) => prev.map((e) => (e.id === expenseId ? updated : e)));
    return updated;
  }, []);

  const fetchExpenseComments = useCallback(async (expenseId) => {
    return api.get(`/expenses/${expenseId}/comments`);
  }, []);

  const addExpenseComment = useCallback(async (expenseId, body) => {
    const comment = await api.post(`/expenses/${expenseId}/comments`, { body });
    return comment;
  }, []);

  const updateExpenseComment = useCallback(async (expenseId, commentId, body) => {
    return api.put(`/expenses/${expenseId}/comments/${commentId}`, { body });
  }, []);

  const deleteExpenseComment = useCallback(async (expenseId, commentId) => {
    return api.delete(`/expenses/${expenseId}/comments/${commentId}`);
  }, []);

  const explainBalance = useCallback(async (counterpartyId) => {
    return api.get(`/households/current/balances/explain?counterpartyId=${encodeURIComponent(counterpartyId)}`);
  }, []);

  // ─── RECURRING EXPENSES ────────────────────────────────
  const addRecurringExpense = useCallback(async (payload) => {
    const created = await api.post('/recurring-expenses', payload);
    setRecurringExpenses((prev) => [created, ...prev.filter((r) => r.id !== created.id)]);
    return created;
  }, []);

  const toggleRecurringExpense = useCallback(async (id) => {
    const updated = await api.patch(`/recurring-expenses/${id}/toggle`);
    setRecurringExpenses((prev) => prev.map((r) => (r.id === id ? updated : r)));
    return updated;
  }, []);

  const triggerRecurringExpense = useCallback(
    async (id) => {
      const result = await api.post(`/recurring-expenses/${id}/trigger`);
      if (result?.expense) {
        setExpenses((prev) => [result.expense, ...prev.filter((e) => e.id !== result.expense.id)]);
      }
      if (result?.recurring) {
        setRecurringExpenses((prev) => prev.map((r) => (r.id === id ? result.recurring : r)));
      }
      scheduleLedgerRefresh();
      return result;
    },
    [scheduleLedgerRefresh]
  );

  const deleteRecurringExpense = useCallback(async (id) => {
    await api.delete(`/recurring-expenses/${id}`);
    setRecurringExpenses((prev) => prev.filter((r) => r.id !== id));
  }, []);

  // ─── SETTLEMENTS ───────────────────────────────────────
  const recordSettlement = useCallback(
    async ({ toId, fromId, amount, amountPaise, paymentMethod = 'UPI', note = '', proof = null }) => {
      const clientRequestId = `stl_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
      const created = await api.post('/settlements', {
        toId,
        fromId,
        amount,
        amountPaise,
        paymentMethod,
        note,
        proof,
        clientRequestId,
      });

      setSettlements((prev) => [created, ...prev.filter((s) => s.id !== created.id)]);
      scheduleLedgerRefresh();
      return created;
    },
    [scheduleLedgerRefresh]
  );

  const deleteSettlement = useCallback(
    async (id) => {
      await api.delete(`/settlements/${id}`);
      setSettlements((prev) => prev.filter((s) => s.id !== id));
      scheduleLedgerRefresh();
    },
    [scheduleLedgerRefresh]
  );

  // ─── SMART SETTLEMENT ──────────────────────────────────
  const toggleSmartSettlement = useCallback(
    async (enabled) => {
      const result = await api.patch('/households/current/smart-settlement-toggle', { enabled });
      setHousehold((prev) =>
        prev ? { ...prev, smartSettlementEnabled: result.smartSettlementEnabled } : prev
      );
      await Promise.all([fetchBalances(), fetchSettlementPlan()]);
      return result;
    },
    [fetchBalances, fetchSettlementPlan]
  );

  const confirmSmartSettlementPlan = useCallback(
    async (transactions, paymentMethod = 'UPI') => {
      const clientRequestId = `smart_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
      const result = await api.post('/households/current/smart-settle', {
        transactions,
        paymentMethod,
        note: 'Smart settlement plan execution',
        clientRequestId,
      });
      await Promise.all([fetchSettlements(), fetchBalances(), fetchSettlementPlan(), fetchActivity()]);
      return result;
    },
    [fetchSettlements, fetchBalances, fetchSettlementPlan, fetchActivity]
  );

  // ─── CHORES ────────────────────────────────────────────
  const addChore = useCallback(
    async (chore) => {
      const created = await api.post('/chores', {
        label: chore.label,
        assigneeId: chore.assigneeId || undefined,
        section: chore.section,
        dueDate: chore.dueDate,
        frequency: chore.frequency || 'none',
        rotate: Boolean(chore.rotate),
        rotationPool: chore.rotationPool || [],
      });
      setChores((prev) => [created, ...prev.filter((c) => c.id !== created.id)]);
      scheduleActivityRefresh();
      return created;
    },
    [scheduleActivityRefresh]
  );

  const updateChore = useCallback(async (chore) => {
    const updated = await api.put(`/chores/${chore.id}`, chore);
    setChores((prev) => prev.map((c) => (c.id === chore.id ? updated : c)));
    return updated;
  }, []);

  const toggleChore = useCallback(
    async (id) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        enqueueOfflineAction({ type: 'chore_toggle', id });
        setChores((prev) => prev.map((c) => (c.id === id ? { ...c, done: !c.done } : c)));
        return null;
      }
      const result = await api.patch(`/chores/${id}/toggle`);
      setChores((prev) => prev.map((c) => (c.id === id ? result : c)));
      scheduleActivityRefresh();
      return result;
    },
    [enqueueOfflineAction, scheduleActivityRefresh]
  );

  const deleteChore = useCallback(
    async (id) => {
      await api.delete(`/chores/${id}`);
      setChores((prev) => prev.filter((c) => c.id !== id));
      scheduleActivityRefresh();
    },
    [scheduleActivityRefresh]
  );

  // ─── BILLS ─────────────────────────────────────────────
  const addBill = useCallback(
    async (bill) => {
      const created = await api.post('/bills', {
        name: bill.name,
        amount: bill.amount,
        amountPaise: bill.amountPaise,
        billingType: bill.billingType || 'fixed',
        needsAmount: Boolean(bill.needsAmount),
        due: bill.due,
        dueDate: bill.dueDate,
        daysLeft: bill.daysLeft,
        status: bill.status,
        payerId: bill.payerId,
        participantIds: bill.participantIds,
        icon: bill.icon,
        recurringFrequency: bill.recurringFrequency || 'none',
      });
      setBills((prev) => [created, ...prev.filter((b) => b.id !== created.id)]);
      scheduleActivityRefresh();
      return created;
    },
    [scheduleActivityRefresh]
  );

  const updateBill = useCallback(async (bill) => {
    const updated = await api.put(`/bills/${bill.id}`, bill);
    setBills((prev) => prev.map((b) => (b.id === bill.id ? updated : b)));
    return updated;
  }, []);

  const deleteBill = useCallback(
    async (id) => {
      await api.delete(`/bills/${id}`);
      setBills((prev) => prev.filter((b) => b.id !== id));
      scheduleActivityRefresh();
    },
    [scheduleActivityRefresh]
  );

  const toggleBillPaid = useCallback(
    async (id, options = {}) => {
      const result = await api.patch(`/bills/${id}/toggle-paid`, options);
      setBills((prev) => {
        const updatedList = prev.map((b) => (b.id === id ? result : b));
        if (result?.nextBill && !updatedList.some((b) => b.id === result.nextBill.id)) {
          return [result.nextBill, ...updatedList];
        }
        return updatedList;
      });
      if (options?.recordExpense || options?.revertExpense) {
        await Promise.all([
          api.get('/expenses').then((expData) => setExpenses(expData || [])).catch(() => {}),
          fetchBalances(),
          fetchSettlementPlan(),
        ]);
      }
      scheduleActivityRefresh();
      return result;
    },
    [fetchBalances, fetchSettlementPlan, scheduleActivityRefresh]
  );

  // ─── SHOPPING ──────────────────────────────────────────
  const addShopping = useCallback(
    async (item) => {
      const payload = {
        label: item.label,
        quantity: item.quantity,
        category: item.category,
      };
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        enqueueOfflineAction({ type: 'shopping_add', payload });
        const optimistic = {
          id: `offline_${Date.now()}`,
          ...payload,
          done: false,
          addedBy: user?.name || 'You',
        };
        setShopping((prev) => [optimistic, ...prev]);
        return optimistic;
      }
      const created = await api.post('/shopping', payload);
      setShopping((prev) => [created, ...prev.filter((s) => s.id !== created.id)]);
      return created;
    },
    [enqueueOfflineAction, user?.name]
  );

  const toggleShopping = useCallback(
    async (id) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        enqueueOfflineAction({ type: 'shopping_toggle', id });
        setShopping((prev) => prev.map((i) => (i.id === id ? { ...i, done: !i.done } : i)));
        return null;
      }
      const updated = await api.patch(`/shopping/${id}/toggle`);
      setShopping((prev) => prev.map((i) => (i.id === id ? updated : i)));
      return updated;
    },
    [enqueueOfflineAction]
  );

  const removeShopping = useCallback(async (id) => {
    await api.delete(`/shopping/${id}`);
    setShopping((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const updateShopping = useCallback(async (id, updates) => {
    const updated = await api.put(`/shopping/${id}`, updates);
    setShopping((prev) => prev.map((i) => (i.id === id ? updated : i)));
    return updated;
  }, []);

  const claimShopping = useCallback(async (id) => {
    const updated = await api.patch(`/shopping/${id}/claim`);
    setShopping((prev) => prev.map((i) => (i.id === id ? updated : i)));
    return updated;
  }, []);

  const releaseShopping = useCallback(async (id) => {
    const updated = await api.patch(`/shopping/${id}/release`);
    setShopping((prev) => prev.map((i) => (i.id === id ? updated : i)));
    return updated;
  }, []);

  const fetchFrequentShopping = useCallback(async () => {
    return api.get('/shopping/frequent?limit=8');
  }, []);

  // ─── MEALS ─────────────────────────────────────────────
  const upsertMealSlot = useCallback(async (payload) => {
    const updated = await api.put('/meals/slot', payload);
    setMeals((prev) => {
      const exists = prev.some((m) => m.id === updated.id);
      return exists ? prev.map((m) => (m.id === updated.id ? updated : m)) : [...prev, updated];
    });
    api.get('/meals/summary').then((sum) => sum && setMealSummary(sum)).catch(() => {});
    return updated;
  }, []);

  const updateMealMenu = useCallback(async (payload) => {
    const updated = await api.patch('/meals/menu', payload);
    setMeals((prev) => {
      const exists = prev.some((m) => m.id === updated.id);
      return exists ? prev.map((m) => (m.id === updated.id ? updated : m)) : [...prev, updated];
    });
    return updated;
  }, []);

  const splitMealExpense = useCallback(
    async (payload) => {
      const res = await api.post('/meals/split-expense', payload);
      if (res?.expense) {
        setExpenses((prev) => [res.expense, ...prev.filter((e) => e.id !== res.expense.id)]);
      }
      scheduleLedgerRefresh();
      return res;
    },
    [scheduleLedgerRefresh]
  );

  // ─── ANNOUNCEMENTS & POLLS ─────────────────────────────
  const addAnnouncement = useCallback(async (text, pinned = false, poll = null) => {
    const created = await api.post('/announcements', { text, pinned, poll });
    setAnnouncements((prev) => {
      const list = [created, ...prev.filter((a) => a.id !== created.id)];
      return [...list].sort((a, b) => Number(b.pinned) - Number(a.pinned));
    });
    return created;
  }, []);

  const pinAnnouncement = useCallback(async (id) => {
    const updated = await api.patch(`/announcements/${id}/pin`);
    setAnnouncements((prev) => {
      const list = prev.map((a) => (a.id === id ? updated : a));
      return [...list].sort((a, b) => Number(b.pinned) - Number(a.pinned));
    });
    return updated;
  }, []);

  const voteAnnouncement = useCallback(async (id, optionId) => {
    const updated = await api.post(`/announcements/${id}/vote`, { optionId });
    setAnnouncements((prev) => prev.map((a) => (a.id === id ? updated : a)));
    return updated;
  }, []);

  const deleteAnnouncement = useCallback(async (id) => {
    await api.delete(`/announcements/${id}`);
    setAnnouncements((prev) => prev.filter((a) => a.id !== id));
  }, []);

  // ─── AWAY MODE ─────────────────────────────────────────
  const addAwayPeriod = useCallback(async (payload) => {
    const created = await api.post('/away', payload);
    setAwayPeriods((prev) => [created, ...prev.filter((a) => a.id !== created.id)]);
    return created;
  }, []);

  const updateAwayPeriod = useCallback(async (id, payload) => {
    const updated = await api.put(`/away/${id}`, payload);
    setAwayPeriods((prev) => prev.map((a) => (a.id === id ? updated : a)));
    return updated;
  }, []);

  const cancelAwayPeriod = useCallback(async (id) => {
    await api.delete(`/away/${id}`);
    setAwayPeriods((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const updateCategorySkipAway = useCallback(
    async (categorySkipAway) => {
      const hId = household?.id;
      if (!hId) throw new Error('No household ID available');
      const res = await api.patch(`/households/${hId}/away-settings`, { categorySkipAway });
      if (res?.categorySkipAway) {
        setHousehold((prev) => (prev ? { ...prev, categorySkipAway: res.categorySkipAway } : prev));
      }
      return res?.categorySkipAway;
    },
    [household?.id]
  );

  // ─── HOUSEHOLD MGMT ───────────────────────────────────
  const createHousehold = useCallback(
    async (payload) => {
      const created = await api.post('/households', payload);
      await refreshUser();
      syncHouseholdSocket();
      await fetchAll();
      refetchNotifications();
      return created;
    },
    [refreshUser, syncHouseholdSocket, fetchAll, refetchNotifications]
  );

  const joinHousehold = useCallback(
    async (inviteCode) => {
      const result = await api.post('/households/join', { inviteCode });
      await refreshUser();
      syncHouseholdSocket();
      await fetchAll();
      refetchNotifications();
      return result;
    },
    [refreshUser, syncHouseholdSocket, fetchAll, refetchNotifications]
  );

  const updateHousehold = useCallback(
    async (payload) => {
      const hId = payload?.id || household?.id;
      if (!hId) throw new Error('No household ID available');
      const updated = await api.put(`/households/${hId}`, payload);
      applyHouseholdPayload(updated);
      return updated;
    },
    [household?.id, applyHouseholdPayload]
  );

  const generateInviteCode = useCallback(
    async (householdId) => {
      const hId = householdId || household?.id;
      if (!hId) throw new Error('No household ID available');
      const result = await api.post(`/households/${hId}/invite`);
      setHousehold((prev) =>
        prev ? { ...prev, inviteCode: result.inviteCode, inviteExpiresAt: result.expiresAt } : prev
      );
      return result;
    },
    [household?.id]
  );

  const updateMemberRole = useCallback(
    async (householdId, userId, role) => {
      const hId = householdId || household?.id;
      if (!hId) throw new Error('No household ID available');
      const res = await api.patch(`/households/${hId}/members/${userId}/role`, { role });
      if (Array.isArray(res?.members)) {
        setMembers(res.members);
      }
      if (currentUserId && userId?.toString() === currentUserId.toString()) {
        await refreshUser();
      }
      return res;
    },
    [household?.id, currentUserId, refreshUser]
  );

  const removeMember = useCallback(
    async (householdId, userId) => {
      const hId = householdId || household?.id;
      if (!hId) throw new Error('No household ID available');
      await api.delete(`/households/${hId}/members/${userId}`);
      if (currentUserId && userId?.toString() === currentUserId.toString()) {
        await refreshUser();
        syncHouseholdSocket();
        resetDomainState();
      } else {
        setMembers((prev) => prev.filter((m) => (m.id || m._id)?.toString() !== userId?.toString()));
        scheduleLedgerRefresh();
      }
    },
    [household?.id, currentUserId, refreshUser, syncHouseholdSocket, resetDomainState, scheduleLedgerRefresh]
  );

  return (
    <HouseholdContext.Provider
      value={{
        household,
        houseRules,
        members,
        expenses,
        recurringExpenses,
        settlements,
        balances,
        settlementPlan,
        chores,
        bills,
        shopping,
        meals,
        mealSummary,
        activity,
        announcements,
        awayPeriods,
        loading,
        hasHousehold,
        error,
        addExpense,
        updateExpense,
        deleteExpense,
        fetchFilteredExpenses,
        toggleExpenseDispute,
        fetchExpenseComments,
        addExpenseComment,
        updateExpenseComment,
        deleteExpenseComment,
        explainBalance,
        addRecurringExpense,
        toggleRecurringExpense,
        triggerRecurringExpense,
        deleteRecurringExpense,
        recordSettlement,
        deleteSettlement,
        fetchBalances,
        fetchSettlements,
        fetchSettlementPlan,
        toggleSmartSettlement,
        confirmSmartSettlementPlan,
        addChore,
        updateChore,
        toggleChore,
        deleteChore,
        addBill,
        updateBill,
        deleteBill,
        toggleBillPaid,
        toggleShopping,
        addShopping,
        updateShopping,
        claimShopping,
        releaseShopping,
        fetchFrequentShopping,
        removeShopping,
        fetchMeals,
        upsertMealSlot,
        updateMealMenu,
        splitMealExpense,
        addAnnouncement,
        pinAnnouncement,
        voteAnnouncement,
        deleteAnnouncement,
        addAwayPeriod,
        updateAwayPeriod,
        cancelAwayPeriod,
        updateCategorySkipAway,
        createHousehold,
        joinHousehold,
        updateHousehold,
        generateInviteCode,
        updateMemberRole,
        removeMember,
        refetchAll: fetchAll,
      }}
    >
      {children}
    </HouseholdContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useHousehold() {
  const ctx = useContext(HouseholdContext);
  if (!ctx) throw new Error('useHousehold must be used within HouseholdProvider');
  return ctx;
}
