import { useEffect, useState } from "react";
import { Calendar, CloudSun, MessageSquare, Phone, Trash2, Pencil, X, Check } from "lucide-react";

declare global {
  interface Window {
    updateTranscript: (text: string) => void;
    updateAgentReply: (text: string) => void;
    updateStatus: (status: string) => void;
    addBooking: (booking: Booking) => void;
    updateWeather: (weather: WeatherInfo) => void;
    refreshFromServer?: () => void;
  }
}

interface Booking {
  id: string;
  customerName: string;
  numberOfGuests: number;
  bookingDate: string; // display text
  bookingTime: string;
  cuisinePreference: string;
  specialRequests?: string;
}

interface WeatherInfo {
  condition: string;
  temperature: number;
  suggestion: string;
}

// Backend booking shape
type BookingApi = {
  id: string;
  bookingId?: string;
  customerName: string;
  numberOfGuests: number;
  bookingDate: string; // ISO
  bookingTime: string;
  cuisinePreference?: string | null;
  specialRequests?: string | null;
};

// ---------- Booking Card Component ----------
interface BookingCardProps {
  booking: Booking;
  onDelete: (id: string) => void;
  onUpdate: (id: string, updates: Partial<Booking>) => void;
}

const BookingCard = ({ booking, onDelete, onUpdate }: BookingCardProps) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState({
    customerName: booking.customerName,
    numberOfGuests: booking.numberOfGuests,
    bookingTime: booking.bookingTime,
    cuisinePreference: booking.cuisinePreference,
    specialRequests: booking.specialRequests || "",
  });

  const handleSave = () => {
    onUpdate(booking.id, {
      customerName: editData.customerName,
      numberOfGuests: editData.numberOfGuests,
      bookingTime: editData.bookingTime,
      cuisinePreference: editData.cuisinePreference,
      specialRequests: editData.specialRequests,
    });
    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditData({
      customerName: booking.customerName,
      numberOfGuests: booking.numberOfGuests,
      bookingTime: booking.bookingTime,
      cuisinePreference: booking.cuisinePreference,
      specialRequests: booking.specialRequests || "",
    });
    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <div className="rounded-lg border border-primary/50 bg-secondary/50 p-4">
        <div className="space-y-3">
          <input
            type="text"
            value={editData.customerName}
            onChange={(e) => setEditData({ ...editData, customerName: e.target.value })}
            className="w-full rounded border border-border bg-background px-2 py-1 text-sm text-foreground"
            placeholder="Customer name"
          />
          <input
            type="number"
            value={editData.numberOfGuests}
            onChange={(e) => setEditData({ ...editData, numberOfGuests: Number(e.target.value) })}
            className="w-full rounded border border-border bg-background px-2 py-1 text-sm text-foreground"
            placeholder="Guests"
            min={1}
          />
          <input
            type="text"
            value={editData.bookingTime}
            onChange={(e) => setEditData({ ...editData, bookingTime: e.target.value })}
            className="w-full rounded border border-border bg-background px-2 py-1 text-sm text-foreground"
            placeholder="Time (e.g., 19:00)"
          />
          <input
            type="text"
            value={editData.cuisinePreference}
            onChange={(e) => setEditData({ ...editData, cuisinePreference: e.target.value })}
            className="w-full rounded border border-border bg-background px-2 py-1 text-sm text-foreground"
            placeholder="Cuisine preference"
          />
          <input
            type="text"
            value={editData.specialRequests}
            onChange={(e) => setEditData({ ...editData, specialRequests: e.target.value })}
            className="w-full rounded border border-border bg-background px-2 py-1 text-sm text-foreground"
            placeholder="Special requests"
          />
        </div>
        <div className="mt-3 flex justify-end gap-2">
          <button
            onClick={handleCancel}
            className="flex items-center gap-1 rounded bg-muted px-2 py-1 text-xs text-muted-foreground hover:bg-muted/80"
          >
            <X className="h-3 w-3" /> Cancel
          </button>
          <button
            onClick={handleSave}
            className="flex items-center gap-1 rounded bg-primary px-2 py-1 text-xs text-primary-foreground hover:bg-primary/90"
          >
            <Check className="h-3 w-3" /> Save
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-border bg-secondary/50 p-4">
      <div className="mb-2 flex items-start justify-between">
        <div className="font-medium text-foreground">{booking.customerName}</div>
        <div className="flex gap-1">
          <button
            onClick={() => setIsEditing(true)}
            className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-accent-foreground"
            title="Edit booking"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            onClick={() => onDelete(booking.id)}
            className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            title="Delete booking"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="space-y-1 text-sm text-muted-foreground">
        <p>{booking.numberOfGuests} guests</p>
        <p>{booking.bookingDate} at {booking.bookingTime}</p>
        <p>{booking.cuisinePreference}</p>
        {booking.specialRequests && <p className="italic">"{booking.specialRequests}"</p>}
      </div>
    </div>
  );
};

const Index = () => {
  // Voice agent state
  const [status, setStatus] = useState("Waiting for voice agent…");
  const [transcript, setTranscript] = useState("— No transcript yet —");
  const [agentReply, setAgentReply] = useState("— No agent reply yet —");

  // Backend data
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [weather, setWeather] = useState<WeatherInfo | null>(null);

  // API base (Vite). If you're on Next, swap to NEXT_PUBLIC_API_BASE_URL.
  const API_BASE = "http://localhost:5000";

  const formatDateForQuery = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const formatDateForDisplay = (iso: string) => {
    try {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return iso;
      return d.toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "2-digit",
      });
    } catch {
      return iso;
    }
  };

  const normalizeBooking = (b: BookingApi): Booking => ({
    id: b.id,
    customerName: b.customerName,
    numberOfGuests: b.numberOfGuests,
    bookingDate: formatDateForDisplay(b.bookingDate),
    bookingTime: b.bookingTime,
    cuisinePreference: (b.cuisinePreference ?? "") as string,
    specialRequests: b.specialRequests ?? undefined,
  });

  const getJSON = async <T,>(url: string, init?: RequestInit): Promise<T> => {
    const res = await fetch(url, {
      credentials: "include", // ← FIXED: Changed from "same-origin" to "include"
      ...init,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(init?.headers || {}),
      },
    });

    const contentType = res.headers.get("content-type") || "";
    const isJSON = contentType.includes("application/json");

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`${res.status} ${res.statusText} — ${body.slice(0, 200)}`);
    }
    if (!isJSON) {
      const body = await res.text().catch(() => "");
      throw new Error(`Non-JSON response from ${url}: "${body.slice(0, 200)}..."`);
    }
    return res.json();
  };

  const fetchBookings = async () => {
    try {
      const data = await getJSON<{ success?: boolean; count?: number; bookings?: BookingApi[] }>(
        `${API_BASE}/api/bookings`
      );
      const list = Array.isArray(data?.bookings) ? data.bookings : [];
      setBookings(list.map(normalizeBooking));
    } catch (err) {
      console.error("[UI] Failed to fetch bookings:", err);
    }
  };

  const fetchWeather = async () => {
    try {
      // backend requires ?date=YYYY-MM-DD; location defaults to "New Delhi"
      const today = new Date();
      const dateParam = formatDateForQuery(today);
      const resp = await getJSON<{
        success: boolean;
        weather: {
          condition: string; // lowercase text
          temperature: number;
          description?: string;
          // other fields exist but UI doesn't need them
        };
        suggestion: string;
      }>(`${API_BASE}/api/weather?date=${encodeURIComponent(dateParam)}`);

      const conditionText = resp.weather.description || resp.weather.condition;
      setWeather({
        condition: conditionText,
        temperature: resp.weather.temperature,
        suggestion: resp.suggestion,
      });
    } catch (err) {
      console.warn("[UI] Weather endpoint not available:", err);
    }
  };

  const handleDeleteBooking = async (id: string) => {
    try {
      await getJSON(`${API_BASE}/api/bookings/${id}`, { method: "DELETE" });
      setBookings((prev) => prev.filter((b) => b.id !== id));
    } catch (err) {
      console.error("[UI] Failed to delete booking:", err);
    }
  };

  const handleUpdateBooking = async (id: string, updates: Partial<Booking>) => {
    try {
      const res = await getJSON<{ success: boolean; booking: BookingApi }>(
        `${API_BASE}/api/bookings/${id}`,
        { method: "PATCH", body: JSON.stringify(updates) }
      );
      if (res.booking) {
        setBookings((prev) =>
          prev.map((b) => (b.id === id ? normalizeBooking(res.booking) : b))
        );
      }
    } catch (err) {
      console.error("[UI] Failed to update booking:", err);
    }
  };

  useEffect(() => {
    // expose globals for LiveKit
    window.updateTranscript = (text: string) => setTranscript(text);
    window.updateAgentReply = (text: string) => setAgentReply(text);
    window.updateStatus = (newStatus: string) => setStatus(newStatus);
    window.addBooking = (booking: Booking) => setBookings((prev) => [booking, ...prev]);
    window.updateWeather = (weatherInfo: WeatherInfo) => setWeather(weatherInfo);
    window.refreshFromServer = () => {
      fetchBookings();
      fetchWeather();
    };

    fetchBookings();
    fetchWeather();

    const script = document.createElement("script");
    script.src = "http://localhost:3000/embed-popup.js";
    script.setAttribute("data-lk-sandbox-id", "http://localhost:3000");
    script.async = true;
    document.body.appendChild(script);

    return () => {
      document.body.removeChild(script);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [API_BASE]);

  return (
    <main className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card">
        <div className="container mx-auto px-6 py-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary">
              <Phone className="h-5 w-5 text-primary-foreground" />
            </div>
            <h1 className="text-2xl font-semibold text-foreground">
              Vaiu AI – Restaurant Voice Booking Assistant
            </h1>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-6 py-10">
        {/* Description */}
        <section className="mb-10 text-center">
          <p className="mx-auto max-w-xl text-lg text-muted-foreground">
            Click the voice button (bottom-right) to start booking your table using our AI voice agent.
          </p>
        </section>

        {/* Main Grid */}
        <div className="grid gap-6 md:grid-cols-2">          
          {/* Weather Info Card */}
          <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
            <div className="mb-4 flex items-center gap-2">
              <CloudSun className="h-5 w-5 text-accent" />
              <h2 className="text-xl font-medium text-foreground">Weather Info</h2>
            </div>

            {weather ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-lg bg-secondary p-4">
                  <span className="text-muted-foreground">Condition</span>
                  <span className="font-medium text-foreground">{weather.condition}</span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-secondary p-4">
                  <span className="text-muted-foreground">Temperature</span>
                  <span className="font-medium text-foreground">{weather.temperature}°C</span>
                </div>
                <div className="rounded-lg border border-accent/20 bg-accent/5 p-4">
                  <p className="text-sm text-foreground">{weather.suggestion}</p>
                </div>
              </div>
            ) : (
              <div className="flex h-40 items-center justify-center rounded-lg border-2 border-dashed border-border">
                <p className="text-muted-foreground">Weather data will appear here</p>
              </div>
            )}
          </div>

          {/* Bookings Container */}
          <div className="rounded-xl border border-border bg-card p-6 shadow-sm md:col-span-2">
            <div className="mb-4 flex items-center gap-2">
              <Calendar className="h-5 w-5 text-primary" />
              <h2 className="text-xl font-medium text-foreground">Your Bookings</h2>
            </div>

            {bookings.length > 0 ? (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {bookings.map((booking) => (
                  <BookingCard
                    key={booking.id}
                    booking={booking}
                    onDelete={handleDeleteBooking}
                    onUpdate={handleUpdateBooking}
                  />
                ))}
              </div>
            ) : (
              <div className="flex h-32 items-center justify-center rounded-lg border-2 border-dashed border-border">
                <div className="text-center">
                  <MessageSquare className="mx-auto mb-2 h-8 w-8 text-muted-foreground/50" />
                  <p className="text-muted-foreground">
                    No bookings yet. Use the voice agent to make your first reservation!
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Developer Note */}
        <footer className="mt-10 text-center">
          <p className="text-sm text-muted-foreground">
            Voice agent popup loads in the bottom-right corner via LiveKit embed
          </p>
        </footer>
      </div>
    </main>
  );
};

export default Index;