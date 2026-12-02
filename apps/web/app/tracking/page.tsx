"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useRef,
  type FormEvent,
  type ReactNode,
} from "react";

import {
  Activity,
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Clock,
  Filter,
  Gauge,
  History,
  Loader2,
  MapPin,
  Navigation,
  Plus,
  RefreshCw,
  Route,
  Search,
  Send,
  Truck,
  X,
  Radio,
  Eye,
  type LucideIcon,
} from "lucide-react";

import DashboardHeader from "../../components/dashboard/DashboardHeader";
import DashboardSidebar from "../../components/dashboard/DashboardSidebar";
import { useSidebar } from "@/context/SidebarContext";
import "leaflet/dist/leaflet.css";

const configuredApiBase = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000"
).replace(/\/+$/, "");

const API_BASE = /\/api$/i.test(configuredApiBase)
  ? configuredApiBase
  : `${configuredApiBase}/api`;

const TOKEN_KEY = "fleetflow_token";
const PAGE_SIZE = 10;

interface TrackingLocation {
  _id?: string;
  id?: string;
  vehicleId: string;
  tripId?: string | null;
  latitude: number;
  longitude: number;
  speed?: number;
  heading?: number;
  altitude?: number;
  accuracy?: number;
  recordedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

type TrackingForm = {
  vehicleId: string;
  tripId: string;
  latitude: string;
  longitude: string;
  speed: string;
  heading: string;
};

type ModalType = "location" | "details" | null;

type FilterType = "all" | "withTrip" | "withoutTrip";

const EMPTY_FORM: TrackingForm = {
  vehicleId: "",
  tripId: "",
  latitude: "",
  longitude: "",
  speed: "0",
  heading: "0",
};

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500";

const primaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60";

const secondaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800";

function getLocationId(location: TrackingLocation): string {
  return String(location._id || location.id || "");
}

function normalizeLocation(value: unknown): TrackingLocation {
  const raw =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};

  return {
    ...raw,
    _id: raw._id != null ? String(raw._id) : undefined,
    id: raw.id != null ? String(raw.id) : undefined,
    vehicleId: String(raw.vehicleId ?? ""),
    tripId: raw.tripId != null ? String(raw.tripId) : null,
    latitude: Number(raw.latitude ?? 0),
    longitude: Number(raw.longitude ?? 0),
    speed: Number(raw.speed ?? 0),
    heading: Number(raw.heading ?? 0),
    altitude: raw.altitude != null ? Number(raw.altitude) : undefined,
    accuracy: raw.accuracy != null ? Number(raw.accuracy) : undefined,
    recordedAt: typeof raw.recordedAt === "string" ? raw.recordedAt : undefined,
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : undefined,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : undefined,
  } as TrackingLocation;
}

function getLocationList(payload: unknown): TrackingLocation[] {
  if (Array.isArray(payload)) {
    return payload.map(normalizeLocation);
  }

  if (!payload || typeof payload !== "object") return [];

  const raw = payload as Record<string, unknown>;

  for (const key of [
    "data",
    "locations",
    "history",
    "results",
    "items",
    "route",
  ]) {
    const candidate = raw[key];

    if (Array.isArray(candidate)) {
      return candidate.map(normalizeLocation);
    }

    if (candidate && typeof candidate === "object") {
      const nested = candidate as Record<string, unknown>;

      for (const nestedKey of [
        "locations",
        "history",
        "results",
        "items",
        "route",
      ]) {
        if (Array.isArray(nested[nestedKey])) {
          return (nested[nestedKey] as unknown[]).map(normalizeLocation);
        }
      }

      if (nested.latitude !== undefined && nested.longitude !== undefined) {
        return [normalizeLocation(nested)];
      }
    }
  }

  if (raw.latitude !== undefined && raw.longitude !== undefined) {
    return [normalizeLocation(raw)];
  }

  return [];
}

function formatDate(value?: string | null): string {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
        {label}
        {required && <span className="ml-1 text-red-500">*</span>}
      </span>
      {children}
    </label>
  );
}

function StatCard({
  title,
  value,
  description,
  icon: Icon,
  iconClass,
}: {
  title: string;
  value: string | number;
  description: string;
  icon: LucideIcon;
  iconClass: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
            {title}
          </p>

          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {value}
          </p>

          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {description}
          </p>
        </div>

        <div className={`rounded-xl p-3 ${iconClass}`}>
          <Icon size={21} />
        </div>
      </div>
    </div>
  );
}

function FieldValue({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
        {label}
      </p>
      <p className="mt-2 break-words text-sm font-medium text-slate-900 dark:text-white">
        {value}
      </p>
    </div>
  );
}

export default function TrackingPage() {
  const { collapsed } = useSidebar();

  const [locations, setLocations] = useState<TrackingLocation[]>([]);
  const [history, setHistory] = useState<TrackingLocation[]>([]);
  const [tripRoute, setTripRoute] = useState<TrackingLocation[]>([]);

  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [routeLoading, setRouteLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterType>("all");
  const [page, setPage] = useState(1);

  const [vehicleId, setVehicleId] = useState("");
  const [tripId, setTripId] = useState("");

  const [modal, setModal] = useState<ModalType>(null);
  const [selectedLocation, setSelectedLocation] =
    useState<TrackingLocation | null>(null);

  // Live map state
  const [selectedVehicleId, setSelectedVehicleId] = useState("");
  const [mapReady, setMapReady] = useState(false);
  const [autoFollow, setAutoFollow] = useState(true);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const leafletRef = useRef<any>(null);
  const markersRef = useRef<Record<string, any>>({});
  const routeLineRef = useRef<any>(null);

  const [form, setForm] = useState<TrackingForm>(EMPTY_FORM);

  // API request helper
  const request = useCallback(
    async (path: string, options: RequestInit = {}) => {
      const token =
        typeof window !== "undefined"
          ? window.localStorage.getItem(TOKEN_KEY)
          : null;

      const headers = new Headers(options.headers);

      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
      }

      if (options.body && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }

      const response = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers,
      });

      const responseText = await response.text();

      let payload: unknown = null;

      if (responseText) {
        try {
          payload = JSON.parse(responseText);
        } catch {
          payload = responseText;
        }
      }

      if (!response.ok) {
        let message = `Request failed (${response.status}).`;

        if (payload && typeof payload === "object") {
          const raw = payload as Record<string, unknown>;

          if (typeof raw.message === "string") {
            message = raw.message;
          } else if (typeof raw.error === "string") {
            message = raw.error;
          }
        }

        throw new Error(message);
      }

      return payload;
    },
    [],
  );

  // Fetch live locations
  const fetchLiveLocations = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      if (!silent) setError("");

      try {
        const response = await request("/tracking/vehicles/live");
        setLocations(getLocationList(response));
      } catch (err) {
        if (!silent) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load live vehicle locations.",
          );
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [request],
  );

  useEffect(() => {
    void fetchLiveLocations();

    // Refresh GPS positions without reloading the whole records table.
    const interval = window.setInterval(() => {
      void fetchLiveLocations(true);
    }, 5000);

    return () => window.clearInterval(interval);
  }, [fetchLiveLocations]);

  // Initialize the interactive OpenStreetMap map.
  useEffect(() => {
    let cancelled = false;

    const initializeMap = async () => {
      if (!mapContainerRef.current || mapRef.current) return;

      const L = await import("leaflet");
      if (cancelled || !mapContainerRef.current) return;

      leafletRef.current = L;

      const map = L.map(mapContainerRef.current, {
        center: [31.5204, 74.3587],
        zoom: 6,
        zoomControl: false,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);

      L.control.zoom({ position: "bottomright" }).addTo(map);
      mapRef.current = map;
      setMapReady(true);
    };

    void initializeMap();

    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markersRef.current = {};
        routeLineRef.current = null;
      }
    };
  }, []);

  // Keep one marker per vehicle and move it when fresh GPS coordinates arrive.
  useEffect(() => {
    if (!mapReady || !mapRef.current || !leafletRef.current) return;

    const L = leafletRef.current;
    const map = mapRef.current;
    const latestByVehicle = new Map<string, TrackingLocation>();

    for (const location of locations) {
      if (!location.vehicleId) continue;
      const previous = latestByVehicle.get(location.vehicleId);
      const currentTime = new Date(
        location.recordedAt || location.createdAt || 0,
      ).getTime();
      const previousTime = previous
        ? new Date(previous.recordedAt || previous.createdAt || 0).getTime()
        : -1;

      if (!previous || currentTime >= previousTime) {
        latestByVehicle.set(location.vehicleId, location);
      }
    }

    const activeIds = new Set(latestByVehicle.keys());

    Object.entries(markersRef.current).forEach(([id, marker]) => {
      if (!activeIds.has(id)) {
        map.removeLayer(marker);
        delete markersRef.current[id];
      }
    });

    latestByVehicle.forEach((location, id) => {
      const position: [number, number] = [
        location.latitude,
        location.longitude,
      ];

      const icon = L.divIcon({
        className: "fleetflow-map-marker",
        html: `<div style="width:40px;height:40px;border:3px solid white;border-radius:50%;background:#2563eb;box-shadow:0 3px 12px rgba(15,23,42,.35);display:flex;align-items:center;justify-content:center;color:white;font-size:19px;">🚚</div>`,
        iconSize: [40, 40],
        iconAnchor: [20, 20],
      });

      if (markersRef.current[id]) {
        markersRef.current[id].setLatLng(position);
        markersRef.current[id].setIcon(icon);
      } else {
        markersRef.current[id] = L.marker(position, { icon }).addTo(map);
      }

      markersRef.current[id].bindPopup(
        `<strong>Vehicle:</strong> ${String(id).replace(/[&<>"']/g, "")}<br/><strong>Speed:</strong> ${Number(location.speed || 0)} km/h`,
      );

      if (selectedVehicleId === id && autoFollow) {
        map.panTo(position, { animate: true, duration: 0.6 });
      }
    });

    if (selectedVehicleId && history.length > 1) {
      const points = history
        .filter(
          (point) =>
            Number.isFinite(point.latitude) && Number.isFinite(point.longitude),
        )
        .map((point) => [point.latitude, point.longitude] as [number, number]);

      if (routeLineRef.current) {
        map.removeLayer(routeLineRef.current);
        routeLineRef.current = null;
      }

      if (points.length > 1) {
        routeLineRef.current = L.polyline(points, {
          color: "#2563eb",
          weight: 5,
          opacity: 0.8,
        }).addTo(map);
      }
    } else if (routeLineRef.current) {
      map.removeLayer(routeLineRef.current);
      routeLineRef.current = null;
    }
  }, [locations, mapReady, selectedVehicleId, autoFollow, history]);

  // Focus the selected vehicle on the map.
  useEffect(() => {
    if (!mapReady || !selectedVehicleId || !mapRef.current) return;
    const selected = locations.find(
      (location) => location.vehicleId === selectedVehicleId,
    );
    if (selected) {
      mapRef.current.setView([selected.latitude, selected.longitude], 15, {
        animate: true,
      });
      markersRef.current[selectedVehicleId]?.openPopup();
    }
  }, [selectedVehicleId, mapReady, locations]);

  // Vehicle latest location
  const fetchVehicleLocation = async () => {
    if (!vehicleId.trim()) {
      setError("Please enter a Vehicle ID.");
      return;
    }

    setHistoryLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await request(
        `/tracking/vehicles/${encodeURIComponent(vehicleId.trim())}/location`,
      );

      setHistory(getLocationList(response));
      setSuccess("Vehicle location retrieved successfully.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to retrieve vehicle location.",
      );
    } finally {
      setHistoryLoading(false);
    }
  };

  // Vehicle location history
  const fetchVehicleHistory = async () => {
    if (!vehicleId.trim()) {
      setError("Please enter a Vehicle ID.");
      return;
    }

    setHistoryLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await request(
        `/tracking/vehicles/${encodeURIComponent(vehicleId.trim())}/history`,
      );

      setHistory(getLocationList(response));
      setSelectedVehicleId(vehicleId.trim());
      setSuccess("Vehicle tracking history loaded successfully.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to retrieve vehicle history.",
      );
    } finally {
      setHistoryLoading(false);
    }
  };

  // Trip route
  const fetchTripRoute = async () => {
    if (!tripId.trim()) {
      setError("Please enter a Trip ID.");
      return;
    }

    setRouteLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await request(
        `/tracking/trips/${encodeURIComponent(tripId.trim())}/route`,
      );

      setTripRoute(getLocationList(response));
      setSuccess("Trip route retrieved successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to retrieve trip route.",
      );
    } finally {
      setRouteLoading(false);
    }
  };

  // Submit GPS location
  const handleSubmitLocation = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const latitude = Number(form.latitude);
    const longitude = Number(form.longitude);
    const speed = Number(form.speed);
    const heading = Number(form.heading);

    if (!form.vehicleId.trim()) {
      setError("Vehicle ID is required.");
      return;
    }

    if (
      !form.latitude.trim() ||
      !form.longitude.trim() ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180 ||
      !Number.isFinite(speed) ||
      speed < 0 ||
      !Number.isFinite(heading) ||
      heading < 0 ||
      heading > 360
    ) {
      setError("Please provide valid GPS coordinates, speed and heading.");
      return;
    }

    setSubmitting(true);
    setError("");
    setSuccess("");

    try {
      const body: Record<string, string | number> = {
        vehicleId: form.vehicleId.trim(),
        latitude,
        longitude,
        speed,
        heading,
      };

      if (form.tripId.trim()) {
        body.tripId = form.tripId.trim();
      }

      await request("/tracking/location", {
        method: "POST",
        body: JSON.stringify(body),
      });

      setModal(null);
      setForm(EMPTY_FORM);
      setSelectedVehicleId(form.vehicleId.trim());
      setSuccess("GPS location submitted successfully.");

      await fetchLiveLocations();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to submit GPS location.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  function openLocationModal() {
    setError("");
    setSuccess("");
    setForm({
      ...EMPTY_FORM,
      vehicleId,
      tripId,
    });
    setModal("location");
  }

  function closeModal() {
    if (submitting) return;
    setModal(null);
    setSelectedLocation(null);
  }

  function updateForm<K extends keyof TrackingForm>(
    key: K,
    value: TrackingForm[K],
  ) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function openMap(location: TrackingLocation) {
    window.open(
      `https://www.google.com/maps?q=${location.latitude},${location.longitude}`,
      "_blank",
      "noopener,noreferrer",
    );
  }

  function clearNotifications() {
    setError("");
    setSuccess("");
  }

  // Search and filtering
  const filteredLocations = useMemo(() => {
    const term = search.trim().toLowerCase();

    return locations.filter((location) => {
      const matchesSearch =
        !term ||
        [
          location.vehicleId,
          location.tripId,
          location.latitude,
          location.longitude,
        ].some((value) =>
          String(value ?? "")
            .toLowerCase()
            .includes(term),
        );

      const matchesFilter =
        filter === "all" ||
        (filter === "withTrip" && Boolean(location.tripId)) ||
        (filter === "withoutTrip" && !location.tripId);

      return matchesSearch && matchesFilter;
    });
  }, [locations, search, filter]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredLocations.length / PAGE_SIZE),
  );

  const paginatedLocations = useMemo(
    () => filteredLocations.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filteredLocations, page],
  );

  useEffect(() => {
    setPage(1);
  }, [search, filter]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  // Statistics
  const stats = useMemo(() => {
    const vehicles = new Set(
      locations.map((location) => location.vehicleId).filter(Boolean),
    );

    const averageSpeed =
      locations.length > 0
        ? locations.reduce(
            (total, location) => total + (location.speed || 0),
            0,
          ) / locations.length
        : 0;

    const tripLocations = locations.filter((location) =>
      Boolean(location.tripId),
    ).length;

    return {
      total: locations.length,
      vehicles: vehicles.size,
      averageSpeed: averageSpeed.toFixed(1),
      tripLocations,
    };
  }, [locations]);

  // Reusable location table
  function LocationTable({ data }: { data: TrackingLocation[] }) {
    return (
      <div className="overflow-x-auto">
        <table className="w-full min-w-[850px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-950/60">
            <tr>
              <th className="px-5 py-4">Vehicle</th>
              <th className="px-5 py-4">Coordinates</th>
              <th className="px-5 py-4">Speed</th>
              <th className="px-5 py-4">Trip ID</th>
              <th className="px-5 py-4">Recorded At</th>
              <th className="px-5 py-4 text-right">Actions</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.map((location, index) => {
              const id = getLocationId(location);

              return (
                <tr
                  key={id || `${location.vehicleId}-${index}`}
                  className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                >
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-400/10 dark:text-blue-400">
                        <Truck size={17} />
                      </div>

                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {location.vehicleId || "—"}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          GPS Record
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="px-5 py-4">
                    <p className="font-medium text-slate-700 dark:text-slate-300">
                      {location.latitude}, {location.longitude}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {location.heading ?? 0}° heading
                    </p>
                  </td>

                  <td className="px-5 py-4 text-slate-600 dark:text-slate-300">
                    <span className="inline-flex items-center gap-2">
                      <Gauge size={15} className="text-slate-400" />
                      {location.speed ?? 0} km/h
                    </span>
                  </td>

                  <td className="px-5 py-4 text-slate-500 dark:text-slate-400">
                    {location.tripId || "—"}
                  </td>

                  <td className="whitespace-nowrap px-5 py-4 text-slate-500 dark:text-slate-400">
                    {formatDate(location.recordedAt || location.createdAt)}
                  </td>

                  <td className="px-5 py-4">
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        title="View details"
                        onClick={() => {
                          clearNotifications();
                          setSelectedLocation(location);
                          setModal("details");
                        }}
                        className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-blue-600 dark:hover:bg-slate-800"
                      >
                        <Eye size={16} />
                      </button>

                      <button
                        type="button"
                        title="View on Google Maps"
                        onClick={() => openMap(location)}
                        className="rounded-lg p-2 text-blue-600 transition hover:bg-blue-50 dark:hover:bg-blue-400/10"
                      >
                        <MapPin size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}

            {data.length === 0 && (
              <tr>
                <td colSpan={6} className="px-5 py-14 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800">
                    <MapPin size={26} />
                  </div>

                  <h3 className="mt-4 font-semibold text-slate-900 dark:text-white">
                    No tracking records found
                  </h3>

                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    GPS location records will appear here when available.
                  </p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <DashboardSidebar />

      <div
        className={`min-h-screen transition-[margin] duration-300 ${
          collapsed ? "lg:pl-[80px]" : "lg:pl-[270px]"
        }`}
      >
        <DashboardHeader />

        <main className="mx-auto max-w-[1600px] p-4 sm:p-6 lg:p-8">
          {/* Page Header */}
          <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <div className="mb-2 flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                <Truck size={16} />
                <span>Fleet Management</span>
                <ChevronRight size={14} />
                <span className="text-slate-700 dark:text-slate-200">
                  Tracking
                </span>
              </div>

              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                Vehicle Tracking
              </h1>

              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                Monitor vehicle GPS locations, tracking history, and trip routes
                in one place.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  clearNotifications();
                  void fetchLiveLocations();
                }}
                disabled={loading}
                className={secondaryButtonClass}
              >
                <RefreshCw
                  size={16}
                  className={loading ? "animate-spin" : ""}
                />
                Refresh
              </button>

              <button
                type="button"
                onClick={openLocationModal}
                className={primaryButtonClass}
              >
                <Plus size={17} />
                Submit GPS Location
              </button>
            </div>
          </div>

          {/* Notifications */}
          {error && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300"
            >
              <AlertCircle size={19} className="mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1">{error}</div>

              <button
                type="button"
                onClick={() => setError("")}
                aria-label="Dismiss error"
                className="rounded-lg p-1 hover:bg-red-100 dark:hover:bg-red-900/40"
              >
                <X size={16} />
              </button>
            </div>
          )}

          {success && (
            <div
              role="status"
              className="mb-5 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300"
            >
              <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1">{success}</div>

              <button
                type="button"
                onClick={() => setSuccess("")}
                aria-label="Dismiss success"
                className="rounded-lg p-1 hover:bg-emerald-100 dark:hover:bg-emerald-900/40"
              >
                <X size={16} />
              </button>
            </div>
          )}

          {/* Statistics */}
          <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="GPS Records"
              value={stats.total}
              description="Available location records"
              icon={Activity}
              iconClass="bg-blue-50 text-blue-600 dark:bg-blue-400/10 dark:text-blue-400"
            />

            <StatCard
              title="Tracked Vehicles"
              value={stats.vehicles}
              description="Unique vehicles reporting"
              icon={Truck}
              iconClass="bg-violet-50 text-violet-600 dark:bg-violet-400/10 dark:text-violet-400"
            />

            <StatCard
              title="Average Speed"
              value={`${stats.averageSpeed} km/h`}
              description="Across retrieved GPS records"
              icon={Gauge}
              iconClass="bg-amber-50 text-amber-600 dark:bg-amber-400/10 dark:text-amber-400"
            />

            <StatCard
              title="Trip GPS Records"
              value={stats.tripLocations}
              description="Records associated with trips"
              icon={Route}
              iconClass="bg-emerald-50 text-emerald-600 dark:bg-emerald-400/10 dark:text-emerald-400"
            />
          </div>

          {/* Live Vehicle Map */}
          <section className="mb-7 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col gap-3 border-b border-slate-200 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
                  <Navigation size={19} className="text-blue-600" />
                  Live Vehicle Map
                  <span className="ml-1 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-400">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                    LIVE
                  </span>
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Select a vehicle to follow its latest GPS position. Locations
                  refresh every 5 seconds.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAutoFollow((current) => !current)}
                  className={
                    autoFollow ? primaryButtonClass : secondaryButtonClass
                  }
                >
                  <Navigation size={16} />
                  {autoFollow ? "Following vehicle" : "Enable follow"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (selectedVehicleId) {
                      const selected = locations.find(
                        (item) => item.vehicleId === selectedVehicleId,
                      );
                      if (selected && mapRef.current) {
                        mapRef.current.setView(
                          [selected.latitude, selected.longitude],
                          16,
                          { animate: true },
                        );
                      }
                    } else if (mapRef.current && locations.length) {
                      const bounds = locations.map(
                        (item) =>
                          [item.latitude, item.longitude] as [number, number],
                      );
                      mapRef.current.fitBounds(bounds, {
                        padding: [40, 40],
                        maxZoom: 14,
                      });
                    }
                  }}
                  className={secondaryButtonClass}
                >
                  <MapPin size={16} />
                  {selectedVehicleId ? "Center vehicle" : "Fit all vehicles"}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)]">
              <div className="border-b border-slate-200 dark:border-slate-800 lg:border-b-0 lg:border-r">
                <div className="flex items-center justify-between px-4 py-3">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Reporting vehicles
                  </p>
                  <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-400/10 dark:text-blue-400">
                    {new Set(locations.map((item) => item.vehicleId)).size}{" "}
                    online
                  </span>
                </div>

                <div className="max-h-[420px] overflow-y-auto p-2">
                  {Array.from(
                    new Map(
                      locations
                        .filter((item) => item.vehicleId)
                        .map((item) => [item.vehicleId, item]),
                    ).values(),
                  ).map((location) => {
                    const active = selectedVehicleId === location.vehicleId;
                    return (
                      <button
                        key={location.vehicleId}
                        type="button"
                        onClick={() => {
                          setSelectedVehicleId(location.vehicleId);
                          setVehicleId(location.vehicleId);
                          setHistory([]);
                          setAutoFollow(true);
                        }}
                        className={`mb-1 w-full rounded-xl border p-3 text-left transition ${
                          active
                            ? "border-blue-300 bg-blue-50 dark:border-blue-800 dark:bg-blue-400/10"
                            : "border-transparent hover:bg-slate-50 dark:hover:bg-slate-800"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {location.vehicleId}
                          </span>
                          <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
                        </div>
                        <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                          <span>{location.speed ?? 0} km/h</span>
                          <span>
                            {formatDate(
                              location.recordedAt || location.createdAt,
                            )}
                          </span>
                        </div>
                      </button>
                    );
                  })}

                  {locations.length === 0 && (
                    <div className="px-4 py-10 text-center">
                      <Radio size={25} className="mx-auto text-slate-400" />
                      <p className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                        No live GPS signals
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Submit a GPS location or connect a vehicle GPS device.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="relative min-w-0">
                <div
                  ref={mapContainerRef}
                  className="z-0 h-[430px] w-full bg-slate-100 dark:bg-slate-800 sm:h-[520px]"
                />

                <div className="pointer-events-none absolute left-4 top-4 z-[400] rounded-xl border border-slate-200 bg-white/95 px-3 py-2 shadow-sm dark:border-slate-700 dark:bg-slate-900/95">
                  <p className="text-xs font-semibold text-slate-800 dark:text-white">
                    {selectedVehicleId
                      ? `Tracking: ${selectedVehicleId}`
                      : "All reporting vehicles"}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {selectedVehicleId
                      ? "Selected vehicle location"
                      : "Choose a vehicle from the list"}
                  </p>
                </div>

                {selectedVehicleId && (
                  <div className="absolute bottom-4 left-4 right-4 z-[400] rounded-xl border border-slate-200 bg-white/95 p-3 shadow-lg dark:border-slate-700 dark:bg-slate-900/95 sm:left-auto sm:right-4 sm:w-72">
                    {(() => {
                      const current = locations.find(
                        (item) => item.vehicleId === selectedVehicleId,
                      );
                      if (!current) {
                        return (
                          <p className="text-sm text-slate-500">
                            Waiting for the selected vehicle's next GPS update.
                          </p>
                        );
                      }
                      return (
                        <>
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                              {current.vehicleId}
                            </p>
                            <span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-400">
                              GPS ACTIVE
                            </span>
                          </div>
                          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                            <div className="rounded-lg bg-slate-100 p-2 dark:bg-slate-800">
                              <p className="text-slate-500">Speed</p>
                              <p className="mt-1 font-bold text-slate-900 dark:text-white">
                                {current.speed ?? 0} km/h
                              </p>
                            </div>
                            <div className="rounded-lg bg-slate-100 p-2 dark:bg-slate-800">
                              <p className="text-slate-500">Heading</p>
                              <p className="mt-1 font-bold text-slate-900 dark:text-white">
                                {current.heading ?? 0}°
                              </p>
                            </div>
                          </div>
                          <p className="mt-2 text-[11px] text-slate-500">
                            {current.latitude.toFixed(6)},{" "}
                            {current.longitude.toFixed(6)}
                          </p>
                        </>
                      );
                    })()}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Live Tracking Records */}
          <section className="mb-7 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 p-4 dark:border-slate-800 sm:p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
                    <Radio size={19} className="text-emerald-500" />
                    Live Vehicle Locations
                  </h2>

                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    {filteredLocations.length} tracking records found
                  </p>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row">
                  <div className="relative min-w-0 sm:w-72">
                    <Search
                      size={17}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />

                    <input
                      type="search"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Search vehicle or trip..."
                      className={`${inputClass} pl-10`}
                    />
                  </div>

                  <div className="relative">
                    <Filter
                      size={16}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />

                    <select
                      value={filter}
                      onChange={(event) =>
                        setFilter(event.target.value as FilterType)
                      }
                      className={`${inputClass} pl-9 sm:w-48`}
                    >
                      <option value="all">All records</option>
                      <option value="withTrip">With trip</option>
                      <option value="withoutTrip">Without trip</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {loading ? (
              <div className="flex items-center justify-center gap-3 p-14 text-sm text-slate-500">
                <Loader2 size={20} className="animate-spin" />
                Loading vehicle locations...
              </div>
            ) : (
              <>
                <LocationTable data={paginatedLocations} />

                <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 px-5 py-4 dark:border-slate-800 sm:flex-row">
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Showing{" "}
                    {filteredLocations.length ? (page - 1) * PAGE_SIZE + 1 : 0}{" "}
                    to {Math.min(page * PAGE_SIZE, filteredLocations.length)} of{" "}
                    {filteredLocations.length}
                  </p>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((current) => current - 1)}
                      className={secondaryButtonClass}
                    >
                      Previous
                    </button>

                    <span className="px-2 text-sm text-slate-500">
                      {page} / {totalPages}
                    </span>

                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => setPage((current) => current + 1)}
                      className={secondaryButtonClass}
                    >
                      Next
                    </button>
                  </div>
                </div>
              </>
            )}
          </section>

          {/* Vehicle History and Trip Route */}
          <div className="mb-7 grid grid-cols-1 gap-6 xl:grid-cols-2">
            {/* Vehicle History */}
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="border-b border-slate-200 p-5 dark:border-slate-800">
                <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
                  <History size={19} className="text-blue-600" />
                  Vehicle Location History
                </h2>

                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Find the latest location or historical GPS records.
                </p>
              </div>

              <div className="space-y-4 p-5">
                <Field label="Vehicle ID" required>
                  <input
                    value={vehicleId}
                    onChange={(event) => setVehicleId(event.target.value)}
                    placeholder="Enter vehicle ID"
                    className={inputClass}
                  />
                </Field>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void fetchVehicleLocation()}
                    disabled={historyLoading}
                    className={primaryButtonClass}
                  >
                    {historyLoading ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <MapPin size={16} />
                    )}
                    Latest Location
                  </button>

                  <button
                    type="button"
                    onClick={() => void fetchVehicleHistory()}
                    disabled={historyLoading}
                    className={secondaryButtonClass}
                  >
                    <History size={16} />
                    View History
                  </button>
                </div>

                {historyLoading && (
                  <p className="flex items-center gap-2 text-sm text-slate-500">
                    <Loader2 size={16} className="animate-spin" />
                    Retrieving vehicle records...
                  </p>
                )}

                {history.length > 0 && (
                  <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        Retrieved Locations
                      </h3>

                      <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-400/10 dark:text-blue-400">
                        {history.length} Records
                      </span>
                    </div>

                    <LocationTable data={history} />
                  </div>
                )}
              </div>
            </section>

            {/* Trip Route */}
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="border-b border-slate-200 p-5 dark:border-slate-800">
                <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
                  <Route size={19} className="text-violet-600" />
                  Trip Route Tracking
                </h2>

                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Retrieve GPS coordinates associated with a trip.
                </p>
              </div>

              <div className="space-y-4 p-5">
                <Field label="Trip ID" required>
                  <input
                    value={tripId}
                    onChange={(event) => setTripId(event.target.value)}
                    placeholder="Enter trip ID"
                    className={inputClass}
                  />
                </Field>

                <button
                  type="button"
                  onClick={() => void fetchTripRoute()}
                  disabled={routeLoading}
                  className={primaryButtonClass}
                >
                  {routeLoading ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Navigation size={16} />
                  )}
                  Get Trip Route
                </button>

                {tripRoute.length > 0 && (
                  <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
                    <div className="mb-4 flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        Route Points
                      </h3>

                      <span className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-700 dark:bg-violet-400/10 dark:text-violet-400">
                        {tripRoute.length} Points
                      </span>
                    </div>

                    <div className="space-y-3">
                      {tripRoute.map((point, index) => (
                        <div
                          key={
                            getLocationId(point) ||
                            `${point.vehicleId}-${index}`
                          }
                          className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-50 text-sm font-bold text-violet-700 dark:bg-violet-400/10 dark:text-violet-400">
                              {index + 1}
                            </div>

                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                                {point.latitude}, {point.longitude}
                              </p>

                              <p className="mt-1 text-xs text-slate-500">
                                {formatDate(
                                  point.recordedAt || point.createdAt,
                                )}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => openMap(point)}
                            title="Open route point on map"
                            className="rounded-lg p-2 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-400/10"
                          >
                            <MapPin size={17} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {!routeLoading && tripRoute.length === 0 && (
                  <div className="rounded-xl bg-slate-50 p-5 text-center dark:bg-slate-950">
                    <Navigation size={25} className="mx-auto text-slate-400" />
                    <p className="mt-2 text-sm text-slate-500">
                      Search for a trip to view its GPS route points.
                    </p>
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* GPS Submission Information */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <div className="rounded-xl bg-blue-50 p-3 text-blue-600 dark:bg-blue-400/10 dark:text-blue-400">
                  <Radio size={22} />
                </div>

                <div>
                  <h2 className="font-bold text-slate-900 dark:text-white">
                    GPS Location Management
                  </h2>

                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    Submit vehicle coordinates and update tracking records
                    through the Tracking Service.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={openLocationModal}
                className={primaryButtonClass}
              >
                <Plus size={16} />
                Add GPS Location
              </button>
            </div>
          </section>
        </main>
      </div>

      {/* Modals */}
      {modal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <div className="my-auto max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-900 sm:px-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {modal === "location"
                    ? "Submit GPS Location"
                    : "Location Details"}
                </h2>

                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  FleetFlow Tracking Management
                </p>
              </div>

              <button
                type="button"
                onClick={closeModal}
                disabled={submitting}
                aria-label="Close modal"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50 dark:hover:bg-slate-800"
              >
                <X size={19} />
              </button>
            </div>

            {modal === "location" && (
              <form
                onSubmit={handleSubmitLocation}
                className="space-y-5 p-5 sm:p-6"
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="Vehicle ID" required>
                    <input
                      required
                      value={form.vehicleId}
                      onChange={(event) =>
                        updateForm("vehicleId", event.target.value)
                      }
                      placeholder="Enter vehicle ID"
                      className={inputClass}
                    />
                  </Field>

                  <Field label="Trip ID">
                    <input
                      value={form.tripId}
                      onChange={(event) =>
                        updateForm("tripId", event.target.value)
                      }
                      placeholder="Optional trip ID"
                      className={inputClass}
                    />
                  </Field>

                  <Field label="Latitude" required>
                    <input
                      required
                      type="number"
                      step="any"
                      min="-90"
                      max="90"
                      value={form.latitude}
                      onChange={(event) =>
                        updateForm("latitude", event.target.value)
                      }
                      placeholder="e.g. 31.5204"
                      className={inputClass}
                    />
                  </Field>

                  <Field label="Longitude" required>
                    <input
                      required
                      type="number"
                      step="any"
                      min="-180"
                      max="180"
                      value={form.longitude}
                      onChange={(event) =>
                        updateForm("longitude", event.target.value)
                      }
                      placeholder="e.g. 74.3587"
                      className={inputClass}
                    />
                  </Field>

                  <Field label="Speed (km/h)">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={form.speed}
                      onChange={(event) =>
                        updateForm("speed", event.target.value)
                      }
                      placeholder="0"
                      className={inputClass}
                    />
                  </Field>

                  <Field label="Heading (0–360°)">
                    <input
                      type="number"
                      min="0"
                      max="360"
                      step="any"
                      value={form.heading}
                      onChange={(event) =>
                        updateForm("heading", event.target.value)
                      }
                      placeholder="0"
                      className={inputClass}
                    />
                  </Field>
                </div>

                <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-700 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-300">
                  <div className="flex items-start gap-2">
                    <MapPin size={17} className="mt-0.5 shrink-0" />
                    Enter valid GPS coordinates for the vehicle. Latitude must
                    be between -90 and 90, and longitude between -180 and 180.
                  </div>
                </div>

                <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-5 dark:border-slate-800 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={closeModal}
                    disabled={submitting}
                    className={secondaryButtonClass}
                  >
                    Close
                  </button>

                  <button
                    type="submit"
                    disabled={submitting}
                    className={primaryButtonClass}
                  >
                    {submitting ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        Submitting...
                      </>
                    ) : (
                      <>
                        <Send size={16} />
                        Submit GPS Location
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

            {modal === "details" && selectedLocation && (
              <div className="space-y-5 p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    GPS Location Details
                  </p>

                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-400">
                    Recorded
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FieldValue
                    label="Location ID"
                    value={getLocationId(selectedLocation) || "—"}
                  />

                  <FieldValue
                    label="Vehicle ID"
                    value={selectedLocation.vehicleId}
                  />

                  <FieldValue
                    label="Trip ID"
                    value={selectedLocation.tripId || "—"}
                  />

                  <FieldValue
                    label="Latitude"
                    value={selectedLocation.latitude}
                  />

                  <FieldValue
                    label="Longitude"
                    value={selectedLocation.longitude}
                  />

                  <FieldValue
                    label="Speed"
                    value={`${selectedLocation.speed ?? 0} km/h`}
                  />

                  <FieldValue
                    label="Heading"
                    value={`${selectedLocation.heading ?? 0}°`}
                  />

                  <FieldValue
                    label="Altitude"
                    value={
                      selectedLocation.altitude != null
                        ? `${selectedLocation.altitude} m`
                        : "—"
                    }
                  />

                  <FieldValue
                    label="Accuracy"
                    value={
                      selectedLocation.accuracy != null
                        ? `${selectedLocation.accuracy} m`
                        : "—"
                    }
                  />

                  <FieldValue
                    label="Recorded At"
                    value={formatDate(
                      selectedLocation.recordedAt || selectedLocation.createdAt,
                    )}
                  />
                </div>

                <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-5 dark:border-slate-800 sm:flex-row sm:justify-between">
                  <button
                    type="button"
                    onClick={() => openMap(selectedLocation)}
                    className={primaryButtonClass}
                  >
                    <MapPin size={16} />
                    Open in Google Maps
                  </button>

                  <button
                    type="button"
                    onClick={closeModal}
                    className={secondaryButtonClass}
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
