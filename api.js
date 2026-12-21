// URL base del backend. Funciona desde cualquier puerto (3001, 8080, 5173…):
// el navegador llama directamente al backend en el puerto 3001 del mismo equipo.
// Se puede cambiar con VITE_API_URL (por ejemplo, en un archivo .env).
const API_BASE =
  import.meta.env.VITE_API_URL ||
  `${window.location.protocol}//${window.location.hostname}:3001`

export { API_BASE }
