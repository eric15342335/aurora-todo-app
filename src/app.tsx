import {
  closestCenter,
  DndContext,
  DragOverlay,
  type DragEndEvent,
  type DragStartEvent,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ActionIcon,
  AppShell,
  Badge,
  Box,
  Button,
  Center,
  Checkbox,
  Group,
  Loader,
  Modal,
  NativeSelect,
  SegmentedControl,
  Stack,
  Text,
  TextInput,
  Title,
  Tooltip,
  useComputedColorScheme,
  useMantineColorScheme,
} from '@mantine/core';
import { useDisclosure, useDocumentTitle, useHotkeys } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import {
  IconArrowsSort,
  IconBrandGithub,
  IconBrandOpenai,
  IconCheck,
  IconCode,
  IconDownload,
  IconGripVertical,
  IconMoon,
  IconPlus,
  IconSearch,
  IconSun,
  IconTrash,
} from '@tabler/icons-react';
import dayjs from 'dayjs';
import { nanoid } from 'nanoid';
import { lazy, memo, startTransition, Suspense, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';

import { getInstallInstructions, isStandaloneApp, type BeforeInstallPromptEvent } from './pwa-install';
import { todoRepository } from './storage';
import { themeColorByScheme } from './theme';
import type { TodoDraft } from './todo-draft';
import {
  createTodo,
  filters,
  getProgress,
  patchTodo,
  reorderTodos,
  selectTodos,
  sorts,
  type Filter,
  type Sort,
  type Todo,
} from './todos';

const TodoForm = lazy(() => import('./todo-form'));

const githubProfileUrl = 'https://github.com/eric15342335';
const openAiReleaseUrl = 'https://openai.com/index/gpt-5-6/';
const sourceArchivePath = `${import.meta.env.BASE_URL}aurora-todo-source.zip`;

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

interface TodoCardBodyProps {
  readonly todo: Todo;
  readonly onToggle: () => void;
  readonly onDelete: () => void;
}

const TodoCardBody = memo(function TodoCardBody({ todo, onToggle, onDelete }: TodoCardBodyProps) {
  const overdue = todo.dueAt && dayjs(todo.dueAt).isBefore(dayjs(), 'day') && !todo.completed;

  return (
    <>
      <Checkbox mt={3} checked={todo.completed} onChange={onToggle} aria-label={`Complete ${todo.title}`} />
      <Box className="todo-copy">
        <Group gap="xs" mb={4}>
          <Text fw={700} className="todo-title">
            {todo.title}
          </Text>
          <Badge size="xs" variant="outline" className={`priority-badge priority-${todo.priority}`}>
            {todo.priority}
          </Badge>
        </Group>
        {todo.notes && (
          <Text size="sm" className="todo-notes" mb="xs">
            {todo.notes}
          </Text>
        )}
        <Group gap={6}>
          {todo.dueAt && (
            <Badge variant="outline" className={`due-badge${overdue ? ' overdue' : ''}`}>
              {overdue ? 'Overdue · ' : ''}
              {dayjs(todo.dueAt).format('MMM D')}
            </Badge>
          )}
          {todo.tags.map((tag) => (
            <Badge key={tag} variant="outline" className="tag-badge">
              #{tag}
            </Badge>
          ))}
        </Group>
      </Box>
      <Tooltip label="Delete task">
        <ActionIcon className="delete-button" variant="subtle" aria-label={`Delete ${todo.title}`} onClick={onDelete}>
          <IconTrash size={18} />
        </ActionIcon>
      </Tooltip>
    </>
  );
});

interface TodoCardProps extends TodoCardBodyProps {
  readonly disabled: boolean;
}

function TodoCard({ todo, onToggle, onDelete, disabled }: TodoCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: todo.id,
    disabled,
  });

  return (
    <div
      ref={setNodeRef}
      className="sortable-todo"
      data-todo-id={todo.id}
      style={{ transform: CSS.Transform.toString(transform), transition: isDragging ? undefined : transition }}
    >
      <Box
        role="article"
        aria-label={todo.title}
        className={`todo-card${isDragging ? ' dragging' : ''}${todo.completed ? ' completed' : ''}`}
      >
        <Group wrap="nowrap" align="flex-start">
          <Tooltip label={disabled ? 'Choose manual sorting to reorder' : 'Drag to reorder'}>
            <ActionIcon
              variant="subtle"
              aria-label={`Reorder ${todo.title}`}
              className="drag-handle"
              disabled={disabled}
              {...attributes}
              {...listeners}
            >
              <IconGripVertical size={18} />
            </ActionIcon>
          </Tooltip>
          <TodoCardBody todo={todo} onToggle={onToggle} onDelete={onDelete} />
        </Group>
      </Box>
    </div>
  );
}

type AnimatedTodoItemProps = TodoCardProps;

function AnimatedTodoItem({ todo, onToggle, onDelete, disabled }: AnimatedTodoItemProps) {
  const itemRef = useRef<HTMLDivElement>(null);
  const deletionTimer = useRef<number | undefined>(undefined);
  const deletionAnimation = useRef<Animation | null>(null);
  const deletionCompleted = useRef(false);
  const deleting = useRef(false);

  const completeDelete = () => {
    if (deletionCompleted.current) return;
    deletionCompleted.current = true;
    if (deletionTimer.current !== undefined) globalThis.clearTimeout(deletionTimer.current);
    deletionTimer.current = undefined;
    onDelete();
  };

  const requestDelete = () => {
    const item = itemRef.current;
    if (!item || deleting.current) return;
    deleting.current = true;

    const reducedMotion = globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches;
    item.classList.add('deleting');
    item.dataset.deleteState = 'exiting';
    item.dataset.deleteMotion = reducedMotion ? 'fade' : 'dismiss';

    if (typeof item.animate !== 'function') {
      completeDelete();
      return;
    }

    const keyframes: Keyframe[] = reducedMotion
      ? [{ opacity: 1 }, { opacity: 0 }]
      : [
          { opacity: 1, transform: 'translateX(0) scale(1)' },
          { opacity: 0, transform: 'scale(0.985)' },
        ];
    const duration = reducedMotion ? 80 : 160;
    const animation = item.animate(keyframes, {
      duration,
      easing: reducedMotion ? 'ease-out' : 'cubic-bezier(0.4, 0, 1, 1)',
      fill: 'forwards',
    });
    deletionAnimation.current = animation;
    deletionTimer.current = globalThis.setTimeout(completeDelete, duration + 60);
    void animation.finished.then(completeDelete).catch(() => null);
  };

  useEffect(
    () => () => {
      if (deletionTimer.current !== undefined) globalThis.clearTimeout(deletionTimer.current);
      deletionAnimation.current?.cancel();
    },
    [],
  );

  return (
    <div
      ref={itemRef}
      className="todo-item-transition"
      data-todo-motion-id={todo.id}
      data-delete-state="present"
      data-delete-motion="none"
    >
      <TodoCard todo={todo} onToggle={onToggle} onDelete={requestDelete} disabled={disabled} />
    </div>
  );
}

function TodoDragPreview({ todo }: { readonly todo: Todo }) {
  return (
    <Box className="todo-card drag-preview" aria-hidden="true">
      <Group wrap="nowrap" gap="sm">
        <IconGripVertical size={18} />
        <Text fw={700} className="todo-title" truncate>
          {todo.title}
        </Text>
        <Badge size="xs" variant="outline" className={`priority-badge priority-${todo.priority}`}>
          {todo.priority}
        </Badge>
      </Group>
    </Box>
  );
}

export function App() {
  useDocumentTitle('Aurora Todo');
  const [opened, modal] = useDisclosure(false);
  const [installGuideOpened, installGuide] = useDisclosure(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [storedTodos, setStoredTodos] = useState<Todo[]>([]);
  const [isPending, setIsPending] = useState(true);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('manual');
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(isStandaloneApp);
  const todosRef = useRef<Todo[]>([]);
  const writeQueue = useRef<Promise<void>>(Promise.resolve());
  const persistenceVersion = useRef(0);
  const { setColorScheme } = useMantineColorScheme();
  const computedColorScheme = useComputedColorScheme('light', { getInitialValueInEffect: false });
  const installInstructions = useMemo(() => getInstallInstructions(), []);

  useEffect(() => {
    const displayMode = globalThis.matchMedia('(display-mode: standalone)');
    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setInstallPrompt(null);
      setIsInstalled(true);
    };
    const syncInstalledState = () => setIsInstalled(isStandaloneApp());

    globalThis.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    globalThis.addEventListener('appinstalled', handleInstalled);
    displayMode.addEventListener('change', syncInstalledState);

    return () => {
      globalThis.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      globalThis.removeEventListener('appinstalled', handleInstalled);
      displayMode.removeEventListener('change', syncInstalledState);
    };
  }, []);

  useEffect(() => {
    document.documentElement.style.colorScheme = computedColorScheme;
    document.documentElement.dataset.resolvedColorScheme = computedColorScheme;
    document
      .querySelector<HTMLMetaElement>('meta[name="theme-color"]')
      ?.setAttribute('content', themeColorByScheme[computedColorScheme]);
  }, [computedColorScheme]);

  useEffect(() => {
    let active = true;
    void todoRepository
      .read()
      .then((loaded) => {
        if (!active) return;
        todosRef.current = loaded;
        setStoredTodos(loaded);
      })
      .catch(() => {
        if (!active) return;
        notifications.show({ color: 'red', title: 'Could not load', message: 'Your task list could not be opened.' });
      })
      .finally(() => {
        if (active) setIsPending(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const deferredQuery = useDeferredValue(query);
  const todos = useMemo(
    () => selectTodos(storedTodos, deferredQuery, filter, sort),
    [deferredQuery, filter, sort, storedTodos],
  );
  const progress = getProgress(storedTodos);
  const activeTodo = useMemo(() => todos.find(({ id }) => id === activeId) ?? null, [activeId, todos]);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  useHotkeys([
    ['n', modal.open],
    ['mod+K', () => searchRef.current?.focus()],
  ]);

  const persist = (next: Todo[]) => {
    const previous = todosRef.current;
    const version = persistenceVersion.current + 1;
    persistenceVersion.current = version;
    todosRef.current = next;
    setStoredTodos(next);

    writeQueue.current = writeQueue.current
      .then(async () => {
        await todoRepository.write(next);
      })
      .catch(() => {
        if (persistenceVersion.current !== version) return;
        todosRef.current = previous;
        setStoredTodos(previous);
        notifications.show({ color: 'red', title: 'Could not save', message: 'Your previous list was restored.' });
      });
  };
  const addTodo = (draft: TodoDraft) => {
    const current = todosRef.current;
    const todo = createTodo(draft, nanoid(), new Date().toISOString(), current.length);
    persist([...current, todo]);
    modal.close();
    notifications.show({ icon: <IconCheck size={16} />, message: 'Task added.' });
  };
  const requestInstall = async () => {
    if (!installPrompt) {
      installGuide.open();
      return;
    }

    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      setInstallPrompt(null);
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
        notifications.show({ icon: <IconCheck size={16} />, message: 'Aurora was installed.' });
      }
    } catch {
      setInstallPrompt(null);
      installGuide.open();
    }
  };
  const handleDragStart = ({ active }: DragStartEvent) => setActiveId(String(active.id));
  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    setActiveId(null);
    if (over && active.id !== over.id && sort === 'manual') {
      persist(reorderTodos(todosRef.current, String(active.id), String(over.id)));
    }
  };

  return (
    <AppShell header={{ height: 72 }} padding={0}>
      <AppShell.Header className="app-header">
        <Group h="100%" justify="space-between" px={{ base: 14, sm: 24 }}>
          <Group gap="sm" className="brand-lockup">
            <div className="brand-mark-enter">
              <AuroraMark />
            </div>
            <Title order={1} className="brand-name">
              Aurora
            </Title>
          </Group>
          <Group gap="xs" className="header-actions">
            <Tooltip label="View eric15342335 on GitHub">
              <ActionIcon
                className="header-action"
                component="a"
                href={githubProfileUrl}
                target="_blank"
                rel="noopener noreferrer"
                variant="subtle"
                size="lg"
                aria-label="View eric15342335 on GitHub"
              >
                <IconBrandGithub size={20} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label="Read the GPT-5.6 Sol release on OpenAI">
              <ActionIcon
                className="header-action"
                component="a"
                href={openAiReleaseUrl}
                target="_blank"
                rel="noopener noreferrer"
                variant="subtle"
                size="lg"
                aria-label="Read the GPT-5.6 Sol release on OpenAI"
              >
                <IconBrandOpenai size={20} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label="Download Aurora source code">
              <ActionIcon
                className="header-action"
                component="a"
                href={sourceArchivePath}
                download="aurora-todo-source.zip"
                variant="subtle"
                size="lg"
                aria-label="Download Aurora source code"
              >
                <IconCode size={20} />
              </ActionIcon>
            </Tooltip>
            {!isInstalled && (
              <Tooltip label={installPrompt ? 'Install Aurora' : 'How to install Aurora'}>
                <ActionIcon
                  className="header-action"
                  variant="subtle"
                  size="lg"
                  aria-label="Install Aurora"
                  data-install-ready={installPrompt ? 'true' : 'false'}
                  onClick={() => void requestInstall()}
                >
                  <IconDownload size={20} />
                </ActionIcon>
              </Tooltip>
            )}
            <Tooltip label={`Switch to ${computedColorScheme === 'dark' ? 'light' : 'dark'} theme`}>
              <ActionIcon
                className="header-action theme-toggle"
                variant="subtle"
                size="lg"
                aria-label={`Switch to ${computedColorScheme === 'dark' ? 'light' : 'dark'} theme`}
                data-theme-icon={computedColorScheme}
                onClick={() => setColorScheme(computedColorScheme === 'dark' ? 'light' : 'dark')}
              >
                {computedColorScheme === 'dark' ? <IconSun size={19} /> : <IconMoon size={19} />}
              </ActionIcon>
            </Tooltip>
            <Button
              className="new-task-button"
              classNames={{ label: 'new-task-button-label', section: 'new-task-button-section' }}
              leftSection={<IconPlus size={18} />}
              aria-label="New task"
              disabled={isPending}
              onClick={modal.open}
            >
              New task
            </Button>
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Main>
        <Box className="workspace">
          <section className="progress-summary">
            <Text className="section-label">Your tasks</Text>
            <Box className="progress-copy" aria-label={`${progress}% complete`}>
              <Text fw={800}>{progress}%</Text>
              <Text size="xs" c="var(--aurora-muted)">
                complete
              </Text>
            </Box>
          </section>
          <Box
            className="progress-line"
            role="progressbar"
            aria-label="Task completion"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <Box className="progress-fill" style={{ width: `${progress}%` }} />
          </Box>

          <Box className="toolbar">
            <Group grow align="end" className="toolbar-row">
              <TextInput
                ref={searchRef}
                label="Search"
                leftSection={<IconSearch size={17} />}
                placeholder="Search tasks"
                value={query}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  startTransition(() => setQuery(value));
                }}
              />
              <NativeSelect
                label="Sort"
                leftSection={<IconArrowsSort size={17} />}
                data={sorts}
                value={sort}
                onChange={(event) => {
                  const nextSort = sorts.find((option) => option === event.currentTarget.value);
                  if (nextSort) setSort(nextSort);
                }}
              />
            </Group>
            <SegmentedControl
              aria-label="Task status filter"
              fullWidth
              value={filter}
              onChange={(value) => {
                const nextFilter = filters.find((option) => option === value);
                if (nextFilter) setFilter(nextFilter);
              }}
              data={filters.map((value) => ({ label: value[0]?.toUpperCase() + value.slice(1), value }))}
            />
          </Box>

          {isPending && (
            <Center py={80}>
              <Loader />
            </Center>
          )}
          {!isPending && (
            <>
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                measuring={{ droppable: { strategy: MeasuringStrategy.BeforeDragging } }}
                onDragStart={handleDragStart}
                onDragCancel={() => setActiveId(null)}
                onDragEnd={handleDragEnd}
              >
                <SortableContext items={todos.map(({ id }) => id)} strategy={verticalListSortingStrategy}>
                  <Stack gap={3} className="todo-list">
                    {todos.map((todo) => (
                      <AnimatedTodoItem
                        key={todo.id}
                        todo={todo}
                        disabled={sort !== 'manual'}
                        onToggle={() => persist(patchTodo(todosRef.current, todo.id, { completed: !todo.completed }))}
                        onDelete={() => persist(todosRef.current.filter(({ id }) => id !== todo.id))}
                      />
                    ))}
                  </Stack>
                </SortableContext>
                <DragOverlay adjustScale={false} dropAnimation={null}>
                  {activeTodo ? <TodoDragPreview todo={activeTodo} /> : null}
                </DragOverlay>
              </DndContext>
              {todos.length === 0 && (
                <div className="empty-state">
                  <Center py={80}>
                    <Stack align="center" gap="xs">
                      <IconCheck size={30} aria-hidden="true" />
                      <Title order={3}>No tasks here</Title>
                      <Text c="var(--aurora-muted)">Change the filter or add a task.</Text>
                    </Stack>
                  </Center>
                </div>
              )}
            </>
          )}
        </Box>
      </AppShell.Main>
      <Modal
        opened={installGuideOpened}
        onClose={installGuide.close}
        title="Install Aurora"
        centered
        radius="lg"
        size="sm"
      >
        <Stack gap="sm" data-install-method={installInstructions.method}>
          <Text>{installInstructions.description}</Text>
          <ol className="install-steps">
            {installInstructions.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <Text size="sm" c="var(--aurora-muted)">
            Aurora remains available offline after its first successful load.
          </Text>
        </Stack>
      </Modal>
      <Modal opened={opened} onClose={modal.close} title="Add a task" centered radius="lg">
        {opened && (
          <Suspense
            fallback={
              <Center py="lg">
                <Loader size="sm" />
              </Center>
            }
          >
            <TodoForm onSubmit={addTodo} />
          </Suspense>
        )}
      </Modal>
    </AppShell>
  );
}
