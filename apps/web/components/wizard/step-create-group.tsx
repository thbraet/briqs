'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { createGroup } from '@/app/admin/wizard/actions';

const TIMEZONES = [
  'UTC',
  'Europe/Amsterdam',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Europe/Madrid',
  'Europe/Rome',
  'Europe/Stockholm',
  'Europe/Helsinki',
  'Europe/Warsaw',
  'Europe/Prague',
  'Europe/Vienna',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Toronto',
  'America/Vancouver',
  'Asia/Tokyo',
  'Asia/Shanghai',
  'Asia/Singapore',
  'Asia/Dubai',
  'Australia/Sydney',
  'Pacific/Auckland',
];

const schema = z.object({
  name: z.string().min(1, 'Group name is required').max(100, 'Group name must be 100 characters or fewer'),
  timezone: z.string().min(1, 'Timezone is required'),
  dailyAllocation: z.coerce.number().int().min(1, 'Must be at least 1').max(100, 'Must be 100 or fewer'),
});

type FormValues = z.infer<typeof schema>;

interface Props {
  onGroupCreated: (groupId: string) => void;
}

export default function StepCreateGroup({ onGroupCreated }: Props) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      dailyAllocation: 5,
      timezone: 'Europe/Amsterdam',
    },
  });

  async function onSubmit(values: FormValues) {
    setIsSubmitting(true);
    setServerError(null);
    try {
      const formData = new FormData();
      formData.set('name', values.name);
      formData.set('timezone', values.timezone);
      formData.set('dailyAllocation', String(values.dailyAllocation));
      const result = await createGroup(formData);
      onGroupCreated(result.groupId);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold mb-1" style={{ color: '#1C1917' }}>
          Create Your Group
        </h2>
        <p className="text-sm" style={{ color: '#78716C' }}>
          Set up the basics for your briq group.
        </p>
      </div>

      {/* Group Name */}
      <div className="space-y-1.5">
        <Label htmlFor="name" className="text-xs font-semibold" style={{ color: '#1C1917' }}>
          Group Name
        </Label>
        <Input
          id="name"
          placeholder="e.g., Marketing Team"
          {...register('name')}
          aria-invalid={!!errors.name}
        />
        {errors.name && (
          <p className="text-xs" style={{ color: '#DC2626' }}>
            {errors.name.message}
          </p>
        )}
      </div>

      {/* Timezone */}
      <div className="space-y-1.5">
        <Label htmlFor="timezone" className="text-xs font-semibold" style={{ color: '#1C1917' }}>
          Timezone
        </Label>
        <Select
          defaultValue="Europe/Amsterdam"
          onValueChange={(value) => { if (value) setValue('timezone', value, { shouldValidate: true }); }}
        >
          <SelectTrigger id="timezone" className="w-full">
            <SelectValue placeholder="Select a timezone" />
          </SelectTrigger>
          <SelectContent>
            {TIMEZONES.map((tz) => (
              <SelectItem key={tz} value={tz}>
                {tz}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {errors.timezone && (
          <p className="text-xs" style={{ color: '#DC2626' }}>
            {errors.timezone.message}
          </p>
        )}
      </div>

      {/* Daily Allocation */}
      <div className="space-y-1.5">
        <Label htmlFor="dailyAllocation" className="text-xs font-semibold" style={{ color: '#1C1917' }}>
          Daily Allocation
        </Label>
        <Input
          id="dailyAllocation"
          type="number"
          min={1}
          max={100}
          defaultValue={5}
          {...register('dailyAllocation')}
          aria-invalid={!!errors.dailyAllocation}
        />
        <p className="text-xs" style={{ color: '#78716C' }}>
          Number of briqs each member can give per day
        </p>
        {errors.dailyAllocation && (
          <p className="text-xs" style={{ color: '#DC2626' }}>
            {errors.dailyAllocation.message}
          </p>
        )}
      </div>

      {serverError && (
        <p className="text-sm" style={{ color: '#DC2626' }}>
          {serverError}
        </p>
      )}

      <div className="pt-2">
        <Button
          type="submit"
          disabled={isSubmitting}
          className="w-full"
          style={{ backgroundColor: '#D97706', color: '#fff', border: 'none' }}
        >
          {isSubmitting ? 'Creating…' : 'Create Group'}
        </Button>
      </div>
    </form>
  );
}
