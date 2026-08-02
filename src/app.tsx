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
  Card,
  Center,
  Checkbox,
  Container,
  Group,
  Loader,
  Modal,
  NativeSelect,
  Progress,
  RingProgress,
  SegmentedControl,
  Stack,
  TagsInput,
  Text,
  Textarea,
  TextInput,
  ThemeIcon,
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
  IconSparkles,
  IconSun,
  IconTrash,
} from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import clsx from 'clsx';
import dayjs from 'dayjs';
import { motion } from 'motion/react';
import { nanoid } from 'nanoid';
import { useMemo, useRef } from 'react';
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
      <Card className={clsx('todo-card', { dragging: isDragging, completed: todo.completed })} withBorder radius="lg">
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
      </Card>
    </motion.div>
  );
}

export function App() {
  useDocumentTitle('Aurora · Focus beautifully');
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
  const todos = useMemo(
    () => selectTodos(todosQuery.data ?? [], query, filter, sort),
    [filter, query, sort, todosQuery.data],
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
    notifications.show({ icon: <IconCheck size={16} />, message: 'Task added to your orbit.' });
  };
  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (over && active.id !== over.id && sort === 'manual') {
      persist(reorderTodos(todosQuery.data ?? [], String(active.id), String(over.id)));
    }
  };

  return (
    <AppShell header={{ height: 72 }} padding="md">
      <AppShell.Header className="glass-header">
        <Container size="md" h="100%">
          <Group h="100%" justify="space-between">
            <Group gap="sm">
              <ThemeIcon size="lg" radius="md" variant="gradient" gradient={{ from: 'violet', to: 'cyan' }}>
                <IconSparkles size={21} />
              </ThemeIcon>
              <Box>
                <Title order={3}>Aurora</Title>
                <Text size="xs" c="dimmed">
                  Focus beautifully
                </Text>
              </Box>
            </Group>
            <Group>
              <Tooltip label="Toggle color scheme">
                <ActionIcon
                  variant="light"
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
        </Container>
      </AppShell.Header>

      <AppShell.Main>
        <Container size="md">
          <Card className="hero" radius="xl" p="xl">
            <Group justify="space-between" align="center">
              <Box>
                <Text tt="uppercase" fw={800} size="xs" className="eyebrow">
                  Today’s constellation
                </Text>
                <Title order={1} className="hero-title">
                  Make space for what matters.
                </Title>
                <Text c="dimmed" maw={520}>
                  A local-first task cockpit with zero accounts, zero tracking, and an unreasonable amount of
                  engineering.
                </Text>
              </Box>
              <RingProgress
                size={116}
                thickness={10}
                sections={[{ value: progress, color: 'violet' }]}
                label={
                  <Center>
                    <Text fw={800}>{progress}%</Text>
                  </Center>
                }
              />
            </Group>
            <Progress value={progress} mt="lg" radius="xl" aria-label={`${progress}% complete`} />
          </Card>

          <Card withBorder radius="xl" p="md" my="lg" className="toolbar">
            <Stack gap="sm">
              <Group grow align="end">
                <TextInput
                  ref={searchRef}
                  label="Search"
                  leftSection={<IconSearch size={17} />}
                  placeholder="Press ⌘K"
                  value={query}
                  onChange={(event) => setQuery(event.currentTarget.value)}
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
            </Stack>
          </Card>

          {todosQuery.isPending && (
            <Center py={80}>
              <Loader />
            </Center>
          )}
          {!todosQuery.isPending && todos.length > 0 && (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={todos.map(({ id }) => id)} strategy={verticalListSortingStrategy}>
                <Stack gap="sm">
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
                <ThemeIcon size={52} radius="xl" variant="light">
                  <IconCheck size={28} />
                </ThemeIcon>
                <Title order={3}>Nothing in this orbit</Title>
                <Text c="dimmed">Try another filter or create a task.</Text>
              </Stack>
            </Center>
          )}
        </Container>
      </AppShell.Main>

      <Modal opened={opened} onClose={modal.close} title="Add a task" centered radius="lg">
        <TodoForm onSubmit={addTodo} />
      </Modal>
      <ReactQueryDevtools initialIsOpen={false} />
    </AppShell>
  );
}
