import { API_BASE } from '../utils/api'
/**
 * Envía al backend solo los datos necesarios para calcular y explicar la reposición.
 */
function payloadMinimo(productos) {
  return {
    productos: productos.map(({ id, nombre, stock, stockMinimo, stockObjetivo }) => ({
      id,
      nombre,
      stock,
      stockMinimo,
      stockObjetivo,
    })),
  }
}

async function solicitarRecomendaciones(productos) {
  let response

  try {
    response = await fetch(`${API_BASE}/api/recomendaciones-compra`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payloadMinimo(productos)),
    })
  } catch {
    throw new Error(
      'No se pudo contactar con el backend local (/api). ' +
        'Si abriste el compilado (dist/) con un servidor estático, abrí la app desde ' +
        'http://127.0.0.1:3001 con «npm run server», o iniciá el backend con «npm run server».',
    )
  }

  let data = null
  try {
    data = await response.json()
  } catch {
    data = null
  }

  if (!response.ok) {
    throw new Error(
      data?.error ||
        `El backend respondió con estado ${response.status}. Verifica que esté iniciado con «npm run server».`,
    )
  }

  return data
}

export { solicitarRecomendaciones }
