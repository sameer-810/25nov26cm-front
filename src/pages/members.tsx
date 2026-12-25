import { apiFetch } from "@/lib/api";
import { shownRole } from "@/lib/memberRole";
import { getInitials, formatTime12 } from "@/lib/utils";
import { useEffect, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { queryClient } from "@/lib/queryClient";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import AddExternalUserDialog from "@/components/members/AddExternalUserDialog";
import { isMcqStaff } from "@/mcq/lib/roles";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Checkbox } from "@/components/ui/checkbox";
import { Plus, Search, Users, Pencil, Trash2, Eye, EyeOff, Phone, GraduationCap, MessageCircle, Clock, KeyRound, Copy, Check } from "lucide-react";
import { usePersonAccess } from "@/components/members/usePersonAccess";
import { EmptyState, ErrorState } from "@/components/ui/states";
import AccessSwitches, { type AccessItem } from "@/components/members/AccessSwitches";
import { MemberRolesField, type AssignableRole } from "@/components/members/MemberRolesField";
import { ExtraRolesField } from "@/components/members/ExtraRolesField";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import ImportMembersDialog from "@/components/members/ImportMembersDialog";
import { ShiftFields, EMPTY_SHIFT, shiftOf, type MemberShift } from "@/components/members/ShiftFields";
import { PeopleTabs } from "@/components/members/PeopleTabs";
import StudentsPage from "@/academy/pages/StudentsPage";
import { useIsMobile } from "@/hooks/use-mobile";
import { Link } from "wouter";
import { useHistoryState } from "@/lib/navigation";

const roleLabels: Record<string, string> = {
  org_admin: "Admin",
  teacher: "Teacher",
  student: "Student",
  manager: "Manager",
  employee: "Employee",
  member: "Member",
};

const roleBadgeColors: Record<string, string> = {
  org_admin: "bg-chart-2/10 text-chart-2",
  teacher: "bg-chart-3/10 text-chart-3",
  student: "bg-chart-4/10 text-chart-4",
  manager: "bg-chart-1/10 text-chart-1",
  employee: "bg-chart-5/10 text-chart-5",
  member: "bg-muted text-foreground",
};


// Members | Students. The Members tab lists staff; students are on the Students tab (they join through
// Admission), where each row keeps the account actions defined here.
export default function MembersPage({ view = "members" }: { view?: "members" | "students" }) {
  const { token, user } = useAuth();
  const { toast } = useToast();
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [selectedMember, setSelectedMember] = useState<any>(null);
  const [search, setSearch] = useHistoryState("search", "");
  const [filterRole, setFilterRole] = useState("all");
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [tempPwdState, setTempPwdState] = useState<{ open: boolean; password: string; username: string }>({ open: false, password: "", username: "" });
  const [resetPwdState, setResetPwdState] = useState<{ open: boolean; password: string; username: string }>({ open: false, password: "", username: "" });
  const [copiedTemp, setCopiedTemp] = useState(false);
  const [copiedReset, setCopiedReset] = useState(false);

  const orgType = user?.organizationId?.type;

  const SYSTEM_ROLE_NAMES = ["org_admin", "teacher", "student", "manager", "employee", "superadmin", "member"];

  const fallbackRoles =
    orgType === "academy"
      ? [{ value: "system-teacher", label: "Teacher", roleName: "teacher" }, { value: "system-student", label: "Student", roleName: "student" }]
      : orgType === "company"
      ? [{ value: "system-manager", label: "Manager", roleName: "manager" }, { value: "system-employee", label: "Employee", roleName: "employee" }]
      : [{ value: "system-teacher", label: "Teacher", roleName: "teacher" }, { value: "system-student", label: "Student", roleName: "student" }, { value: "system-manager", label: "Manager", roleName: "manager" }, { value: "system-employee", label: "Employee", roleName: "employee" }];

  const [form, setForm] = useState({
    firstName: "", lastName: "", email: "", emailDomain: "", phone: "", education: "", username: "", biometricId: "",
    role: fallbackRoles[0]?.value || "system-employee",
    studentWhatsapp: "", parentWhatsapp: "",
    assignedSchedules: [] as string[],
    access: [] as string[],
    roleIds: [] as string[],
    shift: EMPTY_SHIFT as MemberShift,
  });
  // Switches are sent only once the admin changes them; until then the roles decide.
  const [accessTouched, setAccessTouched] = useState(false);

  const [editForm, setEditForm] = useState({
    firstName: "", lastName: "", username: "", email: "", phone: "", education: "", location: "", role: "", password: "", biometricId: "", managerId: "",
    studentWhatsapp: "", parentWhatsapp: "",
    assignedSchedules: [] as string[],
    roleIds: [] as string[],
    extraRoles: [] as string[],
    crmScope: "",
    shift: EMPTY_SHIFT as MemberShift,
  });

  const { data: members, isLoading, isError: membersError, refetch: refetchMembers } = useQuery({
    queryKey: ["/api/users"],
    queryFn: async () => {
      const res = await apiFetch("/api/users", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
  });

  const { data: policies } = useQuery({
    queryKey: ["/api/policy"],
    queryFn: async () => {
      const res = await apiFetch("/api/policy", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
  });

  const { data: rolesData } = useQuery({
    queryKey: ["/api/roles"],
    queryFn: async () => {
      const res = await apiFetch("/api/roles", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!token && ["org_admin", "manager", "superadmin"].includes(user?.role || ""),
  });

  const canAddMembers = ["org_admin", "superadmin"].includes(user?.role || "");
  // After the role cleanup the organization offers only Admin, Teacher and Student (Settings > Roles & Permissions).
  const coreRolesOnly = !!rolesData?.length && !(rolesData as Array<{ isSystem?: boolean; roleName: string }>).some((r) => r.isSystem && !["org_admin", "teacher", "student"].includes(r.roleName));
  const listedRoles: Array<{ value: string; label: string; roleName: string; baseRole?: string }> =
    rolesData && rolesData.length > 0
      ? (rolesData as any[])
          .filter((r: any) => r.roleName !== "superadmin" && (r.roleName !== "org_admin" || canAddMembers) && r.assignable !== false)
          .map((r: any) => ({
            value: r._id.toString(),
            label: roleLabels[r.roleName] || r.roleName,
            roleName: r.roleName,
            baseRole: r.baseRole,
          }))
      : fallbackRoles;
  // Custom roles a member can hold on top of their main role.
  const assignableRoles: AssignableRole[] = ((rolesData || []) as Array<{ _id: string; roleName: string; isSystem?: boolean; permissionKeys?: string[] }>)
    .filter((r) => !r.isSystem && !coreRolesOnly)
    .map((r) => ({ value: String(r._id), label: r.roleName, permissionKeys: r.permissionKeys || [] }));
  const grantsOf = (ids: string[]) => new Set(assignableRoles.filter((r) => ids.includes(r.value)).flatMap((r) => r.permissionKeys));
  // Member is built in and only admins may create one.
  const availableRoles = canAddMembers && !coreRolesOnly && !listedRoles.some((r) => r.roleName === "member")
    ? [...listedRoles, { value: "system-member", label: "Member", roleName: "member" }]
    : listedRoles;
  // Students join through Admissions only; Add Member never offers the role.
  const addableRoles = availableRoles.filter((r) => (r.baseRole || r.roleName) !== "student");

  const { data: orgDomains } = useQuery({
    queryKey: ["/api/organizations/my/domains"],
    queryFn: async () => {
      const res = await apiFetch("/api/organizations/my/domains", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return { allowedEmailDomains: [] };
      return res.json();
    },
    enabled: !!token,
  });
  const domains: string[] = orgDomains?.allowedEmailDomains || [];

  const createUser = useMutation({
    mutationFn: async (data: typeof form) => {
      const payload: any = { ...data };
      if (data.emailDomain && data.username) {
        payload.emailDomain = data.emailDomain;
        delete payload.email;
      }
      if (data.role.startsWith("system-")) {
        payload.role = data.role.replace("system-", "");
        delete payload.roleId;
      } else {
        payload.roleId = data.role;
        delete payload.role;
      }
      // Only an admin chooses roles and switches; otherwise the server applies the role's defaults.
      if (user?.role !== "org_admin" || !catalog || !accessTouched) delete payload.access;
      if (user?.role !== "org_admin" || payload.roleIds.length === 0) delete payload.roleIds;
      const res = await apiFetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
      if (!res.ok) { const err = await res.json(); throw new Error(err.message); }
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      queryClient.invalidateQueries({ queryKey: ["/api/policy"] });
      setCreateOpen(false);
      setAccessTouched(false);
      setForm({ firstName: "", lastName: "", email: "", emailDomain: "", phone: "", education: "", username: "", biometricId: "", role: addableRoles[0]?.value || "system-employee", studentWhatsapp: "", parentWhatsapp: "", assignedSchedules: [], access: catalog?.defaults || [], roleIds: [], shift: EMPTY_SHIFT });
      setTempPwdState({ open: true, password: data.tempPassword, username: data.user?.username || "" });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const resetPassword = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiFetch(`/api/users/${id}/reset-password`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) { const err = await res.json(); throw new Error(err.message); }
      return res.json();
    },
    onSuccess: (data, id) => {
      const member = (members || []).find((m: any) => m._id === id);
      setResetPwdState({ open: true, password: data.tempPassword, username: member?.username || "" });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  // Access Management on Edit Member: the person's own switches, saved with Update Member.
  const editsAccess = user?.role === "org_admin" && editOpen && !!selectedMember && selectedMember.role !== "org_admin";
  const editAccess = usePersonAccess(editsAccess ? selectedMember._id : null);
  const roleChanged = !!selectedMember && editForm.role !== (selectedMember.roleId ? String(selectedMember.roleId) : `system-${selectedMember.role}`);
  const rolesChanged = !!selectedMember && [...(editForm.roleIds || [])].sort().join() !== (selectedMember.roleIds || []).map(String).sort().join();

  const updateUser = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const res = await apiFetch(`/api/users/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(data),
      });
      if (!res.ok) { const err = await res.json(); throw new Error(err.message); }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      queryClient.invalidateQueries({ queryKey: ["/api/policy"] });
      queryClient.invalidateQueries({ queryKey: ["/api/tool-access/permissions"] });
      setEditOpen(false);
      setShowEditPassword(false);
      toast({ title: "Member updated successfully" });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const deleteUser = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiFetch(`/api/users/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Failed to delete");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({ title: "Member deleted" });
    },
  });

  // The server ends a deactivated person's sessions and refuses their sign-in.
  const setStatus = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const res = await apiFetch(`/api/users/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ isActive }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Failed to change the status");
      return data;
    },
    onSuccess: (_data, { isActive }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({ title: isActive ? "Member activated" : "Member deactivated", description: isActive ? "They can sign in again." : "They are signed out and can't sign in." });
    },
    onError: (err: Error) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const locationOverride = useMutation({
    mutationFn: async ({ id, value }: { id: string; value: boolean | null }) => {
      const res = await apiFetch(`/api/users/${id}/location-override`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ locationRestrictionEnabled: value }),
      });
      if (!res.ok) throw new Error("Failed to update location setting");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({ title: "Location setting updated" });
    },
    onError: (err: Error) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const { data: teachersList } = useQuery({
    queryKey: ["/api/users", "teachers"],
    queryFn: async () => {
      const res = await apiFetch("/api/users?role=teacher", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: ["superadmin", "org_admin"].includes(user?.role || ""),
  });

  const assignTeacher = useMutation({
    mutationFn: async ({ id, teacherId }: { id: string; teacherId: string | null }) => {
      const res = await apiFetch(`/api/users/${id}/assign-teacher`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ teacherId }),
      });
      if (!res.ok) throw new Error("Failed to assign teacher");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({ title: "Teacher assigned" });
    },
    onError: (err: Error) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const openEdit = (member: any) => {
    setSelectedMember(member);
    const memberSchedules = (policies || [])
      .filter((p: any) => p.assignedMembers?.some((m: any) => {
        const mId = typeof m === "string" ? m : m._id || m;
        return mId === member._id;
      }))
      .map((p: any) => p._id);
    const roleValue = member.roleId
      ? member.roleId.toString()
      : `system-${member.role}`;
    setEditForm({
      firstName: member.firstName,
      lastName: member.lastName,
      username: member.username || "",
      email: member.email,
      phone: member.phone || "",
      education: member.education || "",
      location: member.location || "",
      role: roleValue,
      roleIds: (member.roleIds || []).map(String),
      extraRoles: member.extraRoles || [],
      crmScope: member.crmScope || "",
      password: "",
      biometricId: member.biometricId || "",
      managerId: member.managerId ? String(member.managerId._id || member.managerId) : "",
      studentWhatsapp: member.studentWhatsapp || "",
      parentWhatsapp: member.parentWhatsapp || "",
      assignedSchedules: memberSchedules,
      shift: shiftOf(member.shift),
    });
    setShowEditPassword(false);
    setEditOpen(true);
  };

  // "Edit User" on a member's profile page opens this form for them (/members?edit=<id>), once.
  const [editFromLink, setEditFromLink] = useState(() => new URLSearchParams(window.location.search).get("edit"));
  useEffect(() => {
    if (!editFromLink || !members || policies === undefined) return;
    const member = (members as any[]).find((m) => m._id === editFromLink);
    setEditFromLink(null);
    window.history.replaceState(null, "", window.location.pathname);
    if (member) openEdit(member);
  }, [editFromLink, members, policies]);

  const roleHierarchy: Record<string, string[]> = {
    superadmin: ["org_admin", "teacher", "student", "manager", "employee", "member"],
    org_admin: ["org_admin", "teacher", "student", "manager", "employee", "member"],
    manager: ["employee"],
    teacher: ["student"],
  };
  const canManageRole = (targetRole: string) => {
    if (!SYSTEM_ROLE_NAMES.includes(targetRole)) {
      return ["org_admin", "superadmin"].includes(user?.role || "");
    }
    const manageable = roleHierarchy[user?.role || ""] || [];
    return manageable.includes(targetRole);
  };

  const filtered = (members || []).filter((m: any) => {
    const matchSearch = `${m.firstName} ${m.lastName} ${m.username} ${m.email} ${m.userId || ""}`
      .toLowerCase()
      .includes(search.toLowerCase());
    const matchRole = filterRole === "all" || m.role === filterRole;
    return m.role !== "student" && matchSearch && matchRole;
  });

  const getRoleName = (roleValue: string) => {
    if (roleValue.startsWith("system-")) return roleValue.replace("system-", "");
    // A custom role "works as" a built-in one; that one decides the rules.
    const found: { roleName: string; baseRole?: string } | undefined = availableRoles.find(r => r.value === roleValue);
    return found?.baseRole || found?.roleName || roleValue;
  };

  const isStudentOrEmployee = (roleValue: string) => {
    const name = getRoleName(roleValue);
    return ["student", "employee"].includes(name);
  };

  // The switches a new person of the chosen role can have; the role's defaults start ticked.
  const createRole = getRoleName(form.role);
  const { data: catalog } = useQuery({
    queryKey: ["/api/tool-access/catalog", createRole],
    queryFn: async () => {
      const res = await apiFetch(`/api/tool-access/catalog?role=${encodeURIComponent(createRole)}`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error("Couldn't load permissions");
      return res.json() as Promise<{ permissions: AccessItem[]; defaults: string[] }>;
    },
    enabled: !!token && user?.role === "org_admin" && createOpen,
  });
  const createGrantKey = form.roleIds.join();
  useEffect(() => {
    if (!catalog || accessTouched) return;
    const grants = grantsOf(form.roleIds);
    const offered = catalog.permissions.filter((p) => p.available !== false).map((p) => p.key);
    setForm((prev) => ({ ...prev, access: offered.filter((k) => catalog.defaults.includes(k) || grants.has(k)) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalog, createGrantKey, accessTouched]);

  const { data: managers } = useQuery({
    queryKey: ["/api/users", "managers"],
    queryFn: async () => {
      const res = await apiFetch("/api/users?role=manager", { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!token && user?.role === "org_admin" && orgType !== "academy",
  });

  // Current Education is required for students. An older student saved without it can still be
  // edited while the field stays empty (the server applies the same rule).
  // Admins change usernames; a manager only for the employees they manage (the server decides).
  const canEditUsername = user?.role === "org_admin" || user?.role === "superadmin" || (user?.role === "manager" && selectedMember?.role === "employee");
  const educationRequiredOnEdit = getRoleName(editForm.role) === "student"
    && (!!selectedMember?.education || selectedMember?.role !== "student" || editForm.education !== "");

  // One member's cell contents, shared by the desktop table and the phone cards so each control exists once.
  const memberCells = (m: any) => ({
    identity: (<>
      <div className="flex items-center gap-3">
        <Avatar className="w-8 h-8">
          <AvatarFallback className="text-xs bg-primary/10 text-primary">
            {getInitials(m.firstName, m.lastName)}
          </AvatarFallback>
        </Avatar>
        <div>
          <Link href={`/members/${m._id}`} className="font-medium text-sm hover:underline text-left" data-testid={`link-member-profile-${m._id}`}>{m.firstName} {m.lastName}</Link>
          <div className="flex items-center gap-1">
            <p className="text-xs text-muted-foreground">{m.email}</p>
            <button
              className="text-muted-foreground hover:text-foreground opacity-60 hover:opacity-100"
              onClick={() => { navigator.clipboard.writeText(m.email); toast({ title: "Email copied" }); }}
              data-testid={`button-copy-email-${m._id}`}
              title="Copy email"
            >
              <Copy className="w-3 h-3" />
            </button>
          </div>
          {m.userId && (
            <p className="text-xs text-muted-foreground" data-testid={`text-member-code-${m._id}`}>ID: {m.userId}</p>
          )}
          {m.biometricId && (
            <p className="text-xs text-muted-foreground" data-testid={`text-member-biometric-${m._id}`}>Biometric ID: {m.biometricId}</p>
          )}
          {m.phone && (
            <p className="text-xs text-muted-foreground flex items-center gap-1"><Phone className="w-3 h-3" />{m.phone}</p>
          )}
          {m.education && (
            <p className="text-xs text-muted-foreground flex items-center gap-1"><GraduationCap className="w-3 h-3" />{m.education}</p>
          )}
        </div>
      </div>
    </>),
    username: (<>
      <div className="flex items-center gap-1">
        <span>{m.username}</span>
        <button
          className="text-muted-foreground hover:text-foreground opacity-60 hover:opacity-100"
          onClick={() => { navigator.clipboard.writeText(m.username); toast({ title: "Username copied" }); }}
          data-testid={`button-copy-username-${m._id}`}
          title="Copy username"
        >
          <Copy className="w-3 h-3" />
        </button>
      </div>
    </>),
    role: (<>
      <span className={`text-xs px-2 py-1 rounded-md ${roleBadgeColors[m.role] || ""}`}>
        {shownRole(m, roleLabels, rolesData)}
      </span>
    </>),
    whatsapp: (<>
      {isStudentOrEmployee(m.role) && (m.studentWhatsapp || m.parentWhatsapp) ? (
        <div className="space-y-0.5">
          {m.studentWhatsapp && (
            <p className="text-xs text-green-600 dark:text-green-400 flex items-center gap-1">
              <MessageCircle className="w-3 h-3" />
              {m.studentWhatsapp}
            </p>
          )}
          {m.parentWhatsapp && (
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              <Phone className="w-3 h-3" />
              {m.parentWhatsapp}
            </p>
          )}
        </div>
      ) : (
        <span className="text-xs text-muted-foreground">—</span>
      )}
    </>),
    status: (<>
      {canManageRole(m.role) && m._id !== user?._id ? (
        <div className="inline-flex rounded-full border text-xs font-medium overflow-hidden" role="group" aria-label={`Status of ${m.firstName} ${m.lastName}`}>
          {([true, false] as const).map((active) => (
            <button
              key={String(active)}
              type="button"
              aria-pressed={m.isActive === active}
              disabled={setStatus.isPending || m.isActive === active}
              onClick={() => setStatus.mutate({ id: m._id, isActive: active })}
              className={`px-2.5 py-1 transition-colors disabled:cursor-default ${m.isActive === active ? (active ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground") : "text-muted-foreground hover:bg-muted"}`}
              data-testid={`button-status-${active ? "active" : "inactive"}-${m._id}`}
            >
              {active ? "Active" : "Inactive"}
            </button>
          ))}
        </div>
      ) : (
        <span className={`inline-block rounded-full border px-2.5 py-1 text-xs font-medium ${m.isActive ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`} title={m._id === user?._id ? "You can't deactivate your own account" : undefined} data-testid={`text-status-${m._id}`}>
          {m.isActive ? "Active" : "Inactive"}
        </span>
      )}
    </>),
    location: (<>
      {canManageRole(m.role) ? (
        <Select
          value={m.locationRestrictionEnabled === null || m.locationRestrictionEnabled === undefined ? "default" : m.locationRestrictionEnabled ? "on" : "off"}
          onValueChange={(v) => locationOverride.mutate({ id: m._id, value: v === "default" ? null : v === "on" })}
          data-testid={`select-location-${m._id}`}
        >
          <SelectTrigger className="h-7 w-24 text-xs" data-testid={`trigger-location-${m._id}`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="default">Default</SelectItem>
            <SelectItem value="on">ON</SelectItem>
            <SelectItem value="off">OFF</SelectItem>
          </SelectContent>
        </Select>
      ) : <span className="text-xs text-muted-foreground">—</span>}
    </>),
    teacher: (<>
        {m.role === "student" ? (
          <Select
            value={m.assignedTeacher?._id || m.assignedTeacher || "none"}
            onValueChange={(v) => assignTeacher.mutate({ id: m._id, teacherId: v === "none" ? null : v })}
            data-testid={`select-teacher-${m._id}`}
          >
            <SelectTrigger className="h-7 w-36 text-xs" data-testid={`trigger-teacher-${m._id}`}>
              <SelectValue placeholder="Assign teacher" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">— Unassigned —</SelectItem>
              {(teachersList || []).map((t: any) => (
                <SelectItem key={t._id} value={t._id}>{t.firstName} {t.lastName}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        )}
    </>),
    actions: (<>
      {canManageRole(m.role) && (
        <div className="flex gap-1 justify-end">
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(m)} data-testid={`button-edit-member-${m._id}`}>
            <Pencil className="w-3.5 h-3.5" />
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8 text-amber-600" title="Reset Password" onClick={() => { if (confirm(`Reset password for ${m.firstName} ${m.lastName}?`)) resetPassword.mutate(m._id); }} data-testid={`button-reset-password-${m._id}`} disabled={resetPassword.isPending}>
            <KeyRound className="w-3.5 h-3.5" />
          </Button>
          {["superadmin", "org_admin"].includes(user?.role || "") && m.role !== "student" && (
            <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => { if (confirm(`Delete ${m.firstName} ${m.lastName}?`)) deleteUser.mutate(m._id); }} data-testid={`button-delete-member-${m._id}`}>
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>
      )}
    </>),
  });
  const isMobile = useIsMobile();
  // Student profile owns editing. Keep operational status controls here, but never inject the generic member pencil.
  const byId = new Map<string, any>((members || []).map((m: any) => [m._id, m]));
  const studentRowActions = (id: string) => {
    const m = byId.get(id);
    if (!m) return null;
    const cells = memberCells(m);
    return (
      <div className="flex items-center gap-2">
        {cells.status}
        {canManageRole(m.role) && (
          <Button variant="ghost" size="icon" className="h-8 w-8 text-amber-600" title="Reset Password" onClick={() => { if (confirm(`Reset password for ${m.firstName} ${m.lastName}?`)) resetPassword.mutate(m._id); }} data-testid={`button-reset-password-${m._id}`} disabled={resetPassword.isPending}>
            <KeyRound className="w-3.5 h-3.5" />
          </Button>
        )}
      </div>
    );
  };
  const showTeacher = ["superadmin", "org_admin"].includes(user?.role || "") && orgType === "academy";

  return (
    <div className="p-6 space-y-6">
      <PeopleTabs current={view} />
      {view === "students" ? <StudentsPage rowActions={studentRowActions} /> : (<>
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="page-title" data-testid="text-members-title">Members</h1>
          <p className="text-muted-foreground">Manage team members in your organization</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
        {(user?.organizationId as { type?: string } | undefined)?.type === "academy" && isMcqStaff(user) && <AddExternalUserDialog />}
        {user?.role === "org_admin" && <><ImportMembersDialog /><ImportMembersDialog kind="update" /><ImportMembersDialog kind="students" /></>}
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-create-member">
              <Plus className="w-4 h-4 mr-2" />
              Add Member
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Add New Member</DialogTitle>
            </DialogHeader>
            <form onSubmit={(e) => { e.preventDefault(); createUser.mutate(form); }} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div><Label>First Name</Label><Input data-testid="input-member-first" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} required /></div>
                <div><Label>Last Name</Label><Input data-testid="input-member-last" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} required /></div>
              </div>
              <div><Label>Phone Number</Label><Input type="tel" data-testid="input-member-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="e.g. +1 234 567 8900" /></div>

              <div>
                <Label>Role</Label>
                <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}>
                  <SelectTrigger data-testid="select-member-role"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {addableRoles.map((r) => (
                      <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {orgType !== "company" && <p className="text-xs text-muted-foreground mt-1" data-testid="text-students-via-admissions">Students are added through Admissions.</p>}
              </div>

              {user?.role === "org_admin" && createRole !== "org_admin" && assignableRoles.length > 0 && (
                <MemberRolesField roles={assignableRoles} value={form.roleIds} onChange={(roleIds) => setForm({ ...form, roleIds })} />
              )}

              {user?.role === "org_admin" && catalog && createRole !== "org_admin" && (
                <Collapsible className="rounded-md border" data-testid="member-access">
                  <CollapsibleTrigger className="flex w-full items-center justify-between gap-2 p-3 text-left text-sm font-medium">
                    <span>Advanced Permissions</span>
                    <span className="text-xs font-normal text-muted-foreground">{accessTouched ? "Customized" : "From roles"}</span>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="space-y-2 border-t p-3">
                    <p className="text-xs text-muted-foreground">Starts with what the roles grant. Change a switch only for an exception.</p>
                    <AccessSwitches items={catalog.permissions} value={form.access} onChange={(access) => { setAccessTouched(true); setForm({ ...form, access }); }} />
                  </CollapsibleContent>
                </Collapsible>
              )}

              {isStudentOrEmployee(form.role) && (
                <div className="space-y-3 p-3 rounded-md border border-green-200 dark:border-green-800 bg-green-50/50 dark:bg-green-950/20">
                  <p className="text-sm font-medium flex items-center gap-2 text-green-700 dark:text-green-400">
                    <MessageCircle className="w-4 h-4" />
                    WhatsApp Numbers <span className="font-normal text-xs">(optional)</span>
                  </p>
                  <div>
                    <Label>{getRoleName(form.role) === "student" ? "Student" : "Employee"} WhatsApp Number</Label>
                    <Input
                      type="tel"
                      data-testid="input-student-whatsapp"
                      value={form.studentWhatsapp}
                      onChange={(e) => setForm({ ...form, studentWhatsapp: e.target.value })}
                      placeholder="e.g. +91 98765 43210"
                    />
                  </div>
                  <div>
                    <Label>Parent WhatsApp Number</Label>
                    <Input
                      type="tel"
                      data-testid="input-parent-whatsapp"
                      value={form.parentWhatsapp}
                      onChange={(e) => setForm({ ...form, parentWhatsapp: e.target.value })}
                      placeholder="e.g. +91 98765 43210"
                    />
                  </div>
                </div>
              )}

              {policies && policies.length > 0 && (
                <div className="space-y-2 p-3 rounded-md border bg-muted/30">
                  <p className="text-sm font-medium flex items-center gap-2">
                    <Clock className="w-4 h-4" />
                    Assign to Schedule(s)
                  </p>
                  <p className="text-xs text-muted-foreground">Select which attendance sessions this member belongs to</p>
                  <div className="space-y-1.5">
                    {policies.map((p: any) => (
                      <label key={p._id} className="flex items-center gap-2 cursor-pointer py-1" data-testid={`label-schedule-create-${p._id}`}>
                        <Checkbox
                          checked={form.assignedSchedules.includes(p._id)}
                          onCheckedChange={(checked) => {
                            setForm((prev) => ({
                              ...prev,
                              assignedSchedules: checked
                                ? [...prev.assignedSchedules, p._id]
                                : prev.assignedSchedules.filter((id: string) => id !== p._id),
                            }));
                          }}
                          data-testid={`checkbox-schedule-create-${p._id}`}
                        />
                        <span className="text-sm">{p.name}</span>
                        <span className="text-xs text-muted-foreground">({formatTime12(p.startTime)}–{formatTime12(p.endTime)})</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <ShiftFields idPrefix="create" value={form.shift} onChange={(shift) => setForm({ ...form, shift })} />

              <div>
                <Label htmlFor="input-member-education">Current Education{getRoleName(form.role) === "student" ? <span className="text-destructive"> *</span> : <span className="text-muted-foreground text-xs"> (optional)</span>}</Label>
                <Input id="input-member-education" data-testid="input-member-education" value={form.education} onChange={(e) => setForm({ ...form, education: e.target.value })} placeholder="e.g. BSc Computer Science" required={getRoleName(form.role) === "student"} aria-required={getRoleName(form.role) === "student"} />
                {getRoleName(form.role) === "student" && <p className="text-xs text-muted-foreground mt-1">Required for students.</p>}
              </div>
              <div className="space-y-1">
                <Label>Username &amp; Email</Label>
                <div className="flex gap-2">
                  <Input
                    data-testid="input-member-username"
                    value={form.username}
                    onChange={(e) => setForm({ ...form, username: e.target.value })}
                    placeholder="username"
                    required
                    className="flex-1"
                  />
                  {domains.length > 0 ? (
                    <Select value={form.emailDomain} onValueChange={(v) => setForm({ ...form, emailDomain: v })}>
                      <SelectTrigger className="w-[185px]" data-testid="select-member-email-domain">
                        <SelectValue placeholder="@domain.com" />
                      </SelectTrigger>
                      <SelectContent>
                        {domains.map((d) => (
                          <SelectItem key={d} value={d}>@{d}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input
                      data-testid="input-member-email-manual"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="@domain.com or full email"
                      className="w-[185px]"
                    />
                  )}
                </div>
                {form.username && form.emailDomain && (
                  <p className="text-xs text-muted-foreground">Email will be: {form.username}@{form.emailDomain}</p>
                )}
                {domains.length === 0 && (
                  <p className="text-xs text-muted-foreground">No domains configured — go to Settings to add email domains.</p>
                )}
              </div>
              <p className="text-xs text-muted-foreground" data-testid="text-userid-auto">The User ID is assigned automatically (next number after your organisation's prefix).</p>
              <div><Label>Biometric ID <span className="text-muted-foreground text-xs">(optional)</span></Label><Input data-testid="input-member-biometric-id" inputMode="numeric" value={form.biometricId} onChange={(e) => setForm({ ...form, biometricId: e.target.value })} placeholder="Number on the fingerprint machine" /></div>
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <KeyRound className="w-3 h-3" />
                A temporary password will be auto-generated and shown after creation.
              </p>
              <Button type="submit" className="w-full" disabled={createUser.isPending} data-testid="button-submit-member">
                {createUser.isPending ? "Creating..." : "Create Member"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
        </div>
      </div>

      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search members..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            data-testid="input-search-members"
          />
        </div>
        <Select value={filterRole} onValueChange={setFilterRole}>
          <SelectTrigger className="w-[140px]" data-testid="select-filter-role">
            <SelectValue placeholder="All roles" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Roles</SelectItem>
            {addableRoles.map((r) => (
              <SelectItem key={r.value} value={r.roleName}>{r.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <Card><CardContent className="p-6"><Skeleton className="h-64 w-full" /></CardContent></Card>
      ) : membersError ? (
        <Card><CardContent><ErrorState what="Members" onRetry={() => refetchMembers()} /></CardContent></Card>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent>
            {search || filterRole !== "all"
              ? <EmptyState icon={Users} title="No members match" description="Try another name, or show all roles." />
              : <EmptyState icon={Users} title="No members yet" description={canAddMembers ? "Add the first person with Add Member." : "People your admin adds appear here."} />}
          </CardContent>
        </Card>
      ) : isMobile ? (
        <div className="space-y-3" data-testid="list-member-cards">
          {filtered.map((m: any) => {
            const c = memberCells(m);
            return (
              <Card key={m._id} className="rounded-2xl" data-testid={`row-member-${m._id}`}>
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">{c.identity}</div>
                    {c.role}
                  </div>
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">@{c.username}</div>
                  {(m.studentWhatsapp || m.parentWhatsapp) && c.whatsapp}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                    <div className="flex items-center gap-2"><span className="text-muted-foreground">Status</span>{c.status}</div>
                    <div className="flex items-center gap-2"><span className="text-muted-foreground">Location</span>{c.location}</div>
                  </div>
                  {showTeacher && m.role === "student" && <div className="flex items-center gap-2 text-xs"><span className="text-muted-foreground">Teacher</span>{c.teacher}</div>}
                  <div className="flex justify-end border-t pt-2">{c.actions}</div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <Table className="min-w-[700px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Member</TableHead>
                  <TableHead>Username</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>WhatsApp</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Location</TableHead>
                  {showTeacher && (
                    <TableHead>Teacher</TableHead>
                  )}
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((m: any) => {
                  const c = memberCells(m);
                  return (
                  <TableRow key={m._id} data-testid={`row-member-${m._id}`}>
                    <TableCell>{c.identity}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{c.username}</TableCell>
                    <TableCell>{c.role}</TableCell>
                    <TableCell>{c.whatsapp}</TableCell>
                    <TableCell>{c.status}</TableCell>
                    <TableCell>{c.location}</TableCell>
                    {showTeacher && <TableCell>{c.teacher}</TableCell>}
                    <TableCell className="text-right">{c.actions}</TableCell>
                  </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      </>)}

      <Dialog open={tempPwdState.open} onOpenChange={(o) => { if (!o) { setTempPwdState({ open: false, password: "", username: "" }); setCopiedTemp(false); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><KeyRound className="w-5 h-5 text-primary" />Member Created</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              The account <strong>{tempPwdState.username}</strong> has been created. Share this temporary password with the member — they will be asked to change it on first login.
            </p>
            <div className="rounded-md border bg-muted/50 p-4 space-y-2">
              <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Temporary Password</p>
              <div className="flex items-center gap-2">
                <code className="text-lg font-mono font-bold tracking-widest flex-1" data-testid="text-temp-password">{tempPwdState.password}</code>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => { navigator.clipboard.writeText(tempPwdState.password); setCopiedTemp(true); setTimeout(() => setCopiedTemp(false), 2000); }}
                  data-testid="button-copy-temp-password"
                >
                  {copiedTemp ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                  {copiedTemp ? "Copied" : "Copy"}
                </Button>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">This password will not be shown again. Make sure to save it.</p>
            <Button className="w-full" onClick={() => { setTempPwdState({ open: false, password: "", username: "" }); setCopiedTemp(false); }} data-testid="button-close-temp-password">Done</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={resetPwdState.open} onOpenChange={(o) => { if (!o) { setResetPwdState({ open: false, password: "", username: "" }); setCopiedReset(false); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><KeyRound className="w-5 h-5 text-amber-600" />Password Reset</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Password for <strong>{resetPwdState.username}</strong> has been reset. Share this new temporary password — the member will be required to change it on next login.
            </p>
            <div className="rounded-md border bg-muted/50 p-4 space-y-2">
              <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">New Temporary Password</p>
              <div className="flex items-center gap-2">
                <code className="text-lg font-mono font-bold tracking-widest flex-1" data-testid="text-reset-password">{resetPwdState.password}</code>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => { navigator.clipboard.writeText(resetPwdState.password); setCopiedReset(true); setTimeout(() => setCopiedReset(false), 2000); }}
                  data-testid="button-copy-reset-password"
                >
                  {copiedReset ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                  {copiedReset ? "Copied" : "Copy"}
                </Button>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">This password will not be shown again. Make sure to save it.</p>
            <Button className="w-full" onClick={() => { setResetPwdState({ open: false, password: "", username: "" }); setCopiedReset(false); }} data-testid="button-close-reset-password">Done</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Member</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => {
            e.preventDefault();
            if (selectedMember) {
              const data: any = { ...editForm };
              if (!data.password) delete data.password;
              // The username is sent only when it changed, and only by someone allowed to change it.
              if (!canEditUsername || data.username.trim().toLowerCase() === selectedMember.username) delete data.username;
              // A shift is for staff; Edit Students covers a student's details only.
              if (getRoleName(editForm.role) === "student") delete data.shift;
              // Only an admin links an employee to their manager.
              if (user?.role !== "org_admin" || getRoleName(editForm.role) !== "employee") delete data.managerId;
              if (data.role && data.role.startsWith("system-")) {
                data.role = data.role.replace("system-", "");
                delete data.roleId;
              } else if (data.role) {
                data.roleId = data.role;
                delete data.role;
              }
              // Roles are sent only when they changed; the switches belong to the current roles, so after
              // a role change they are recalculated and adjusted on the next edit.
              if (user?.role !== "org_admin" || !rolesChanged) delete data.roleIds;
              if (user?.role !== "org_admin" || [...data.extraRoles].sort().join() === [...(selectedMember.extraRoles || [])].sort().join()) delete data.extraRoles;
              if (user?.role !== "org_admin" || data.crmScope === (selectedMember.crmScope || "")) delete data.crmScope;
              if (editsAccess && !roleChanged && !rolesChanged && editAccess.dirty) data.access = editAccess.value;
              updateUser.mutate({ id: selectedMember._id, data });
            }
          }} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div><Label>First Name</Label><Input data-testid="input-edit-first" value={editForm.firstName} onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })} required /></div>
              <div><Label>Last Name</Label><Input data-testid="input-edit-last" value={editForm.lastName} onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })} required /></div>
            </div>
            {canEditUsername && (
              <div>
                <Label htmlFor="edit-username">Username</Label>
                <Input id="edit-username" data-testid="input-edit-username" value={editForm.username} onChange={(e) => setEditForm({ ...editForm, username: e.target.value.replace(/\s/g, "") })} required />
                <p className="text-xs text-muted-foreground mt-1">They sign in with the new username straight away. Password, User ID and history stay as they are.</p>
              </div>
            )}
            <div><Label>Email</Label><Input type="email" data-testid="input-edit-email" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} required /></div>
            <div><Label>Phone Number</Label><Input type="tel" data-testid="input-edit-phone" value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} placeholder="e.g. +1 234 567 8900" /></div>
            {getRoleName(editForm.role) === "student" && <div><Label>Location</Label><Input data-testid="input-edit-location" value={editForm.location || ""} onChange={(e) => setEditForm({ ...editForm, location: e.target.value })} placeholder="City or branch" /></div>}

            {isStudentOrEmployee(editForm.role) && (
              <div className="space-y-3 p-3 rounded-md border border-green-200 dark:border-green-800 bg-green-50/50 dark:bg-green-950/20">
                <p className="text-sm font-medium flex items-center gap-2 text-green-700 dark:text-green-400">
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp Numbers
                </p>
                <div>
                  <Label>{getRoleName(editForm.role) === "student" ? "Student" : "Employee"} WhatsApp Number</Label>
                  <Input
                    type="tel"
                    data-testid="input-edit-student-whatsapp"
                    value={editForm.studentWhatsapp}
                    onChange={(e) => setEditForm({ ...editForm, studentWhatsapp: e.target.value })}
                    placeholder="e.g. +91 98765 43210"
                  />
                </div>
                <div>
                  <Label>Parent WhatsApp Number</Label>
                  <Input
                    type="tel"
                    data-testid="input-edit-parent-whatsapp"
                    value={editForm.parentWhatsapp}
                    onChange={(e) => setEditForm({ ...editForm, parentWhatsapp: e.target.value })}
                    placeholder="e.g. +91 98765 43210"
                  />
                </div>
              </div>
            )}

            {getRoleName(editForm.role) !== "student" && <ShiftFields idPrefix="edit" value={editForm.shift} onChange={(shift) => setEditForm({ ...editForm, shift })} />}

            {policies && policies.length > 0 && (
              <div className="space-y-2 p-3 rounded-md border bg-muted/30">
                <p className="text-sm font-medium flex items-center gap-2">
                  <Clock className="w-4 h-4" />
                  Assign to Schedule(s)
                </p>
                <p className="text-xs text-muted-foreground">Select which attendance sessions this member belongs to</p>
                <div className="space-y-1.5">
                  {policies.map((p: any) => (
                    <label key={p._id} className="flex items-center gap-2 cursor-pointer py-1" data-testid={`label-schedule-edit-${p._id}`}>
                      <Checkbox
                        checked={editForm.assignedSchedules.includes(p._id)}
                        onCheckedChange={(checked) => {
                          setEditForm((prev) => ({
                            ...prev,
                            assignedSchedules: checked
                              ? [...prev.assignedSchedules, p._id]
                              : prev.assignedSchedules.filter((id: string) => id !== p._id),
                          }));
                        }}
                        data-testid={`checkbox-schedule-edit-${p._id}`}
                      />
                      <span className="text-sm">{p.name}</span>
                      <span className="text-xs text-muted-foreground">({formatTime12(p.startTime)}–{formatTime12(p.endTime)})</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div>
              <Label htmlFor="input-edit-education">Current Education{getRoleName(editForm.role) === "student" ? <span className="text-destructive"> *</span> : <span className="text-muted-foreground text-xs"> (optional)</span>}</Label>
              <Input id="input-edit-education" data-testid="input-edit-education" value={editForm.education} onChange={(e) => setEditForm({ ...editForm, education: e.target.value })} placeholder="e.g. BSc Computer Science" required={educationRequiredOnEdit} aria-required={educationRequiredOnEdit} />
            </div>
            <div>
              <Label>User ID</Label>
              <p className="text-sm font-mono py-1" data-testid="text-edit-userid">{selectedMember?.userId || <span className="text-muted-foreground font-sans">None (added before IDs were automatic)</span>}</p>
            </div>
            <div><Label>Biometric ID <span className="text-muted-foreground text-xs">(optional)</span></Label><Input data-testid="input-edit-biometric-id" inputMode="numeric" value={editForm.biometricId} onChange={(e) => setEditForm({ ...editForm, biometricId: e.target.value })} placeholder="Number on the fingerprint machine" /></div>
            <div>
              <Label>Role</Label>
              <Select value={editForm.role} onValueChange={(v) => setEditForm({ ...editForm, role: v })}>
                <SelectTrigger data-testid="select-edit-role"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(selectedMember?.role === "student" ? availableRoles : addableRoles).map((r) => (
                    <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {user?.role === "org_admin" && getRoleName(editForm.role) === "employee" && orgType !== "academy" && (
              <div>
                <Label>Reports to</Label>
                <Select value={editForm.managerId || "none"} onValueChange={(v) => setEditForm({ ...editForm, managerId: v === "none" ? "" : v })}>
                  <SelectTrigger data-testid="select-edit-manager"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No manager</SelectItem>
                    {(managers || []).filter((m: any) => m.isActive !== false).map((m: any) => (
                      <SelectItem key={m._id} value={m._id}>{m.firstName} {m.lastName}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground mt-1">Their manager sees and supervises their leads and tickets.</p>
              </div>
            )}
            {editsAccess && assignableRoles.length > 0 && (
              <MemberRolesField roles={assignableRoles} value={editForm.roleIds || []} onChange={(roleIds) => setEditForm({ ...editForm, roleIds })} disabled={updateUser.isPending} />
            )}
            {user?.role === "org_admin" && selectedMember?._id !== user._id && (
              <ExtraRolesField coreRolesOnly={coreRolesOnly} mainRole={getRoleName(editForm.role)} value={editForm.extraRoles} onChange={(extraRoles) => setEditForm({ ...editForm, extraRoles })} disabled={updateUser.isPending} />
            )}
            {user?.role === "org_admin" && selectedMember?._id !== user._id && !["student", "org_admin"].includes(getRoleName(editForm.role)) && (
              <div className="space-y-1">
                <Label htmlFor="edit-crm-scope">Lead access (CRM)</Label>
                <Select value={editForm.crmScope || "default"} onValueChange={(v) => setEditForm({ ...editForm, crmScope: v === "default" ? "" : v })}>
                  <SelectTrigger id="edit-crm-scope" data-testid="select-crm-scope"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="default">As their role and permissions allow</SelectItem>
                    <SelectItem value="all">All leads</SelectItem>
                    <SelectItem value="assigned">Only leads assigned to them</SelectItem>
                    <SelectItem value="own">Only leads they created</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
            {editsAccess && (
              <Collapsible className="rounded-md border" data-testid="edit-access-management">
                <CollapsibleTrigger className="flex w-full items-center justify-between gap-2 p-3 text-left text-sm font-medium">
                  <span>Advanced Permissions</span>
                  <span className="text-xs font-normal text-muted-foreground">{editAccess.exceptions ? `${editAccess.exceptions} personal exception(s)` : "From roles"}</span>
                </CollapsibleTrigger>
                <CollapsibleContent className="space-y-2 border-t p-3">
                  {roleChanged || rolesChanged ? (
                    <p className="text-xs text-muted-foreground" data-testid="text-access-after-role">Permissions are recalculated from the new roles when you save. Reopen Edit afterwards to adjust them.</p>
                  ) : editAccess.loading ? (
                    <Skeleton className="h-32 w-full" />
                  ) : editAccess.failed ? (
                    <p className="text-sm text-destructive">Couldn't load this person's access. Close and open Edit again.</p>
                  ) : (
                    <>
                      <p className="text-xs text-muted-foreground">Switches marked Allowed or Denied are this person's own exceptions; the rest come from their roles.</p>
                      <AccessSwitches items={editAccess.items} value={editAccess.value} onChange={editAccess.setValue} onReset={editAccess.reset} disabled={updateUser.isPending} />
                    </>
                  )}
                </CollapsibleContent>
              </Collapsible>
            )}
            <div>
              <Label>New Password (leave empty to keep current)</Label>
              <div className="relative">
                <Input type={showEditPassword ? "text" : "password"} data-testid="input-edit-password" value={editForm.password} onChange={(e) => setEditForm({ ...editForm, password: e.target.value })} minLength={6} placeholder="Min 6 characters" className="pr-10" />
                <Button type="button" variant="ghost" size="icon" className="absolute right-0 top-0 h-full w-10 flex items-center justify-center" onClick={() => setShowEditPassword(!showEditPassword)} data-testid="button-toggle-edit-password">
                  {showEditPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>
            <Button type="submit" className="w-full" disabled={updateUser.isPending} data-testid="button-submit-edit-member">
              {updateUser.isPending ? "Updating..." : "Update Member"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
