import { apiFetch } from "@/lib/api";
import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { applyBrandingCss, resetBrandingCss, saveBranding } from "@/lib/branding";
import { queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import MemberCodeCard from "@/components/settings/MemberCodeCard";
import SoundSettingsCard from "@/components/settings/SoundSettingsCard";
import LeaveVisibilityCard from "@/components/settings/LeaveVisibilityCard";
import DatabaseCard from "@/components/settings/DatabaseCard";
import StorageCard from "@/components/settings/StorageCard";
import OrgAdminsCard from "@/components/settings/OrgAdminsCard";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { RemoteImage } from "@/components/remote-image";
import { Settings, Clock, Shield, Palette, Eye, EyeOff, Globe, MessageCircle, Plus, Pencil, Trash2, Users, UserPlus, Fingerprint, PenLine, Upload, X, MapPin } from "lucide-react";
import "leaflet/dist/leaflet.css";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import DocumentTemplatesPage from "@/pages/document-templates";
import RolesPermissionsPage from "@/pages/roles-permissions";
import { RoleCleanupCard } from "@/components/roles/RoleCleanupCard";
import SalarySetupPage from "@/pages/salary-setup";
import { formatTime12 } from "@/lib/utils";
import { useHistoryState } from "@/lib/navigation";

function OrganizationAssetsCard({ token }: { token: string }) {
  const { toast } = useToast();
  const sigRef = useRef<HTMLInputElement>(null);
  const stampRef = useRef<HTMLInputElement>(null);

  const { data: assets, isLoading } = useQuery({
    queryKey: ["/api/organization-assets"],
    queryFn: async () => {
      const res = await apiFetch("/api/organization-assets", { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    enabled: !!token,
  });

  async function uploadAsset(file: File, type: "signature" | "stamp") {
    const formData = new FormData();
    formData.append(type, file);
    const res = await apiFetch(`/api/organization-assets/${type}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.message);
    }
    return res.json();
  }

  async function deleteAsset(type: "signature" | "stamp") {
    const res = await apiFetch(`/api/organization-assets/${type}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error("Failed to delete");
    return res.json();
  }

  async function handleUpload(file: File | undefined, type: "signature" | "stamp") {
    if (!file) return;
    try {
      await uploadAsset(file, type);
      const { queryClient: qc } = await import("@/lib/queryClient");
      qc.invalidateQueries({ queryKey: ["/api/organization-assets"] });
      toast({ title: `${type === "signature" ? "Signature" : "Stamp"} uploaded` });
    } catch (err: any) {
      toast({ title: "Upload failed", description: err.message, variant: "destructive" });
    }
  }

  async function handleDelete(type: "signature" | "stamp") {
    try {
      await deleteAsset(type);
      const { queryClient: qc } = await import("@/lib/queryClient");
      qc.invalidateQueries({ queryKey: ["/api/organization-assets"] });
      toast({ title: `${type === "signature" ? "Signature" : "Stamp"} removed` });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <PenLine className="w-5 h-5" />
          Signature & Stamp
        </CardTitle>
        <CardDescription>
          Upload your organization's digital signature and stamp. They auto-inject into documents using{" "}
          <code className="text-xs bg-muted px-1 rounded">{"{{signature}}"}</code> and{" "}
          <code className="text-xs bg-muted px-1 rounded">{"{{stamp}}"}</code> placeholders.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="grid md:grid-cols-2 gap-4">
            <Skeleton className="h-36" />
            <Skeleton className="h-36" />
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {(["signature", "stamp"] as const).map((type) => {
              const url = type === "signature" ? assets?.signatureUrl : assets?.stampUrl;
              const Icon = type === "signature" ? PenLine : Fingerprint;
              const inputRef = type === "signature" ? sigRef : stampRef;
              return (
                <div key={type} className="border rounded-lg p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm font-medium capitalize">
                      <Icon className="w-4 h-4" />
                      {type === "signature" ? "Signature" : "Company Stamp"}
                    </div>
                    {url && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 w-7 p-0 text-destructive"
                        onClick={() => handleDelete(type)}
                        data-testid={`button-delete-${type}`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                  {url ? (
                    <div className="rounded-md border bg-muted/20 flex items-center justify-center p-3 min-h-[80px]">
                      <RemoteImage
                        src={url}
                        alt={type === "signature" ? "Signature" : "Company stamp"}
                        className="max-h-20 max-w-full object-contain"
                        data-testid={`img-${type}`}
                        fallback={<p className="text-xs text-destructive" data-testid={`img-${type}-unavailable`}>Image unavailable. Upload it again.</p>}
                      />
                    </div>
                  ) : (
                    <div className="rounded-md border-2 border-dashed bg-muted/10 flex flex-col items-center justify-center p-4 min-h-[80px] text-muted-foreground">
                      <Icon className="w-8 h-8 mb-1 opacity-30" />
                      <p className="text-xs">No {type} uploaded</p>
                    </div>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full"
                    onClick={() => inputRef.current?.click()}
                    data-testid={`button-upload-${type}`}
                  >
                    <Upload className="w-3.5 h-3.5 mr-1.5" />
                    {url ? "Replace" : "Upload"} {type === "signature" ? "Signature" : "Stamp"}
                  </Button>
                  <input
                    ref={inputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleUpload(e.target.files?.[0], type)}
                    data-testid={`input-file-${type}`}
                  />
                </div>
              );
            })}
          </div>
        )}
        <p className="text-xs text-muted-foreground mt-3">
          Supported formats: JPG, PNG, GIF, WebP, SVG — max 2MB
        </p>
      </CardContent>
    </Card>
  );
}

const defaultTheme = {
  appName: "",
  primaryColor: "#2563eb",
  sidebarColor: "#1e293b",
  accentColor: "#3b82f6",
  buttonColor: "",
  logoText: "",
};

const commonTimezones = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Anchorage",
  "Pacific/Honolulu",
  "America/Toronto",
  "America/Vancouver",
  "America/Sao_Paulo",
  "America/Argentina/Buenos_Aires",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Moscow",
  "Europe/Istanbul",
  "Asia/Dubai",
  "Asia/Karachi",
  "Asia/Kolkata",
  "Asia/Dhaka",
  "Asia/Bangkok",
  "Asia/Singapore",
  "Asia/Shanghai",
  "Asia/Tokyo",
  "Asia/Seoul",
  "Australia/Sydney",
  "Australia/Melbourne",
  "Pacific/Auckland",
  "Africa/Cairo",
  "Africa/Lagos",
  "Africa/Johannesburg",
];

const emptySession = {
  name: "",
  startTime: "09:00",
  endTime: "17:00",
  attendanceCutoffTime: "17:00",
  lateThreshold: "09:15",
  autoApprovalTime: "17:00",
  autoAbsentEnabled: true,
};

function LocationSetupCard({ token }: { token: string }) {
  const { toast } = useToast();
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const circleRef = useRef<any>(null);
  const radiusRef = useRef(100);
  const lRef = useRef<any>(null);
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(null);
  const [radius, setRadius] = useState(100);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [isLocationRestrictionEnabled, setIsLocationRestrictionEnabled] = useState(false);
  const [isManualAttendanceApproval, setIsManualAttendanceApproval] = useState(false);

  const { data: orgData } = useQuery({
    queryKey: ["/api/organizations/my"],
    queryFn: async () => {
      const res = await apiFetch("/api/organizations/my", { headers: { Authorization: `Bearer ${token}` } });
      return res.json();
    },
    enabled: !!token,
  });

  useEffect(() => {
    if (!orgData) return;
    setIsLocationRestrictionEnabled(orgData.isLocationRestrictionEnabled ?? false);
    setIsManualAttendanceApproval(orgData.isManualAttendanceApproval ?? false);
    if (orgData.allowedRadius) setRadius(orgData.allowedRadius);
    if (orgData.location?.latitude) setPin({ lat: orgData.location.latitude, lng: orgData.location.longitude });
  }, [orgData]);

  useEffect(() => { radiusRef.current = radius; }, [radius]);

  useEffect(() => {
    if (!isLocationRestrictionEnabled) {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
        circleRef.current = null;
        lRef.current = null;
        setMapReady(false);
      }
      return;
    }
    const loadMap = async () => {
      const L = await import("leaflet");
      lRef.current = L;
      if (!mapContainer.current || mapRef.current) return;
      delete (L.Icon.Default.prototype as any)._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
        iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
        shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
      });
      const map = L.map(mapContainer.current).setView([20, 0], 2);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap contributors",
      }).addTo(map);
      map.on("click", (e: any) => {
        const { lat, lng } = e.latlng;
        setPin({ lat, lng });
        console.log("Selected location:", lat, lng);
        if (markerRef.current) markerRef.current.setLatLng([lat, lng]);
        else markerRef.current = L.marker([lat, lng]).addTo(map);
        if (circleRef.current) circleRef.current.setLatLng([lat, lng]);
        else circleRef.current = L.circle([lat, lng], { radius: radiusRef.current, color: "#3b82f6", fillOpacity: 0.15 }).addTo(map);
      });
      mapRef.current = map;
      setMapReady(true);
    };
    loadMap();
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
        circleRef.current = null;
        lRef.current = null;
        setMapReady(false);
      }
    };
  }, [isLocationRestrictionEnabled]);

  useEffect(() => {
    if (!orgData?.location?.latitude || !mapReady || !mapRef.current || !lRef.current) return;
    const lat = orgData.location.latitude;
    const lng = orgData.location.longitude;
    const r = orgData.allowedRadius ?? 100;
    const L = lRef.current;
    mapRef.current.setView([lat, lng], 14);
    if (!markerRef.current) markerRef.current = L.marker([lat, lng]).addTo(mapRef.current);
    else markerRef.current.setLatLng([lat, lng]);
    if (!circleRef.current) circleRef.current = L.circle([lat, lng], { radius: r, color: "#3b82f6", fillOpacity: 0.15 }).addTo(mapRef.current);
    else { circleRef.current.setLatLng([lat, lng]); circleRef.current.setRadius(r); }
  }, [orgData, mapReady]);

  useEffect(() => {
    if (circleRef.current) {
      circleRef.current.setRadius(radius);
      console.log("Radius updated:", radius, "m");
    }
  }, [radius]);

  const handleSearch = async () => {
    if (!search.trim() || !mapRef.current) return;
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(search)}&limit=1`);
      const data = await res.json();
      if (data.length > 0) mapRef.current.setView([parseFloat(data[0].lat), parseFloat(data[0].lon)], 15);
    } catch {}
  };

  const handleCurrentLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (mapRef.current) mapRef.current.setView([coords.latitude, coords.longitude], 15);
    });
  };

  const handleSave = async () => {
    if (isLocationRestrictionEnabled && !pin) {
      return toast({ title: "Error", description: "Click on the map to place a pin first", variant: "destructive" });
    }
    setSaving(true);
    try {
      const body: any = { isLocationRestrictionEnabled, isManualAttendanceApproval, allowedRadius: radius };
      if (pin) { body.latitude = pin.lat; body.longitude = pin.lng; }
      const res = await apiFetch(`/api/organizations/my/location`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error((await res.json()).message);
      if (pin) console.log("Saved location:", pin.lat, pin.lng, "radius:", radius, "m");
      queryClient.invalidateQueries({ queryKey: ["/api/organizations/my"] });
      toast({ title: "Settings saved", description: "Attendance settings updated successfully" });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <MapPin className="w-5 h-5" />
          Attendance & Location Settings
        </CardTitle>
        <CardDescription>Control location restriction and approval workflow for student attendance.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <Label className="text-sm font-medium">Location Restriction</Label>
            <p className="text-xs text-muted-foreground">Students must be within the set radius to login</p>
          </div>
          <Switch checked={isLocationRestrictionEnabled} onCheckedChange={setIsLocationRestrictionEnabled} data-testid="switch-location-restriction" />
        </div>
        {isLocationRestrictionEnabled && (
          <div className="space-y-4 border rounded-lg p-4">
            <div className="flex gap-2 flex-wrap">
              <Input
                placeholder="Search for a location..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                className="flex-1 min-w-[180px]"
                data-testid="input-location-search"
              />
              <Button type="button" variant="secondary" onClick={handleSearch} data-testid="button-search-location">Search</Button>
              <Button type="button" variant="outline" onClick={handleCurrentLocation} data-testid="button-use-current-location">Use Current Location</Button>
            </div>
            <div
              ref={mapContainer}
              style={{ height: "320px", width: "100%", borderRadius: "8px", border: "1px solid hsl(var(--border))", zIndex: 0 }}
              data-testid="map-location-picker"
            />
            <div className="flex items-center gap-3 flex-wrap">
              <Label className="min-w-max text-sm">Radius: <strong>{radius}m</strong></Label>
              <input type="range" min={1} max={1000} value={radius} onChange={(e) => setRadius(Number(e.target.value))} className="flex-1 min-w-[120px]" data-testid="slider-radius" />
              <Input type="number" min={1} max={1000} value={radius} onChange={(e) => setRadius(Math.min(1000, Math.max(1, Number(e.target.value) || 1)))} className="w-20" data-testid="input-radius" />
            </div>
            {pin && <p className="text-xs text-muted-foreground">📍 {pin.lat.toFixed(6)}, {pin.lng.toFixed(6)}</p>}
          </div>
        )}
        <div className="flex items-center justify-between">
          <div>
            <Label className="text-sm font-medium">Manual Attendance Approval</Label>
            <p className="text-xs text-muted-foreground">Student attendance requires teacher/manager approval before being marked present</p>
          </div>
          <Switch checked={isManualAttendanceApproval} onCheckedChange={setIsManualAttendanceApproval} data-testid="switch-manual-approval" />
        </div>
        <Button onClick={handleSave} disabled={saving} data-testid="button-save-location">
          {saving ? "Saving..." : "Save Settings"}
        </Button>
      </CardContent>
    </Card>
  );
}

const ACADEMY_FEATURES = [
  { key: "admissions", label: "Admissions", hint: "Take applications and enrol students" },
  { key: "fees", label: "Fees", hint: "Keep fee plans, invoices and payment records" },
  { key: "lectures", label: "Lectures", hint: "Schedule lectures for batches" },
  { key: "mcq", label: "MCQ Tests", hint: "Create, assign and take MCQ tests" },
];

export default function SettingsPage() {
  const { token, user, replaceToken, refreshUser } = useAuth();
  const { toast } = useToast();
  const isSuperAdmin = user?.role === "superadmin";
  const isOrgAdmin = user?.role === "org_admin";
  const orgType = (user?.organizationId as any)?.type;
  const canManagePolicy = ["org_admin", "teacher", "manager"].includes(user?.role || "");

  const [settingsTab, setSettingsTab] = useHistoryState("settingsTab", isSuperAdmin || isOrgAdmin ? "organization" : canManagePolicy ? "attendance" : "account");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [themeForm, setThemeForm] = useState(() => {
    const saved = localStorage.getItem("app_theme");
    return saved ? { ...defaultTheme, ...JSON.parse(saved) } : defaultTheme;
  });
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  // Create the preview object URL once per selected file and revoke it on
  // change/unmount, instead of allocating a new blob URL on every render.
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  useEffect(() => {
    if (!logoFile) {
      setLogoPreview(null);
      return;
    }
    const url = URL.createObjectURL(logoFile);
    setLogoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [logoFile]);

  const [orgSettings, setOrgSettings] = useState({
    attendancePolicyEnabled: true,
    timezone: "UTC",
  });

  const [newDomain, setNewDomain] = useState("");

  const { data: orgDomainsData, refetch: refetchDomains } = useQuery({
    queryKey: ["/api/organizations/my/domains"],
    queryFn: async () => {
      const res = await apiFetch("/api/organizations/my/domains", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return { allowedEmailDomains: [] };
      return res.json();
    },
    enabled: !!token && isOrgAdmin,
  });
  const allowedDomains: string[] = orgDomainsData?.allowedEmailDomains || [];

  const updateDomains = useMutation({
    mutationFn: async (domains: string[]) => {
      const res = await apiFetch("/api/organizations/my/domains", {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ allowedEmailDomains: domains }),
      });
      if (!res.ok) { const err = await res.json(); throw new Error(err.message); }
      return res.json();
    },
    onSuccess: () => {
      refetchDomains();
      toast({ title: "Email domains updated" });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const [whatsappForm, setWhatsappForm] = useState({
    whatsappSenderNumber: "",
    whatsappPresentTemplate: "",
    whatsappAbsentTemplate: "",
  });

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [sessionDialogOpen, setSessionDialogOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<any>(null);
  const [sessionForm, setSessionForm] = useState(emptySession);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [assigningPolicy, setAssigningPolicy] = useState<any>(null);
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);

  const { data: policies, isLoading: policiesLoading } = useQuery({
    queryKey: ["/api/policy"],
    queryFn: async () => {
      const res = await apiFetch("/api/policy", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
    enabled: canManagePolicy,
  });

  const { data: orgSettingsData } = useQuery({
    queryKey: ["/api/policy/org-settings"],
    queryFn: async () => {
      const res = await apiFetch("/api/policy/org-settings", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
    enabled: canManagePolicy,
  });

  const { data: orgMembers } = useQuery({
    queryKey: ["/api/users"],
    queryFn: async () => {
      const res = await apiFetch("/api/users", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
    enabled: canManagePolicy,
  });

  const updateAssignedMembers = useMutation({
    mutationFn: async ({ id, assignedMembers }: { id: string; assignedMembers: string[] }) => {
      const res = await apiFetch(`/api/policy/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ assignedMembers }),
      });
      if (!res.ok) { const err = await res.json(); throw new Error(err.message); }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/policy"] });
      setAssignDialogOpen(false);
      setAssigningPolicy(null);
      toast({ title: "Members assigned successfully" });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const openAssignDialog = (policy: any) => {
    setAssigningPolicy(policy);
    setSelectedMembers(policy.assignedMembers?.map((m: any) => typeof m === "string" ? m : m._id || m) || []);
    setAssignDialogOpen(true);
  };

  const toggleMember = (memberId: string) => {
    setSelectedMembers((prev) =>
      prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId]
    );
  };

  const assignableMembers = (orgMembers || []).filter((m: any) => m.role !== "org_admin");

  useEffect(() => {
    if (orgSettingsData) {
      setOrgSettings({
        attendancePolicyEnabled: orgSettingsData.attendancePolicyEnabled ?? true,
        timezone: orgSettingsData.timezone || "UTC",
      });
      setWhatsappForm({
        whatsappSenderNumber: orgSettingsData.whatsappSenderNumber || "",
        whatsappPresentTemplate: orgSettingsData.whatsappPresentTemplate || "",
        whatsappAbsentTemplate: orgSettingsData.whatsappAbsentTemplate || "",
      });
    }
  }, [orgSettingsData]);

  const updateOrgSettings = useMutation({
    mutationFn: async (data: Partial<typeof orgSettings>) => {
      const res = await apiFetch("/api/policy/org-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to update");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/policy"] });
      queryClient.invalidateQueries({ queryKey: ["/api/policy/org-settings"] });
      toast({ title: "Organization settings updated" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update settings", variant: "destructive" });
    },
  });

  const createSession = useMutation({
    mutationFn: async (data: typeof sessionForm) => {
      const res = await apiFetch("/api/policy", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(data),
      });
      if (!res.ok) { const err = await res.json(); throw new Error(err.message); }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/policy"] });
      setSessionDialogOpen(false);
      setSessionForm(emptySession);
      toast({ title: "Session created" });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const updateSession = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: typeof sessionForm }) => {
      const res = await apiFetch(`/api/policy/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(data),
      });
      if (!res.ok) { const err = await res.json(); throw new Error(err.message); }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/policy"] });
      setSessionDialogOpen(false);
      setEditingSession(null);
      setSessionForm(emptySession);
      toast({ title: "Session updated" });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const deleteSession = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiFetch(`/api/policy/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Failed to delete");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/policy"] });
      setDeleteConfirmId(null);
      toast({ title: "Session deleted" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete session", variant: "destructive" });
    },
  });

  const saveWhatsappConfig = useMutation({
    mutationFn: async (data: typeof whatsappForm) => {
      const res = await apiFetch("/api/whatsapp/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to update");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/policy/org-settings"] });
      toast({ title: "WhatsApp configuration saved" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to save WhatsApp config", variant: "destructive" });
    },
  });

  // Features the Super Admin switched off stay off here until they switch them back on.
  const lockedFeatures = (user?.organizationId as { lockedFeatures?: string[] } | undefined)?.lockedFeatures || [];
  const isLocked = (feature: string) => lockedFeatures.includes(feature);


  const updateAcademyFeature = useMutation({
    mutationFn: async ({ feature, enabled }: { feature: string; enabled: boolean }) => {
      const res = await apiFetch("/api/organizations/my/features", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ features: { [feature]: enabled } }),
      });
      if (!res.ok) { const err = await res.json(); throw new Error(err.message); }
      return res.json();
    },
    onSuccess: async (_, { feature, enabled }) => {
      await refreshUser();
      toast({ title: `${feature.charAt(0).toUpperCase()}${feature.slice(1)} ${enabled ? "enabled" : "disabled"} successfully` });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const changePassword = useMutation({
    mutationFn: async (data: typeof passwordForm) => {
      const res = await apiFetch("/api/auth/change-password", {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ currentPassword: data.currentPassword, newPassword: data.newPassword }),
      });
      if (!res.ok) { const err = await res.json(); throw new Error(err.message); }
      return res.json();
    },
    onSuccess: (data: { token?: string }) => {
      // Changing the password ends every other session; keep this one alive.
      if (data?.token) replaceToken(data.token);
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setShowCurrentPassword(false);
      setShowNewPassword(false);
      setShowConfirmPassword(false);
      toast({ title: "Password updated successfully" });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast({ title: "Error", description: "Passwords do not match", variant: "destructive" });
      return;
    }
    changePassword.mutate(passwordForm);
  };

  useEffect(() => {
    if (!isOrgAdmin || !token) return;
    apiFetch("/api/organizations/my/branding", { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((data) => {
        if (data && Object.keys(data).length > 0) {
          const merged = { ...defaultTheme, ...data };
          setThemeForm(merged);
          localStorage.setItem("app_theme", JSON.stringify(merged));
          applyBrandingCss(merged);
        }
      })
      .catch(() => {});
  }, [isOrgAdmin, token]);

  const saveTheme = async () => {
    let theme = themeForm;
    if (logoFile) {
      const fd = new FormData();
      fd.append("logo", logoFile);
      const r = await apiFetch("/api/organizations/my/logo", { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: fd }).catch(() => null);
      if (!r?.ok) {
        const { message } = r ? await r.json().catch(() => ({ message: "" })) : { message: "" };
        toast({ title: "Logo not saved", description: message || "Upload failed. Try again.", variant: "destructive" });
        return;
      }
      const { logoUrl } = await r.json();
      theme = { ...themeForm, logoUrl, logoType: "image" as const };
      setThemeForm(theme);
      setLogoFile(null);
    }
    localStorage.setItem("app_theme", JSON.stringify(theme));
    applyBrandingCss(theme);

    if (isOrgAdmin) {
      // The logo image itself is saved by upload/removal, never by this form.
      const { logoUrl: _logoUrl, ...rest } = theme as typeof theme & { logoUrl?: string };
      const r = await apiFetch("/api/organizations/my/branding", {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(rest),
      }).catch(() => null);
      if (!r?.ok) {
        toast({ title: "Theme not saved", description: "Try again.", variant: "destructive" });
        return;
      }
    }
    toast({ title: "Theme settings saved" });
  };

  // Removes the organization's logo for everyone; they see the default branding again.
  const removeLogo = async () => {
    const r = await apiFetch("/api/organizations/my/logo", { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }).catch(() => null);
    if (!r?.ok) {
      toast({ title: "Logo not removed", description: "Try again.", variant: "destructive" });
      return;
    }
    const updated = { ...themeForm, logoUrl: "", logoType: "text" as const };
    setThemeForm(updated);
    setLogoFile(null);
    saveBranding(updated);
    toast({ title: "Logo removed" });
  };

  const resetTheme = () => {
    setThemeForm(defaultTheme);
    setLogoFile(null);
    localStorage.removeItem("app_theme");
    resetBrandingCss();
    toast({ title: "Theme reset to defaults" });
  };

  const openNewSession = () => {
    setEditingSession(null);
    setSessionForm(emptySession);
    setSessionDialogOpen(true);
  };

  const openEditSession = (policy: any) => {
    setEditingSession(policy);
    setSessionForm({
      name: policy.name || "",
      startTime: policy.startTime || "09:00",
      endTime: policy.endTime || "17:00",
      attendanceCutoffTime: policy.attendanceCutoffTime || "17:00",
      lateThreshold: policy.lateThreshold || "09:15",
      autoApprovalTime: policy.autoApprovalTime || "17:00",
      autoAbsentEnabled: policy.autoAbsentEnabled ?? true,
    });
    setSessionDialogOpen(true);
  };

  const handleSessionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionForm.name.trim()) {
      toast({ title: "Error", description: "Session name is required", variant: "destructive" });
      return;
    }
    if (editingSession) {
      updateSession.mutate({ id: editingSession._id, data: sessionForm });
    } else {
      createSession.mutate(sessionForm);
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="page-title" data-testid="text-settings-title">Settings</h1>
        <p className="text-muted-foreground">
          {isSuperAdmin ? "Customize platform appearance and manage your account" : canManagePolicy ? "Configure attendance policies and account settings" : "Manage your account"}
        </p>
      </div>

      <Tabs value={settingsTab} onValueChange={setSettingsTab}>
        <TabsList className="flex-wrap h-auto">
          {(isSuperAdmin || isOrgAdmin) && (
            <TabsTrigger value="organization" data-testid="tab-settings-organization">{isSuperAdmin ? "Platform" : "Organization"}</TabsTrigger>
          )}
          {isOrgAdmin && (
            <TabsTrigger value="doc-templates" data-testid="tab-settings-doc-templates">{orgType === "academy" ? "Certificate Templates" : "Doc Templates"}</TabsTrigger>
          )}
          {isOrgAdmin && (
            <>
              <TabsTrigger value="roles-permissions" data-testid="tab-settings-roles">Roles & Permissions</TabsTrigger>
            </>
          )}
          {canManagePolicy && <TabsTrigger value="attendance" data-testid="tab-settings-attendance">Attendance</TabsTrigger>}
          {isOrgAdmin && <TabsTrigger value="leave" data-testid="tab-settings-leave">Leave</TabsTrigger>}
          <TabsTrigger value="notifications" data-testid="tab-settings-notifications">Notifications</TabsTrigger>
          {isOrgAdmin && (
            <>
              <TabsTrigger value="features" data-testid="tab-settings-features">Features</TabsTrigger>
              <TabsTrigger value="data-storage" data-testid="tab-settings-data-storage">Data & Storage</TabsTrigger>
              {orgType !== "academy" && <TabsTrigger value="salary-setup" data-testid="tab-settings-salary">Salary Setup</TabsTrigger>}
            </>
          )}
          <TabsTrigger value="account" data-testid="tab-settings-account">My Account</TabsTrigger>
        </TabsList>

        <TabsContent value="organization" className="space-y-6 mt-4">
      {isSuperAdmin && <OrgAdminsCard />}

      {(isSuperAdmin || isOrgAdmin) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Palette className="w-5 h-5" />
              {isSuperAdmin ? "Platform Customization" : "Organization Branding"}
            </CardTitle>
            <CardDescription>Customize the look and feel of the platform</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Application Name</Label>
                <Input data-testid="input-app-name" value={themeForm.appName} onChange={(e) => setThemeForm({ ...themeForm, appName: e.target.value })} />
              </div>
              <div>
                <Label>Logo</Label>
                <div className="flex gap-2 mt-1">
                  <select
                    className="border rounded px-2 py-1 text-sm bg-background"
                    value={themeForm.logoType || "text"}
                    onChange={(e) => setThemeForm({ ...themeForm, logoType: e.target.value as "text" | "image" })}
                    data-testid="select-logo-type"
                  >
                    <option value="text">Logo Text</option>
                    <option value="image">Upload Image</option>
                  </select>
                  {(themeForm.logoType || "text") === "text" ? (
                    <Input data-testid="input-logo-text" value={themeForm.logoText} onChange={(e) => setThemeForm({ ...themeForm, logoText: e.target.value })} maxLength={3} placeholder="e.g. UG" />
                  ) : (
                    <div className="flex items-center gap-2 flex-1">
                      <RemoteImage
                        src={logoPreview || themeForm.logoUrl}
                        alt="Logo"
                        className="h-10 w-auto object-contain"
                        data-testid="img-logo-preview"
                        fallback={themeForm.logoUrl ? <span className="text-xs text-destructive">Logo unavailable</span> : null}
                      />
                      <Button type="button" size="sm" variant="outline" onClick={() => logoInputRef.current?.click()} data-testid="button-upload-logo">
                        <Upload className="w-3.5 h-3.5 mr-1" />
                        {logoFile ? logoFile.name.slice(0, 15) + "…" : "Choose file"}
                      </Button>
                      {themeForm.logoUrl && !logoFile && (
                        <Button type="button" size="sm" variant="ghost" onClick={removeLogo} data-testid="button-remove-logo">
                          <Trash2 className="w-3.5 h-3.5 mr-1" />Remove
                        </Button>
                      )}
                      <input ref={logoInputRef} type="file" accept="image/png,image/jpeg" className="hidden" onChange={(e) => setLogoFile(e.target.files?.[0] || null)} data-testid="input-logo-file" />
                      {logoFile && logoFile.type === "image/jpeg" && (
                        <p className="text-xs text-amber-600 mt-1">Tip: PNG works best for transparent backgrounds</p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <Label>Primary Color</Label>
                <div className="flex gap-2 items-center mt-1">
                  <input type="color" value={themeForm.primaryColor} onChange={(e) => setThemeForm({ ...themeForm, primaryColor: e.target.value })} className="w-10 h-10 rounded border cursor-pointer" data-testid="input-primary-color" />
                  <Input value={themeForm.primaryColor} onChange={(e) => setThemeForm({ ...themeForm, primaryColor: e.target.value })} className="flex-1" />
                </div>
              </div>
              <div>
                <Label>Sidebar Color</Label>
                <div className="flex gap-2 items-center mt-1">
                  <input type="color" value={themeForm.sidebarColor} onChange={(e) => setThemeForm({ ...themeForm, sidebarColor: e.target.value })} className="w-10 h-10 rounded border cursor-pointer" data-testid="input-sidebar-color" />
                  <Input value={themeForm.sidebarColor} onChange={(e) => setThemeForm({ ...themeForm, sidebarColor: e.target.value })} className="flex-1" />
                </div>
              </div>
              <div>
                <Label>Accent Color</Label>
                <div className="flex gap-2 items-center mt-1">
                  <input type="color" value={themeForm.accentColor} onChange={(e) => setThemeForm({ ...themeForm, accentColor: e.target.value })} className="w-10 h-10 rounded border cursor-pointer" data-testid="input-accent-color" />
                  <Input value={themeForm.accentColor} onChange={(e) => setThemeForm({ ...themeForm, accentColor: e.target.value })} className="flex-1" />
                </div>
              </div>
              <div>
                <Label>Button Color <span className="text-xs text-muted-foreground">(defaults to Primary)</span></Label>
                <div className="flex gap-2 items-center mt-1">
                  <input type="color" value={themeForm.buttonColor || themeForm.primaryColor} onChange={(e) => setThemeForm({ ...themeForm, buttonColor: e.target.value })} className="w-10 h-10 rounded border cursor-pointer" data-testid="input-button-color" />
                  <Input value={themeForm.buttonColor} placeholder={themeForm.primaryColor} onChange={(e) => setThemeForm({ ...themeForm, buttonColor: e.target.value })} className="flex-1" />
                </div>
              </div>
            </div>

            <div className="p-4 rounded-lg border bg-muted/30">
              <p className="text-sm font-medium mb-2">Preview</p>
              <div className="flex items-center gap-3 p-3 rounded-md" style={{ backgroundColor: themeForm.sidebarColor }}>
                <div className="w-9 h-9 rounded-md flex items-center justify-center text-white text-sm font-bold" style={{ backgroundColor: themeForm.primaryColor }}>
                  {themeForm.logoText}
                </div>
                <span className="text-white text-sm font-semibold flex-1">{themeForm.appName}</span>
                <span className="px-3 py-1 rounded text-white text-xs font-medium" style={{ backgroundColor: themeForm.buttonColor || themeForm.primaryColor }}>Button</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <Button onClick={saveTheme} data-testid="button-save-theme">Save Theme</Button>
              <Button variant="outline" onClick={resetTheme} data-testid="button-reset-theme">Reset to Defaults</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {isOrgAdmin && (
        <Card>
          <CardContent className="pt-6">
            {!orgSettingsData ? <Skeleton className="h-10 w-full" /> : (
                    <div>
                      <Label className="flex items-center gap-2">
                        <Globe className="w-4 h-4" />
                        Organization Timezone
                      </Label>
                      <Select
                        value={orgSettings.timezone}
                        onValueChange={(v) => {
                          setOrgSettings({ ...orgSettings, timezone: v });
                          updateOrgSettings.mutate({ timezone: v });
                        }}
                      >
                        <SelectTrigger className="w-full mt-1" data-testid="select-timezone">
                          <SelectValue placeholder="Select timezone" />
                        </SelectTrigger>
                        <SelectContent>
                          {commonTimezones.map((tz) => (
                            <SelectItem key={tz} value={tz}>{tz.replace(/_/g, " ")}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground mt-1">Attendance, lectures and reports follow this timezone</p>
                    </div>
            )}
          </CardContent>
        </Card>
      )}

      {isOrgAdmin && <MemberCodeCard />}

      {isOrgAdmin && <OrganizationAssetsCard token={token!} />}

      {isOrgAdmin && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Globe className="w-5 h-5" />
              Email Domains
            </CardTitle>
            <CardDescription>Manage allowed email domains for member account creation</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Input
                data-testid="input-new-domain"
                placeholder="e.g. company.com"
                value={newDomain}
                onChange={(e) => setNewDomain(e.target.value.replace(/^@/, "").toLowerCase())}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    const d = newDomain.trim().replace(/^@/, "").toLowerCase();
                    if (d && !allowedDomains.includes(d)) {
                      updateDomains.mutate([...allowedDomains, d]);
                      setNewDomain("");
                    }
                  }
                }}
              />
              <Button
                type="button"
                data-testid="button-add-domain"
                disabled={updateDomains.isPending || !newDomain.trim()}
                onClick={() => {
                  const d = newDomain.trim().replace(/^@/, "").toLowerCase();
                  if (d && !allowedDomains.includes(d)) {
                    updateDomains.mutate([...allowedDomains, d]);
                    setNewDomain("");
                  }
                }}
              >
                <Plus className="w-4 h-4 mr-1" />
                Add
              </Button>
            </div>
            {allowedDomains.length === 0 ? (
              <p className="text-sm text-muted-foreground">No domains added yet. Add a domain above to enable domain-based email creation.</p>
            ) : (
              <div className="space-y-2">
                {allowedDomains.map((d) => (
                  <div key={d} className="flex items-center justify-between px-3 py-2 rounded-md border bg-muted/30" data-testid={`domain-item-${d}`}>
                    <span className="text-sm font-mono">@{d}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-destructive hover:text-destructive"
                      data-testid={`button-delete-domain-${d}`}
                      disabled={updateDomains.isPending}
                      onClick={() => updateDomains.mutate(allowedDomains.filter((x) => x !== d))}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
        </TabsContent>

        <TabsContent value="attendance" className="space-y-6 mt-4">
      {canManagePolicy && (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Settings className="w-5 h-5" />
                Attendance Settings
              </CardTitle>
              <CardDescription>Shared settings that apply across all attendance sessions</CardDescription>
            </CardHeader>
            <CardContent>
              {policiesLoading ? (
                <Skeleton className="h-24 w-full" />
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2 p-4 rounded-md border bg-card">
                    <div>
                      <p className="text-sm font-medium">Attendance Policy</p>
                      <p className="text-xs text-muted-foreground">
                        {orgSettings.attendancePolicyEnabled
                          ? "Policy is active — attendance rules are enforced"
                          : "Policy is disabled — members cannot mark attendance"}
                      </p>
                    </div>
                    <Switch
                      checked={orgSettings.attendancePolicyEnabled}
                      onCheckedChange={(v) => {
                        setOrgSettings({ ...orgSettings, attendancePolicyEnabled: v });
                        updateOrgSettings.mutate({ attendancePolicyEnabled: v });
                      }}
                      data-testid="switch-policy-enabled"
                    />
                  </div>
                  <div className="p-3 rounded-md bg-muted/40 border text-xs text-muted-foreground space-y-1">
                    <p className="font-medium text-foreground">What is Attendance Policy?</p>
                    <p>Attendance Policy defines the rules for marking attendance in your organization, including:</p>
                    <ul className="list-disc list-inside space-y-0.5 mt-1">
                      <li>Allowed check-in time window</li>
                      <li>Late marking rules and thresholds</li>
                      <li>Auto absent rules (when cutoff is exceeded)</li>
                      <li>Working hours calculation for each session</li>
                    </ul>
                  </div>

                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Clock className="w-5 h-5" />
                    Attendance Sessions
                  </CardTitle>
                  <CardDescription>Define time slots/sessions for attendance tracking</CardDescription>
                </div>
                <Button size="sm" onClick={openNewSession} data-testid="button-add-session">
                  <Plus className="w-4 h-4 mr-1" />
                  Add Session
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {policiesLoading ? (
                <Skeleton className="h-32 w-full" />
              ) : !policies || policies.length === 0 ? (
                <div className="py-8 text-center">
                  <Clock className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
                  <p className="text-muted-foreground mb-3">No attendance sessions configured</p>
                  <Button onClick={openNewSession} data-testid="button-add-first-session">
                    <Plus className="w-4 h-4 mr-1" />
                    Create First Session
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {policies.map((p: any) => (
                    <div
                      key={p._id}
                      className="flex items-start justify-between gap-4 p-4 rounded-lg border bg-card"
                      data-testid={`card-session-${p._id}`}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <p className="font-medium text-sm" data-testid={`text-session-name-${p._id}`}>{p.name}</p>
                          <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded">
                            {formatTime12(p.startTime)} — {formatTime12(p.endTime)}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                          <span>Late after: {formatTime12(p.lateThreshold)}</span>
                          <span>Cutoff: {formatTime12(p.attendanceCutoffTime)}</span>
                          <span>Auto-approval: {formatTime12(p.autoApprovalTime)}</span>
                          <span>Auto-absent: {p.autoAbsentEnabled ? "On" : "Off"}</span>
                        </div>
                        <div className="flex items-center gap-2 mt-2">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs"
                            onClick={() => openAssignDialog(p)}
                            data-testid={`button-assign-members-${p._id}`}
                          >
                            <UserPlus className="w-3.5 h-3.5 mr-1" />
                            Assign Members
                          </Button>
                          {p.assignedMembers && p.assignedMembers.length > 0 ? (
                            <Badge variant="secondary" className="text-xs" data-testid={`badge-assigned-count-${p._id}`}>
                              <Users className="w-3 h-3 mr-1" />
                              {p.assignedMembers.length} assigned
                            </Badge>
                          ) : (
                            <span className="text-xs text-muted-foreground">All members (no filter)</span>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-1 shrink-0">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openEditSession(p)}
                          data-testid={`button-edit-session-${p._id}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:text-destructive"
                          onClick={() => setDeleteConfirmId(p._id)}
                          data-testid={`button-delete-session-${p._id}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {isOrgAdmin && <LocationSetupCard token={token!} />}
        </TabsContent>

        <TabsContent value="leave" className="space-y-6 mt-4">
      {isOrgAdmin && <LeaveVisibilityCard />}
        </TabsContent>

        <TabsContent value="notifications" className="space-y-6 mt-4">
      {isOrgAdmin && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <MessageCircle className="w-5 h-5 text-green-600" />
              WhatsApp Configuration
            </CardTitle>
            <CardDescription>
              Configure the official WhatsApp number for sending attendance notifications
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={(e) => { e.preventDefault(); saveWhatsappConfig.mutate(whatsappForm); }}
              className="space-y-4"
            >
              <div>
                <Label>Official WhatsApp Sender Number</Label>
                <Input
                  type="tel"
                  data-testid="input-whatsapp-sender"
                  value={whatsappForm.whatsappSenderNumber}
                  onChange={(e) => setWhatsappForm({ ...whatsappForm, whatsappSenderNumber: e.target.value })}
                  placeholder="e.g. +91 98765 43210"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  This is the organization's WhatsApp number from which notifications will be sent
                </p>
              </div>

              <div>
                <Label className="flex items-center gap-2 text-green-700 dark:text-green-400">
                  Present Template
                </Label>
                <textarea
                  className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  data-testid="input-whatsapp-present-template"
                  value={whatsappForm.whatsappPresentTemplate}
                  onChange={(e) => setWhatsappForm({ ...whatsappForm, whatsappPresentTemplate: e.target.value })}
                  placeholder="Leave empty for default. E.g: Hi {name}, your attendance at {org} on {date} has been marked as {status}."
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Message sent when attendance is marked as Present/Late/Pending
                </p>
              </div>

              <div>
                <Label className="flex items-center gap-2 text-red-600 dark:text-red-400">
                  Absent Template
                </Label>
                <textarea
                  className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  data-testid="input-whatsapp-absent-template"
                  value={whatsappForm.whatsappAbsentTemplate}
                  onChange={(e) => setWhatsappForm({ ...whatsappForm, whatsappAbsentTemplate: e.target.value })}
                  placeholder="Leave empty for default. E.g: Hi {name}, you were marked Absent at {org} on {date}. Please contact your admin."
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Message sent when attendance is marked as Absent
                </p>
              </div>

              <p className="text-xs text-muted-foreground">
                Available placeholders: {"{name}"}, {"{status}"}, {"{date}"}, {"{time}"}, {"{org}"}
              </p>

              <div className="p-3 rounded-md bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800">
                <p className="text-sm font-medium text-green-700 dark:text-green-400 mb-1">How it works</p>
                <ul className="text-xs text-green-600 dark:text-green-500 space-y-1">
                  <li>• When a student marks attendance, a notification is automatically created</li>
                  <li>• Go to the WhatsApp page in the sidebar to view and send pending notifications</li>
                  <li>• Click "Send" to open WhatsApp with the pre-composed message</li>
                  <li>• Notifications are sent to both student and parent WhatsApp numbers</li>
                </ul>
              </div>

              <Button type="submit" disabled={saveWhatsappConfig.isPending} data-testid="button-save-whatsapp">
                {saveWhatsappConfig.isPending ? "Saving..." : "Save WhatsApp Config"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <SoundSettingsCard />
        </TabsContent>

        <TabsContent value="features" className="space-y-6 mt-4">
      {isOrgAdmin && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <MessageCircle className="w-5 h-5" />
              Feature Toggles
            </CardTitle>
            <CardDescription>Enable or disable platform features for all members of your organization</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {lockedFeatures.length > 0 && (
              <p className="text-xs text-muted-foreground rounded-md border bg-muted/40 p-2" data-testid="text-locked-features">
                Switches that are greyed out were turned off by the platform administrator. Ask them to turn the feature back on.
              </p>
            )}
            <div className="flex items-center justify-between py-2 border-b">
              <div>
                <p className="font-medium text-sm">CRM</p>
                <p className="text-xs text-muted-foreground">Leads, telecalling, follow-ups and lead sources</p>
              </div>
              <Switch
                data-testid="switch-crm-enabled"
                checked={(user?.organizationId as { features?: Record<string, boolean> } | undefined)?.features?.crm !== false}
                disabled={updateAcademyFeature.isPending || isLocked("crm")}
                onCheckedChange={(enabled) => updateAcademyFeature.mutate({ feature: "crm", enabled })}
              />
            </div>
            {(user?.organizationId as { type?: string } | undefined)?.type === "academy" && ACADEMY_FEATURES.map(({ key, label, hint }) => (
              <div className="flex items-center justify-between" key={key}>
                <div>
                  <p className="font-medium text-sm">{label}</p>
                  <p className="text-xs text-muted-foreground">{hint}</p>
                </div>
                <Switch
                  data-testid={`switch-${key}-enabled`}
                  checked={(user?.organizationId as { features?: Record<string, boolean> } | undefined)?.features?.[key] !== false}
                  disabled={updateAcademyFeature.isPending || isLocked(key)}
                  onCheckedChange={(enabled) => updateAcademyFeature.mutate({ feature: key, enabled })}
                />
              </div>
            ))}
          </CardContent>
        </Card>
      )}
        </TabsContent>

        <TabsContent value="data-storage" className="space-y-6 mt-4">
      {isOrgAdmin && <DatabaseCard />}
      {isOrgAdmin && <StorageCard />}
        </TabsContent>

        <TabsContent value="account" className="space-y-6 mt-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Shield className="w-5 h-5" />
            Change Password
          </CardTitle>
          <CardDescription>Update your account password</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePasswordSubmit} className="space-y-4 max-w-md">
            <div>
              <Label>Current Password</Label>
              <div className="relative">
                <Input
                  type={showCurrentPassword ? "text" : "password"}
                  data-testid="input-current-password"
                  value={passwordForm.currentPassword}
                  onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                  required
                  className="pr-10"
                />
                <Button type="button" variant="ghost" size="icon" className="absolute right-0 top-0 h-full w-10 flex items-center justify-center" onClick={() => setShowCurrentPassword(!showCurrentPassword)}>
                  {showCurrentPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>
            <div>
              <Label>New Password</Label>
              <div className="relative">
                <Input
                  type={showNewPassword ? "text" : "password"}
                  data-testid="input-new-password"
                  value={passwordForm.newPassword}
                  onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                  required
                  minLength={6}
                  className="pr-10"
                />
                <Button type="button" variant="ghost" size="icon" className="absolute right-0 top-0 h-full w-10 flex items-center justify-center" onClick={() => setShowNewPassword(!showNewPassword)}>
                  {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>
            <div>
              <Label>Confirm New Password</Label>
              <div className="relative">
                <Input
                  type={showConfirmPassword ? "text" : "password"}
                  data-testid="input-confirm-password"
                  value={passwordForm.confirmPassword}
                  onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                  required
                  minLength={6}
                  className="pr-10"
                />
                <Button type="button" variant="ghost" size="icon" className="absolute right-0 top-0 h-full w-10 flex items-center justify-center" onClick={() => setShowConfirmPassword(!showConfirmPassword)}>
                  {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>
            <Button type="submit" disabled={changePassword.isPending} data-testid="button-change-password">
              {changePassword.isPending ? "Changing..." : "Change Password"}
            </Button>
          </form>
        </CardContent>
      </Card>
        </TabsContent>


        {isOrgAdmin && (
          <>
            <TabsContent value="doc-templates">
              <div className="-mx-6 -mb-6">
                <DocumentTemplatesPage />
              </div>
            </TabsContent>
            <TabsContent value="roles-permissions">
              <div className="-mx-6 -mb-6">
                {orgType === "academy" && <RoleCleanupCard />}
                <RolesPermissionsPage />
              </div>
            </TabsContent>
            {orgType !== "academy" && (
              <TabsContent value="salary-setup">
                <div className="-mx-6 -mb-6">
                  <SalarySetupPage />
                </div>
              </TabsContent>
            )}
          </>
        )}
      </Tabs>

      <Dialog open={sessionDialogOpen} onOpenChange={setSessionDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingSession ? "Edit Session" : "New Attendance Session"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSessionSubmit} className="space-y-4">
            <div>
              <Label>Session Name</Label>
              <Input
                data-testid="input-session-name"
                value={sessionForm.name}
                onChange={(e) => setSessionForm({ ...sessionForm, name: e.target.value })}
                placeholder="e.g. Morning Session, Afternoon Class"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Start Time</Label>
                <Input
                  type="time"
                  data-testid="input-session-start"
                  value={sessionForm.startTime}
                  onChange={(e) => setSessionForm({ ...sessionForm, startTime: e.target.value })}
                />
              </div>
              <div>
                <Label>End Time</Label>
                <Input
                  type="time"
                  data-testid="input-session-end"
                  value={sessionForm.endTime}
                  onChange={(e) => setSessionForm({ ...sessionForm, endTime: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Late Threshold</Label>
                <Input
                  type="time"
                  data-testid="input-session-late"
                  value={sessionForm.lateThreshold}
                  onChange={(e) => setSessionForm({ ...sessionForm, lateThreshold: e.target.value })}
                />
                <p className="text-xs text-muted-foreground mt-1">After this, marked late</p>
              </div>
              <div>
                <Label>Cutoff Time</Label>
                <Input
                  type="time"
                  data-testid="input-session-cutoff"
                  value={sessionForm.attendanceCutoffTime}
                  onChange={(e) => setSessionForm({ ...sessionForm, attendanceCutoffTime: e.target.value })}
                />
                <p className="text-xs text-muted-foreground mt-1">After this, can't mark</p>
              </div>
            </div>
            <div>
              <Label>Auto Approval Time</Label>
              <Input
                type="time"
                data-testid="input-session-auto-approval"
                value={sessionForm.autoApprovalTime}
                onChange={(e) => setSessionForm({ ...sessionForm, autoApprovalTime: e.target.value })}
              />
            </div>
            <div className="flex items-center justify-between gap-2 p-3 rounded-md bg-muted/30">
              <div>
                <p className="text-sm font-medium">Auto Absent</p>
                <p className="text-xs text-muted-foreground">Auto-mark absent if not marked by cutoff</p>
              </div>
              <Switch
                checked={sessionForm.autoAbsentEnabled}
                onCheckedChange={(v) => setSessionForm({ ...sessionForm, autoAbsentEnabled: v })}
                data-testid="switch-session-auto-absent"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSessionDialogOpen(false)}>Cancel</Button>
              <Button
                type="submit"
                disabled={createSession.isPending || updateSession.isPending}
                data-testid="button-save-session"
              >
                {(createSession.isPending || updateSession.isPending) ? "Saving..." : editingSession ? "Update" : "Create"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteConfirmId} onOpenChange={() => setDeleteConfirmId(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Session</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Are you sure you want to delete this attendance session? Existing attendance records for this session will be preserved.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirmId(null)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() => deleteConfirmId && deleteSession.mutate(deleteConfirmId)}
              disabled={deleteSession.isPending}
              data-testid="button-confirm-delete-session"
            >
              {deleteSession.isPending ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={assignDialogOpen} onOpenChange={(open) => { if (!open) { setAssignDialogOpen(false); setAssigningPolicy(null); } }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="w-5 h-5" />
              Assign Members — {assigningPolicy?.name}
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Select the members who should appear for attendance in this session. If none are selected, all members will be shown.
          </p>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium">{selectedMembers.length} selected</span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs"
                onClick={() => setSelectedMembers(assignableMembers.map((m: any) => m._id))}
                data-testid="button-select-all-members"
              >
                Select All
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs"
                onClick={() => setSelectedMembers([])}
                data-testid="button-clear-all-members"
              >
                Clear All
              </Button>
            </div>
          </div>
          <div className="max-h-[300px] overflow-y-auto border rounded-md divide-y">
            {assignableMembers.length === 0 ? (
              <p className="p-4 text-sm text-muted-foreground text-center">No members found</p>
            ) : (
              assignableMembers.map((m: any) => (
                <label
                  key={m._id}
                  className="flex items-center gap-3 px-3 py-2.5 hover:bg-muted/50 cursor-pointer"
                  data-testid={`label-member-${m._id}`}
                >
                  <Checkbox
                    checked={selectedMembers.includes(m._id)}
                    onCheckedChange={() => toggleMember(m._id)}
                    data-testid={`checkbox-member-${m._id}`}
                  />
                  <div className="flex-1 min-w-0">
                    <span className="text-sm font-medium">{m.firstName} {m.lastName}</span>
                    <span className="text-xs text-muted-foreground ml-2">@{m.username}</span>
                  </div>
                  <Badge variant="secondary" className="text-[10px] capitalize shrink-0">{m.role}</Badge>
                </label>
              ))
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setAssignDialogOpen(false); setAssigningPolicy(null); }}>Cancel</Button>
            <Button
              onClick={() => assigningPolicy && updateAssignedMembers.mutate({ id: assigningPolicy._id, assignedMembers: selectedMembers })}
              disabled={updateAssignedMembers.isPending}
              data-testid="button-save-assignments"
            >
              {updateAssignedMembers.isPending ? "Saving..." : "Save Assignments"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
