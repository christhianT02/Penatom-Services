export default function Placeholder({ title, phase }: { title: string; phase: string }) {
  return (
    <div className="rounded-2xl bg-white p-6 text-center">
      <h1 className="text-2xl font-extrabold">{title}</h1>
      <p className="mt-2 text-silver" style={{ color: '#6b7280' }}>Disponible en la {phase}.</p>
    </div>
  )
}
