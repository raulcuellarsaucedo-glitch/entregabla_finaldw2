import express from 'express'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

//const HOST = '127.0.0.1'
const HOST = '0.0.0.0'
const PORT = Number(process.env.PORT) || 3001
const OLLAMA_CHAT_URL = process.env.OLLAMA_URL || 'http://127.0.0.1:11434/api/chat'
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'qwen2.5-coder:1.5b'

// El backend también sirve la app compilada de Vue (dist/), para que la UI
// y la API compartan origen en el puerto 3001.
const DIST_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist')
const DIST_INDEX = join(DIST_DIR, 'index.html')
const hayBuild = existsSync(DIST_INDEX)
const OLLAMA_TIMEOUT_MS = 90_000
const MAX_PRODUCTS = 200
const MAX_EXPLICACIONES_MODELO = 6
const MAX_EXPLICACION = 280

const app = express()
app.disable('x-powered-by')
// CORS: permite que la página abierta en otro puerto (8080, 5173…) llame a esta API.
app.use((req, res, next) => {
  res.set({
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  })
  if (req.method === 'OPTIONS') {
    res.sendStatus(204)
    return
  }
  next()
})
app.use(express.json({ limit: '64kb' }))

/**
 * Convierte un valor en entero no negativo. Devuelve null si no es válido.
 */
function aEnteroNoNegativo(value) {
  const numero = Number(value)
  if (!Number.isFinite(numero) || numero < 0) return null
  return Math.trunc(numero)
}

/**
 * Solo conserva los campos necesarios para calcular y explicar la reposición.
 */
function normalizarProducto(entry) {
  if (!entry || typeof entry !== 'object') return null

  const id = String(entry.id ?? '').trim().slice(0, 100)
  const nombre = String(entry.nombre ?? '').trim().slice(0, 120)
  const stock = aEnteroNoNegativo(entry.stock)
  const stockMinimo = aEnteroNoNegativo(entry.stockMinimo)
  const stockObjetivo = aEnteroNoNegativo(entry.stockObjetivo)

  if (!id || !nombre || stock === null || stockMinimo === null || stockObjetivo === null) {
    return null
  }

  return { id, nombre, stock, stockMinimo, stockObjetivo }
}

function calcularCantidad(producto) {
  if (producto.stock > producto.stockMinimo) return 0
  return Math.max(0, producto.stockObjetivo - producto.stock)
}

function explicacionLocal(recomendacion) {
  return `Con ${recomendacion.stock} unidades en stock y un mínimo de ${recomendacion.stockMinimo}, comprar ${recomendacion.cantidad} unidades llevaría el inventario al objetivo de ${recomendacion.stockObjetivo}.`
}

function limpiarExplicacion(value) {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_EXPLICACION)
}

function extraerJSON(texto) {
  const inicio = texto.indexOf('{')
  const fin = texto.lastIndexOf('}')
  if (inicio === -1 || fin <= inicio) return null

  try {
    return JSON.parse(texto.slice(inicio, fin + 1))
  } catch {
    return null
  }
}

/**
 * Rechaza explicaciones que mencionen cantidades distintas a las calculadas
 * (o a los números que ya forman parte del nombre del producto).
 */
function explicacionCoherente(explicacion, recomendacion) {
  const permitidos = new Set(
    [
      ...(String(recomendacion.nombre).match(/\d+/g) ?? []),
      recomendacion.stock,
      recomendacion.stockMinimo,
      recomendacion.stockObjetivo,
      recomendacion.cantidad,
    ].map((numero) => String(Number(numero))),
  )

  return (explicacion.match(/\d+/g) ?? []).every((numero) =>
    permitidos.has(String(Number(numero))),
  )
}

/**
 * Pide a Ollama únicamente las explicaciones. Las cantidades ya vienen calculadas
 * y nunca se toman del texto devuelto por el modelo.
 */
async function explicarConOllama(recomendaciones) {
  const paraModelo = recomendaciones.slice(0, MAX_EXPLICACIONES_MODELO)
  const porIdProducto = new Map(paraModelo.map((item) => [item.id, item]))

  const payload = {
    model: OLLAMA_MODEL,
    stream: false,
    options: { temperature: 0, num_predict: 280 },
    messages: [
      {
        role: 'system',
        content:
          'Eres un asistente de inventario de una tienda de calzados. Recibirás recomendaciones de compra de calzado ya calculadas. ' +
          'Escribe una explicación breve en español (máximo 20 palabras) para cada una, mencionando ' +
          'el stock actual, el mínimo y el objetivo. No cambies, recalcules ni propongas otras ' +
          'cantidades. Responde únicamente con JSON válido con la forma ' +
          '{"explicaciones":[{"id":"<id>","explicacion":"<texto>"}]}.',
      },
      {
        role: 'user',
        content: JSON.stringify({
          recomendaciones: paraModelo.map((item) => ({
            id: item.id,
            nombre: item.nombre,
            stock: item.stock,
            stockMinimo: item.stockMinimo,
            stockObjetivo: item.stockObjetivo,
            cantidad: item.cantidad,
          })),
        }),
      },
    ],
  }

  const response = await fetch(OLLAMA_CHAT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(OLLAMA_TIMEOUT_MS),
  })

  if (!response.ok) {
    throw new Error(`Ollama respondió con estado ${response.status}.`)
  }

  const data = await response.json()
  const contenido = data?.message?.content

  if (typeof contenido !== 'string' || !contenido.trim()) {
    throw new Error('Ollama devolvió una respuesta vacía.')
  }

  const parsed = extraerJSON(contenido)
  if (!parsed || !Array.isArray(parsed.explicaciones)) {
    throw new Error('La respuesta de Ollama no tiene el formato esperado.')
  }

  const porId = new Map()
  for (const item of parsed.explicaciones) {
    if (!item || typeof item.id !== 'string') continue
    const recomendacion = porIdProducto.get(item.id)
    if (!recomendacion) continue

    const explicacion = limpiarExplicacion(item.explicacion)
    if (!explicacion || !explicacionCoherente(explicacion, recomendacion)) continue

    porId.set(item.id, explicacion)
  }

  return { porId, modelo: typeof data.model === 'string' ? data.model : OLLAMA_MODEL }
}

app.post('/api/recomendaciones-compra', async (req, res) => {
  const productos = req.body?.productos

  if (!Array.isArray(productos)) {
    res.status(400).json({ error: 'La solicitud debe incluir una lista "productos".' })
    return
  }

  const validos = productos.slice(0, MAX_PRODUCTS).map(normalizarProducto).filter(Boolean)
  const recomendaciones = validos
    .map((producto) => ({ ...producto, cantidad: calcularCantidad(producto) }))
    .filter((producto) => producto.cantidad > 0)
    .map((producto) => ({ ...producto, explicacion: explicacionLocal(producto) }))

  if (recomendaciones.length === 0) {
    res.json({ recomendaciones: [], motor: 'local', modelo: null, aviso: null })
    return
  }

  try {
    const { porId, modelo } = await explicarConOllama(recomendaciones)
    const conExplicaciones = recomendaciones.map((item) => ({
      ...item,
      explicacion: porId.get(item.id) ?? item.explicacion,
    }))
    const usadasPorModelo = recomendaciones.some((item) => porId.has(item.id))
    const faltantes = recomendaciones.length - porId.size

    res.json({
      recomendaciones: conExplicaciones,
      motor: usadasPorModelo ? 'ollama' : 'local',
      modelo: usadasPorModelo ? modelo : null,
      aviso: usadasPorModelo
        ? faltantes > 0
          ? 'Algunas explicaciones se generaron localmente para no sobrecargar al modelo.'
          : null
        : 'Ollama no devolvió explicaciones utilizables; se muestran explicaciones locales.',
    })
  } catch (error) {
    console.warn('No se pudo obtener explicaciones de Ollama:', error.message)
    res.json({
      recomendaciones,
      motor: 'local',
      modelo: null,
      aviso:
        'No se pudo contactar con Ollama; se muestran las cantidades calculadas y explicaciones locales.',
    })
  }
})

/**
 * Normaliza un producto del catálogo para usarlo como contexto del chat.
 */
function normalizarProductoChat(entry) {
  if (!entry || typeof entry !== 'object') return null

  const nombre = String(entry.nombre ?? '').trim().slice(0, 80)
  if (!nombre) return null

  const marca = String(entry.marca ?? '').trim().slice(0, 40)
  const categoria = String(entry.categoria ?? '').trim().slice(0, 40)
  const precio = Number(entry.precio)
  const stock = aEnteroNoNegativo(entry.stock)
  const talla = aEnteroNoNegativo(entry.talla)

  return {
    nombre,
    marca,
    categoria,
    talla: talla && talla > 0 ? talla : null,
    precio: Number.isFinite(precio) && precio >= 0 ? precio : null,
    stock: stock ?? 0,
  }
}

/**
 * Arma un resumen compacto del catálogo para incluirlo en el prompt.
 */
function resumenCatalogo(productos) {
  const lineas = productos.slice(0, 60).map((p) => {
    const partes = [p.nombre]
    if (p.marca) partes.push(`marca ${p.marca}`)
    if (p.categoria) partes.push(`categoría ${p.categoria}`)
    if (p.talla) partes.push(`talla ${p.talla}`)
    if (p.precio !== null) partes.push(`precio Bs ${p.precio}`)
    partes.push(p.stock > 0 ? `stock ${p.stock}` : 'agotado')
    return '- ' + partes.join(', ')
  })

  return lineas.join('\n')
}

/**
 * Estado de Ollama y modelos disponibles para el selector del chatbot.
 */
app.get('/api/chat/estado', async (_req, res) => {
  try {
    const tagsUrl = new URL('/api/tags', OLLAMA_CHAT_URL).toString()
    const response = await fetch(tagsUrl, { signal: AbortSignal.timeout(4000) })
    if (!response.ok) throw new Error(`Ollama respondió con estado ${response.status}.`)
    const data = await response.json()
    const modelos = Array.isArray(data.models) ? data.models.map((item) => item.name).filter(Boolean) : []
    const modeloDisponible = modelos.find((name) => name === OLLAMA_MODEL) || modelos[0] || null
    res.json({ conectado: true, url: tagsUrl, modeloPreferido: OLLAMA_MODEL, modeloDisponible, modelos })
  } catch {
    res.json({
      conectado: false,
      url: OLLAMA_CHAT_URL,
      modeloPreferido: OLLAMA_MODEL,
      modeloDisponible: null,
      modelos: [],
      ayuda: `Inicia Ollama y descarga un modelo con: ollama pull ${OLLAMA_MODEL}`,
    })
  }
})

/**
 * Chat con respuestas progresivas. Ollama envía NDJSON y el backend reenvía
 * cada fragmento al navegador para que el texto aparezca mientras se genera.
 */
app.post('/api/chat', async (req, res) => {
  const mensaje = typeof req.body?.mensaje === 'string' ? req.body.mensaje.trim().slice(0, 500) : ''
  if (!mensaje) {
    res.status(400).json({ error: 'Escribe un mensaje válido para el asistente.' })
    return
  }

  const productos = Array.isArray(req.body?.productos)
    ? req.body.productos.slice(0, MAX_PRODUCTS).map(normalizarProductoChat).filter(Boolean)
    : []
  const catalogo = resumenCatalogo(productos)
  const contextoCatalogo = catalogo
    ? `Catálogo actual de Luana Store. Utiliza exclusivamente estos datos:\n${catalogo}`
    : 'No se recibió el catálogo. Si preguntan por productos, precios, tallas o stock, explica que no tienes esa información.'

  let modelo = OLLAMA_MODEL
  try {
    const tagsUrl = new URL('/api/tags', OLLAMA_CHAT_URL).toString()
    const tagsResponse = await fetch(tagsUrl, { signal: AbortSignal.timeout(3000) })
    if (!tagsResponse.ok) throw new Error('No se pudo consultar la lista de modelos de Ollama.')
    const tags = await tagsResponse.json()
    const modelosDisponibles = Array.isArray(tags.models) ? tags.models.map((item) => item.name) : []
    if (!modelosDisponibles.length) throw new Error(`No hay modelos descargados. Ejecuta: ollama pull ${OLLAMA_MODEL}`)
    const solicitado = typeof req.body?.modelo === 'string' ? req.body.modelo : ''
    modelo = solicitado && modelosDisponibles.includes(solicitado)
      ? solicitado
      : (modelosDisponibles.includes(OLLAMA_MODEL) ? OLLAMA_MODEL : modelosDisponibles[0])
  } catch (error) {
    res.status(503).json({ error: `Ollama no está disponible. Inicia el servicio y comprueba el modelo. ${error.message}` })
    return
  }

  const historial = Array.isArray(req.body?.historial)
    ? req.body.historial.slice(-10).filter((item) =>
        item && ['user', 'assistant'].includes(item.role) && typeof item.content === 'string'
      ).map((item) => ({ role: item.role, content: item.content.slice(0, 1000) }))
    : []

  const system =
    'Eres Luana, la asistente virtual de Luana Store, una tienda de calzados. ' +
    'Responde siempre en español, de forma amable, clara y breve. Ayuda a consultar calzados, marcas, categorías, tallas, precios y disponibilidad. ' +
    'Para precios, tallas, stock y recomendaciones utiliza únicamente el catálogo proporcionado. No inventes productos, precios, tallas ni existencias. ' +
    'Recomienda únicamente productos con stock mayor que cero. Si un producto está agotado, indícalo y ofrece una alternativa disponible del catálogo. ' +
    'Los precios están expresados en bolivianos (Bs). Si preguntan algo que no esté relacionado con Luana Store o sus productos, explica amablemente que tu función es ayudar con la tienda.\n\n' +
    contextoCatalogo

  const messages = [
    { role: 'system', content: system },
    ...historial,
    { role: 'user', content: mensaje },
  ]

  let upstream
  try {
    upstream = await fetch(OLLAMA_CHAT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: modelo,
        messages,
        stream: true,
        keep_alive: '30m',
        options: { temperature: 0.3, num_ctx: 4096 },
      }),
      signal: AbortSignal.timeout(180_000),
    })
    if (!upstream.ok || !upstream.body) {
      const detail = await upstream.text().catch(() => '')
      throw new Error(`Ollama rechazó la solicitud (${upstream.status}). ${detail.slice(0, 250)}`)
    }
  } catch (error) {
    res.status(502).json({ error: `No se pudo generar la respuesta con Ollama: ${error.message}` })
    return
  }

  res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8')
  res.setHeader('Cache-Control', 'no-cache, no-transform')
  res.setHeader('X-Accel-Buffering', 'no')

  try {
    const reader = upstream.body.getReader()
    const decoder = new TextDecoder()
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (res.destroyed) {
        await reader.cancel().catch(() => {})
        return
      }
      res.write(decoder.decode(value, { stream: true }))
    }
    res.end()
  } catch (error) {
    if (!res.headersSent) {
      res.status(502).json({ error: `Se interrumpió la respuesta de Ollama: ${error.message}` })
    } else {
      res.write(JSON.stringify({ error: 'Se interrumpió la respuesta de la IA. Inténtalo nuevamente.' }) + '\n')
      res.end()
    }
  }
})

/**
 * Diagnóstico rápido: confirma si el backend responde y si Ollama está
 * accesible en la dirección configurada, con el modelo pedido.
 * Probar con: curl http://127.0.0.1:3001/api/salud
 */
app.get('/api/salud', async (_req, res) => {
  let ollama = { disponible: false, url: OLLAMA_CHAT_URL, modelo: OLLAMA_MODEL }
  try {
    const urlTags = new URL('/api/tags', OLLAMA_CHAT_URL).toString()
    const response = await fetch(urlTags, { signal: AbortSignal.timeout(3000) })
    if (response.ok) {
      const data = await response.json()
      const modelos = Array.isArray(data?.models) ? data.models.map((m) => m.name) : []
      ollama = { disponible: true, url: OLLAMA_CHAT_URL, modelo: OLLAMA_MODEL, modelos }
    }
  } catch {
    // Se responde con disponible:false; el detalle está en `url`/`modelo`.
  }
  res.json({ backend: 'ok', ollama })
})

// Sirve el Vue compilado (dist/) en el mismo origen que la API.
// Sin esto, al abrir el compilado con un servidor estático la llamada
// fetch('/api/...') nunca llega a este backend y la IA no responde.
if (hayBuild) {
  app.use(express.static(DIST_DIR))
  app.use((req, res, next) => {
    if (req.path.startsWith('/api/')) {
      res.status(404).json({ error: 'Ruta de API no encontrada.' })
      return
    }
    if (req.method === 'GET' || req.method === 'HEAD') {
      res.sendFile(DIST_INDEX)
      return
    }
    next()
  })
}

app.use((error, _req, res, _next) => {
  if (error?.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'El cuerpo de la solicitud no es JSON válido.' })
    return
  }

  console.error('Error no controlado:', error)
  res.status(500).json({ error: 'Error interno del servidor.' })
})

app.listen(PORT, HOST, (error) => {
  if (error) {
    console.error(`✗ No se pudo iniciar el servidor en el puerto ${PORT}: ${error.message}`)
    if (error.code === 'EADDRINUSE') {
      console.error(
        `  El puerto ${PORT} ya está en uso (probablemente una copia anterior del backend).\n` +
          '  Ciérrala con «./iniciar.sh stop» o «pkill -f "node server/index.js"» y vuelve a intentar.',
      )
    }
    process.exit(1)
  }
  console.log(`API de sugerencias de compra: http://${HOST}:${PORT}/api/recomendaciones-compra`)
  console.log(`Ollama configurado en ${OLLAMA_CHAT_URL} con el modelo ${OLLAMA_MODEL}`)
  if (hayBuild) {
    console.log(`Aplicación compilada (Vue): http://127.0.0.1:${PORT}/`)
    console.log('Abrí esa dirección (no sirvas dist/ con otro servidor): la UI y la API van juntas.')
  } else {
    console.log('Sin build de Vue (dist/): ejecutá «npm run build» para servir la app desde este puerto.')
  }
})
