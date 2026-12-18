'use client';

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '@231cloud/ui/components/field';
import { Input } from '@231cloud/ui/components/input';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@231cloud/ui/components/input-group';
import { EyeIcon, EyeOffIcon } from 'lucide-react';
import { useId, useState, type ComponentProps, type ReactNode } from 'react';
import {
  Controller,
  type Control,
  type FieldPath,
  type FieldValues,
  type UseFormSetError,
} from 'react-hook-form';
import { isApiError, type ApiErrorCode } from '@/lib/api';

interface BaseFieldProps<T extends FieldValues> {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  description?: ReactNode;
}

type InputProps = Omit<
  ComponentProps<'input'>,
  'name' | 'value' | 'onChange' | 'onBlur' | 'ref' | 'id' | 'type'
>;

/**
 * A labelled text input wired to React Hook Form, as in shadcn/ui's form docs
 * (`Controller` + `Field`). The error is linked to the input for screen readers.
 */
export function TextField<T extends FieldValues>({
  control,
  name,
  label,
  description,
  type = 'text',
  ...inputProps
}: BaseFieldProps<T> & InputProps & { type?: 'text' | 'email' | 'tel' }) {
  const id = useId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid || undefined}>
          <FieldLabel htmlFor={id}>{label}</FieldLabel>
          <Input
            {...inputProps}
            {...field}
            value={(field.value as string | null | undefined) ?? ''}
            id={id}
            type={type}
            aria-invalid={fieldState.invalid}
            aria-describedby={describedBy(id, description, fieldState.invalid)}
          />
          {description ? (
            <FieldDescription id={`${id}-description`}>{description}</FieldDescription>
          ) : null}
          {fieldState.invalid ? (
            <FieldError id={`${id}-error`} errors={[fieldState.error]} />
          ) : null}
        </Field>
      )}
    />
  );
}

/** Password input with a show/hide button (shadcn `InputGroup`). */
export function PasswordField<T extends FieldValues>({
  control,
  name,
  label,
  description,
  labelAction,
  ...inputProps
}: BaseFieldProps<T> & InputProps & { labelAction?: ReactNode }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid || undefined}>
          <div className="flex items-center justify-between gap-2">
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            {labelAction}
          </div>
          <InputGroup>
            <InputGroupInput
              {...inputProps}
              {...field}
              value={(field.value as string | undefined) ?? ''}
              id={id}
              type={visible ? 'text' : 'password'}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              aria-invalid={fieldState.invalid}
              aria-describedby={describedBy(id, description, fieldState.invalid)}
            />
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                size="icon-xs"
                aria-label={visible ? 'Hide password' : 'Show password'}
                aria-pressed={visible}
                onClick={() => setVisible((v) => !v)}
              >
                {visible ? <EyeOffIcon /> : <EyeIcon />}
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
          {description ? (
            <FieldDescription id={`${id}-description`}>{description}</FieldDescription>
          ) : null}
          {fieldState.invalid ? (
            <FieldError id={`${id}-error`} errors={[fieldState.error]} />
          ) : null}
        </Field>
      )}
    />
  );
}

function describedBy(
  id: string,
  description: ReactNode,
  invalid: boolean,
): string | undefined {
  const ids = [description ? `${id}-description` : null, invalid ? `${id}-error` : null];
  const joined = ids.filter(Boolean).join(' ');
  return joined || undefined;
}

/** A message for the whole form, with the request ID people can quote to support. */
export interface FormProblem {
  message: string;
  requestId: string | null;
  code: ApiErrorCode | null;
}

/**
 * Puts the API's field errors on the matching inputs and returns what's left for the form's
 * alert. Field names the form doesn't have also go to the alert, so nothing is lost.
 */
export function applyApiError<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly FieldPath<T>[],
): FormProblem {
  if (!isApiError(error)) {
    return {
      message: 'Something went wrong. Try again in a moment.',
      requestId: null,
      code: null,
    };
  }
  const leftover: string[] = [];
  let focused = false;
  for (const problem of error.fieldProblems) {
    const field = fields.find((name) => name === problem.field);
    if (field) {
      setError(
        field,
        { type: 'server', message: problem.message },
        { shouldFocus: !focused },
      );
      focused = true;
    } else {
      leftover.push(problem.message);
    }
  }
  if (error.fieldProblems.length > 0 && leftover.length === 0) {
    return { message: '', requestId: null, code: error.code };
  }
  return {
    message: leftover.length > 0 ? leftover.join(' ') : error.message,
    requestId:
      error.code === 'INTERNAL' || error.code === 'BAD_RESPONSE' ? error.requestId : null,
    code: error.code,
  };
}
