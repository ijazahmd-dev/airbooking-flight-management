import { Pencil, Plane, Plus, Radio, Search, Trash2, X } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FlightStatusBadge } from "@/features/flights/components/FlightStatusBadge";
import type {
  AdminFlight,
  AdminFlightPayload,
  FlightStatus,
} from "@/features/flights/types/flight.types";
import { formatCurrency, formatDateTime } from "@/utils/formatters";
import { DeleteFlightModal } from "../components/DeleteFlightModal";
import { FlightFormModal } from "../components/FlightFormModal";
import {
  useAdminFlights,
  useCreateFlightMutation,
  useDeleteFlightMutation,
  useImportAirLabsFlightsMutation,
  useUpdateFlightMutation,
} from "../hooks/useAdminFlights";

const STATUS_OPTIONS: FlightStatus[] = [
  "SCHEDULED",
  "ON_TIME",
  "DELAYED",
  "BOARDING",
  "DEPARTED",
  "LANDED",
  "CANCELLED",
];

export function AdminFlightsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<FlightStatus | "">("");

  const [formOpen, setFormOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importOrigin, setImportOrigin] = useState("COK");
  const [importDest, setImportDest] = useState("DEL");
  const [importSeats, setImportSeats] = useState("180");
  const [importPrice, setImportPrice] = useState("");
  const [editingFlight, setEditingFlight] = useState<AdminFlight | null>(null);
  const [deletingFlight, setDeletingFlight] = useState<AdminFlight | null>(null);

  const { data, isLoading, isError } = useAdminFlights({
    page,
    search,
    status: statusFilter,
  });

  const createMutation = useCreateFlightMutation();
  const updateMutation = useUpdateFlightMutation();
  const deleteMutation = useDeleteFlightMutation();
  const importAirLabsMutation = useImportAirLabsFlightsMutation();

  const totalPages = data ? Math.max(1, Math.ceil(data.count / 10)) : 1;

  const openCreateModal = () => {
    setEditingFlight(null);
    setFormOpen(true);
  };

  const openEditModal = (flight: AdminFlight) => {
    setEditingFlight(flight);
    setFormOpen(true);
  };

  const handleSaveFlight = async (payload: AdminFlightPayload) => {
    if (editingFlight) {
      await updateMutation.mutateAsync({ id: editingFlight.id, payload });
    } else {
      await createMutation.mutateAsync(payload);
    }
    setFormOpen(false);
    setEditingFlight(null);
  };

  const handleConfirmDelete = async () => {
    if (!deletingFlight) return;
    try {
      await deleteMutation.mutateAsync(deletingFlight.id);
      setDeletingFlight(null);
    } catch {
      // Error toast is already surfaced by useDeleteFlightMutation
    }
  };

  const handleImportAirLabs = async (event: FormEvent) => {
    event.preventDefault();
    try {
      await importAirLabsMutation.mutateAsync({
        origin_iata: importOrigin.trim().toUpperCase(),
        destination_iata: importDest.trim().toUpperCase(),
        limit: 12,
        default_seats: Number(importSeats) || 180,
        default_price: importPrice.trim() ? Number(importPrice) : null,
      });
      setImportOpen(false);
    } catch {
      // Error toast surfaced by useImportAirLabsFlightsMutation
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Flight Management
          </h1>
          <p className="text-sm text-slate-600">
            Create, update, import AirLabs schedules, and manage flights.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setImportOpen(true)}>
            <Radio className="h-4 w-4 text-sky-600" />
            Import from AirLabs
          </Button>
          <Button onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            Add Flight
          </Button>
        </div>
      </div>

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search flight number, airline, or airport..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200"
            />
          </div>

          <select
            aria-label="Filter by flight status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as FlightStatus | "");
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200"
          >
            <option value="">All Flight Statuses</option>
            {STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {st.replace("_", " ")}
              </option>
            ))}
          </select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading flights...
          </div>
        ) : isError ? (
          <div className="p-8 text-center text-sm text-rose-600">
            Failed to load flights. Please try again.
          </div>
        ) : !data || data.results.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 p-12 text-center">
            <Plane className="h-8 w-8 text-slate-300" />
            <p className="text-sm font-medium text-slate-900">
              No flights found
            </p>
            <p className="text-xs text-slate-500">
              Create your first flight or adjust the search filters.
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Flight</th>
                    <th className="px-5 py-3">Route</th>
                    <th className="px-5 py-3">Departure</th>
                    <th className="px-5 py-3">Price</th>
                    <th className="px-5 py-3">Seats</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {data.results.map((flight) => (
                    <tr key={flight.id} className="hover:bg-slate-50/75">
                      <td className="whitespace-nowrap px-5 py-4">
                        <p className="font-semibold text-slate-900">
                          {flight.flight_number}
                        </p>
                        <p className="text-xs text-slate-500">{flight.airline}</p>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4">
                        <p className="font-medium text-slate-900">
                          {flight.origin_iata} &rarr; {flight.destination_iata}
                        </p>
                        <p className="max-w-[200px] truncate text-xs text-slate-500">
                          {flight.origin} to {flight.destination}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-600">
                        {formatDateTime(flight.departure_time)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 font-medium text-slate-900">
                        {formatCurrency(flight.ticket_price)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-600">
                        {flight.available_seats} / {flight.total_seats}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4">
                        <FlightStatusBadge status={flight.flight_status} />
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => openEditModal(flight)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => setDeletingFlight(flight)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {data.count > 10 && (
              <div className="flex items-center justify-between border-t border-slate-200 px-6 py-3 text-xs text-slate-600">
                <span>
                  Page {page} of {totalPages} ({data.count} flights)
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!data.previous}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!data.next}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>

      <FlightFormModal
        isOpen={formOpen}
        editingFlight={editingFlight}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        onClose={() => {
          setFormOpen(false);
          setEditingFlight(null);
        }}
        onSubmit={handleSaveFlight}
      />

      <DeleteFlightModal
        flight={deletingFlight}
        isDeleting={deleteMutation.isPending}
        onCancel={() => setDeletingFlight(null)}
        onConfirm={handleConfirmDelete}
      />

      {importOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="import-airlabs-title"
        >
          <Card className="w-full max-w-md p-6">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 id="import-airlabs-title" className="text-lg font-bold text-slate-900">
                  Import Live AirLabs Schedules
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Fetch real scheduled flights from AirLabs API v9 for any route.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleImportAirLabs} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Origin IATA
                  </label>
                  <input
                    type="text"
                    maxLength={8}
                    value={importOrigin}
                    onChange={(e) => setImportOrigin(e.target.value.toUpperCase())}
                    placeholder="COK"
                    required
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Destination IATA
                  </label>
                  <input
                    type="text"
                    maxLength={8}
                    value={importDest}
                    onChange={(e) => setImportDest(e.target.value.toUpperCase())}
                    placeholder="DEL"
                    required
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Default Seats
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={850}
                    value={importSeats}
                    onChange={(e) => setImportSeats(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Ticket Price (optional USD)
                  </label>
                  <input
                    type="number"
                    min={1}
                    step="0.01"
                    value={importPrice}
                    onChange={(e) => setImportPrice(e.target.value)}
                    placeholder="Auto by duration"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setImportOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" isLoading={importAirLabsMutation.isPending}>
                  Fetch & Import
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}

