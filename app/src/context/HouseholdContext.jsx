import { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { useAuth } from './AuthContext';
import { useNotification } from './NotificationContext';
import api from '../utils/api';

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

export function HouseholdProvider({ children }) {
  const { user, isAuthenticated, refreshUser } = useAuth();
  const { socket, syncHouseholdSocket, refetchNotifications } = useNotification();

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
  const [activity, setActivity] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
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
    setActivity([]);
    setAnnouncements([]);
    setHasHousehold(false);
  }, []);

  const applyHouseholdPayload = useCallback((hData) => {
    setHousehold({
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
    });
    setHouseRules(hData.houseRules || []);
    setMembers(hData.members || []);
    setHasHousehold(true);
  }, []);

  const fetchAll = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      setError(null);
      resetDomainState();
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const hData = await api.get('/households/current');
      if (hData) {
        applyHouseholdPayload(hData);

        const [
          expData,
          recData,
          stData,
          balData,
          planData,
          choreData,
          billData,
          shopData,
          actData,
          annData,
        ] = await Promise.all([
          api.get('/expenses').catch(() => []),
          api.get('/recurring-expenses').catch(() => []),
          api.get('/settlements').catch(() => []),
          api.get('/households/current/balances').catch(() => null),
          api.get('/households/current/settlement-plan').catch(() => null),
          api.get('/chores').catch(() => []),
          api.get('/bills').catch(() => []),
          api.get('/shopping').catch(() => []),
          api.get('/activity').catch(() => []),
          api.get('/announcements').catch(() => []),
        ]);

        setExpenses(expData || []);
        setRecurringExpenses(recData || []);
        setSettlements(stData || []);
        if (balData) setBalances(balData);
        if (planData) setSettlementPlan(planData);
        setChores(choreData || []);
        setBills(billData || []);
        setShopping(shopData || []);
        setActivity(actData || []);
        setAnnouncements(annData || []);
      }
    } catch (err) {
      const msg = err?.message || '';
      const isNoHousehold =
        msg.includes('not a member') || msg.includes('Household not found');
      if (isNoHousehold) {
        resetDomainState();
      } else {
        setError(msg || 'Failed to load household data');
      }
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, applyHouseholdPayload, resetDomainState]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll, user?.id]);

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
      const currentUserId = user?.id || user?._id;
      if (payload?.userId && currentUserId && payload.userId === currentUserId.toString()) {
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
    socket.on('settlement:created', handleSettlementCreated);
    socket.on('settlement:deleted', handleSettlementDeleted);
    socket.on('balance:updated', handleBalanceUpdated);
    socket.on('recurring:created', handleRecurringCreated);
    socket.on('recurring:updated', handleRecurringUpdated);
    socket.on('recurring:deleted', handleRecurringDeleted);
    socket.on('chore:created', handleChoreCreated);
    socket.on('chore:toggled', handleChoreToggled);
    socket.on('chore:deleted', handleChoreDeleted);
    socket.on('bill:created', handleBillCreated);
    socket.on('bill:updated', handleBillUpdated);
    socket.on('bill:toggled', handleBillUpdated);
    socket.on('bill:deleted', handleBillDeleted);
    socket.on('shopping:added', handleShoppingAdded);
    socket.on('shopping:toggled', handleShoppingToggled);
    socket.on('shopping:removed', handleShoppingRemoved);
    socket.on('announcement:posted', handleAnnouncementPosted);
    socket.on('household:updated', handleHouseholdUpdated);
    socket.on('household:member_joined', handleMemberJoined);
    socket.on('household:member_removed', handleMemberRemoved);
    socket.on('household:member_updated', handleMemberUpdated);

    return () => {
      socket.off('expense:created', handleExpenseCreated);
      socket.off('expense:updated', handleExpenseUpdated);
      socket.off('expense:deleted', handleExpenseDeleted);
      socket.off('expense:settled', handleExpenseSettled);
      socket.off('settlement:created', handleSettlementCreated);
      socket.off('settlement:deleted', handleSettlementDeleted);
      socket.off('balance:updated', handleBalanceUpdated);
      socket.off('recurring:created', handleRecurringCreated);
      socket.off('recurring:updated', handleRecurringUpdated);
      socket.off('recurring:deleted', handleRecurringDeleted);
      socket.off('chore:created', handleChoreCreated);
      socket.off('chore:toggled', handleChoreToggled);
      socket.off('chore:deleted', handleChoreDeleted);
      socket.off('bill:created', handleBillCreated);
      socket.off('bill:updated', handleBillUpdated);
      socket.off('bill:toggled', handleBillUpdated);
      socket.off('bill:deleted', handleBillDeleted);
      socket.off('shopping:added', handleShoppingAdded);
      socket.off('shopping:toggled', handleShoppingToggled);
      socket.off('shopping:removed', handleShoppingRemoved);
      socket.off('announcement:posted', handleAnnouncementPosted);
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
        amount: expense.amount,
        payerId: expense.payerId || undefined,
        splitType: expense.splitType || 'equal',
        participantIds: expense.participantIds || [],
        shares: expense.shares || null,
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
        setRecurringExpenses((prev) =>
          prev.map((r) => (r.id === id ? result.recurring : r))
        );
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
    async ({ toId, fromId, amount, amountPaise, paymentMethod = 'UPI', note = '' }) => {
      const clientRequestId = `stl_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
      const created = await api.post('/settlements', {
        toId,
        fromId,
        amount,
        amountPaise,
        paymentMethod,
        note,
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
      const result = await api.post('/households/current/smart-settle', {
        transactions,
        paymentMethod,
        note: 'Smart settlement plan execution',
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
      });
      setChores((prev) => [created, ...prev.filter((c) => c.id !== created.id)]);
      scheduleActivityRefresh();
      return created;
    },
    [scheduleActivityRefresh]
  );

  const toggleChore = useCallback(
    async (id) => {
      const result = await api.patch(`/chores/${id}/toggle`);
      setChores((prev) => prev.map((c) => (c.id === id ? result : c)));
      scheduleActivityRefresh();
      return result;
    },
    [scheduleActivityRefresh]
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
        due: bill.due,
        dueDate: bill.dueDate,
        daysLeft: bill.daysLeft,
        status: bill.status,
        payerId: bill.payerId,
        participantIds: bill.participantIds,
        icon: bill.icon,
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
      setBills((prev) => prev.map((b) => (b.id === id ? result : b)));
      if (options?.recordExpense) {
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
  const addShopping = useCallback(async (item) => {
    const created = await api.post('/shopping', {
      label: item.label,
      quantity: item.quantity,
      category: item.category,
    });
    setShopping((prev) => [created, ...prev.filter((s) => s.id !== created.id)]);
    return created;
  }, []);

  const toggleShopping = useCallback(async (id) => {
    const updated = await api.patch(`/shopping/${id}/toggle`);
    setShopping((prev) => prev.map((i) => (i.id === id ? updated : i)));
    return updated;
  }, []);

  const removeShopping = useCallback(async (id) => {
    await api.delete(`/shopping/${id}`);
    setShopping((prev) => prev.filter((i) => i.id !== id));
  }, []);

  // ─── ANNOUNCEMENTS ────────────────────────────────────
  const addAnnouncement = useCallback(async (text, pinned = false) => {
    const created = await api.post('/announcements', { text, pinned });
    setAnnouncements((prev) => [created, ...prev.filter((a) => a.id !== created.id)]);
    return created;
  }, []);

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

  const removeMember = useCallback(
    async (householdId, userId) => {
      const hId = householdId || household?.id;
      if (!hId) throw new Error('No household ID available');
      await api.delete(`/households/${hId}/members/${userId}`);
      const currentUserId = user?.id || user?._id;
      if (currentUserId && userId?.toString() === currentUserId.toString()) {
        await refreshUser();
        syncHouseholdSocket();
        resetDomainState();
      } else {
        setMembers((prev) => prev.filter((m) => (m.id || m._id)?.toString() !== userId?.toString()));
        scheduleLedgerRefresh();
      }
    },
    [household?.id, user?.id, user?._id, refreshUser, syncHouseholdSocket, resetDomainState, scheduleLedgerRefresh]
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
        activity,
        announcements,
        loading,
        hasHousehold,
        error,
        addExpense,
        updateExpense,
        deleteExpense,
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
        toggleChore,
        deleteChore,
        addBill,
        updateBill,
        deleteBill,
        toggleBillPaid,
        toggleShopping,
        addShopping,
        removeShopping,
        addAnnouncement,
        createHousehold,
        joinHousehold,
        updateHousehold,
        generateInviteCode,
        removeMember,
        refetchAll: fetchAll,
      }}
    >
      {children}
    </HouseholdContext.Provider>
  );
}

export function useHousehold() {
  const ctx = useContext(HouseholdContext);
  if (!ctx) throw new Error('useHousehold must be used within HouseholdProvider');
  return ctx;
}
