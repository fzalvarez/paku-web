import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      {
        source: "/politica-de-privacidad",
        destination: "/politicas/privacidad",
        permanent: true,
      },
      {
        source: "/terminos-y-condiciones",
        destination: "/politicas/terminos-y-condiciones",
        permanent: true,
      },
      // "Mis pedidos" vive dentro de /account desde 2026-10; se mantienen los enlaces viejos
      { source: "/mis-pedidos", destination: "/account/orders", permanent: true },
      { source: "/mis-pedidos/:id", destination: "/account/orders/:id", permanent: true },
      // Enlace corto a la app de clientes en Play Store: el formulario de afiliación de Culqi no
      // acepta "?" ni "=" en la URL del comercio. Temporal (307) por si luego hay landing propia.
      {
        source: "/app",
        destination: "https://play.google.com/store/apps/details?id=com.paku.user",
        permanent: false,
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
      // Fotos de mascotas desde la API (bucket S3, CDN, etc.)
      {
        protocol: "https",
        hostname: "**",
      },
      {
        protocol: "http",
        hostname: "**",
      },
    ],
  },
};

export default nextConfig;
