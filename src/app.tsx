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
import { zodResolver } from '@hookform/resolvers/zod';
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
  TagsInput,
  Text,
  Textarea,
  TextInput,
  Title,
  Tooltip,
  useMantineColorScheme,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { useDisclosure, useDocumentTitle, useHotkeys } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import {
  IconArrowsSort,
  IconCalendar,
  IconCheck,
  IconGripVertical,
  IconMoon,
  IconPlus,
  IconSearch,
  IconSun,
  IconTrash,
} from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'motion/react';
import { nanoid } from 'nanoid';
import { forwardRef, memo, startTransition, useDeferredValue, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Controller, useForm } from 'react-hook-form';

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
  type TodoDraftInput,
  todoDraftSchema,
} from './todos';
import { useUiStore } from './ui-store';

const queryKey = ['todos'] as const;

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

interface TodoFormProps {
  readonly onSubmit: (draft: TodoDraft) => void;
}

function TodoForm({ onSubmit }: TodoFormProps) {
  const {
    control,
    formState: { errors },
    handleSubmit,
    register,
    reset,
  } = useForm<TodoDraftInput, unknown, TodoDraft>({
    resolver: zodResolver(todoDraftSchema),
    defaultValues: { title: '', notes: '', priority: 'medium', dueAt: null, tags: '' },
  });

  return (
    <form
      onSubmit={(event) => {
        void handleSubmit((draft) => {
          onSubmit(draft);
          reset();
        })(event);
      }}
    >
      <Stack>
        <TextInput
          label="Task"
          placeholder="What deserves your attention?"
          error={errors.title?.message}
          {...register('title')}
        />
        <Textarea label="Notes" placeholder="Optional context" minRows={3} {...register('notes')} />
        <Group grow align="start">
          <NativeSelect label="Priority" data={priorities} {...register('priority')} />
          <Controller
            control={control}
            name="dueAt"
            render={({ field }) => (
              <DateInput
                label="Due date"
                error={errors.dueAt?.message}
                clearable
                leftSection={<IconCalendar size={16} />}
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
        </Group>
        <Controller
          control={control}
          name="tags"
          render={({ field }) => (
            <TagsInput
              label="Tags"
              placeholder="Type and press Enter"
              maxTags={5}
              value={typeof field.value === 'string' ? field.value.split(',').filter(Boolean) : field.value}
              onChange={(tags) => field.onChange(tags.join(','))}
            />
          )}
        />
        <Button type="submit" leftSection={<IconPlus size={18} />}>
          Add task
        </Button>
      </Stack>
    </form>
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
          <Badge
            size="xs"
            variant="light"
            color={{ high: '#8f1749', medium: '#6b3b00', low: '#076046' }[todo.priority]}
          >
            {todo.priority}
          </Badge>
        </Group>
        {todo.notes && (
          <Text size="sm" c="var(--aurora-muted)" mb="xs">
            {todo.notes}
          </Text>
        )}
        <Group gap={6}>
          {todo.dueAt && (
            <Badge variant="dot" color={overdue ? 'red' : 'blue'}>
              {overdue ? 'Overdue · ' : ''}
              {dayjs(todo.dueAt).format('MMM D')}
            </Badge>
          )}
          {todo.tags.map((tag) => (
            <Badge key={tag} variant="outline" color="var(--aurora-muted)">
              #{tag}
            </Badge>
          ))}
        </Group>
      </Box>
      <Tooltip label="Delete task">
        <ActionIcon variant="subtle" color="red" aria-label={`Delete ${todo.title}`} onClick={onDelete}>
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
              color="gray"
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

interface AnimatedTodoItemProps extends TodoCardProps {
  readonly animateLayout: boolean;
  readonly deleting: boolean;
  readonly reducedMotion: boolean;
}

function getTodoExitAnimation(deleting: boolean, reducedMotion: boolean) {
  if (!deleting) return { transition: { duration: 0 } };
  if (reducedMotion) return { opacity: 0, transition: { duration: 0.08, ease: 'easeOut' as const } };
  return {
    opacity: 0,
    scale: 0.985,
    x: 16,
    transition: { duration: 0.2, ease: [0.4, 0, 1, 1] as const },
  };
}

const AnimatedTodoItem = forwardRef<HTMLDivElement, AnimatedTodoItemProps>(function AnimatedTodoItem(
  { todo, onToggle, onDelete, disabled, animateLayout, deleting, reducedMotion },
  ref,
) {
  const isPresent = useIsPresent();
  const isDeleting = !isPresent && deleting;
  let deleteMotion: 'dismiss' | 'fade' | 'none' = 'none';
  if (isDeleting) deleteMotion = reducedMotion ? 'fade' : 'dismiss';

  return (
    <motion.div
      ref={ref}
      className="todo-item-motion"
      data-todo-motion-id={todo.id}
      data-delete-state={isDeleting ? 'exiting' : 'present'}
      data-delete-motion={deleteMotion}
      layout={animateLayout && !reducedMotion ? 'position' : false}
      animate={{ opacity: 1, scale: 1, x: 0 }}
      exit={getTodoExitAnimation(deleting, reducedMotion)}
      transition={{ layout: { duration: 0.2, ease: [0.2, 0, 0, 1] } }}
    >
      <TodoCard todo={todo} onToggle={onToggle} onDelete={onDelete} disabled={disabled} />
    </motion.div>
  );
});

function TodoDragPreview({ todo }: { readonly todo: Todo }) {
  return (
    <Box className="todo-card drag-preview" aria-hidden="true">
      <Group wrap="nowrap" gap="sm">
        <IconGripVertical size={18} />
        <Text fw={700} className="todo-title" truncate>
          {todo.title}
        </Text>
        <Badge size="xs" variant="light" color={{ high: '#8f1749', medium: '#6b3b00', low: '#076046' }[todo.priority]}>
          {todo.priority}
        </Badge>
      </Group>
    </Box>
  );
}

export function App() {
  useDocumentTitle('Aurora Todo');
  const queryClient = useQueryClient();
  const [opened, modal] = useDisclosure(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [deletingIds, setDeletingIds] = useState<readonly string[]>([]);
  const reducedMotion = useReducedMotion();
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  const { query, filter, sort, setQuery, setFilter, setSort } = useUiStore();
  const todosQuery = useQuery({ queryKey, queryFn: () => todoRepository.read() });
  const save = useMutation({
    mutationFn: (todos: Todo[]) => todoRepository.write(todos),
    onMutate: async (next) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<Todo[]>(queryKey);
      queryClient.setQueryData(queryKey, next);
      return { previous };
    },
    onError: (_error, _next, context) => {
      setDeletingIds([]);
      queryClient.setQueryData(queryKey, context?.previous);
      notifications.show({ color: 'red', title: 'Could not save', message: 'Your previous list was restored.' });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });
  const deferredQuery = useDeferredValue(query);
  const todos = useMemo(
    () => selectTodos(todosQuery.data ?? [], deferredQuery, filter, sort),
    [deferredQuery, filter, sort, todosQuery.data],
  );
  const progress = getProgress(todosQuery.data ?? []);
  const activeTodo = useMemo(() => todos.find(({ id }) => id === activeId) ?? null, [activeId, todos]);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  useHotkeys([
    ['n', modal.open],
    ['mod+K', () => searchRef.current?.focus()],
  ]);

  const persist = (next: Todo[]) => save.mutate(next);
  const addTodo = (draft: TodoDraft) => {
    const current = todosQuery.data ?? [];
    const todo = createTodo(draft, nanoid(), new Date().toISOString(), current.length);
    persist([...current, todo]);
    modal.close();
    notifications.show({ icon: <IconCheck size={16} />, message: 'Task added.' });
  };
  const deleteTodo = (todoId: string) => {
    flushSync(() => {
      setDeletingIds((current) => (current.includes(todoId) ? current : [...current, todoId]));
    });
    const current = queryClient.getQueryData<Todo[]>(queryKey) ?? [];
    persist(current.filter(({ id }) => id !== todoId));
  };
  const handleDragStart = ({ active }: DragStartEvent) => setActiveId(String(active.id));
  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    setActiveId(null);
    if (over && active.id !== over.id && sort === 'manual') {
      persist(reorderTodos(todosQuery.data ?? [], String(active.id), String(over.id)));
    }
  };

  return (
    <AppShell header={{ height: 72 }} padding={0}>
      <AppShell.Header className="app-header">
        <Group h="100%" justify="space-between" px={{ base: 14, sm: 24 }}>
          <Group gap="sm" className="brand-lockup">
            <motion.div
              initial={{ rotate: -12, scale: 0.9 }}
              animate={{ rotate: 0, scale: 1 }}
              transition={{ type: 'spring' }}
            >
              <AuroraMark />
            </motion.div>
            <Title order={1} className="brand-name">
              Aurora
            </Title>
          </Group>
          <Group gap="xs">
            <Tooltip label="Toggle color scheme">
              <ActionIcon
                variant="subtle"
                size="lg"
                aria-label="Toggle color scheme"
                onClick={() => setColorScheme(colorScheme === 'dark' ? 'light' : 'dark')}
              >
                {colorScheme === 'dark' ? <IconSun size={19} /> : <IconMoon size={19} />}
              </ActionIcon>
            </Tooltip>
            <Button className="new-task-button" leftSection={<IconPlus size={18} />} onClick={modal.open}>
              New task
            </Button>
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Main>
        <Box className="workspace">
          <motion.section
            className="progress-summary"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            <Text className="section-label">Your tasks</Text>
            <Box className="progress-copy" aria-label={`${progress}% complete`}>
              <Text fw={800}>{progress}%</Text>
              <Text size="xs" c="var(--aurora-muted)">
                complete
              </Text>
            </Box>
          </motion.section>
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

          {todosQuery.isPending && (
            <Center py={80}>
              <Loader />
            </Center>
          )}
          {!todosQuery.isPending && (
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
                    <AnimatePresence initial={false} mode="popLayout" onExitComplete={() => setDeletingIds([])}>
                      {todos.map((todo) => (
                        <AnimatedTodoItem
                          key={todo.id}
                          todo={todo}
                          disabled={sort !== 'manual'}
                          animateLayout={deletingIds.length > 0}
                          deleting={deletingIds.includes(todo.id)}
                          reducedMotion={Boolean(reducedMotion)}
                          onToggle={() =>
                            persist(patchTodo(todosQuery.data ?? [], todo.id, { completed: !todo.completed }))
                          }
                          onDelete={() => deleteTodo(todo.id)}
                        />
                      ))}
                    </AnimatePresence>
                  </Stack>
                </SortableContext>
                <DragOverlay adjustScale={false} dropAnimation={null}>
                  {activeTodo ? <TodoDragPreview todo={activeTodo} /> : null}
                </DragOverlay>
              </DndContext>
              <AnimatePresence initial={false}>
                {todos.length === 0 && (
                  <motion.div
                    key="empty-state"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{
                      delay: deletingIds.length > 0 && !reducedMotion ? 0.16 : 0,
                      duration: reducedMotion ? 0.08 : 0.16,
                    }}
                  >
                    <Center py={80}>
                      <Stack align="center" gap="xs">
                        <IconCheck size={30} aria-hidden="true" />
                        <Title order={3}>No tasks here</Title>
                        <Text c="var(--aurora-muted)">Change the filter or add a task.</Text>
                      </Stack>
                    </Center>
                  </motion.div>
                )}
              </AnimatePresence>
            </>
          )}
        </Box>
      </AppShell.Main>
      <Modal opened={opened} onClose={modal.close} title="Add a task" centered radius="lg">
        <TodoForm onSubmit={addTodo} />
      </Modal>
    </AppShell>
  );
}
