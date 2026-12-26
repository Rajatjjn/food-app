"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Shield,
  ShieldCheck,
  ChefHat,
  Users,
  Utensils,
  Sparkles,
  MessageSquare,
  AlertCircle,
  CheckCircle2,
  XCircle,
  MapPin,
  ExternalLink,
  Plus,
  Trash2,
  Globe,
  ShoppingBag,
  Package,
  Search,
  Filter,
  FileText,
  DollarSign,
  TrendingUp,
  AlertTriangle,
  UserX,
  UserCheck,
  Check,
  Ban,
  Clock,
  Eye,
} from "lucide-react";
import { formatCurrency } from "@/lib/formatters";
import { useUIFeedback } from "@/components/ui-feedback";

function AdminDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast, confirm } = useUIFeedback();

  const [stats, setStats] = useState<any>(null);
  const [cityDistribution, setCityDistribution] = useState<any[]>([]);
  const [recentOrders, setRecentOrders] = useState<any[]>([]);
  const [recentAuditLogs, setRecentAuditLogs] = useState<any[]>([]);

  // Providers state
  const [providers, setProviders] = useState<any[]>([]);
  const [providerFilterStatus, setProviderFilterStatus] = useState<string>("ALL");

  // Users state
  const [users, setUsers] = useState<any[]>([]);
  const [userRoleFilter, setUserRoleFilter] = useState<string>("ALL");
  const [userSearchQuery, setUserSearchQuery] = useState("");

  // Orders & Subscriptions state
  const [orders, setOrders] = useState<any[]>([]);
  const [orderSearchId, setOrderSearchId] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState("ALL");
  const [subscriptions, setSubscriptions] = useState<any[]>([]);

  // Locations state
  const [locations, setLocations] = useState<any[]>([]);
  const [cityGroups, setCityGroups] = useState<Record<string, any[]>>({});
  const [statesList, setStatesList] = useState<string[]>([]);
  const [statesMap, setStatesMap] = useState<Record<string, string[]>>({});

  // Support / Complaints state
  const [tickets, setTickets] = useState<any[]>([]);
  const [ticketStatusFilter, setTicketStatusFilter] = useState("ALL");

  const [loading, setLoading] = useState(true);
  const [activeSection, setActiveSection] = useState<
    "DASHBOARD" | "PROVIDERS" | "USERS" | "ORDERS" | "LOCATIONS" | "SUPPORT" | "AUDIT"
  >("DASHBOARD");

  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // New location form state
  const [newCity, setNewCity] = useState("");
  const [newLocality, setNewLocality] = useState("");
  const [newPincode, setNewPincode] = useState("");
  const [newState, setNewState] = useState("Maharashtra");
  const [locationSubmitting, setLocationSubmitting] = useState(false);

  // Provider Verification Modal state
  const [verificationModalOpen, setVerificationModalOpen] = useState(false);
  const [selectedProviderForVerify, setSelectedProviderForVerify] = useState<any>(null);
  const [targetStatus, setTargetStatus] = useState<string>("APPROVED");
  const [fssaiInput, setFssaiInput] = useState("");
  const [verifyRemarks, setVerifyRemarks] = useState("");
  const [verifiedBadgeChecked, setVerifiedBadgeChecked] = useState(true);

  useEffect(() => {
    const tab = searchParams.get("tab");
    if (
      tab &&
      ["DASHBOARD", "PROVIDERS", "USERS", "ORDERS", "LOCATIONS", "SUPPORT", "AUDIT"].includes(tab)
    ) {
      setActiveSection(tab as any);
    }
  }, [searchParams]);

  useEffect(() => {
    fetchAdminData();
    fetchLocations();
    fetchUsers();
    fetchOrdersAndSubscriptions();
    fetchSupportTickets();
  }, []);

  const fetchAdminData = async () => {
    setLoading(true);
    try {
      const statsRes = await fetch("/api/admin/stats");
      if (statsRes.status === 403 || statsRes.status === 401) {
        router.push("/login");
        return;
      }
      const statsData = await statsRes.json();
      setStats(statsData.stats);
      setCityDistribution(statsData.cityDistribution || []);
      setRecentOrders(statsData.recentOrders || []);
      setRecentAuditLogs(statsData.recentAuditLogs || []);

      const providersRes = await fetch("/api/admin/providers");
      const providersData = await providersRes.json();
      setProviders(providersData.providers || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const fetchLocations = async () => {
    try {
      const res = await fetch("/api/locations");
      const data = await res.json();
      setLocations(data.locations || []);
      setCityGroups(data.cities || {});
      setStatesList(data.states || []);
      setStatesMap(data.statesMap || {});
    } catch (e) {
      console.error(e);
    }
  };

  const fetchUsers = async () => {
    try {
      const res = await fetch("/api/admin/users");
      const data = await res.json();
      setUsers(data.users || []);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchOrdersAndSubscriptions = async () => {
    try {
      const [ordRes, subRes] = await Promise.all([
        fetch("/api/orders"),
        fetch("/api/subscriptions"),
      ]);
      const [ordData, subData] = await Promise.all([ordRes.json(), subRes.json()]);
      setOrders(ordData.orders || []);
      setSubscriptions(subData.subscriptions || []);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchSupportTickets = async () => {
    try {
      const res = await fetch("/api/support");
      const data = await res.json();
      setTickets(data.tickets || []);
    } catch (e) {
      console.error(e);
    }
  };

  const handleUpdateProvider = async (
    providerId: string,
    status: string,
    verifiedBadge = false,
    fssaiNumber?: string,
    remarks?: string
  ) => {
    setActionLoading(providerId);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/providers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          providerId,
          status,
          verifiedBadge,
          fssaiNumber,
          remarks: remarks || `Status updated to ${status} by admin`,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed");

      setFeedback(data.message);
      setVerificationModalOpen(false);
      fetchAdminData();
      setTimeout(() => setFeedback(null), 3000);
    } catch (err: any) {
      toast.error(err.message || "Action failed");
    } finally {
      setActionLoading(null);
    }
  };

  const handleToggleUserStatus = async (userId: string, currentStatus: boolean, name: string) => {
    const nextStatus = !currentStatus;
    const actionLabel = nextStatus ? "activate" : "suspend";
    const accepted = await confirm({
      title: `${nextStatus ? "Activate" : "Suspend"} user account?`,
      message: `Are you sure you want to ${actionLabel} the account for ${name}?`,
      confirmLabel: nextStatus ? "Activate" : "Suspend",
      tone: nextStatus ? "default" : "danger",
    });
    if (!accepted) return;

    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          isActive: nextStatus,
          reason: nextStatus ? "Reactivated by admin" : "Suspended by admin",
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update user");

      toast.success(data.message);
      setFeedback(data.message);
      fetchUsers();
      fetchAdminData();
      setTimeout(() => setFeedback(null), 3000);
    } catch (err: any) {
      toast.error(err.message || "Failed to update user");
    }
  };

  const handleUpdateTicketStatus = async (ticketId: string, status: string, adminNotes?: string) => {
    try {
      const res = await fetch("/api/support", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticketId, status, adminNotes }),
      });
      if (res.ok) {
        setFeedback(`Ticket marked as ${status}`);
        fetchSupportTickets();
        fetchAdminData();
        setTimeout(() => setFeedback(null), 3000);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleAddLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCity || !newLocality || !newPincode) return;
    setLocationSubmitting(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/locations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          city: newCity,
          locality: newLocality,
          pincode: newPincode,
          state: newState,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add location");

      setFeedback(data.message);
      setNewLocality("");
      setNewPincode("");
      fetchLocations();
      setTimeout(() => setFeedback(null), 3000);
    } catch (err: any) {
      toast.error(err.message || "Failed to add location");
    } finally {
      setLocationSubmitting(false);
    }
  };

  const handleDeleteLocation = async (id: string, name: string) => {
    const accepted = await confirm({
      title: "Delete location?",
      message: `Are you sure you want to delete ${name}?`,
      confirmLabel: "Delete",
      tone: "danger",
    });
    if (!accepted) return;
    try {
      const res = await fetch(`/api/locations?id=${id}`, { method: "DELETE" });
      if (res.ok) {
        toast.success(`Deleted ${name}`);
        setFeedback(`Deleted ${name}`);
        fetchLocations();
        setTimeout(() => setFeedback(null), 3000);
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || `Failed to delete ${name}`);
      }
    } catch {
      toast.error("Network error while deleting location");
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center text-xs text-stone-500">
        Authenticating administrator session...
      </div>
    );
  }

  // Filtered providers
  const filteredProviders =
    providerFilterStatus === "ALL"
      ? providers
      : providers.filter((p) => p.status === providerFilterStatus);

  // Filtered users
  const filteredUsers = users.filter((u) => {
    const matchesRole = userRoleFilter === "ALL" || u.role === userRoleFilter;
    const matchesSearch =
      !userSearchQuery ||
      u.name.toLowerCase().includes(userSearchQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(userSearchQuery.toLowerCase()) ||
      (u.phone && u.phone.includes(userSearchQuery));
    return matchesRole && matchesSearch;
  });

  // Filtered orders
  const filteredOrders = orders.filter((o) => {
    const matchesStatus = orderStatusFilter === "ALL" || o.status === orderStatusFilter;
    const matchesSearch = !orderSearchId || o.orderNumber.toLowerCase().includes(orderSearchId.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  // Filtered tickets
  const filteredTickets =
    ticketStatusFilter === "ALL" ? tickets : tickets.filter((t) => t.status === ticketStatusFilter);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-200">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="p-1 rounded-lg bg-purple-100 text-purple-800">
              <Shield className="w-4 h-4" />
            </span>
            <span className="text-xs font-bold uppercase tracking-wider text-purple-900">
              Platform Administration
            </span>
            <span className="text-[10px] font-mono bg-stone-100 text-stone-600 px-2 py-0.5 rounded-full border border-stone-200">
              Super Admin Access
            </span>
          </div>
          <h1 className="text-3xl font-extrabold text-stone-900 tracking-tight">System Control Panel</h1>
          <p className="text-xs text-stone-500 mt-0.5">
            Full platform monitoring: provider verifications, user management, India-wide locations, orders, and support
          </p>
        </div>

        {/* Section Navigation Tabs */}
        <div className="flex flex-wrap gap-1 p-1 rounded-2xl bg-stone-100 border border-stone-200 text-xs font-bold">
          <button
            onClick={() => setActiveSection("DASHBOARD")}
            className={`px-3 py-1.5 rounded-xl transition-all ${
              activeSection === "DASHBOARD" ? "bg-white text-stone-900 shadow-xs" : "text-stone-600 hover:text-stone-900"
            }`}
          >
            Dashboard
          </button>
          <button
            onClick={() => setActiveSection("PROVIDERS")}
            className={`px-3 py-1.5 rounded-xl transition-all ${
              activeSection === "PROVIDERS" ? "bg-white text-stone-900 shadow-xs" : "text-stone-600 hover:text-stone-900"
            }`}
          >
            Kitchens ({providers.length})
          </button>
          <button
            onClick={() => setActiveSection("USERS")}
            className={`px-3 py-1.5 rounded-xl transition-all ${
              activeSection === "USERS" ? "bg-white text-stone-900 shadow-xs" : "text-stone-600 hover:text-stone-900"
            }`}
          >
            Users ({users.length})
          </button>
          <button
            onClick={() => setActiveSection("ORDERS")}
            className={`px-3 py-1.5 rounded-xl transition-all ${
              activeSection === "ORDERS" ? "bg-white text-stone-900 shadow-xs" : "text-stone-600 hover:text-stone-900"
            }`}
          >
            Orders & Plans
          </button>
          <button
            onClick={() => setActiveSection("LOCATIONS")}
            className={`px-3 py-1.5 rounded-xl transition-all ${
              activeSection === "LOCATIONS" ? "bg-white text-stone-900 shadow-xs" : "text-stone-600 hover:text-stone-900"
            }`}
          >
            Locations ({locations.length})
          </button>
          <button
            onClick={() => setActiveSection("SUPPORT")}
            className={`px-3 py-1.5 rounded-xl transition-all ${
              activeSection === "SUPPORT" ? "bg-white text-stone-900 shadow-xs" : "text-stone-600 hover:text-stone-900"
            }`}
          >
            Support ({tickets.length})
          </button>
          <button
            onClick={() => setActiveSection("AUDIT")}
            className={`px-3 py-1.5 rounded-xl transition-all ${
              activeSection === "AUDIT" ? "bg-white text-stone-900 shadow-xs" : "text-stone-600 hover:text-stone-900"
            }`}
          >
            Audit Logs
          </button>
        </div>
      </div>

      {feedback && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold rounded-xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{feedback}</span>
        </div>
      )}

      {/* SECTION 1: DASHBOARD METRICS & CITY DISTRIBUTION */}
      {activeSection === "DASHBOARD" && (
        <div className="space-y-8">
          {/* Key Metric Cards */}
          {stats && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              <div className="p-5 rounded-3xl bg-white border border-stone-200 shadow-xs">
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block mb-1">
                  Total Users
                </span>
                <div className="text-2xl font-black text-stone-900">{stats.totalUsers}</div>
                <span className="text-[10px] text-stone-500">{stats.totalCustomers} Customers</span>
              </div>

              <div className="p-5 rounded-3xl bg-white border border-stone-200 shadow-xs border-l-4 border-l-amber-500">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 block mb-1">
                  Pending Verifications
                </span>
                <div className="text-2xl font-black text-amber-900">{stats.pendingProviders}</div>
                <button
                  onClick={() => setActiveSection("PROVIDERS")}
                  className="text-[10px] font-bold text-brand-600 hover:underline mt-1 block"
                >
                  Review queue →
                </button>
              </div>

              <div className="p-5 rounded-3xl bg-white border border-stone-200 shadow-xs">
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block mb-1">
                  Active Kitchens
                </span>
                <div className="text-2xl font-black text-emerald-600">{stats.approvedProviders}</div>
                <span className="text-[10px] text-stone-500">{stats.suspendedProviders} suspended</span>
              </div>

              <div className="p-5 rounded-3xl bg-white border border-stone-200 shadow-xs">
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block mb-1">
                  Total Orders
                </span>
                <div className="text-2xl font-black text-stone-900">{stats.totalOrders}</div>
                <span className="text-[10px] text-stone-500">{stats.activeSubscriptions} active subscriptions</span>
              </div>

              <div className="p-5 rounded-3xl bg-white border border-stone-200 shadow-xs">
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block mb-1">
                  Orders Volume
                </span>
                <div className="text-2xl font-black text-brand-600">{formatCurrency(stats.totalRevenueMinor)}</div>
                <span className="text-[10px] text-stone-500">Total gross order value</span>
              </div>

              <div className="p-5 rounded-3xl bg-white border border-stone-200 shadow-xs">
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block mb-1">
                  Open Support Issues
                </span>
                <div className="text-2xl font-black text-stone-900">{stats.openSupportTickets}</div>
                <button
                  onClick={() => setActiveSection("SUPPORT")}
                  className="text-[10px] font-bold text-purple-600 hover:underline mt-1 block"
                >
                  View tickets →
                </button>
              </div>
            </div>
          )}

          {/* City Distribution Table & Recent Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* City Distribution */}
            <div className="p-6 rounded-3xl bg-white border border-stone-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-stone-100">
                <div className="flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-brand-600" />
                  <h3 className="font-bold text-base text-stone-900">City-Wise Kitchen Coverage</h3>
                </div>
                <span className="text-xs font-bold text-stone-500">{cityDistribution.length} Cities</span>
              </div>

              <div className="divide-y divide-stone-100 text-xs">
                {cityDistribution.map((item, idx) => (
                  <div key={idx} className="py-2.5 flex items-center justify-between">
                    <span className="font-semibold text-stone-900">{item.city}</span>
                    <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-900 font-bold text-[11px] border border-amber-200">
                      {item.providersCount} Kitchen{item.providersCount > 1 ? "s" : ""}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Orders Overview */}
            <div className="p-6 rounded-3xl bg-white border border-stone-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-stone-100">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5 text-brand-600" />
                  <h3 className="font-bold text-base text-stone-900">Recent Platform Orders</h3>
                </div>
                <button
                  onClick={() => setActiveSection("ORDERS")}
                  className="text-xs font-bold text-brand-600 hover:underline"
                >
                  View all ({orders.length}) →
                </button>
              </div>

              <div className="divide-y divide-stone-100 text-xs">
                {recentOrders.length > 0 ? (
                  recentOrders.map((ord) => (
                    <div key={ord.id} className="py-2.5 flex items-center justify-between">
                      <div>
                        <span className="font-mono font-bold text-stone-900">{ord.orderNumber}</span>
                        <span className="text-stone-500 ml-2">to {ord.provider?.businessName} ({ord.provider?.city})</span>
                      </div>
                      <div className="text-right">
                        <span className="font-bold text-stone-900">{formatCurrency(ord.totalAmountMinor)}</span>
                        <span className="text-[10px] text-amber-700 block font-semibold">{ord.status}</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="py-8 text-center text-stone-400">No orders recorded yet.</div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: PROVIDER VERIFICATION & MANAGEMENT */}
      {activeSection === "PROVIDERS" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-stone-900">Kitchen Provider Verification & Listings</h2>
              <p className="text-xs text-stone-500">
                Review kitchen profiles, verify hygiene & food safety, award verified badges, or suspend accounts
              </p>
            </div>

            <div className="flex gap-2">
              {["ALL", "PENDING", "APPROVED", "SUSPENDED", "REJECTED"].map((st) => (
                <button
                  key={st}
                  onClick={() => setProviderFilterStatus(st)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    providerFilterStatus === st
                      ? "bg-stone-900 text-white"
                      : "bg-stone-100 text-stone-600 hover:bg-stone-200"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            {filteredProviders.map((prov) => (
              <div
                key={prov.id}
                className="p-6 rounded-3xl bg-white border border-stone-200 shadow-xs flex flex-col lg:flex-row justify-between gap-6"
              >
                <div className="space-y-3 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-[10px] uppercase font-bold px-2.5 py-0.5 rounded-full ${
                        prov.status === "APPROVED"
                          ? "bg-emerald-100 text-emerald-800"
                          : prov.status === "PENDING"
                          ? "bg-amber-100 text-amber-900 font-extrabold"
                          : prov.status === "SUSPENDED"
                          ? "bg-stone-200 text-stone-800"
                          : "bg-red-100 text-red-800"
                      }`}
                    >
                      {prov.status}
                    </span>
                    {prov.verifiedBadge && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-300 flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3 text-amber-600" />
                        Verified Badge Awarded
                      </span>
                    )}
                    <span className="text-xs text-stone-500 capitalize">
                      {prov.businessType.replace("_", " ").toLowerCase()}
                    </span>
                  </div>

                  <h3 className="text-xl font-bold text-stone-900">{prov.businessName}</h3>
                  <p className="text-xs text-stone-600 max-w-2xl leading-relaxed">{prov.description}</p>

                  <div className="flex flex-wrap gap-4 text-xs text-stone-500 pt-1">
                    <span>Owner: <strong>{prov.user?.name}</strong></span>
                    <span>Phone: <strong>{prov.contactPhone}</strong></span>
                    <span>City: <strong>{prov.locality}, {prov.city} ({prov.pincode})</strong></span>
                    {prov.fullAddress && <span>Address: <strong>{prov.fullAddress}</strong></span>}
                    {prov.verifications?.[0]?.fssaiNumber && (
                      <span className="font-mono text-purple-700 font-bold">
                        FSSAI: {prov.verifications[0].fssaiNumber}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-col justify-center items-start lg:items-end gap-2 shrink-0 pt-4 lg:pt-0 border-t lg:border-t-0 border-stone-100">
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => {
                        setSelectedProviderForVerify(prov);
                        setTargetStatus(prov.status === "APPROVED" ? "SUSPENDED" : "APPROVED");
                        setFssaiInput(prov.verifications?.[0]?.fssaiNumber || "");
                        setVerifiedBadgeChecked(prov.verifiedBadge);
                        setVerifyRemarks("");
                        setVerificationModalOpen(true);
                      }}
                      className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-xs"
                    >
                      Verify / Manage Status
                    </button>

                    <Link
                      href={`/tiffins/${prov.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 rounded-xl bg-stone-100 text-stone-600 hover:text-stone-900"
                      title="Preview Listing"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 3: RECEIVERS & USERS MANAGEMENT */}
      {activeSection === "USERS" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-stone-900">User Account Management</h2>
              <p className="text-xs text-stone-500">
                View all registered customers and kitchen providers, search by name or contact, and toggle active status
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                placeholder="Search user by name, email, phone..."
                value={userSearchQuery}
                onChange={(e) => setUserSearchQuery(e.target.value)}
                className="text-xs p-2 rounded-xl border border-stone-300 bg-white"
              />

              <div className="flex gap-1.5">
                {["ALL", "CUSTOMER", "PROVIDER", "ADMIN"].map((r) => (
                  <button
                    key={r}
                    onClick={() => setUserRoleFilter(r)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                      userRoleFilter === r ? "bg-stone-900 text-white" : "bg-stone-100 text-stone-600"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-stone-200 overflow-hidden shadow-xs text-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-stone-50 border-b border-stone-200 text-stone-400 font-bold uppercase text-[10px]">
                  <tr>
                    <th className="p-4">User</th>
                    <th className="p-4">Role</th>
                    <th className="p-4">Contact</th>
                    <th className="p-4">City / Area</th>
                    <th className="p-4">Activity</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-stone-50/50">
                      <td className="p-4">
                        <div className="font-bold text-stone-900">{u.name}</div>
                        <div className="text-stone-400 text-[11px]">{u.email}</div>
                      </td>
                      <td className="p-4">
                        <span
                          className={`px-2 py-0.5 rounded-md font-bold text-[10px] ${
                            u.role === "ADMIN"
                              ? "bg-purple-100 text-purple-800"
                              : u.role === "PROVIDER"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {u.role}
                        </span>
                      </td>
                      <td className="p-4 text-stone-600 font-medium">{u.phone || "N/A"}</td>
                      <td className="p-4 text-stone-600">
                        {u.customerProfile?.preferredCity || u.providerProfile?.city || "India"}
                      </td>
                      <td className="p-4 text-stone-500">
                        {u.role === "CUSTOMER"
                          ? `${u.customerProfile?._count?.orders || 0} orders`
                          : u.role === "PROVIDER"
                          ? `${u.providerProfile?._count?.orders || 0} orders received`
                          : "Administrator"}
                      </td>
                      <td className="p-4">
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                            u.isActive ? "bg-emerald-50 text-emerald-800" : "bg-red-100 text-red-800"
                          }`}
                        >
                          {u.isActive ? "Active" : "Suspended"}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        {u.role !== "ADMIN" && (
                          <button
                            onClick={() => handleToggleUserStatus(u.id, u.isActive, u.name)}
                            className={`px-3 py-1 rounded-xl text-xs font-bold border transition-colors ${
                              u.isActive
                                ? "border-red-200 text-red-700 hover:bg-red-50"
                                : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                            }`}
                          >
                            {u.isActive ? "Suspend" : "Activate"}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 4: ORDERS & SUBSCRIPTIONS */}
      {activeSection === "ORDERS" && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-stone-900">Platform Orders & Subscriptions</h2>
              <p className="text-xs text-stone-500">
                Audit every order placed on Tiffin Finder across all providers and cities
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                placeholder="Search by Order ID (ORD-...)"
                value={orderSearchId}
                onChange={(e) => setOrderSearchId(e.target.value)}
                className="text-xs p-2 rounded-xl border border-stone-300 bg-white"
              />

              <select
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value)}
                className="text-xs p-2 rounded-xl border border-stone-300 bg-white font-semibold"
              >
                <option value="ALL">All Statuses</option>
                <option value="PENDING">Pending</option>
                <option value="CONFIRMED">Confirmed</option>
                <option value="PREPARING">Preparing</option>
                <option value="OUT_FOR_DELIVERY">Out for Delivery</option>
                <option value="DELIVERED">Delivered</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>
          </div>

          <div className="space-y-3">
            {filteredOrders.length > 0 ? (
              filteredOrders.map((ord) => (
                <div key={ord.id} className="p-5 rounded-2xl bg-white border border-stone-200 text-xs space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-stone-100">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-stone-900 bg-stone-100 px-2 py-0.5 rounded">
                        {ord.orderNumber}
                      </span>
                      <span
                        className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full ${
                          ord.status === "DELIVERED"
                            ? "bg-emerald-100 text-emerald-800"
                            : ord.status === "CANCELLED"
                            ? "bg-red-100 text-red-800"
                            : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {ord.status}
                      </span>
                      <span className="font-bold text-brand-700">☀️ {ord.mealType}</span>
                    </div>

                    <div className="text-right">
                      <span className="font-extrabold text-stone-900">{formatCurrency(ord.totalAmountMinor)}</span>
                      <span className="text-stone-400 block text-[10px]">{new Date(ord.createdAt).toLocaleString()}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <span className="text-stone-400 font-bold block">Customer:</span>
                      <div className="font-bold text-stone-900">{ord.customerName}</div>
                      <div className="text-stone-600">{ord.contactPhone}</div>
                    </div>
                    <div>
                      <span className="text-stone-400 font-bold block">Kitchen:</span>
                      <div className="font-bold text-stone-900">{ord.provider?.businessName}</div>
                      <div className="text-stone-600">{ord.provider?.locality}, {ord.provider?.city}</div>
                    </div>
                    <div>
                      <span className="text-stone-400 font-bold block">Preferences & Address:</span>
                      <div>{ord.dietaryPreference || "Regular"}</div>
                      <div className="text-stone-500 truncate">{ord.deliveryAddress}</div>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-8 text-center text-xs text-stone-400 bg-white rounded-2xl border border-stone-200">
                No orders match criteria.
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 5: CITIES & LOCATIONS MANAGEMENT */}
      {activeSection === "LOCATIONS" && (
        <div className="space-y-8">
          {/* Add City & Area Form */}
          <div className="bg-white p-6 sm:p-8 rounded-3xl border border-stone-200 shadow-xs space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-stone-100">
              <Plus className="w-5 h-5 text-brand-600" />
              <h2 className="text-lg font-bold text-stone-900">Add New City & Neighborhood Service Area</h2>
            </div>
            <p className="text-xs text-stone-500">
              Expand Tiffin Finder to any Indian state or union territory without writing code.
            </p>

            <form onSubmit={handleAddLocation} className="grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs pt-2">
              <div>
                <label className="block font-semibold mb-1 text-stone-700">State / UT *</label>
                <select
                  value={newState}
                  onChange={(e) => setNewState(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-stone-300 bg-white font-medium"
                >
                  {statesList.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-stone-700">City Name *</label>
                <input
                  type="text"
                  required
                  value={newCity}
                  onChange={(e) => setNewCity(e.target.value)}
                  placeholder="e.g. Surat, Mumbai, Delhi"
                  className="w-full p-2.5 rounded-xl border border-stone-300 font-medium"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-stone-700">Locality / Area Name *</label>
                <input
                  type="text"
                  required
                  value={newLocality}
                  onChange={(e) => setNewLocality(e.target.value)}
                  placeholder="e.g. Vesu, Adajan, Kothrud"
                  className="w-full p-2.5 rounded-xl border border-stone-300 font-medium"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-stone-700">Pincode *</label>
                <input
                  type="text"
                  required
                  value={newPincode}
                  onChange={(e) => setNewPincode(e.target.value)}
                  placeholder="e.g. 395007"
                  className="w-full p-2.5 rounded-xl border border-stone-300 font-medium"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={locationSubmitting}
                  className="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs shadow-xs disabled:opacity-50"
                >
                  {locationSubmitting ? "Adding..." : "Add Area"}
                </button>
              </div>
            </form>
          </div>

          {/* Active Cities & Localities Breakdown */}
          <div className="space-y-6">
            <h3 className="font-bold text-lg text-stone-900">Configured Coverage Across India</h3>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {Object.keys(cityGroups).map((cityName) => (
                <div key={cityName} className="p-6 rounded-3xl bg-white border border-stone-200 shadow-xs space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-5 h-5 text-brand-600" />
                      <h4 className="font-bold text-base text-stone-900">{cityName}</h4>
                    </div>
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700">
                      {cityGroups[cityName].length} Localities
                    </span>
                  </div>

                  <div className="divide-y divide-stone-100 max-h-56 overflow-y-auto pr-1 text-xs">
                    {cityGroups[cityName].map((item: any) => (
                      <div key={item.id} className="py-2 flex items-center justify-between">
                        <div>
                          <span className="font-semibold text-stone-900">{item.locality}</span>
                          <span className="text-stone-400 font-mono text-[11px] ml-2">({item.pincode})</span>
                        </div>
                        <button
                          onClick={() => handleDeleteLocation(item.id, `${item.locality}, ${cityName}`)}
                          className="p-1 text-stone-400 hover:text-red-600"
                          title="Remove Area"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 6: SUPPORT & COMPLAINTS */}
      {activeSection === "SUPPORT" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-stone-900">User Complaints & Support Requests</h2>
              <p className="text-xs text-stone-500">
                Track customer support inquiries, meal quality reports, and administrative resolutions
              </p>
            </div>

            <div className="flex gap-2 text-xs font-bold">
              {["ALL", "OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"].map((st) => (
                <button
                  key={st}
                  onClick={() => setTicketStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-xl ${
                    ticketStatusFilter === st ? "bg-stone-900 text-white" : "bg-stone-100 text-stone-600"
                  }`}
                >
                  {st.replace("_", " ")}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {filteredTickets.length > 0 ? (
              filteredTickets.map((tkt) => (
                <div key={tkt.id} className="p-6 rounded-3xl bg-white border border-stone-200 shadow-xs space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-stone-100">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-purple-900 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                        {tkt.ticketNo}
                      </span>
                      <span
                        className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full ${
                          tkt.status === "RESOLVED"
                            ? "bg-emerald-100 text-emerald-800"
                            : tkt.status === "OPEN"
                            ? "bg-amber-100 text-amber-900"
                            : "bg-blue-100 text-blue-800"
                        }`}
                      >
                        {tkt.status}
                      </span>
                      <span className="text-stone-400 uppercase font-bold text-[10px]">{tkt.category}</span>
                    </div>

                    <span className="text-stone-400">{new Date(tkt.createdAt).toLocaleString()}</span>
                  </div>

                  <div>
                    <h3 className="font-bold text-sm text-stone-900">{tkt.subject}</h3>
                    <p className="text-stone-700 bg-stone-50 p-3 rounded-xl border border-stone-100 mt-1">
                      "{tkt.message}"
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-4 text-stone-500 pt-1">
                    <span>From: <strong>{tkt.name}</strong></span>
                    <span>Email: <strong>{tkt.email}</strong></span>
                    {tkt.phone && <span>Phone: <strong>{tkt.phone}</strong></span>}
                  </div>

                  {tkt.adminNotes && (
                    <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-stone-700">
                      <span className="font-bold text-amber-900 block mb-0.5">Admin Resolution Note:</span>
                      <p>{tkt.adminNotes}</p>
                    </div>
                  )}

                  <div className="pt-2 flex gap-2 justify-end border-t border-stone-100">
                    {tkt.status !== "RESOLVED" && (
                      <button
                        onClick={() => {
                          const note = prompt("Enter resolution notes for this ticket:");
                          if (note) handleUpdateTicketStatus(tkt.id, "RESOLVED", note);
                        }}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs"
                      >
                        Resolve Ticket
                      </button>
                    )}
                    {tkt.status === "OPEN" && (
                      <button
                        onClick={() => handleUpdateTicketStatus(tkt.id, "IN_PROGRESS")}
                        className="px-3.5 py-2 rounded-xl border border-stone-300 text-stone-700 font-semibold text-xs"
                      >
                        Mark In Progress
                      </button>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="p-8 text-center text-stone-400 bg-white rounded-2xl border border-stone-200 text-xs">
                No tickets match criteria.
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 7: AUDIT LOGS */}
      {activeSection === "AUDIT" && (
        <div className="space-y-4">
          <h2 className="text-xl font-bold text-stone-900">System Administrative Audit Trail</h2>
          <div className="bg-white rounded-3xl border border-stone-200 divide-y divide-stone-100 text-xs shadow-xs">
            {recentAuditLogs.length > 0 ? (
              recentAuditLogs.map((log) => (
                <div key={log.id} className="p-4 flex items-center justify-between">
                  <div>
                    <span className="font-mono font-bold text-stone-900">{log.action}</span>
                    <span className="text-stone-400 ml-2">by {log.user?.name || "System Admin"}</span>
                    {log.details && (
                      <span className="text-stone-500 font-mono text-[11px] block mt-0.5">
                        Details: {log.details}
                      </span>
                    )}
                  </div>
                  <span className="text-stone-400">{new Date(log.createdAt).toLocaleString()}</span>
                </div>
              ))
            ) : (
              <div className="p-8 text-center text-stone-400">No audit logs recorded yet.</div>
            )}
          </div>
        </div>
      )}

      {/* Verification Action Modal */}
      {verificationModalOpen && selectedProviderForVerify && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-floating border border-stone-200 space-y-4 text-xs">
            <h3 className="font-bold text-lg text-stone-900">
              Verify Kitchen: {selectedProviderForVerify.businessName}
            </h3>

            <div className="space-y-3">
              <div>
                <label className="block font-semibold mb-1">Set Application Status</label>
                <select
                  value={targetStatus}
                  onChange={(e) => setTargetStatus(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-stone-300 font-bold bg-white"
                >
                  <option value="APPROVED">APPROVED (Active on Marketplace)</option>
                  <option value="PENDING">PENDING (Under review)</option>
                  <option value="SUSPENDED">SUSPENDED (Temporarily disabled)</option>
                  <option value="REJECTED">REJECTED (Declined application)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1">FSSAI / Registration Number (Optional)</label>
                <input
                  type="text"
                  value={fssaiInput}
                  onChange={(e) => setFssaiInput(e.target.value)}
                  placeholder="e.g. 21523167000492"
                  className="w-full p-2.5 rounded-xl border border-stone-300 font-mono"
                />
              </div>

              <div>
                <label className="flex items-center gap-2 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={verifiedBadgeChecked}
                    onChange={(e) => setVerifiedBadgeChecked(e.target.checked)}
                    className="w-4 h-4 accent-purple-600 rounded"
                  />
                  <span className="font-bold text-purple-900">Award Verified Kitchen Badge</span>
                </label>
              </div>

              <div>
                <label className="block font-semibold mb-1">Internal Admin Notes / Remarks</label>
                <textarea
                  rows={3}
                  value={verifyRemarks}
                  onChange={(e) => setVerifyRemarks(e.target.value)}
                  placeholder="Add notes about kitchen inspection, hygiene proof, or reason for status change..."
                  className="w-full p-2.5 rounded-xl border border-stone-300"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2 border-t border-stone-100">
              <button
                type="button"
                onClick={() => setVerificationModalOpen(false)}
                className="flex-1 py-2.5 border rounded-xl font-semibold text-stone-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  handleUpdateProvider(
                    selectedProviderForVerify.id,
                    targetStatus,
                    verifiedBadgeChecked,
                    fssaiInput,
                    verifyRemarks
                  )
                }
                className="flex-1 py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-bold"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-xs text-stone-500">Loading System Control Panel...</div>}>
      <AdminDashboardContent />
    </Suspense>
  );
}
