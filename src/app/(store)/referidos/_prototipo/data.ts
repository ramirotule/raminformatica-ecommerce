// PROTOTIPO — datos ficticios para visualizar la experiencia del programa de referidos.

export const IG_USERNAME = "ram.informatica";
export const IG_PROFILE_URL = `https://instagram.com/${IG_USERNAME}`;
export const igDmLink = (ref: string) => `https://ig.me/m/${IG_USERNAME}?ref=${ref}`;

export const campaign = {
  name: "Ayudanos a crecer",
  startsAt: "15/11/2026",
  endsAt: "15/12/2026",
  daysLeft: 23,
  prizes: [
    {
      kind: "ranking" as const,
      title: "1° puesto del ranking",
      prize: "AirPods Pro (2ª gen.)",
      detail: "Gana quien sume más amigos validados al cierre.",
    },
    {
      kind: "ranking" as const,
      title: "2° puesto del ranking",
      prize: "Parlante JBL Flip 6",
      detail: "Segundo lugar en referidos validados.",
    },
    {
      kind: "sorteo" as const,
      title: "Sorteo entre participantes",
      prize: "Joystick DualSense PS5",
      detail: "Participan todos los que tengan al menos 1 amigo validado.",
    },
  ],
};

export type RankingRow = {
  position: number;
  alias: string;
  approved: number;
  isMe?: boolean;
};

export const ranking: RankingRow[] = [
  { position: 1, alias: "María G.", approved: 85 },
  { position: 2, alias: "Juan P.", approved: 62 },
  { position: 3, alias: "Pedro L.", approved: 47 },
  { position: 4, alias: "Ramiro T.", approved: 22, isMe: true },
  { position: 5, alias: "Sofía R.", approved: 19 },
  { position: 6, alias: "Lucas M.", approved: 17 },
  { position: 7, alias: "Camila V.", approved: 12 },
  { position: 8, alias: "Tomás A.", approved: 9 },
  { position: 9, alias: "Agustina B.", approved: 7 },
  { position: 10, alias: "Nicolás F.", approved: 5 },
];

export const me = {
  name: "Ramiro",
  alias: "Ramiro T.",
  code: "juan123",
  instagram: "@ramirotule",
  stats: {
    visits: 148,
    started: 31,
    pending: 4,
    approved: 22,
    rejected: 5,
    position: 4,
    totalParticipants: 213,
  },
};

export type ReferralStatus = "pendiente" | "aprobado" | "rechazado" | "duplicado";

export const myReferrals: Array<{
  handle: string;
  date: string;
  status: ReferralStatus;
  reason?: string;
}> = [
  { handle: "@mar***na", date: "Hoy 14:32", status: "aprobado" },
  { handle: "@fe***_09", date: "Hoy 11:05", status: "pendiente", reason: "Todavía no nos sigue" },
  { handle: "@lu***to", date: "Ayer 22:41", status: "aprobado" },
  { handle: "@ca***ez", date: "Ayer 19:10", status: "duplicado", reason: "Ya lo había referido otra persona" },
  { handle: "@jo***s", date: "Ayer 09:58", status: "rechazado", reason: "Ya nos seguía antes de la campaña" },
  { handle: "@va***ia", date: "12/11", status: "aprobado" },
];

export const shareText = (url: string) =>
  `¡Sumate a la comunidad de RAM Informática! 🚀 Seguilos en Instagram con mi link y participá por premios tecnológicos: ${url}`;
