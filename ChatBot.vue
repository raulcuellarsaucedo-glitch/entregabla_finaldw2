<script setup>
import { API_BASE } from '../utils/api'
import { nextTick, ref, watch } from 'vue'
import { products } from '../composables/useProducts'

const props = defineProps({
  open: { type: Boolean, default: false },
})
const emit = defineEmits(['open', 'close'])

const messages = ref([])
const input = ref('')
const loading = ref(false)
const status = ref(null)
const selectedModel = ref('')
const listEl = ref(null)

const quickQuestions = [
  '¿Qué zapatillas tienen disponibles?',
  'Recomiéndame un calzado para uso diario',
  '¿Qué productos tienen poco stock?',
  '¿Qué tallas hay disponibles?',
]

function catalogData() {
  return products.value.map(({ nombre, marca, categoria, talla, precio, stock }) => ({
    nombre, marca, categoria, talla, precio, stock,
  }))
}

async function loadStatus(force = false) {
  try {
    const response = await fetch(`${API_BASE}/api/chat/estado${force ? '?force=1' : ''}`)
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.error || `Error ${response.status}`)
    status.value = data
    if (!selectedModel.value || !data.modelos?.includes(selectedModel.value)) {
      selectedModel.value = data.modeloDisponible || ''
    }
  } catch {
    status.value = { conectado: false, modelos: [], modeloDisponible: null }
  }
}

watch(() => props.open, (isOpen) => {
  if (isOpen) {
    if (!status.value) loadStatus()
    scrollToEnd()
  }
})

async function scrollToEnd() {
  await nextTick()
  if (listEl.value) listEl.value.scrollTop = listEl.value.scrollHeight
}

async function ask(suggestedText) {
  const text = (suggestedText ?? input.value).trim()
  if (!text || loading.value) return
  if (!status.value?.conectado) await loadStatus(true)
  if (!status.value?.conectado) {
    messages.value.push({ role: 'assistant', text: 'No puedo conectarme con Ollama. Comprueba que el servicio esté iniciado y vuelve a intentarlo.', error: true })
    scrollToEnd()
    return
  }

  const history = messages.value
    .filter((message) => message.text && !message.error)
    .slice(-10)
    .map((message) => ({ role: message.role, content: message.text }))

  input.value = ''
  messages.value.push({ role: 'user', text })
  messages.value.push({ role: 'assistant', text: '', error: false })
  const answerIndex = messages.value.length - 1
  loading.value = true
  scrollToEnd()

  let buffer = ''
  let pending = ''
  let animationFrame = 0
  const flush = () => {
    animationFrame = 0
    if (!pending) return
    messages.value[answerIndex].text += pending
    pending = ''
    scrollToEnd()
  }

  try {
    const response = await fetch(`${API_BASE}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mensaje: text,
        historial: history,
        productos: catalogData(),
        modelo: selectedModel.value || undefined,
      }),
    })

    const contentType = response.headers.get('content-type') || ''
    if (!response.ok || !response.body || !contentType.includes('application/x-ndjson')) {
      const data = await response.json().catch(() => ({}))
      throw new Error(data.error || `No se pudo consultar el asistente (HTTP ${response.status}).`)
    }

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      let newline
      while ((newline = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, newline).trim()
        buffer = buffer.slice(newline + 1)
        if (!line) continue
        let chunk
        try { chunk = JSON.parse(line) } catch { continue }
        if (chunk.error) throw new Error(chunk.error)
        const token = chunk.message?.content || ''
        if (token) {
          pending += token
          if (!animationFrame) animationFrame = requestAnimationFrame(flush)
        }
      }
    }
    if (buffer.trim()) {
      let last = null
      try { last = JSON.parse(buffer.trim()) } catch { /* El último fragmento puede estar incompleto. */ }
      if (last?.error) throw new Error(last.error)
      if (last?.message?.content) pending += last.message.content
    }
  } catch (error) {
    messages.value[answerIndex].error = true
    messages.value[answerIndex].text = `⚠️ ${error.message || 'Ocurrió un error al consultar Ollama.'}`
    loadStatus(true)
  } finally {
    if (animationFrame) cancelAnimationFrame(animationFrame)
    flush()
    if (!messages.value[answerIndex].text) messages.value[answerIndex].text = '(El asistente no generó una respuesta.)'
    loading.value = false
    scrollToEnd()
  }
}
</script>

<template>
  <button
    v-if="!props.open"
    type="button"
    class="chat-fab"
    aria-label="Abrir asistente IA de Luana Store"
    @click="emit('open')"
  >
    <span>🤖</span><span class="fab-text">Pregúntale a Luana</span>
    <span v-if="status && !status.conectado" class="fab-dot" title="Ollama desconectado"></span>
  </button>

  <section v-if="props.open" class="chat-panel" role="dialog" aria-labelledby="chat-title">
    <header class="chat-header">
      <div class="chat-heading">
        <span class="chat-avatar">👟</span>
        <div>
          <h2 id="chat-title">Asistente Luana</h2>
          <p class="chat-status" v-if="status">
            <span class="status-dot" :class="{ online: status.conectado }"></span>
            {{ status.conectado ? `Ollama conectado · ${selectedModel || status.modeloDisponible || 'sin modelo'}` : 'Ollama desconectado' }}
          </p>
          <p class="chat-status" v-else>Comprobando conexión con Ollama…</p>
        </div>
      </div>
      <button type="button" class="chat-close" aria-label="Cerrar asistente" @click="emit('close')">✕</button>
    </header>

    <div v-if="status && !status.conectado" class="chat-warning">
      Ollama no está disponible. Inicia el servicio con <code>ollama serve</code> y comprueba que tengas un modelo descargado.
      <button type="button" @click="loadStatus(true)">Volver a comprobar</button>
    </div>

    <label v-else-if="status && status.modelos.length > 1" class="model-select">
      Modelo local
      <select v-model="selectedModel" :disabled="loading">
        <option v-for="model in status.modelos" :key="model" :value="model">{{ model }}</option>
      </select>
    </label>

    <div ref="listEl" class="chat-messages" aria-live="polite">
      <div v-if="!messages.length" class="chat-welcome">
        <p>¡Hola! Soy el asistente de <strong>Luana Store</strong>. Puedo ayudarte a consultar calzados, precios, tallas y disponibilidad del catálogo.</p>
        <div class="chat-quick">
          <button v-for="question in quickQuestions" :key="question" type="button" @click="ask(question)" :disabled="loading || !status?.conectado">{{ question }}</button>
        </div>
      </div>
      <div
        v-for="(message, index) in messages"
        :key="index"
        class="chat-message"
        :class="[message.role, { error: message.error }]"
      >
        <p>{{ message.text || '…' }}</p>
      </div>
      <p v-if="loading" class="chat-typing">Luana está escribiendo…</p>
    </div>

    <form class="chat-input" @submit.prevent="ask()">
      <input
        v-model="input"
        type="text"
        placeholder="Pregunta por productos, tallas o precios…"
        aria-label="Mensaje para el asistente"
        maxlength="500"
        :disabled="loading || !status?.conectado"
      />
      <button type="submit" :disabled="loading || !input.trim() || !status?.conectado" aria-label="Enviar mensaje">➤</button>
    </form>
  </section>
</template>

<style scoped>
.chat-fab {
  position: fixed; right: 1.25rem; bottom: 1.25rem; z-index: 1000;
  display: inline-flex; align-items: center; gap: .55rem; padding: .8rem 1.15rem;
  border: 0; border-radius: 999px; background: var(--accent); color: var(--accent-contrast);
  font: inherit; font-weight: 800; cursor: pointer; box-shadow: 0 10px 28px rgba(0,0,0,.24);
}
.chat-fab:hover { background: var(--accent-strong); transform: translateY(-1px); }
.fab-dot { position: absolute; top: 2px; right: 5px; width: 11px; height: 11px; border-radius: 50%; background: #f59e0b; border: 2px solid var(--surface); }
.chat-panel {
  position: fixed; right: 1.25rem; bottom: 1.25rem; z-index: 1000;
  width: min(390px, calc(100vw - 2rem)); height: min(570px, calc(100vh - 2rem));
  display: flex; flex-direction: column; overflow: hidden; border: 1px solid var(--border);
  border-radius: 18px; background: var(--surface); box-shadow: 0 22px 50px rgba(0,0,0,.28);
}
.chat-header { display:flex; align-items:center; justify-content:space-between; gap:.7rem; padding:.85rem 1rem; background:linear-gradient(135deg,var(--accent),var(--accent-strong)); color:#fff; }
.chat-heading { display:flex; align-items:center; gap:.65rem; min-width:0; }
.chat-avatar { display:grid; place-items:center; width:38px; height:38px; flex:none; border-radius:50%; background:rgba(255,255,255,.18); font-size:1.25rem; }
.chat-header h2 { margin:0; color:#fff; font-size:1rem; }
.chat-status { display:flex; align-items:center; gap:.4rem; margin:.15rem 0 0; font-size:.72rem; opacity:.9; }
.status-dot { width:8px; height:8px; flex:none; border-radius:50%; background:#fca5a5; }
.status-dot.online { background:#86efac; }
.chat-close { border:0; border-radius:8px; padding:.4rem .55rem; background:transparent; color:#fff; font-size:1rem; font-weight:800; cursor:pointer; }
.chat-close:hover { background:rgba(255,255,255,.15); }
.chat-warning { padding:.7rem .85rem; background:#fffbeb; color:#92400e; border-bottom:1px solid #fde68a; font-size:.78rem; line-height:1.45; }
.chat-warning button { display:block; margin-top:.4rem; border:0; background:transparent; color:#92400e; text-decoration:underline; font-weight:700; cursor:pointer; }
.model-select { display:flex; align-items:center; gap:.6rem; padding:.55rem .8rem; border-bottom:1px solid var(--border); color:var(--text-h); font-size:.78rem; font-weight:700; }
.model-select select { flex:1; min-width:0; padding:.35rem .45rem; border:1px solid var(--border); border-radius:7px; background:var(--surface); color:var(--text-h); }
.chat-messages { flex:1; overflow-y:auto; display:flex; flex-direction:column; gap:.65rem; padding:.9rem; background:var(--surface-alt); }
.chat-welcome p { margin:0 0 .7rem; padding:.75rem .85rem; border:1px solid var(--border); border-radius:13px 13px 13px 4px; background:var(--surface); color:var(--text-h); font-size:.86rem; line-height:1.5; }
.chat-quick { display:flex; flex-wrap:wrap; gap:.4rem; }
.chat-quick button { padding:.4rem .65rem; border:1px solid var(--accent-border); border-radius:999px; background:var(--surface); color:var(--accent); font:inherit; font-size:.76rem; font-weight:650; text-align:left; cursor:pointer; }
.chat-quick button:hover:not(:disabled) { background:var(--accent-bg); }
.chat-quick button:disabled { opacity:.5; cursor:not-allowed; }
.chat-message { max-width:86%; padding:.6rem .8rem; border-radius:13px; font-size:.86rem; line-height:1.5; }
.chat-message p { margin:0; white-space:pre-wrap; overflow-wrap:anywhere; }
.chat-message.user { align-self:flex-end; border-bottom-right-radius:4px; background:var(--accent); color:var(--accent-contrast); }
.chat-message.assistant { align-self:flex-start; border:1px solid var(--border); border-bottom-left-radius:4px; background:var(--surface); color:var(--text-h); }
.chat-message.error { border-color:#fecaca; background:#fef2f2; color:#991b1b; }
.chat-typing { margin:0; align-self:flex-start; color:var(--text-muted); font-size:.76rem; font-style:italic; }
.chat-input { display:flex; gap:.45rem; padding:.65rem; border-top:1px solid var(--border); background:var(--surface); }
.chat-input input { flex:1; min-width:0; padding:.6rem .7rem; border:1px solid var(--border); border-radius:999px; background:var(--surface); color:var(--text-h); font:inherit; font-size:.85rem; }
.chat-input input:focus { outline:none; border-color:var(--accent); box-shadow:0 0 0 3px var(--accent-bg); }
.chat-input button { width:42px; height:42px; flex:none; border:0; border-radius:50%; background:var(--accent); color:var(--accent-contrast); font-size:1.1rem; cursor:pointer; }
.chat-input button:disabled { opacity:.5; cursor:not-allowed; }
@media(max-width:560px) { .chat-panel { right:.6rem; bottom:.6rem; width:calc(100vw - 1.2rem); height:min(590px,calc(100vh - 1.2rem)); } .chat-fab { right:.8rem; bottom:.8rem; } .fab-text { display:none; } }
</style>
