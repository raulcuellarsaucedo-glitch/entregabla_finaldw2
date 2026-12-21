# Luana Store — Inventario de calzados

CRUD de inventario de una tienda de calzados (zapatillas, deportivos, botas, sandalias, zapatos
formales y tacones) con Vue 3 + Vite. Los datos se guardan en `localStorage` y las sugerencias
de compra se calculan en un backend local con explicaciones de Ollama.

## Funcionalidad

- Grilla de tarjetas de calzado con búsqueda (nombre, marca, categoría o talla) y filtro por categoría.
- Crear y editar calzados con validación de nombre, categoría, talla (opcional), precio, stock,
  stock mínimo y stock objetivo.
- Eliminar calzados con confirmación.
- Resumen de productos, unidades y valor total del inventario.
- **Sugerir compras**: pide al backend las reposiciones necesarias, con la cantidad calculada y
  una explicación breve.
- Datos de ejemplo precargados en la primera visita.

## Requisitos

- Node.js 18 o superior (usa `fetch` nativo en el backend).
- Ollama instalado y en ejecución (solo para las explicaciones; las cantidades se muestran
  aunque Ollama no esté disponible).

## Inicio rápido (recomendado)

Un solo comando compila y levanta todo en `http://127.0.0.1:3001` (la app y la API comparten
origen, no hace falta Vite):

```bash
./iniciar.sh          # compila y arranca backend (+ Ollama si no está corriendo)
./iniciar.sh stop     # detiene el backend
```

Luego abrí **http://127.0.0.1:3001**. Si Ollama no está disponible, el catálogo, el carrito y las
cantidades funcionan igual; solo el chat IA y las explicaciones del modelo no responderán.

## Inicio en modo desarrollo

En tres terminales:

```bash
# 1. Ollama (si no está corriendo ya como servicio)
ollama serve

# 2. Backend en 127.0.0.1:3001
npm run server

# 3. Vue con Vite en http://localhost:5173
npm run dev
```

El modelo debe existir en Ollama:

```bash
ollama pull qwen2.5-coder:1.5b
ollama list
```

El backend llama a `http://127.0.0.1:11434/api/chat` con `stream: false` y el modelo
`qwen2.5-coder:1.5b`. Escucha en `0.0.0.0:3001` (configurable con `PORT`) y Vite redirige `/api`
hacia él. El backend también sirve la app compilada (`dist/`) en el puerto 3001 si existe el build.

Verificación rápida del backend:

```bash
curl http://127.0.0.1:3001/api/salud

curl -X POST http://127.0.0.1:3001/api/recomendaciones-compra \
  -H 'Content-Type: application/json' \
  -d '{"productos":[{"id":"1","nombre":"Zapatilla Nike Air Max","stock":1,"stockMinimo":4,"stockObjetivo":10}]}'
```

## Sugerencias de compra

Cada calzado tiene `stockMinimo` y `stockObjetivo`. Si `stock <= stockMinimo`, el backend
recomienda `stockObjetivo - stock`; en caso contrario, 0. Las cantidades se calculan en el
servidor y el modelo solo redacta las explicaciones. Si Ollama falla o no está disponible, la
respuesta incluye las mismas cantidades con explicaciones locales y un aviso.

La talla es solo informativa para la interfaz: no se envía al backend, así que el cálculo y la
validación de las explicaciones de la IA no cambian.

Los productos guardados antes de este cambio se cargan sin errores: se les asigna un mínimo de
2 y un objetivo igual al mayor entre ese mínimo y su stock actual (editable desde el formulario).

## Comprobación

```bash
npm run build
```
