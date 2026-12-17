import type { ComponentProps, ReactNode } from "react";

// Satu pola kolom formulir: label yang selalu terlihat, petunjuk opsional, dan pesan galat
// yang terhubung ke kontrol lewat aria-describedby agar dibacakan pembaca layar.

const KONTROL =
  "w-full min-h-11 border border-line bg-paper px-3 py-2 text-base text-ink placeholder:text-muted/70 aria-invalid:border-clay";

interface DasarKolom {
  id: string;
  label: string;
  petunjuk?: ReactNode;
  galat?: string;
  wajib?: boolean;
}

function Kolom({ id, label, petunjuk, galat, wajib, children }: DasarKolom & { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
        {wajib ? <span className="text-clay"> *</span> : <span className="text-muted"> (opsional)</span>}
      </label>
      {children}
      {petunjuk ? (
        <p id={`${id}-petunjuk`} className="text-sm text-muted">
          {petunjuk}
        </p>
      ) : null}
      {galat ? (
        <p id={`${id}-galat`} className="text-sm font-medium text-clay" role="alert">
          {galat}
        </p>
      ) : null}
    </div>
  );
}

function aria(props: DasarKolom) {
  const terkait = [props.petunjuk ? `${props.id}-petunjuk` : null, props.galat ? `${props.id}-galat` : null]
    .filter(Boolean)
    .join(" ");
  return {
    id: props.id,
    name: props.id,
    required: props.wajib,
    "aria-invalid": props.galat ? true : undefined,
    "aria-describedby": terkait || undefined,
  } as const;
}

export function KolomTeks({
  id,
  label,
  petunjuk,
  galat,
  wajib,
  className = "",
  ...input
}: DasarKolom & Omit<ComponentProps<"input">, "id" | "name">) {
  const dasar = { id, label, petunjuk, galat, wajib };
  return (
    <Kolom {...dasar}>
      <input className={`${KONTROL} ${className}`} {...aria(dasar)} {...input} />
    </Kolom>
  );
}

export function KolomPilihan({
  id,
  label,
  petunjuk,
  galat,
  wajib,
  pilihan,
  ...select
}: DasarKolom & Omit<ComponentProps<"select">, "id" | "name"> & { pilihan: { nilai: string; label: string }[] }) {
  const dasar = { id, label, petunjuk, galat, wajib };
  return (
    <Kolom {...dasar}>
      <select className={KONTROL} {...aria(dasar)} {...select}>
        <option value="">Pilih…</option>
        {pilihan.map((p) => (
          <option key={p.nilai} value={p.nilai}>
            {p.label}
          </option>
        ))}
      </select>
    </Kolom>
  );
}

export function KolomArea({
  id,
  label,
  petunjuk,
  galat,
  wajib,
  ...area
}: DasarKolom & Omit<ComponentProps<"textarea">, "id" | "name">) {
  const dasar = { id, label, petunjuk, galat, wajib };
  return (
    <Kolom {...dasar}>
      <textarea className={`${KONTROL} min-h-28`} {...aria(dasar)} {...area} />
    </Kolom>
  );
}
