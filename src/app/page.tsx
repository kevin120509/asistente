import Link from "next/link";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gray-50 p-4">
      <h1 className="mb-4 text-4xl font-bold text-gray-900">Bienvenido</h1>
      <p className="mb-8 text-lg text-gray-600">Sistema de Asistente</p>
      <div className="flex gap-4">
        <Link 
          href="/login" 
          className="rounded-md bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          Iniciar Sesión
        </Link>
      </div>
    </div>
  );
}
