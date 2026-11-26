import { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { useAuth } from './AuthContext';
import { useNotification } from './NotificationContext';
import api from '../utils/api';

const HouseholdContext = createContext(null);

export function HouseholdProvider({ children }) {
  const { user, isAuthenticated, refreshUser } = useAuth();
  const { socket } = useNotification();

  const [household, setHousehold] = useState(null);
  const [houseRules, setHouseRules] = useState([]);
  const [members, setMembers] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [settlements, setSettlements] = useState([]);
  const [balances, setBalances] = useState({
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
  });
  const [settlementPlan, setSettlementPlan] = useState({
    enabled: false,
    originalTransactionsCount: 0,
    optimizedTransactionsCount: 0,
    paymentsSaved: 0,
    transactions: [],
    originalDebts: [],
  });
  const [chores, setChores] = useState([]);
  const [bills, setBills] = useState([]);
  const [shopping, setShopping] = useState([]);
  const [activity, setActivity] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasHousehold, setHasHousehold] = useState(false);

  // ─── Fetch Balances from Server ─────────────────────
  const fetchBalances = useCallback(async () => {
    try {
      const data = await api.get('/households/current/balances');
      if (data) {
        setBalances(data);
      }
      return data;
    } catch (err) {
      console.warn('[Dwellio] Error fetching balances:', err);
    }
  }, []);

  // ─── Fetch Settlement Plan ──────────────────────────
  const fetchSettlementPlan = useCallback(async () => {
    try {
      const data = await api.get('/households/current/settlement-plan');
      if (data) {
        setSettlementPlan(data);
      }
      return data;
    } catch (err) {
      console.warn('[Dwellio] Error fetching settlement plan:', err);
    }
  }, []);

  // ─── Fetch Settlements ──────────────────────────────
  const fetchSettlements = useCallback(async () => {
    try {
      const data = await api.get('/settlements');
      if (data) {
        setSettlements(data);
      }
      return data;
    } catch (err) {
      console.warn('[Dwellio] Error fetching settlements:', err);
    }
  }, []);

  // ─── Fetch all data when user is authenticated ─────
  const fetchAll = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      setHasHousehold(false);
      setHousehold(null);
      return;
    }
    setLoading(true);
    try {
      // Fetch household + members
      const hData = await api.get('/households/current');
      if (hData) {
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

        // Fetch all domain data in parallel
        const [expData, stData, balData, planData, choreData, billData, shopData, actData, annData] =
          await Promise.all([
            api.get('/expenses').catch(() => []),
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
      setHousehold(null);
      setMembers([]);
      setHouseRules([]);
      setExpenses([]);
      setSettlements([]);
      setChores([]);
      setBills([]);
      setShopping([]);
      setActivity([]);
      setAnnouncements([]);
      setHasHousehold(false);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // ─── Socket.IO Real-Time Sync ────────────────────────
  useEffect(() => {
    if (!socket) return;

    const handleExpenseCreated = (newExp) => {
      setExpenses((prev) => [newExp, ...prev.filter((e) => e.id !== newExp.id)]);
      fetchBalances();
      fetchSettlementPlan();
    };

    const handleExpenseUpdated = (updatedExp) => {
      setExpenses((prev) => prev.map((e) => (e.id === updatedExp.id ? updatedExp : e)));
      fetchBalances();
      fetchSettlementPlan();
    };

    const handleExpenseDeleted = ({ id }) => {
      setExpenses((prev) => prev.filter((e) => e.id !== id));
      fetchBalances();
      fetchSettlementPlan();
    };

    const handleSettlementCreated = (newSt) => {
      setSettlements((prev) => [newSt, ...prev.filter((s) => s.id !== newSt.id)]);
      fetchBalances();
      fetchSettlementPlan();
    };

    const handleSettlementDeleted = ({ id }) => {
      setSettlements((prev) => prev.filter((s) => s.id !== id));
      fetchBalances();
      fetchSettlementPlan();
    };

    const handleBalanceUpdated = () => {
      fetchBalances();
      fetchSettlementPlan();
      api.get('/activity?limit=20').then((data) => setActivity(data || [])).catch(() => {});
    };

    const handleHouseholdUpdated = (updates) => {
      setHousehold((prev) => (prev ? { ...prev, ...updates } : prev));
      if (updates.smartSettlementEnabled !== undefined) {
        fetchSettlementPlan();
        fetchBalances();
      }
    };

    socket.on('expense:created', handleExpenseCreated);
    socket.on('expense:updated', handleExpenseUpdated);
    socket.on('expense:deleted', handleExpenseDeleted);
    socket.on('settlement:created', handleSettlementCreated);
    socket.on('settlement:deleted', handleSettlementDeleted);
    socket.on('balance:updated', handleBalanceUpdated);
    socket.on('household:updated', handleHouseholdUpdated);

    return () => {
      socket.off('expense:created', handleExpenseCreated);
      socket.off('expense:updated', handleExpenseUpdated);
      socket.off('expense:deleted', handleExpenseDeleted);
      socket.off('settlement:created', handleSettlementCreated);
      socket.off('settlement:deleted', handleSettlementDeleted);
      socket.off('balance:updated', handleBalanceUpdated);
      socket.off('household:updated', handleHouseholdUpdated);
    };
  }, [socket, fetchBalances, fetchSettlementPlan]);

  // ─── EXPENSES ──────────────────────────────────────
  const addExpense = useCallback(
    async (expense) => {
      try {
        const clientRequestId = `exp_${Date.now()}_${Math.random().toString(36).substr(2, 7)}`;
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
        fetchBalances();
        fetchSettlementPlan();
        const actData = await api.get('/activity?limit=20').catch(() => []);
        setActivity(actData || []);
        return created;
      } catch (err) {
        console.error('[Dwellio] addExpense error:', err);
        throw err;
      }
    },
    [fetchBalances, fetchSettlementPlan]
  );

  const updateExpense = useCallback(
    async (expense) => {
      try {
        const updated = await api.put(`/expenses/${expense.id}`, expense);
        setExpenses((prev) => prev.map((e) => (e.id === expense.id ? updated : e)));
        fetchBalances();
        fetchSettlementPlan();
        const actData = await api.get('/activity?limit=20').catch(() => []);
        setActivity(actData || []);
        return updated;
      } catch (err) {
        console.error('[Dwellio] updateExpense error:', err);
        throw err;
      }
    },
    [fetchBalances, fetchSettlementPlan]
  );

  const deleteExpense = useCallback(
    async (id) => {
      try {
        await api.delete(`/expenses/${id}`);
        setExpenses((prev) => prev.filter((e) => e.id !== id));
        fetchBalances();
        fetchSettlementPlan();
        const actData = await api.get('/activity?limit=20').catch(() => []);
        setActivity(actData || []);
      } catch (err) {
        console.error('[Dwellio] deleteExpense error:', err);
        throw err;
      }
    },
    [fetchBalances, fetchSettlementPlan]
  );

  // ─── SETTLEMENTS ───────────────────────────────────
  const recordSettlement = useCallback(
    async ({ toId, fromId, amount, amountPaise, paymentMethod = 'UPI', note = '' }) => {
      try {
        const clientRequestId = `stl_${Date.now()}_${Math.random().toString(36).substr(2, 7)}`;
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
        fetchBalances();
        fetchSettlementPlan();
        const actData = await api.get('/activity?limit=20').catch(() => []);
        setActivity(actData || []);
        return created;
      } catch (err) {
        console.error('[Dwellio] recordSettlement error:', err);
        throw err;
      }
    },
    [fetchBalances, fetchSettlementPlan]
  );

  const deleteSettlement = useCallback(
    async (id) => {
      try {
        await api.delete(`/settlements/${id}`);
        setSettlements((prev) => prev.filter((s) => s.id !== id));
        fetchBalances();
        fetchSettlementPlan();
        const actData = await api.get('/activity?limit=20').catch(() => []);
        setActivity(actData || []);
      } catch (err) {
        console.error('[Dwellio] deleteSettlement error:', err);
        throw err;
      }
    },
    [fetchBalances, fetchSettlementPlan]
  );

  // ─── SMART SETTLEMENT ──────────────────────────────
  const toggleSmartSettlement = useCallback(
    async (enabled) => {
      try {
        const result = await api.patch('/households/current/smart-settlement-toggle', { enabled });
        setHousehold((prev) => (prev ? { ...prev, smartSettlementEnabled: result.smartSettlementEnabled } : prev));
        fetchBalances();
        fetchSettlementPlan();
        return result;
      } catch (err) {
        console.error('[Dwellio] toggleSmartSettlement error:', err);
        throw err;
      }
    },
    [fetchBalances, fetchSettlementPlan]
  );

  const confirmSmartSettlementPlan = useCallback(
    async (transactions, paymentMethod = 'UPI') => {
      try {
        const result = await api.post('/households/current/smart-settle', {
          transactions,
          paymentMethod,
          note: 'Smart settlement plan execution',
        });
        fetchSettlements();
        fetchBalances();
        fetchSettlementPlan();
        const actData = await api.get('/activity?limit=20').catch(() => []);
        setActivity(actData || []);
        return result;
      } catch (err) {
        console.error('[Dwellio] confirmSmartSettlementPlan error:', err);
        throw err;
      }
    },
    [fetchSettlements, fetchBalances, fetchSettlementPlan]
  );

  // ─── CHORES ────────────────────────────────────────
  const addChore = useCallback(async (chore) => {
    try {
      const created = await api.post('/chores', {
        label: chore.label,
        assigneeId: chore.assigneeId || undefined,
        section: chore.section,
        dueDate: chore.dueDate,
      });
      setChores((prev) => [...prev, created]);
      const actData = await api.get('/activity?limit=20').catch(() => []);
      setActivity(actData || []);
      return created;
    } catch (err) {
      console.error('[Dwellio] addChore error:', err);
      throw err;
    }
  }, []);

  const toggleChore = useCallback(async (id) => {
    try {
      const result = await api.patch(`/chores/${id}/toggle`);
      setChores((prev) => prev.map((c) => (c.id === id ? { ...c, done: !c.done } : c)));
      const actData = await api.get('/activity?limit=20').catch(() => []);
      setActivity(actData || []);
      return result;
    } catch (err) {
      console.error('[Dwellio] toggleChore error:', err);
      throw err;
    }
  }, []);

  const deleteChore = useCallback(async (id) => {
    try {
      await api.delete(`/chores/${id}`);
      setChores((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      console.error('[Dwellio] deleteChore error:', err);
      throw err;
    }
  }, []);

  // ─── BILLS ─────────────────────────────────────────
  const addBill = useCallback(async (bill) => {
    try {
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
      setBills((prev) => [created, ...prev]);
      const actData = await api.get('/activity?limit=20').catch(() => []);
      setActivity(actData || []);
      return created;
    } catch (err) {
      console.error('[Dwellio] addBill error:', err);
      throw err;
    }
  }, []);

  const updateBill = useCallback(async (bill) => {
    try {
      const updated = await api.put(`/bills/${bill.id}`, bill);
      setBills((prev) => prev.map((b) => (b.id === bill.id ? updated : b)));
      return updated;
    } catch (err) {
      console.error('[Dwellio] updateBill error:', err);
      throw err;
    }
  }, []);

  const deleteBill = useCallback(async (id) => {
    try {
      await api.delete(`/bills/${id}`);
      setBills((prev) => prev.filter((b) => b.id !== id));
      const actData = await api.get('/activity?limit=20').catch(() => []);
      setActivity(actData || []);
    } catch (err) {
      console.error('[Dwellio] deleteBill error:', err);
      throw err;
    }
  }, []);

  const toggleBillPaid = useCallback(async (id) => {
    try {
      const result = await api.patch(`/bills/${id}/toggle-paid`);
      setBills((prev) => prev.map((b) => (b.id === id ? result : b)));
      const actData = await api.get('/activity?limit=20').catch(() => []);
      setActivity(actData || []);
      return result;
    } catch (err) {
      console.error('[Dwellio] toggleBillPaid error:', err);
      throw err;
    }
  }, []);

  // ─── SHOPPING ──────────────────────────────────────
  const addShopping = useCallback(async (item) => {
    try {
      const created = await api.post('/shopping', {
        label: item.label,
        quantity: item.quantity,
        category: item.category,
      });
      setShopping((prev) => [created, ...prev]);
      return created;
    } catch (err) {
      console.error('[Dwellio] addShopping error:', err);
      throw err;
    }
  }, []);

  const toggleShopping = useCallback(async (id) => {
    try {
      await api.patch(`/shopping/${id}/toggle`);
      setShopping((prev) => prev.map((i) => (i.id === id ? { ...i, done: !i.done } : i)));
    } catch (err) {
      console.error('[Dwellio] toggleShopping error:', err);
      throw err;
    }
  }, []);

  const removeShopping = useCallback(async (id) => {
    try {
      await api.delete(`/shopping/${id}`);
      setShopping((prev) => prev.filter((i) => i.id !== id));
    } catch (err) {
      console.error('[Dwellio] removeShopping error:', err);
      throw err;
    }
  }, []);

  // ─── ANNOUNCEMENTS ────────────────────────────────
  const addAnnouncement = useCallback(async (text, pinned = false) => {
    try {
      const created = await api.post('/announcements', { text, pinned });
      setAnnouncements((prev) => [created, ...prev]);
      const actData = await api.get('/activity?limit=20').catch(() => []);
      setActivity(actData || []);
      return created;
    } catch (err) {
      console.error('[Dwellio] addAnnouncement error:', err);
      throw err;
    }
  }, []);

  // ─── HOUSEHOLD MGMT ───────────────────────────────
  const createHousehold = useCallback(
    async (payload) => {
      try {
        const created = await api.post('/households', payload);
        await refreshUser();
        await fetchAll();
        return created;
      } catch (err) {
        console.error('[Dwellio] createHousehold error:', err);
        throw err;
      }
    },
    [refreshUser, fetchAll]
  );

  const joinHousehold = useCallback(
    async (inviteCode) => {
      try {
        const result = await api.post('/households/join', { inviteCode });
        await refreshUser();
        await fetchAll();
        return result;
      } catch (err) {
        console.error('[Dwellio] joinHousehold error:', err);
        throw err;
      }
    },
    [refreshUser, fetchAll]
  );

  const generateInviteCode = useCallback(
    async (householdId) => {
      try {
        const hId = householdId || household?.id;
        if (!hId) throw new Error('No household ID available');
        const result = await api.post(`/households/${hId}/invite`);
        setHousehold((prev) =>
          prev ? { ...prev, inviteCode: result.inviteCode, inviteExpiresAt: result.expiresAt } : prev
        );
        return result;
      } catch (err) {
        console.error('[Dwellio] generateInviteCode error:', err);
        throw err;
      }
    },
    [household]
  );

  const removeMember = useCallback(
    async (householdId, userId) => {
      try {
        const hId = householdId || household?.id;
        await api.delete(`/households/${hId}/members/${userId}`);
        setMembers((prev) => prev.filter((m) => (m.id || m._id) !== userId));
      } catch (err) {
        console.error('[Dwellio] removeMember error:', err);
        throw err;
      }
    },
    [household]
  );

  const actions = {
    addExpense,
    updateExpense,
    deleteExpense,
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
    generateInviteCode,
    removeMember,
    refetchAll: fetchAll,
  };

  return (
    <HouseholdContext.Provider
      value={{
        household,
        houseRules,
        members,
        expenses,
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
        ...actions,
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
