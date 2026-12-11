import Link from "next/link";
import { ArrowRight } from "lucide-react";

export default function AboutPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-16">
      <span className="section-label">Inversiones Maximiliano 2024 C.A.</span>
      <h1 className="heading-lg mt-3 mb-8">
        CONSTRUIMOS CONFIANZA <span className="text-brand-green">SOBRE DOS RUEDAS.</span>
      </h1>
      <p className="text-gray-400 text-lg leading-relaxed mb-8">
        Somos una empresa orientada a la comercialización de repuestos y accesorios para
        motocicletas. Nuestro objetivo es ofrecer atención cercana, disponibilidad y soluciones
        prácticas para cada cliente.
      </p>
      <ul className="space-y-3 mb-12">
        {[
          "Atención personalizada",
          "Repuestos y accesorios de calidad",
          "Asesoría para tu moto",
          "Respuesta rápida",
        ].map((item) => (
          <li key={item} className="flex items-center gap-3 text-gray-300">
            <span className="w-5 h-5 rounded-full bg-brand-green/20 text-brand-green flex items-center justify-center text-xs font-bold">
              ✓
            </span>
            {item}
          </li>
        ))}
      </ul>
      <Link href="/productos" className="btn-primary">
        Ver catálogo <ArrowRight size={18} />
      </Link>
    </div>
  );
}
