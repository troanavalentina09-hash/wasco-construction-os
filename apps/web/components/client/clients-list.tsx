"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Building2,
  Mail,
  MapPin,
  Phone,
  Search,
} from "lucide-react";

type ClientItem = {
  id: string;
  name: string;
  legal_name: string | null;
  cui: string | null;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  county: string | null;
};

type ClientsListProps = {
  clients: ClientItem[];
};

export default function ClientsList({
  clients,
}: ClientsListProps) {
  const [search, setSearch] = useState("");

  const filteredClients = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) {
      return clients;
    }

    return clients.filter((client) => {
      const searchableText = [
        client.name,
        client.legal_name,
        client.cui,
        client.contact_name,
        client.email,
        client.phone,
        client.city,
        client.county,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return searchableText.includes(query);
    });
  }, [clients, search]);

  return (
    <>
      <div className="relative mt-6 sm:mt-0">
        <Search
          size={18}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
        />

        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Caută un client..."
          className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm outline-none transition focus:border-cyan-500 sm:w-72"
        />
      </div>

      <section className="mt-8">
        {filteredClients.length > 0 ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filteredClients.map((client) => (
              <Link
                key={client.id}
                href={`/clienti/${client.id}`}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-cyan-300 hover:shadow-md"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700">
                    <Building2 size={21} />
                  </div>

                  <div className="min-w-0">
                    <h3 className="truncate font-bold text-slate-950">
                      {client.name}
                    </h3>

                    <p className="mt-1 truncate text-sm text-slate-500">
                      {client.legal_name ||
                        "Denumire juridică nespecificată"}
                    </p>
                  </div>
                </div>

                <div className="mt-5 space-y-3 text-sm text-slate-600">
                  <p className="flex items-center gap-2">
                    <Mail size={16} />
                    {client.email || "Email nespecificat"}
                  </p>

                  <p className="flex items-center gap-2">
                    <Phone size={16} />
                    {client.phone || "Telefon nespecificat"}
                  </p>

                  <p className="flex items-start gap-2">
                    <MapPin
                      size={16}
                      className="mt-0.5 shrink-0"
                    />

                    {[
                      client.address,
                      client.city,
                      client.county,
                    ]
                      .filter(Boolean)
                      .join(", ") || "Adresă nespecificată"}
                  </p>
                </div>

                <div className="mt-5 border-t border-slate-100 pt-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Persoană de contact
                  </p>

                  <p className="mt-1 text-sm font-semibold text-slate-700">
                    {client.contact_name || "Nespecificată"}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
            <Building2
              size={38}
              className="mx-auto text-slate-300"
            />

            <h3 className="mt-4 text-lg font-bold text-slate-950">
              Niciun client găsit
            </h3>

            <p className="mt-2 text-sm text-slate-500">
              Modifică termenul de căutare.
            </p>
          </div>
        )}
      </section>
    </>
  );
}