"use strict";

const STORAGE_KEY = "finanzas_app_movimientos_v2";
const LEGACY_STORAGE_KEYS = [
  "finanzas_app_movimientos_v1",
  "control-financiero-movimientos-v1"
];
const form = document.getElementById("form-movimiento");
const descriptionInput = document.getElementById("descripcion");
const amountInput = document.getElementById("monto");
const typeInput = document.getElementById("tipo");
const categoryInput = document.getElementById("categoria");
const typeFilter = document.getElementById("filtro-tipo");
const categoryFilter = document.getElementById("filtro-categoria");
const balanceOutput = document.getElementById("balance");
const incomeOutput = document.getElementById("total-ingresos");
const expenseOutput = document.getElementById("total-gastos");
const movementList = document.getElementById("lista-movimientos");
const emptyState = document.getElementById("estado-vacio");
const movementCount = document.getElementById("cantidad-movimientos");
const statusMessage = document.getElementById("mensaje");
const categories = new Set(["Comida", "Transporte", "Hogar", "Trabajo", "Ocio", "Otro"]);

const amountFormatter = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0
});
const dateFormatter = new Intl.DateTimeFormat("es-CO", {
  day: "numeric",
  month: "short",
  year: "numeric"
});

function formatAmount(amount) {
  return amountFormatter.format(amount);
}

function showError(message) {
  statusMessage.textContent = message;
  statusMessage.hidden = false;
}

function normalizeMovement(movement) {
  const validId = typeof movement?.id === "string"
    ? movement.id.length > 0
    : Number.isSafeInteger(movement?.id);
  const validDate = movement?.fecha === undefined
    || (typeof movement.fecha === "string" && Number.isFinite(Date.parse(movement.fecha)));
  const categoria = movement?.categoria || "Otro";

  if (
    movement === null
    || typeof movement !== "object"
    || !validId
    || typeof movement.descripcion !== "string"
    || movement.descripcion.trim().length === 0
    || (movement.tipo !== "ingreso" && movement.tipo !== "gasto")
    || typeof movement.monto !== "number"
    || !Number.isFinite(movement.monto)
    || movement.monto <= 0
    || !categories.has(categoria)
    || !validDate
  ) {
    return null;
  }

  return {
    id: String(movement.id),
    descripcion: movement.descripcion.trim(),
    monto: movement.monto,
    tipo: movement.tipo,
    categoria,
    ...(movement.fecha === undefined ? {} : { fecha: movement.fecha })
  };
}

function loadMovements() {
  try {
    let savedMovements = localStorage.getItem(STORAGE_KEY);
    if (savedMovements === null) {
      for (const legacyKey of LEGACY_STORAGE_KEYS) {
        savedMovements = localStorage.getItem(legacyKey);
        if (savedMovements !== null) {
          break;
        }
      }
    }

    if (savedMovements === null) {
      return [];
    }

    const parsedMovements = JSON.parse(savedMovements);
    if (!Array.isArray(parsedMovements)) {
      throw new Error("El formato de los movimientos guardados no es válido.");
    }

    const normalizedMovements = parsedMovements.map(normalizeMovement);
    if (normalizedMovements.some((movement) => movement === null)) {
      throw new Error("El formato de los movimientos guardados no es válido.");
    }
    return normalizedMovements;
  } catch (error) {
    console.error("No se pudieron cargar los movimientos:", error);
    showError("No se pudieron leer los datos guardados. Por seguridad, no se permiten cambios en esta sesión.");
    form.querySelector("button[type='submit']").disabled = true;
    return [];
  }
}

function saveMovements(nextMovements) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextMovements));
    return true;
  } catch (error) {
    console.error("No se pudieron guardar los movimientos:", error);
    showError("No se pudo guardar el cambio. Revisa el almacenamiento disponible en tu navegador e inténtalo de nuevo.");
    return false;
  }
}

function renderSummary(movements) {
  const income = movements
    .filter((movement) => movement.tipo === "ingreso")
    .reduce((total, movement) => total + movement.monto, 0);
  const expenses = movements
    .filter((movement) => movement.tipo === "gasto")
    .reduce((total, movement) => total + movement.monto, 0);

  balanceOutput.textContent = formatAmount(income - expenses);
  incomeOutput.textContent = formatAmount(income);
  expenseOutput.textContent = formatAmount(expenses);
}

function renderMovements(movements) {
  movementList.replaceChildren();
  const filteredMovements = movements.filter((movement) => (
    (typeFilter.value === "todos" || movement.tipo === typeFilter.value)
    && (categoryFilter.value === "todas" || movement.categoria === categoryFilter.value)
  ));
  const hasActiveFilters = typeFilter.value !== "todos" || categoryFilter.value !== "todas";
  const noun = movements.length === 1 ? "movimiento" : "movimientos";
  movementCount.textContent = hasActiveFilters
    ? `${filteredMovements.length} de ${movements.length} ${noun}`
    : `${movements.length} ${noun}`;

  emptyState.hidden = filteredMovements.length > 0;
  emptyState.textContent = movements.length === 0
    ? "Aún no tienes movimientos. Agrega tu primer ingreso o gasto para comenzar."
    : "No hay movimientos que coincidan con estos filtros.";

  const sortedMovements = [...filteredMovements].sort((first, second) => (
    (Date.parse(second.fecha || "") || 0) - (Date.parse(first.fecha || "") || 0)
  ));

  for (const movement of sortedMovements) {
    const item = document.createElement("li");
    item.className = `movement-item ${movement.tipo}`;

    const marker = document.createElement("span");
    marker.className = `movement-marker ${movement.tipo}`;
    marker.setAttribute("aria-hidden", "true");
    marker.textContent = movement.tipo === "ingreso" ? "+" : "−";

    const details = document.createElement("div");
    details.className = "movement-details";

    const description = document.createElement("p");
    description.className = "movement-description";
    description.textContent = movement.descripcion;

    const meta = document.createElement("div");
    meta.className = "meta-movimiento";

    if (movement.fecha) {
      const date = document.createElement("time");
      date.className = "movement-date";
      date.dateTime = movement.fecha;
      date.textContent = dateFormatter.format(new Date(movement.fecha));
      meta.append(date);
    }

    const category = document.createElement("span");
    category.className = "badge-categoria";
    category.textContent = movement.categoria;
    meta.append(category);

    const amount = document.createElement("p");
    amount.className = `movement-amount ${movement.tipo}`;
    amount.textContent = `${movement.tipo === "ingreso" ? "+" : "−"}${formatAmount(movement.monto)}`;

    const deleteButton = document.createElement("button");
    deleteButton.className = "delete-button";
    deleteButton.type = "button";
    deleteButton.textContent = "Eliminar";
    deleteButton.setAttribute("aria-label", `Eliminar ${movement.descripcion}`);
    deleteButton.addEventListener("click", () => removeMovement(movement.id));

    details.append(description, meta);
    item.append(marker, details, amount, deleteButton);
    movementList.append(item);
  }
}

function render() {
  renderSummary(movements);
  renderMovements(movements);
}

function addMovement(event) {
  event.preventDefault();
  statusMessage.hidden = true;

  const descripcion = descriptionInput.value.trim();
  const montoTexto = amountInput.value.trim();
  const formatoMontoValido = /^(?:\d+|\d{1,3}(?:\.\d{3})+)$/.test(montoTexto);
  const monto = formatoMontoValido
    ? Number(montoTexto.replace(/\./g, ""))
    : Number.NaN;
  const tipo = typeInput.value;
  const categoria = categoryInput.value;

  if (!descripcion || !Number.isSafeInteger(monto) || monto <= 0 || !categories.has(categoria)) {
    showError("Escribe una descripción y un monto válido. Usa puntos para separar miles, por ejemplo: 1.250.000.");
    return;
  }

  const movement = {
    id: typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    descripcion,
    monto,
    tipo,
    categoria,
    fecha: new Date().toISOString()
  };
  const nextMovements = [...movements, movement];

  if (!saveMovements(nextMovements)) {
    return;
  }

  movements = nextMovements;
  render();
  form.reset();
  descriptionInput.focus();
}

function removeMovement(id) {
  statusMessage.hidden = true;
  const nextMovements = movements.filter((movement) => movement.id !== id);
  if (!saveMovements(nextMovements)) {
    return;
  }

  movements = nextMovements;
  render();
}

let movements = loadMovements();
form.addEventListener("submit", addMovement);
typeFilter.addEventListener("change", render);
categoryFilter.addEventListener("change", render);
render();
