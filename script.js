/* ============================================================
   TASKO — script.js
   Polished, production-level modular Task Manager logic
   ============================================================ */

/* -------------------------------------------------------
   1. STATE MANAGERS
   - tasks: Validated array of task objects
   - currentFilter: Persistent filter preference
   ------------------------------------------------------- */
let tasks = [];
let currentFilter = "all";

/* -------------------------------------------------------
   2. DOM REFERENCES
   - Cached for efficiency and speed
   ------------------------------------------------------- */
const taskInput          = document.getElementById("taskInput");
const addBtn             = document.getElementById("addBtn");
const taskList           = document.getElementById("taskList");
const emptyState         = document.getElementById("emptyState");
const clearCompletedBtn  = document.getElementById("clearCompletedBtn");
const filterBtns         = document.querySelectorAll(".filter-btn");

// Footer statistics counters
const countAll           = document.getElementById("countAll");
const countActive        = document.getElementById("countActive");
const countCompleted     = document.getElementById("countCompleted");

/* -------------------------------------------------------
   3. TOAST NOTIFICATION SYSTEM
   - Visual success, warning, or danger alerts replacing standard dialogs
   ------------------------------------------------------- */
function showToast(message, type = "success") {
  const container = document.getElementById("toastContainer");
  if (!container) return;

  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;

  const icon = document.createElement("span");
  icon.className = "toast-icon";
  switch (type) {
    case "success": icon.textContent = "✓"; break;
    case "warning": icon.textContent = "⚠"; break;
    case "danger":  icon.textContent = "✕"; break;
    default:        icon.textContent = "ℹ"; break;
  }

  const text = document.createElement("span");
  text.textContent = message;

  toast.appendChild(icon);
  toast.appendChild(text);
  container.appendChild(toast);

  // Auto-dismiss after 3 seconds
  const autoDismiss = setTimeout(() => {
    dismissToast(toast);
  }, 3000);

  // Manual click-to-dismiss
  toast.addEventListener("click", () => {
    clearTimeout(autoDismiss);
    dismissToast(toast);
  });
}

function dismissToast(toast) {
  if (toast.classList.contains("removing")) return;
  toast.classList.add("removing");
  toast.addEventListener("animationend", () => {
    toast.remove();
  }, { once: true });
}

/* -------------------------------------------------------
   4. CUSTOM CONFIRMATION MODAL
   - Clean, keyboard-accessible dialog replacement for window.confirm
   ------------------------------------------------------- */
function showConfirmModal(title, message, onConfirm) {
  const modal = document.getElementById("confirmModal");
  const titleEl = document.getElementById("modalTitle");
  const msgEl = document.getElementById("modalMessage");
  const confirmBtn = document.getElementById("modalConfirmBtn");
  const cancelBtn = document.getElementById("modalCancelBtn");

  if (!modal || !confirmBtn || !cancelBtn) return;

  titleEl.textContent = title;
  msgEl.textContent = message;

  // Re-clone elements to cleanly remove previous event listeners
  const newConfirmBtn = confirmBtn.cloneNode(true);
  const newCancelBtn = cancelBtn.cloneNode(true);
  confirmBtn.replaceWith(newConfirmBtn);
  cancelBtn.replaceWith(newCancelBtn);

  const closeModal = () => {
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    document.removeEventListener("keydown", handleKeydown);
  };

  const handleKeydown = (e) => {
    if (e.key === "Escape") {
      closeModal();
    }
  };

  newConfirmBtn.addEventListener("click", () => {
    closeModal();
    onConfirm();
  });

  newCancelBtn.addEventListener("click", closeModal);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });

  document.addEventListener("keydown", handleKeydown);

  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  newCancelBtn.focus(); // Prevent accidental confirmations by focusing cancel
}

/* -------------------------------------------------------
   5. LOCALSTORAGE INTEGRITY HELPERS
   - Encapsulated operations guarded with error boundaries and data integrity checks
   ------------------------------------------------------- */
function loadTasks() {
  try {
    const stored = localStorage.getItem("tasko_tasks");
    if (!stored) {
      tasks = [];
      return;
    }
    const parsed = JSON.parse(stored);
    if (Array.isArray(parsed)) {
      const seenIds = new Set();
      // Ensure rigid type validation for schema safety
      tasks = parsed.filter(item => {
        if (item && typeof item === "object" && "id" in item && "text" in item && "completed" in item) {
          const hasValidId = typeof item.id === "string" || typeof item.id === "number";
          const hasValidText = typeof item.text === "string";
          const hasValidCompleted = typeof item.completed === "boolean";
          
          if (hasValidId && hasValidText && hasValidCompleted && !seenIds.has(item.id)) {
            seenIds.add(item.id);
            return true;
          }
        }
        return false;
      });
    } else {
      tasks = [];
    }
  } catch (error) {
    console.error("Task list structural corruption:", error);
    tasks = [];
    showToast("Corrupted task data reset.", "danger");
  }
}

function saveTasks() {
  try {
    localStorage.setItem("tasko_tasks", JSON.stringify(tasks));
  } catch (error) {
    console.error("Storage save failed:", error);
    showToast("Changes could not be saved to disk.", "danger");
  }
}

function loadFilter() {
  try {
    const stored = localStorage.getItem("tasko_filter");
    if (stored === "all" || stored === "active" || stored === "completed") {
      currentFilter = stored;
    } else {
      currentFilter = "all";
    }
  } catch (error) {
    currentFilter = "all";
  }
}

function saveFilter() {
  try {
    localStorage.setItem("tasko_filter", currentFilter);
  } catch (error) {
    console.error("Filter persistence error:", error);
  }
}

/* -------------------------------------------------------
   6. STATE & HELPER UTILITIES
   ------------------------------------------------------- */
function generateId() {
  return `task_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
}

function getFilteredTasks() {
  switch (currentFilter) {
    case "active":    return tasks.filter(t => !t.completed);
    case "completed": return tasks.filter(t => t.completed);
    default:          return [...tasks];
  }
}

function updateAddBtnState() {
  addBtn.disabled = taskInput.value.trim() === "";
}

/* -------------------------------------------------------
   7. DOM COMPONENT BUILDER
   - Centralized creation of task list items
   ------------------------------------------------------- */
function createTaskElement(task) {
  const li = document.createElement("li");
  li.classList.add("task-item");
  if (task.completed) li.classList.add("completed");
  li.dataset.id = task.id;

  // Toggle Checkbox
  const checkBtn = document.createElement("button");
  checkBtn.classList.add("task-check");
  checkBtn.setAttribute("aria-label", task.completed ? "Mark task as incomplete" : "Mark task as complete");
  checkBtn.setAttribute("data-action", "toggle");

  // Task Text Label
  const textSpan = document.createElement("span");
  textSpan.classList.add("task-text");
  textSpan.textContent = task.text;

  // Action Buttons Grouping
  const actions = document.createElement("div");
  actions.classList.add("task-actions");

  // Edit Action
  const editBtn = document.createElement("button");
  editBtn.classList.add("task-action-btn", "edit-btn");
  editBtn.setAttribute("aria-label", "Edit task");
  editBtn.setAttribute("data-action", "edit");
  editBtn.textContent = "✎";

  // Delete Action
  const delBtn = document.createElement("button");
  delBtn.classList.add("task-action-btn", "delete-btn");
  delBtn.setAttribute("aria-label", "Delete task");
  delBtn.setAttribute("data-action", "delete");
  delBtn.textContent = "✕";

  actions.appendChild(editBtn);
  actions.appendChild(delBtn);
  
  li.appendChild(checkBtn);
  li.appendChild(textSpan);
  li.appendChild(actions);

  return li;
}

/* -------------------------------------------------------
   8. MAIN RENDER PIPELINE
   ------------------------------------------------------- */
function render() {
  taskList.innerHTML = "";
  const filtered = getFilteredTasks();

  if (filtered.length === 0) {
    // Handle context-specific messages for empty state UI
    const emptyTitleEl = emptyState.querySelector(".empty-title");
    const emptySubEl = emptyState.querySelector(".empty-sub");
    const emptyIconEl = emptyState.querySelector(".empty-icon");

    if (currentFilter === "active") {
      emptyTitleEl.textContent = "All caught up!";
      emptySubEl.textContent = "No active tasks remaining.";
      emptyIconEl.textContent = "✓";
    } else if (currentFilter === "completed") {
      emptyTitleEl.textContent = "No completed tasks.";
      emptySubEl.textContent = "Finish a task to see it listed here.";
      emptyIconEl.textContent = "☉";
    } else {
      emptyTitleEl.textContent = "Nothing here yet.";
      emptySubEl.textContent = "Add a task above to get started.";
      emptyIconEl.textContent = "◎";
    }

    emptyState.classList.add("visible");
  } else {
    emptyState.classList.remove("visible");
    filtered.forEach(task => {
      taskList.appendChild(createTaskElement(task));
    });
  }

  // Live Statistics Calculations & Rendering
  const totalCount = tasks.length;
  const activeCount = tasks.filter(t => !t.completed).length;
  const completedCount = totalCount - activeCount;

  countAll.textContent = totalCount;
  countActive.textContent = activeCount;
  countCompleted.textContent = completedCount;
}

/* -------------------------------------------------------
   9. TASK ACTION OPERATIONS (CRUD)
   ------------------------------------------------------- */

// ADD TASK
function addTask() {
  const text = taskInput.value.trim();
  if (!text) {
    shakeInput();
    return;
  }

  const newTask = {
    id: generateId(),
    text,
    completed: false
  };

  tasks.unshift(newTask);
  saveTasks();
  render();

  // Clear input with micro-interaction feedback
  taskInput.value = "";
  updateAddBtnState();
  taskInput.classList.add("cleared");
  taskInput.addEventListener("animationend", () => {
    taskInput.classList.remove("cleared");
  }, { once: true });

  taskInput.focus();
  showToast("Task added successfully", "success");
}

// TOGGLE TASK STATUS
function toggleTask(id) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;
  
  task.completed = !task.completed;
  saveTasks();
  render();
  
  const statusMsg = task.completed ? "Task marked completed" : "Task marked active";
  showToast(statusMsg, "success");
}

// START INLINE EDIT
function startEdit(id, li) {
  const task = tasks.find(t => t.id === id);
  if (!task || li.querySelector(".task-edit-input")) return;

  const textSpan = li.querySelector(".task-text");
  const editBtn = li.querySelector(".edit-btn");
  const delBtn = li.querySelector(".delete-btn");

  // Re-route Span to Input
  const editInput = document.createElement("input");
  editInput.type = "text";
  editInput.classList.add("task-edit-input");
  editInput.value = task.text;
  editInput.maxLength = 200;
  editInput.setAttribute("aria-label", "Edit task text");

  textSpan.replaceWith(editInput);
  editInput.focus();
  editInput.select();

  // Re-route Edit button to Save (✔)
  editBtn.textContent = "✔";
  editBtn.className = "task-action-btn save-btn";
  editBtn.setAttribute("data-action", "save");
  editBtn.setAttribute("aria-label", "Save task");

  // Re-route Delete button to Cancel (✕)
  delBtn.textContent = "✕";
  delBtn.className = "task-action-btn cancel-edit-btn";
  delBtn.setAttribute("data-action", "cancel-edit");
  delBtn.setAttribute("aria-label", "Cancel edit");

  // Bind Keyboard Shortcut Esc and Enter
  editInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") saveEdit(id, li);
    if (e.key === "Escape") cancelEdit(id, li);
  });
}

// SAVE INLINE EDIT
function saveEdit(id, li) {
  const editInput = li.querySelector(".task-edit-input");
  if (!editInput) return;

  const newText = editInput.value.trim();
  if (!newText) {
    showToast("Task cannot be empty", "warning");
    editInput.focus();
    return;
  }

  const task = tasks.find(t => t.id === id);
  if (task) {
    const oldText = task.text;
    if (oldText !== newText) {
      task.text = newText;
      saveTasks();
      showToast("Task updated successfully", "success");
    }
  }

  restoreItemVisuals(li, newText);
}

// CANCEL INLINE EDIT
function cancelEdit(id, li) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;
  restoreItemVisuals(li, task.text);
}

// LOCAL RESTORATION (Exits edit state locally without redraw)
function restoreItemVisuals(li, text) {
  const editInput = li.querySelector(".task-edit-input");
  if (!editInput) return;

  const textSpan = document.createElement("span");
  textSpan.classList.add("task-text");
  textSpan.textContent = text;
  editInput.replaceWith(textSpan);

  const saveBtn = li.querySelector(".save-btn");
  if (saveBtn) {
    saveBtn.textContent = "✎";
    saveBtn.className = "task-action-btn edit-btn";
    saveBtn.setAttribute("data-action", "edit");
    saveBtn.setAttribute("aria-label", "Edit task");
  }

  const cancelBtn = li.querySelector(".cancel-edit-btn");
  if (cancelBtn) {
    cancelBtn.textContent = "✕";
    cancelBtn.className = "task-action-btn delete-btn";
    cancelBtn.setAttribute("data-action", "delete");
    cancelBtn.setAttribute("aria-label", "Delete task");
  }
}

// DELETE TASK
function deleteTask(id, li) {
  showConfirmModal(
    "Delete Task",
    "Are you sure you want to delete this task? This action cannot be undone.",
    () => {
      li.classList.add("removing");
      li.addEventListener("animationend", () => {
        tasks = tasks.filter(t => t.id !== id);
        saveTasks();
        render();
        showToast("Task deleted", "danger");
      }, { once: true });
    }
  );
}

// CLEAR COMPLETED
function clearCompleted() {
  const completedCount = tasks.filter(t => t.completed).length;
  if (completedCount === 0) {
    showToast("No completed tasks to clear.", "warning");
    return;
  }

  showConfirmModal(
    "Clear Completed Tasks",
    `Are you sure you want to permanently clear ${completedCount} completed task${completedCount !== 1 ? "s" : ""}?`,
    () => {
      tasks = tasks.filter(t => !t.completed);
      saveTasks();
      render();
      showToast("Cleared completed tasks", "success");
    }
  );
}

/* -------------------------------------------------------
   10. ACTION ROUTING & EVENT DELEGATION
   ------------------------------------------------------- */
taskList.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-action]");
  if (!btn) return;

  const li = btn.closest(".task-item");
  if (!li) return;

  const id = li.dataset.id;
  const action = btn.dataset.action;

  switch (action) {
    case "toggle":      toggleTask(id);      break;
    case "edit":        startEdit(id, li);   break;
    case "save":        saveEdit(id, li);    break;
    case "cancel-edit": cancelEdit(id, li);  break;
    case "delete":      deleteTask(id, li);  break;
  }
});

// Event listener on Add button and keypress
addBtn.addEventListener("click", addTask);
taskInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") addTask();
});

// Input change tracking for enabling/disabling add button
taskInput.addEventListener("input", updateAddBtnState);

// Clear completed task events
clearCompletedBtn.addEventListener("click", clearCompleted);

// Filter button toggle events
filterBtns.forEach(btn => {
  btn.addEventListener("click", () => {
    filterBtns.forEach(b => b.classList.remove("active"));
    btn.classList.add("active");

    currentFilter = btn.dataset.filter;
    saveFilter();
    render();
  });
});

/* -------------------------------------------------------
   11. SHAKE ANIMATION FALLBACK
   ------------------------------------------------------- */
function shakeInput() {
  const row = taskInput.closest(".input-row");
  if (!row) return;
  row.style.animation = "none";
  void row.offsetWidth; // Trigger reflow
  row.style.animation = "shake 0.4s ease";
}

(function injectShakeKeyframe() {
  const style = document.createElement("style");
  style.textContent = `
    @keyframes shake {
      0%, 100% { transform: translateX(0); }
      20%       { transform: translateX(-8px); border-color: var(--danger); }
      40%       { transform: translateX(8px); }
      60%       { transform: translateX(-5px); }
      80%       { transform: translateX(4px); }
    }
  `;
  document.head.appendChild(style);
})();

/* -------------------------------------------------------
   12. INITIALIZATION
   ------------------------------------------------------- */
function init() {
  loadTasks();
  loadFilter();

  // Highlight active filter button
  filterBtns.forEach(btn => {
    if (btn.dataset.filter === currentFilter) {
      btn.classList.add("active");
    } else {
      btn.classList.remove("active");
    }
  });

  updateAddBtnState();
  render();
}

init();
