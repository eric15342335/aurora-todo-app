import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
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
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import clsx from 'clsx';
import dayjs from 'dayjs';
import { motion } from 'motion/react';
import { nanoid } from 'nanoid';
import { useDeferredValue, useMemo, useRef, startTransition } from 'react';
import { Controller, useForm } from 'react-hook-form';

import { todoRepository } from './storage';
import {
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

interface TodoCardProps {
  readonly todo: Todo;
  readonly onToggle: () => void;
  readonly onDelete: () => void;
}

function TodoCard({ todo, onToggle, onDelete }: TodoCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: todo.id });
  const overdue = todo.dueAt && dayjs(todo.dueAt).isBefore(dayjs(), 'day') && !todo.completed;

  return (
    <motion.div layout ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }}>
      <Box className={clsx('todo-card', { dragging: isDragging, completed: todo.completed })}>
        <Group wrap="nowrap" align="flex-start">
          <Tooltip label="Drag to reorder">
            <ActionIcon
              variant="subtle"
              color="gray"
              aria-label="Drag to reorder"
              className="drag-handle"
              {...attributes}
              {...listeners}
            >
              <IconGripVertical size={18} />
            </ActionIcon>
          </Tooltip>
          <Checkbox mt={3} checked={todo.completed} onChange={onToggle} aria-label={`Complete ${todo.title}`} />
          <Box className="todo-copy">
            <Group gap="xs" mb={4}>
              <Text fw={700} className="todo-title">
                {todo.title}
              </Text>
              <Badge size="xs" variant="light" color={{ high: 'red', medium: 'yellow', low: 'teal' }[todo.priority]}>
                {todo.priority}
              </Badge>
            </Group>
            {todo.notes && (
              <Text size="sm" c="dimmed" mb="xs">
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
                <Badge key={tag} variant="outline" color="gray">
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
        </Group>
      </Box>
    </motion.div>
  );
}

export function App() {
  useDocumentTitle('Aurora · Tasks, clearly');
  const queryClient = useQueryClient();
  const [opened, modal] = useDisclosure(false);
  const searchRef = useRef<HTMLInputElement>(null);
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
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  useHotkeys([
    ['n', modal.open],
    ['mod+K', () => searchRef.current?.focus()],
  ]);

  const persist = (next: Todo[]) => save.mutate(next);
  const addTodo = (draft: TodoDraft) => {
    const current = todosQuery.data ?? [];
    const todo: Todo = {
      id: nanoid(),
      title: draft.title,
      notes: draft.notes,
      priority: draft.priority,
      dueAt: draft.dueAt?.toISOString() ?? null,
      tags: draft.tags ?? [],
      completed: false,
      createdAt: new Date().toISOString(),
      order: current.length,
    };
    persist([...current, todo]);
    modal.close();
    notifications.show({ icon: <IconCheck size={16} />, message: 'Task added.' });
  };
  const handleDragEnd = ({ active, over }: DragEndEvent) => {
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
            <Button leftSection={<IconPlus size={18} />} onClick={modal.open}>
              New task
            </Button>
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Main>
        <Box className="workspace">
          <motion.section
            className="focus-header"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
          >
            <Box>
              <Text className="section-label">Your tasks</Text>
              <Title order={2} className="focus-title">
                Make today lighter.
              </Title>
            </Box>
            <Box className="progress-copy" aria-label={`${progress}% complete`}>
              <Text fw={800}>{progress}%</Text>
              <Text size="xs" c="dimmed">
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
          {!todosQuery.isPending && todos.length > 0 && (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={todos.map(({ id }) => id)} strategy={verticalListSortingStrategy}>
                <Stack gap={3} className="todo-list">
                  {todos.map((todo) => (
                    <TodoCard
                      key={todo.id}
                      todo={todo}
                      onToggle={() =>
                        persist(patchTodo(todosQuery.data ?? [], todo.id, { completed: !todo.completed }))
                      }
                      onDelete={() => persist((todosQuery.data ?? []).filter(({ id }) => id !== todo.id))}
                    />
                  ))}
                </Stack>
              </SortableContext>
            </DndContext>
          )}
          {!todosQuery.isPending && todos.length === 0 && (
            <Center py={80}>
              <Stack align="center" gap="xs">
                <IconCheck size={30} aria-hidden="true" />
                <Title order={3}>No tasks here</Title>
                <Text c="dimmed">Change the filter or add a task.</Text>
              </Stack>
            </Center>
          )}
        </Box>
      </AppShell.Main>
      <Modal opened={opened} onClose={modal.close} title="Add a task" centered radius="lg">
        <TodoForm onSubmit={addTodo} />
      </Modal>
      <ReactQueryDevtools initialIsOpen={false} />
    </AppShell>
  );
}
