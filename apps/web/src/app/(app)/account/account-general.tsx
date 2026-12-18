'use client';

import { meSchema, personNameSchema } from '@231cloud/contracts/auth';
import { phoneSchema } from '@231cloud/contracts/profile';
import { Badge } from '@231cloud/ui/components/badge';
import { Button } from '@231cloud/ui/components/button';
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from '@231cloud/ui/components/combobox';
import { Field, FieldDescription, FieldLabel } from '@231cloud/ui/components/field';
import { toast } from '@231cloud/ui/components/sonner';
import { Spinner } from '@231cloud/ui/components/spinner';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { FormAlert } from '@/components/form-alert';
import { applyApiError, TextField, type FormProblem } from '@/components/form-fields';
import { useSession } from '@/components/session-provider';
import { SettingsCard } from '@/components/settings-card';
import { VerifyBanner } from '@/components/verify-banner';
import { api, isApiError } from '@/lib/api';
import { DEFAULT_TIME_ZONE, formatPhone, formatTime } from '@/lib/format';

/** `PATCH /me` with one field; refreshes the session so the top bar shows the change. */
function useProfileUpdate() {
  const { refresh, handleAuthError } = useSession();
  return {
    handleAuthError,
    async save(body: Record<string, unknown>, success: string) {
      await api('PATCH', '/me', meSchema, { body });
      toast.success(success);
      await refresh();
    },
  };
}

export function AccountGeneral() {
  const { me } = useSession();
  // Keys reset each form to the saved value after a change.
  return (
    <>
      <VerifyBanner />
      <NameCard key={`name-${me.user.name}`} />
      <EmailCard />
      <PhoneCard key={`phone-${me.user.phone ?? ''}`} />
      <TimeZoneCard key={`tz-${me.user.timeZone}`} />
    </>
  );
}

const nameForm = z.object({ name: personNameSchema });
type NameValues = z.infer<typeof nameForm>;

function NameCard() {
  const { me } = useSession();
  const { save, handleAuthError } = useProfileUpdate();
  const [problem, setProblem] = useState<FormProblem | null>(null);
  const form = useForm<NameValues>({
    resolver: zodResolver(nameForm),
    defaultValues: { name: me.user.name },
  });

  async function onSubmit(values: NameValues) {
    setProblem(null);
    try {
      await save({ name: values.name }, 'Name saved.');
    } catch (error) {
      if (handleAuthError(error)) return;
      setProblem(applyApiError(error, form.setError, ['name']));
    }
  }

  return (
    <form noValidate onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}>
      <SettingsCard
        title="Your name"
        description="Shown to members of your teams and in emails we send you."
        hint="Up to 100 characters."
        action={
          <Button
            type="submit"
            size="sm"
            disabled={form.formState.isSubmitting || !form.formState.isDirty}
          >
            {form.formState.isSubmitting ? <Spinner /> : null}
            Save
          </Button>
        }
      >
        <div className="max-w-md space-y-4">
          <FormAlert problem={problem} />
          <TextField
            control={form.control}
            name="name"
            label="Name"
            autoComplete="name"
            maxLength={100}
          />
        </div>
      </SettingsCard>
    </form>
  );
}

function EmailCard() {
  const { me } = useSession();
  return (
    <SettingsCard
      title="Email"
      description="You sign in with this address. Changing it isn't possible yet."
    >
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-medium">{me.user.email}</span>
        {me.user.emailVerified ? (
          <Badge variant="secondary">Confirmed</Badge>
        ) : (
          <Badge variant="outline">Not confirmed</Badge>
        )}
      </div>
    </SettingsCard>
  );
}

const phoneForm = z.object({ phone: phoneSchema });
type PhoneInput = z.input<typeof phoneForm>;
type PhoneOutput = z.output<typeof phoneForm>;

function PhoneCard() {
  const { me } = useSession();
  const { save, handleAuthError } = useProfileUpdate();
  const [problem, setProblem] = useState<FormProblem | null>(null);
  const [removing, setRemoving] = useState(false);
  const form = useForm<PhoneInput, unknown, PhoneOutput>({
    resolver: zodResolver(phoneForm),
    defaultValues: { phone: me.user.phone ? formatPhone(me.user.phone) : '' },
  });

  async function onSubmit(values: PhoneOutput) {
    setProblem(null);
    try {
      await save({ phone: values.phone }, 'Phone number saved.');
    } catch (error) {
      if (handleAuthError(error)) return;
      setProblem(applyApiError(error, form.setError, ['phone']));
    }
  }

  async function remove() {
    setProblem(null);
    setRemoving(true);
    try {
      await save({ phone: null }, 'Phone number removed.');
    } catch (error) {
      if (handleAuthError(error)) return;
      setProblem(applyApiError(error, form.setError, ['phone']));
    } finally {
      setRemoving(false);
    }
  }

  return (
    <form noValidate onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}>
      <SettingsCard
        title="Phone number"
        description="Optional. For mobile money receipts and urgent account messages later on."
        hint="Liberian numbers can start with 0, like 0770000000."
        action={
          <div className="flex gap-2">
            {me.user.phone ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void remove()}
                disabled={removing || form.formState.isSubmitting}
              >
                {removing ? <Spinner /> : null}
                Remove
              </Button>
            ) : null}
            <Button
              type="submit"
              size="sm"
              disabled={form.formState.isSubmitting || !form.formState.isDirty}
            >
              {form.formState.isSubmitting ? <Spinner /> : null}
              Save
            </Button>
          </div>
        }
      >
        <div className="max-w-md space-y-4">
          <FormAlert problem={problem} />
          <TextField
            control={form.control}
            name="phone"
            label="Phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="+231 77 000 0000"
            maxLength={32}
          />
        </div>
      </SettingsCard>
    </form>
  );
}

const TIME_ZONES: readonly string[] = [...Intl.supportedValuesOf('timeZone'), 'UTC'];

function zoneName(zone: string): string {
  return zone.replaceAll('_', ' ');
}

function TimeZoneCard() {
  const { me } = useSession();
  const { save, handleAuthError } = useProfileUpdate();
  const id = useId();
  const [value, setValue] = useState<string | null>(
    me.user.timeZone || DEFAULT_TIME_ZONE,
  );
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<FormProblem | null>(null);
  const changed = value !== null && value !== me.user.timeZone;

  async function onSave() {
    if (!value) return;
    setProblem(null);
    setSaving(true);
    try {
      await save({ timeZone: value }, 'Time zone saved.');
    } catch (error) {
      if (handleAuthError(error)) return;
      setProblem({
        message: isApiError(error) ? error.message : 'Something went wrong.',
        requestId: null,
        code: isApiError(error) ? error.code : null,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <SettingsCard
      title="Time zone"
      description="Dates and times in the dashboard and in emails use it."
      hint={`It's ${formatTime(new Date().toISOString(), value ?? me.user.timeZone)} now.`}
      action={
        <Button size="sm" onClick={() => void onSave()} disabled={!changed || saving}>
          {saving ? <Spinner /> : null}
          Save
        </Button>
      }
    >
      <div className="max-w-md space-y-4">
        <FormAlert problem={problem} />
        <Field>
          <FieldLabel htmlFor={id}>Time zone</FieldLabel>
          <Combobox
            items={TIME_ZONES}
            value={value}
            onValueChange={(next: string | null) => setValue(next)}
            itemToStringLabel={(zone: string) => zoneName(zone)}
          >
            <ComboboxInput id={id} placeholder="Search, e.g. Monrovia" />
            <ComboboxContent>
              <ComboboxEmpty>No time zone with that name.</ComboboxEmpty>
              <ComboboxList>
                {(zone: string) => (
                  <ComboboxItem key={zone} value={zone}>
                    {zoneName(zone)}
                  </ComboboxItem>
                )}
              </ComboboxList>
            </ComboboxContent>
          </Combobox>
          <FieldDescription>
            Liberia is Africa/Monrovia (GMT, no daylight saving).
          </FieldDescription>
        </Field>
      </div>
    </SettingsCard>
  );
}
