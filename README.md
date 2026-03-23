Requisitos previos
- Instala Node.js 20+ (trae npm) y compila dependencias nativas (en Windows, “Visual Studio Build Tools” + Python para better-sqlite3).
- Opcional: tener SQLite CLI si quieres inspeccionar la BD.
Clonado inicial
- git clone <repo>  
- cd MiProyectoLocal
Backend
- cd backend
- npm install  # instala Express, better-sqlite3, ws, multer, tsx, etc.
- npm run dev  # inicia el servidor (http://localhost:3000) con Vite middleware para servir el frontend en dev.
  - Para revisar tipos sin compilar: npx tsc --noEmit server.ts
  - Producción puntual: NODE_ENV=production npx tsx server.ts (requiere frontend/dist copiado dentro de backend/dist).
Frontend
- (En otra terminal) cd frontend
- npm install  # instala React, Vite, motion, lucide-react, recharts, jspdf, etc.
- npm run dev  # levanta Vite en http://localhost:5173
  - Build de producción: npm run build
  - Vista previa del build: npm run preview
Variables y archivos
- Copia frontend/env.example a frontend/.env si necesitas configurar VITE_API_URL, GEMINI_API_KEY, etc. (No commitear el .env).
- Si deseas volumen histórico:
  - Copia backend/edomex_gestion.db (para mantener datos)
  - Copia backend/uploads/ para conservar PDFs ya cargados; de lo contrario se regeneran en blanco.
Flujo típico para levantar el sistema en otra máquina
1. Clonar repo.
2. Instalar dependencias backend y frontend con los comandos anteriores.
3. Ejecutar npm run dev en ambos directorios (dos terminales).
4. Abrir http://localhost:5173, ingresar con admin/admin123, registrar solicitudes y cargar documentos PDF.
Con estos comandos/conjunto de librerías puedes reproducir el entorno.
