import type { Incident } from '../../lib/backend/types';
export default function LostView({ incident }: { incident: Incident }) {
  return <main className="p-6">{incident.id}</main>;
}
