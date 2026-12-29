'use client';

import type { ComponentProps } from 'react';
import type { Control, FieldPath, FieldValues } from 'react-hook-form';
import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from './form';
import { Input } from './input';
import { Textarea } from './textarea';

interface FieldProps<T extends FieldValues> {
  // Forms whose schema transforms values have a different output type, which a field never needs.
  // biome-ignore lint/suspicious/noExplicitAny: the output type is irrelevant here.
  control: Control<T, unknown, any>;
  name: FieldPath<T>;
  label: string;
  help?: string;
}

export function TextField<T extends FieldValues>({
  control,
  name,
  label,
  help,
  multiline,
  ...input
}: FieldProps<T> & { multiline?: boolean } & Pick<
    ComponentProps<'input'>,
    'type' | 'placeholder' | 'autoComplete' | 'max' | 'disabled'
  >) {
  return (
    <FormField
      control={control as unknown as Control<T>}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            {multiline ? (
              <Textarea placeholder={input.placeholder} {...field} value={field.value ?? ''} />
            ) : (
              <Input {...input} {...field} value={field.value ?? ''} />
            )}
          </FormControl>
          {help && <FormDescription>{help}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export function SelectField<T extends FieldValues>({
  control,
  name,
  label,
  help,
  options,
}: FieldProps<T> & { options: { value: string; label: string }[] }) {
  return (
    <FormField
      control={control as unknown as Control<T>}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <select
              {...field}
              value={field.value ?? ''}
              className="h-9 w-full rounded-md border border-input bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive"
            >
              {options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </FormControl>
          {help && <FormDescription>{help}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
