<script setup>
import { computed } from 'vue'
import { formatPrice } from '../utils/format'

const props = defineProps({
  items: {
    type: Array,
    required: true,
  },
})

const emit = defineEmits(['remove-item', 'checkout', 'close'])

const cartTotal = computed(() =>
  props.items.reduce((total, item) => total + item.precio * item.quantity, 0),
)
</script>

<template>
  <div class="cart-overlay" @click.self="emit('close')">
    <aside class="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="cart-title">
      <header class="cart-header">
        <h2 id="cart-title">Tu carrito</h2>
        <button type="button" class="btn btn--ghost btn--sm" aria-label="Cerrar carrito" @click="emit('close')">
          ✕
        </button>
      </header>

      <div class="cart-items">
        <p v-if="props.items.length === 0" class="cart-empty">
          Tu carrito está vacío. Agrega calzado del catálogo para comenzar tu compra.
        </p>
        <ul v-else class="cart-list">
          <li v-for="item in props.items" :key="item.id" class="cart-item">
            <div class="cart-item-info">
              <span class="cart-item-icon" aria-hidden="true">👟</span>
              <div class="cart-item-text">
                <span class="name">{{ item.nombre }}</span>
                <span class="price">
                  {{ formatPrice(item.precio) }} × {{ item.quantity }} =
                  <strong>{{ formatPrice(item.precio * item.quantity) }}</strong>
                </span>
              </div>
            </div>
            <button
              type="button"
              class="btn btn--ghost btn--sm"
              @click="emit('remove-item', item.id)"
            >
              Quitar
            </button>
          </li>
        </ul>
      </div>

      <footer class="cart-footer">
        <div class="cart-total">
          <span>Subtotal</span>
          <strong>{{ formatPrice(cartTotal) }}</strong>
        </div>
        <button
          type="button"
          class="btn btn--primary cart-checkout"
          :disabled="props.items.length === 0"
          @click="emit('checkout')"
        >
          Finalizar compra
        </button>
      </footer>
    </aside>
  </div>
</template>

<style scoped>
.cart-overlay {
  position: fixed;
  inset: 0;
  background: rgba(20, 10, 14, 0.45);
  display: flex;
  justify-content: flex-end;
  z-index: 1100;
}

.cart-drawer {
  width: min(360px, 100%);
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--surface);
  box-shadow: -10px 0 30px rgba(0, 0, 0, 0.2);
}

.cart-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1.1rem 1.25rem;
  border-bottom: 1px solid var(--border);
}

.cart-header h2 {
  margin: 0;
  font-size: 1.25rem;
  color: var(--text-h);
}

.cart-items {
  flex: 1;
  overflow-y: auto;
  padding: 1rem 1.25rem;
}

.cart-empty {
  color: var(--text);
  font-size: 0.9rem;
  line-height: 1.5;
}

.cart-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.cart-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.65rem;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--surface-alt);
}

.cart-item-info {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  min-width: 0;
}

.cart-item-icon {
  flex: 0 0 auto;
  width: 2.2rem;
  height: 2.2rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background: var(--accent-bg);
  font-size: 1.2rem;
}

.cart-item-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.cart-item-text .name {
  font-weight: 600;
  font-size: 0.88rem;
  color: var(--text-h);
}

.cart-item-text .price {
  font-size: 0.78rem;
  color: var(--text);
}

.cart-footer {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 1.1rem 1.25rem;
  border-top: 1px solid var(--border);
}

.cart-total {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.95rem;
  color: var(--text);
}

.cart-total strong {
  font-size: 1.2rem;
  color: var(--text-h);
}

.cart-checkout {
  width: 100%;
}

.cart-checkout:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
</style>
