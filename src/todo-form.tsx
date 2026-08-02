import '@mantine/dates/styles.css';

import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Group, NativeSelect, Stack, TagsInput, Textarea, TextInput } from '@mantine/core';
import { DatePickerInput } from '@mantine/dates';
import { IconCalendar, IconPlus } from '@tabler/icons-react';
import { Controller, useForm } from 'react-hook-form';

import { todoDraftSchema, type TodoDraft, type TodoDraftInput } from './todo-draft';
import { priorities } from './todos';

export interface TodoFormProps {
  readonly onSubmit: (draft: TodoDraft) => void;
}

export default function TodoForm({ onSubmit }: TodoFormProps) {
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
              <DatePickerInput
                label="Due date"
                error={errors.dueAt?.message}
                clearable
                leftSection={<IconCalendar size={16} />}
                leftSectionPointerEvents="none"
                value={field.value}
                onChange={field.onChange}
                valueFormat="MMM D, YYYY"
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
