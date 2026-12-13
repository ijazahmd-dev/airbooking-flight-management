import {
  Pencil,
  Plane,
  Plus,
  Radio,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { FlightStatusBadge } from "@/features/flights/components/FlightStatusBadge";
import type {
  AdminFlight,
  AdminFlightPayload,
  FlightStatus,
} from "@/features/flights/types/flight.types";
import { formatCurrency, formatDateTime } from "@/utils/formatters";
import { AdminConsoleHeader } from "../components/AdminConsoleHeader";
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
  const [deletingFlight, setDeletingFlight] = useState<AdminFlight | null>(
    null,
  );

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

  const handleResetFilters = () => {
    setSearch("");
    setStatusFilter("");
    setPage(1);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <AdminConsoleHeader
        kicker="Schedule & Inventory"
        title="Flight Management"
        description="Create flights manually, adjust pricing or statuses, and import live AirLabs API v9 schedules."
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              className="rounded-full px-4 py-2"
              onClick={() => setImportOpen(true)}
            >
              <Radio className="h-3.5 w-3.5 text-[#5C7A8C]" />
              Import from AirLabs
            </Button>
            <Button
              size="sm"
              className="rounded-full px-4 py-2"
              onClick={openCreateModal}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Flight
            </Button>
          </>
        }
      />

      {/* Filter Bar */}
      <section className="rounded-2xl border border-[#D5E0E6] bg-white p-4 shadow-xs sm:p-5">
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 lg:items-end">
          <div className="space-y-1.5 sm:col-span-2">
            <label
              htmlFor="admin-flights-search"
              className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5C7A8C]"
            >
              Search Inventory
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7C9BAE]" />
              <input
                id="admin-flights-search"
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search flight number, airline, or airport..."
                className="w-full rounded-xl border border-[#D5E0E6] bg-[#FAFBFB] py-2 pl-9 pr-3 text-sm text-[#1E2C35] placeholder:text-[#9AAAB5] focus:border-[#5C7A8C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D5E0E6]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="admin-flights-status"
              className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5C7A8C]"
            >
              Flight Status
            </label>
            <div className="flex gap-2">
              <select
                id="admin-flights-status"
                aria-label="Filter by flight status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as FlightStatus | "");
                  setPage(1);
                }}
                className="w-full rounded-xl border border-[#D5E0E6] bg-[#FAFBFB] px-3 py-2 text-sm text-[#1E2C35] focus:border-[#5C7A8C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D5E0E6]"
              >
                <option value="">All Flight Statuses</option>
                {STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st.replace("_", " ")}
                  </option>
                ))}
              </select>
              <Button
                type="button"
                variant="secondary"
                className="rounded-xl px-3"
                onClick={handleResetFilters}
                title="Reset filters"
              >
                <RotateCcw className="h-4 w-4 text-[#5C7A8C]" />
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Flights Table */}
      <section className="overflow-hidden rounded-2xl border border-[#D5E0E6] bg-white shadow-xs">
        {isLoading ? (
          <div className="space-y-3 p-6">
            {[1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="h-14 animate-pulse rounded-xl bg-[#F3F6F8]"
              />
            ))}
          </div>
        ) : isError ? (
          <div className="p-8 text-center text-sm text-rose-700">
            Failed to load flights. Please try again.
          </div>
        ) : !data || data.results.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2.5 p-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#D5E0E6] bg-[#FAFBFB] text-[#7C9BAE]">
              <Plane className="h-6 w-6" />
            </div>
            <p className="font-serif-display text-2xl font-semibold text-[#1E2C35]">
              No flights found
            </p>
            <p className="text-xs text-[#6E808C]">
              Create your first flight, import from AirLabs, or adjust your search filters.
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="block min-w-full divide-y divide-[#E6EDF1] text-left text-sm md:table">
                <thead className="hidden bg-[#F8FAFB] text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5C7A8C] md:table-header-group">
                  <tr>
                    <th className="px-5 py-3.5">Flight</th>
                    <th className="px-5 py-3.5">Route</th>
                    <th className="px-5 py-3.5">Departure</th>
                    <th className="px-5 py-3.5">Price</th>
                    <th className="px-5 py-3.5">Capacity</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="block divide-y divide-[#E6EDF1] bg-white md:table-row-group">
                  {data.results.map((flight) => (
                    <tr
                      key={flight.id}
                      className="block space-y-2.5 p-4 hover:bg-[#FAFBFB] md:table-row md:space-y-0 md:p-0"
                    >
                      <td className="block md:table-cell md:whitespace-nowrap md:px-5 md:py-4">
                        <div className="flex items-center justify-between gap-3 md:justify-start">
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#D5E0E6] bg-[#F8FAFB] text-[11px] font-bold text-[#334856]">
                              {flight.airline_iata || "AB"}
                            </span>
                            <div className="min-w-0">
                              <p className="font-semibold text-[#1E2C35]">
                                {flight.flight_number}
                              </p>
                              <p className="truncate text-xs text-[#6E808C]">
                                {flight.airline}
                              </p>
                            </div>
                          </div>
                          <div className="md:hidden">
                            <FlightStatusBadge status={flight.flight_status} />
                          </div>
                        </div>
                      </td>
                      <td className="block md:table-cell md:whitespace-nowrap md:px-5 md:py-4">
                        <span className="mb-0.5 block text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7B8E9B] md:hidden">
                          Route
                        </span>
                        <p className="font-semibold text-[#1E2C35]">
                          {flight.origin_iata} &rarr; {flight.destination_iata}
                        </p>
                        <p className="max-w-full truncate text-xs text-[#6E808C] md:max-w-[200px]">
                          {flight.origin} to {flight.destination}
                        </p>
                      </td>
                      <td className="block text-xs tabular-nums text-[#506573] md:table-cell md:whitespace-nowrap md:px-5 md:py-4">
                        <span className="mr-1.5 font-semibold uppercase tracking-[0.1em] text-[#7B8E9B] md:hidden">
                          Departure:
                        </span>
                        {formatDateTime(flight.departure_time)}
                      </td>
                      <td className="inline-block pr-4 font-semibold tabular-nums text-[#1E2C35] md:table-cell md:whitespace-nowrap md:px-5 md:py-4 md:pr-5">
                        <span className="mr-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#7B8E9B] md:hidden">
                          Fare:
                        </span>
                        {formatCurrency(flight.ticket_price)}
                      </td>
                      <td className="inline-block text-xs tabular-nums text-[#506573] md:table-cell md:whitespace-nowrap md:px-5 md:py-4">
                        <span className="mr-1.5 font-semibold uppercase tracking-[0.1em] text-[#7B8E9B] md:hidden">
                          Seats:
                        </span>
                        {flight.available_seats} / {flight.total_seats}
                      </td>
                      <td className="hidden md:table-cell md:whitespace-nowrap md:px-5 md:py-4">
                        <FlightStatusBadge status={flight.flight_status} />
                      </td>
                      <td className="block pt-1 md:table-cell md:whitespace-nowrap md:px-5 md:py-4 md:pt-4 md:text-right">
                        <div className="flex flex-wrap items-center gap-2 md:inline-flex">
                          <Button
                            size="sm"
                            variant="secondary"
                            className="rounded-full px-3.5"
                            onClick={() => openEditModal(flight)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            className="rounded-full px-3.5"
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
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E6EDF1] bg-[#F8FAFB] px-4 py-3.5 text-xs text-[#5E717D] sm:px-6">
                <span>
                  Page <span className="font-semibold text-[#1E2C35]">{page}</span>{" "}
                  of{" "}
                  <span className="font-semibold text-[#1E2C35]">
                    {totalPages}
                  </span>{" "}
                  ({data.count} flights)
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    className="rounded-full px-4"
                    disabled={!data.previous}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    className="rounded-full px-4"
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
      </section>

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
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E2C35]/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="import-airlabs-title"
        >
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-[#D5E0E6] bg-white shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-[#E6EDF1] bg-[#F8FAFB] px-4 py-4 sm:px-6 sm:py-5">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5C7A8C]">
                  AirLabs API v9 Sync
                </span>
                <h2
                  id="import-airlabs-title"
                  className="font-serif-display text-2xl font-semibold text-[#1E2C35]"
                >
                  Import Live Schedules
                </h2>
                <p className="mt-0.5 text-xs text-[#5E717D]">
                  Fetch operating flights for any airport pair into PostgreSQL.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="rounded-full border border-[#D5E0E6] bg-white p-1.5 text-[#5E717D] transition hover:bg-[#EEF2F4] hover:text-[#1E2C35]"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleImportAirLabs} className="space-y-4 p-4 sm:p-6">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#4D616E]">
                    Origin IATA
                  </label>
                  <input
                    type="text"
                    maxLength={8}
                    value={importOrigin}
                    onChange={(e) => setImportOrigin(e.target.value.toUpperCase())}
                    placeholder="COK"
                    required
                    className="w-full rounded-xl border border-[#D5E0E6] bg-[#FAFBFB] px-3.5 py-2 text-sm uppercase text-[#1E2C35] focus:border-[#5C7A8C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D5E0E6]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#4D616E]">
                    Destination IATA
                  </label>
                  <input
                    type="text"
                    maxLength={8}
                    value={importDest}
                    onChange={(e) => setImportDest(e.target.value.toUpperCase())}
                    placeholder="DEL"
                    required
                    className="w-full rounded-xl border border-[#D5E0E6] bg-[#FAFBFB] px-3.5 py-2 text-sm uppercase text-[#1E2C35] focus:border-[#5C7A8C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D5E0E6]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#4D616E]">
                    Default Seats
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={850}
                    value={importSeats}
                    onChange={(e) => setImportSeats(e.target.value)}
                    className="w-full rounded-xl border border-[#D5E0E6] bg-[#FAFBFB] px-3.5 py-2 text-sm text-[#1E2C35] focus:border-[#5C7A8C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D5E0E6]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#4D616E]">
                    Ticket Price (optional USD)
                  </label>
                  <input
                    type="number"
                    min={1}
                    step="0.01"
                    value={importPrice}
                    onChange={(e) => setImportPrice(e.target.value)}
                    placeholder="Auto by duration"
                    className="w-full rounded-xl border border-[#D5E0E6] bg-[#FAFBFB] px-3.5 py-2 text-sm text-[#1E2C35] placeholder:text-[#9AAAB5] focus:border-[#5C7A8C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D5E0E6]"
                  />
                </div>
              </div>

              <div className="flex flex-col-reverse gap-2.5 border-t border-[#E6EDF1] pt-4 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full rounded-full px-5 sm:w-auto"
                  onClick={() => setImportOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="w-full rounded-full px-6 sm:w-auto"
                  isLoading={importAirLabsMutation.isPending}
                >
                  Fetch &amp; Import
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
