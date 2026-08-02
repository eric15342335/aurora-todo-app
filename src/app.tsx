import { nanoid } from 'nanoid';
import {
  memo,
  startTransition,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';

import { todoRepository } from './storage';
import {
  createTodo,
  filters,
  getProgress,
  patchTodo,
  priorities,
  reorderTodos,
  selectTodos,
  sorts,
  type Todo,
  type TodoDraft,
  todoDraftSchema,
} from './todos';

const dateFormatter = new Intl.DateTimeFormat('en-US', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

const priorityLabels = { high: 'High', medium: 'Medium', low: 'Low' } as const;
const priorityColors = { high: 'rose', medium: 'amber', low: 'green' } as const;

type Theme = 'light' | 'dark';
interface Notice {
  readonly message: string;
  readonly title?: string;
  readonly tone: 'success' | 'error';
}
interface FieldErrors {
  readonly dueAt?: string;
  readonly notes?: string;
  readonly priority?: string;
  readonly tags?: string;
  readonly title?: string;
}

function getInitialTheme(): Theme {
  const stored = globalThis.localStorage?.getItem('aurora-theme');
  if (stored === 'light' || stored === 'dark') return stored;
  return globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function todayIsoDate(): string {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${today.getFullYear()}-${month}-${day}`;
}

function Icon({
  name,
}: {
  readonly name: 'add' | 'calendar' | 'check' | 'close' | 'grip' | 'moon' | 'search' | 'sun' | 'trash';
}) {
  const paths = {
    add: <path d="M12 5v14M5 12h14" />,
    calendar: <path d="M7 3v3m10-3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v14H4V6a1 1 0 0 1 1-1Z" />,
    check: <path d="m5 12 4 4L19 6" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    grip: <path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" />,
    moon: <path d="M20 15.2A8.5 8.5 0 0 1 8.8 4 8.5 8.5 0 1 0 20 15.2Z" />,
    search: <path d="m20 20-4.4-4.4m2.4-5.1a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z" />,
    sun: (
      <path d="M12 3v2m0 14v2m9-9h-2M5 12H3m15.4-6.4L17 7M7 17l-1.4 1.4M18.4 18.4 17 17M7 7 5.6 5.6M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z" />
    ),
    trash: <path d="M4 7h16M9 7V4h6v3m3 0-1 14H7L6 7m4 4v6m4-6v6" />,
  } as const;

  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2">
        {paths[name]}
      </g>
    </svg>
  );
}

function AuroraMark() {
  return (
    <svg className="aurora-mark" viewBox="0 0 48 48" role="img" aria-label="Aurora logo">
      <defs>
        <linearGradient id="aurora-a" x1="5" y1="42" x2="43" y2="4" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ff6b35" />
          <stop offset="0.48" stopColor="#f6c453" />
          <stop offset="1" stopColor="#34a88b" />
        </linearGradient>
      </defs>
      <path
        d="M7 35.5C13.5 31 14.7 16 24 8c1.5 8.4 5.6 13.2 17 15.4-8.8 2.4-13.9 7.4-15.4 16.6-4.2-7-9.3-8.5-18.6-4.5Z"
        fill="url(#aurora-a)"
      />
      <path
        d="M13 34.8c7.4-4.5 8.5-12.6 10.7-19.1 1.7 7.9 5.3 10.2 11.7 11.8-5.8 2-8.6 4.8-10.1 9.9-3.2-4-6.7-4.9-12.3-2.6Z"
        fill="white"
        fillOpacity="0.88"
      />
      <circle cx="35.5" cy="10.5" r="3.5" fill="#ff6b35" />
    </svg>
  );
}

function fieldErrors(issues: readonly { readonly path: PropertyKey[]; readonly message: string }[]): FieldErrors {
  const errors: Record<string, string> = {};
  for (const { path, message } of issues) {
    const key = path[0];
    if (typeof key === 'string') errors[key] = message;
  }
  return errors;
}

function formValue(data: FormData, key: string): string {
  const value = data.get(key);
  return typeof value === 'string' ? value : '';
}

function TodoForm({ onSubmit }: { readonly onSubmit: (draft: TodoDraft) => void }) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  return (
    <form
      className="task-form"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        const input = {
          title: formValue(data, 'title'),
          notes: formValue(data, 'notes'),
          priority: formValue(data, 'priority') || 'medium',
          dueAt: formValue(data, 'dueAt') || null,
          tags: formValue(data, 'tags'),
        };
        const result = todoDraftSchema.safeParse(input);
        if (!result.success) {
          setErrors(fieldErrors(result.error.issues));
          return;
        }

        setErrors({});
        onSubmit(result.data);
        form.reset();
      }}
    >
      <label className="field">
        <span>Task</span>
        <input ref={titleRef} name="title" aria-invalid={Boolean(errors.title)} aria-describedby="task-error" />
        {errors.title && (
          <small id="task-error" className="field-error">
            {errors.title}
          </small>
        )}
      </label>
      <label className="field">
        <span>Notes</span>
        <textarea name="notes" rows={3} placeholder="Optional context" aria-invalid={Boolean(errors.notes)} />
        {errors.notes && <small className="field-error">{errors.notes}</small>}
      </label>
      <div className="form-grid">
        <label className="field">
          <span>Priority</span>
          <select name="priority" defaultValue="medium">
            {priorities.map((priority) => (
              <option key={priority} value={priority}>
                {priorityLabels[priority]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Due date</span>
          <span className="input-with-icon">
            <Icon name="calendar" />
            <input name="dueAt" type="date" aria-invalid={Boolean(errors.dueAt)} />
          </span>
          {errors.dueAt && <small className="field-error">{errors.dueAt}</small>}
        </label>
      </div>
      <label className="field">
        <span>Tags</span>
        <input name="tags" placeholder="Comma-separated tags" aria-invalid={Boolean(errors.tags)} />
        {errors.tags && <small className="field-error">{errors.tags}</small>}
      </label>
      <button className="primary-button full-width" type="submit">
        <Icon name="add" />
        Add task
      </button>
    </form>
  );
}

interface TodoBodyProps {
  readonly todo: Todo;
  readonly onDelete: () => void;
  readonly onToggle: () => void;
}

const TodoBody = memo(function TodoBody({ todo, onDelete, onToggle }: TodoBodyProps) {
  const overdue = todo.dueAt !== null && todo.dueAt < todayIsoDate() && !todo.completed;

  return (
    <>
      <label className="check-control">
        <input type="checkbox" checked={todo.completed} onChange={onToggle} aria-label={`Complete ${todo.title}`} />
        <span className="check-box" aria-hidden="true">
          <Icon name="check" />
        </span>
      </label>
      <div className="todo-copy">
        <div className="todo-heading">
          <strong className={`todo-title${todo.completed ? ' completed-title' : ''}`}>{todo.title}</strong>
          <span className={`badge priority-${priorityColors[todo.priority]}`}>{todo.priority}</span>
        </div>
        {todo.notes && <p className="todo-notes">{todo.notes}</p>}
        {(todo.dueAt !== null || todo.tags.length > 0) && (
          <div className="todo-meta">
            {todo.dueAt && (
              <span className={`badge due-badge${overdue ? ' overdue' : ''}`}>
                {overdue ? 'Overdue · ' : ''}
                {dateFormatter.format(new Date(`${todo.dueAt}T00:00:00Z`))}
              </span>
            )}
            {todo.tags.map((tag) => (
              <span key={tag} className="badge tag-badge">
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>
      <button
        className="icon-button danger-button"
        type="button"
        aria-label={`Delete ${todo.title}`}
        title="Delete task"
        onClick={onDelete}
      >
        <Icon name="trash" />
      </button>
    </>
  );
});

interface SortableTodoProps extends TodoBodyProps {
  readonly disabled: boolean;
  readonly isDragging: boolean;
  readonly onKeyboardMove: (todo: Todo, direction: -1 | 1) => void;
  readonly onPointerCancel: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  readonly onPointerDown: (todo: Todo, event: ReactPointerEvent<HTMLButtonElement>) => void;
  readonly onPointerMove: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  readonly onPointerUp: (event: ReactPointerEvent<HTMLButtonElement>) => void;
}

function SortableTodo({
  todo,
  disabled,
  isDragging,
  onDelete,
  onKeyboardMove,
  onPointerCancel,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onToggle,
}: SortableTodoProps) {
  const handleKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      onKeyboardMove(todo, -1);
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      onKeyboardMove(todo, 1);
    }
  };

  return (
    <div className={`sortable-item${isDragging ? ' is-dragging' : ''}`}>
      <article
        className={`todo-card${todo.completed ? ' completed' : ''}`}
        aria-label={todo.title}
        data-todo-id={todo.id}
      >
        <button
          className="icon-button drag-handle"
          type="button"
          aria-label={`Reorder ${todo.title}`}
          title={disabled ? 'Choose manual sorting to reorder' : 'Drag to reorder; use arrow keys to move'}
          disabled={disabled}
          onKeyDown={handleKeyDown}
          onPointerDown={(event) => onPointerDown(todo, event)}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
        >
          <Icon name="grip" />
        </button>
        <TodoBody todo={todo} onDelete={onDelete} onToggle={onToggle} />
      </article>
    </div>
  );
}

interface DragPreviewState {
  readonly height: number;
  readonly left: number;
  readonly todo: Todo;
  readonly top: number;
  readonly width: number;
}

interface DragTarget {
  readonly centerY: number;
  readonly id: string;
}

interface DragSession {
  readonly activeId: string;
  frame: number | null;
  latestX: number;
  latestY: number;
  moved: boolean;
  overId: string;
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  readonly targets: DragTarget[];
}

function DragPreview({
  state,
  previewRef,
}: {
  readonly state: DragPreviewState;
  readonly previewRef: React.RefObject<HTMLDivElement | null>;
}) {
  return (
    <div
      ref={previewRef}
      className="drag-preview"
      aria-hidden="true"
      style={{ left: state.left, top: state.top, width: state.width, minHeight: state.height }}
    >
      <Icon name="grip" />
      <strong>{state.todo.title}</strong>
      <span className={`badge priority-${priorityColors[state.todo.priority]}`}>{state.todo.priority}</span>
    </div>
  );
}

export function App() {
  const [todos, setTodos] = useState<Todo[] | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<(typeof filters)[number]>('all');
  const [sort, setSort] = useState<(typeof sorts)[number]>('manual');
  const [modalOpen, setModalOpen] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [dragPreview, setDragPreview] = useState<DragPreviewState | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const todosRef = useRef<Todo[]>([]);
  const revisionRef = useRef(0);
  const dragSessionRef = useRef<DragSession | null>(null);
  const dragPreviewRef = useRef<HTMLDivElement>(null);
  const deferredQuery = useDeferredValue(query);

  useEffect(() => {
    document.title = 'Aurora Todo';
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    globalThis.localStorage?.setItem('aurora-theme', theme);
  }, [theme]);

  useEffect(() => {
    let active = true;
    void todoRepository.read().then((stored) => {
      if (!active) return;
      todosRef.current = stored;
      setTodos(stored);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      const editing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        (target instanceof HTMLElement && target.isContentEditable);

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchRef.current?.focus();
        return;
      }
      if (event.key === 'Escape' && modalOpen) {
        setModalOpen(false);
        return;
      }
      if (!editing && event.key.toLowerCase() === 'n') setModalOpen(true);
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [modalOpen]);

  const persist = useCallback((next: Todo[]) => {
    const previous = todosRef.current;
    const revision = revisionRef.current + 1;
    revisionRef.current = revision;
    todosRef.current = next;
    setTodos(next);

    void todoRepository.write(next).catch(() => {
      if (revisionRef.current !== revision) return;
      todosRef.current = previous;
      setTodos(previous);
      setNotice({ tone: 'error', title: 'Could not save', message: 'Your previous list was restored.' });
    });
  }, []);

  const visibleTodos = useMemo(
    () => selectTodos(todos ?? [], deferredQuery, filter, sort),
    [deferredQuery, filter, sort, todos],
  );
  const progress = getProgress(todos ?? []);

  const addTodo = useCallback(
    (draft: TodoDraft) => {
      const current = todosRef.current;
      persist([...current, createTodo(draft, nanoid(), new Date().toISOString(), current.length)]);
      setModalOpen(false);
      setNotice({ tone: 'success', message: 'Task added.' });
    },
    [persist],
  );

  const clearDrag = useCallback(() => {
    const session = dragSessionRef.current;
    if (session?.frame !== null && session?.frame !== undefined) cancelAnimationFrame(session.frame);
    dragSessionRef.current = null;
    setDragPreview(null);
  }, []);

  const handlePointerDown = useCallback(
    (todo: Todo, event: ReactPointerEvent<HTMLButtonElement>) => {
      if (sort !== 'manual' || event.button !== 0) return;
      const article = event.currentTarget.closest<HTMLElement>('[data-todo-id]');
      if (!article) return;
      const rect = article.getBoundingClientRect();
      const targets = [...document.querySelectorAll<HTMLElement>('[data-todo-id]')].map((element) => {
        const targetRect = element.getBoundingClientRect();
        return { id: element.dataset.todoId ?? '', centerY: targetRect.top + targetRect.height / 2 };
      });

      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      dragSessionRef.current = {
        activeId: todo.id,
        frame: null,
        latestX: event.clientX,
        latestY: event.clientY,
        moved: false,
        overId: todo.id,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        targets,
      };
      setDragPreview({ todo, left: rect.left, top: rect.top, width: rect.width, height: rect.height });
    },
    [sort],
  );

  const handlePointerMove = useCallback((event: ReactPointerEvent<HTMLButtonElement>) => {
    const session = dragSessionRef.current;
    if (session?.pointerId !== event.pointerId) return;
    event.preventDefault();
    session.latestX = event.clientX;
    session.latestY = event.clientY;
    const distance = Math.hypot(event.clientX - session.startX, event.clientY - session.startY);
    if (distance >= 4) session.moved = true;

    let closest = session.targets[0];
    for (const target of session.targets) {
      if (!closest || Math.abs(target.centerY - event.clientY) < Math.abs(closest.centerY - event.clientY)) {
        closest = target;
      }
    }
    if (closest) session.overId = closest.id;

    if (session.frame !== null) return;
    session.frame = requestAnimationFrame(() => {
      const current = dragSessionRef.current;
      if (!current) return;
      const preview = dragPreviewRef.current;
      if (preview) {
        preview.style.transform = `translate3d(${current.latestX - current.startX}px, ${current.latestY - current.startY}px, 0)`;
      }
      current.frame = null;
    });
  }, []);

  const finishDrag = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>, commit: boolean) => {
      const session = dragSessionRef.current;
      if (session?.pointerId !== event.pointerId) return;
      if (event.currentTarget.hasPointerCapture(event.pointerId))
        event.currentTarget.releasePointerCapture(event.pointerId);
      const shouldReorder = commit && session.moved && session.activeId !== session.overId && sort === 'manual';
      const { activeId, overId } = session;
      clearDrag();
      if (shouldReorder) persist(reorderTodos(todosRef.current, activeId, overId));
    },
    [clearDrag, persist, sort],
  );

  const handleKeyboardMove = useCallback(
    (todo: Todo, direction: -1 | 1) => {
      if (sort !== 'manual') return;
      const index = visibleTodos.findIndex(({ id }) => id === todo.id);
      const target = visibleTodos[index + direction];
      if (target) persist(reorderTodos(todosRef.current, todo.id, target.id));
    },
    [persist, sort, visibleTodos],
  );

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-inner">
          <div className="brand-lockup">
            <AuroraMark />
            <h1 className="brand-name">Aurora</h1>
          </div>
          <div className="header-actions">
            <button
              className="icon-button"
              type="button"
              aria-label="Toggle color scheme"
              title="Toggle color scheme"
              onClick={() => setTheme((current) => (current === 'dark' ? 'light' : 'dark'))}
            >
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
            </button>
            <button className="primary-button" type="button" onClick={() => setModalOpen(true)}>
              <Icon name="add" />
              New task
            </button>
          </div>
        </div>
      </header>

      <main className="workspace">
        <p className="visually-hidden">A local-first task manager with search, filtering, and manual drag ordering.</p>
        <section className="toolbar" aria-label="Task controls">
          <div className="toolbar-fields">
            <label className="field compact-field search-field">
              <span>Search</span>
              <span className="input-with-icon">
                <Icon name="search" />
                <input
                  ref={searchRef}
                  value={query}
                  placeholder="Search tasks"
                  onChange={(event) => {
                    const value = event.currentTarget.value;
                    startTransition(() => setQuery(value));
                  }}
                />
              </span>
            </label>
            <label className="field compact-field sort-field">
              <span>Sort</span>
              <select
                value={sort}
                onChange={(event) => {
                  const nextSort = sorts.find((option) => option === event.currentTarget.value);
                  if (nextSort) setSort(nextSort);
                }}
              >
                <option value="manual">Manual</option>
                <option value="due">Due</option>
                <option value="priority">Priority</option>
              </select>
            </label>
          </div>
          <fieldset className="status-filter" aria-label="Task status filter">
            <legend className="visually-hidden">Task status</legend>
            {filters.map((value) => (
              <label key={value}>
                <input
                  type="radio"
                  name="status"
                  value={value}
                  checked={filter === value}
                  onChange={() => setFilter(value)}
                />
                <span className="filter-option">{value[0]?.toUpperCase() + value.slice(1)}</span>
              </label>
            ))}
          </fieldset>
          <div className="progress-summary">
            <span>{progress}% complete</span>
            <div
              className="progress-line"
              role="progressbar"
              aria-label="Task completion"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
            >
              <div className="progress-fill" style={{ width: `${progress}%` }} />
            </div>
          </div>
        </section>

        {todos === null && (
          <div className="loading-state" role="status">
            Loading tasks…
          </div>
        )}

        {todos !== null && visibleTodos.length > 0 && (
          <div className="todo-list">
            {visibleTodos.map((todo) => (
              <SortableTodo
                key={todo.id}
                todo={todo}
                disabled={sort !== 'manual'}
                isDragging={dragPreview?.todo.id === todo.id}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={(event) => finishDrag(event, true)}
                onPointerCancel={(event) => finishDrag(event, false)}
                onKeyboardMove={handleKeyboardMove}
                onToggle={() => persist(patchTodo(todosRef.current, todo.id, { completed: !todo.completed }))}
                onDelete={() => persist(todosRef.current.filter(({ id }) => id !== todo.id))}
              />
            ))}
          </div>
        )}

        {dragPreview && <DragPreview state={dragPreview} previewRef={dragPreviewRef} />}

        {todos !== null && visibleTodos.length === 0 && (
          <section className="empty-state">
            <span className="empty-icon">
              <Icon name="check" />
            </span>
            <h2>No tasks here</h2>
            <p>Change the filter or add a task.</p>
          </section>
        )}
      </main>

      {modalOpen && (
        <div className="modal-backdrop">
          <section className="modal" role="dialog" aria-modal="true" aria-labelledby="task-dialog-title">
            <div className="modal-header">
              <h2 id="task-dialog-title">Add a task</h2>
              <button
                className="icon-button"
                type="button"
                aria-label="Close dialog"
                onClick={() => setModalOpen(false)}
              >
                <Icon name="close" />
              </button>
            </div>
            <TodoForm onSubmit={addTodo} />
          </section>
        </div>
      )}

      {notice && (
        <div className={`notice ${notice.tone}`} role={notice.tone === 'error' ? 'alert' : 'status'}>
          {notice.title && <strong>{notice.title}</strong>}
          <span className="notice-message">{notice.message}</span>
          <button type="button" aria-label="Dismiss notification" onClick={() => setNotice(null)}>
            <Icon name="close" />
          </button>
        </div>
      )}
    </div>
  );
}
