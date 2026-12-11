import { Pencil, Plane, Plus, Search, Trash2 } from "lucide-react";
import { useState } from "react";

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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Flight Management
          </h1>
          <p className="text-sm text-slate-600">
            Create, update, filter, and remove scheduled flights.
          </p>
        </div>

        <Button onClick={openCreateModal}>
          <Plus className="h-4 w-4" />
          Add Flight
        </Button>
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
    </div>
  );
}

